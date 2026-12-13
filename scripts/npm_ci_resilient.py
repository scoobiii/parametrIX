#!/usr/bin/env python3
"""npm_ci_resilient.py - npm ci a prova de falha de rede/cache.

Uso:  python3 scripts/npm_ci_resilient.py [--retries 6] [--timeout 900] [--verify-ts] [--wait-net 300]

Garantias:
  * NUNCA regenera/altera package-lock.json (sha256 antes/depois; aborta se mudar)
  * instancia unica por projeto (flock)
  * timeout por tentativa + kill do process group (sem npm zumbi)
  * classifica erro: rede (retry+backoff), cache (verify/clean), fatal (aborta com causa)
  * escalada: ipv4first, menos sockets, offline como ultima tentativa
  * pos-verificacao: npm ls + binarios (tsx/vite/vitest/tsc) presentes
Exit: 0 ok | 2 preflight | 3 fatal | 4 esgotou | 5 lockfile mutado | 6 pos-verify | 130 SIGINT
"""
from __future__ import annotations

import argparse
import collections
import fcntl
import hashlib
import json
import os
import random
import re
import shutil
import signal
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from datetime import datetime
from pathlib import Path

REGISTRY = "https://registry.npmjs.org/"
HOST = "registry.npmjs.org"
MIN_NODE = (24, 15, 0)
MIN_FREE_MIB = 2048

NET = re.compile(r"ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|ENOTFOUND|ESOCKETTIMEDOUT|EPIPE|ENETUNREACH|EHOSTUNREACH|socket hang up|network|\b(429|502|503|504)\b|Invalid response body|aborted", re.I)
CACHE = re.compile(r"EINTEGRITY|integrity checksum|Z_DATA_ERROR|TAR_|_cacache|incorrect header check|unexpected end of file", re.I)
FATAL = [
    (re.compile(r"ENOSPC|EDQUOT"), "Sem espaco em disco/quota."),
    (re.compile(r"EACCES|EPERM|EROFS"), "Permissao negada (node_modules/cache de outro usuario?). Corrija: sudo chown -R $USER ~/.npm node_modules"),
    (re.compile(r"EUSAGE|can only install packages when your package\.json and package-lock\.json|lock file.*(out of sync|missing)", re.I), "package.json e package-lock.json divergem. NAO regenere aqui: corrija na origem."),
    (re.compile(r"ETARGET|E404|notarget"), "Versao/pacote inexistente no registry (lockfile aponta para algo invalido)."),
    (re.compile(r"EBADENGINE.*required", re.I), "Engine do Node incompativel."),
]

CHILD: subprocess.Popen | None = None


def log(msg: str, fh=None) -> None:
    line = f"[{datetime.now():%H:%M:%S}] {msg}"
    print(line, flush=True)
    if fh:
        fh.write(line + "\n")
        fh.flush()


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.exists() else ""


def kill_child() -> None:
    if CHILD and CHILD.poll() is None:
        try:
            os.killpg(os.getpgid(CHILD.pid), signal.SIGTERM)
            time.sleep(2)
            if CHILD.poll() is None:
                os.killpg(os.getpgid(CHILD.pid), signal.SIGKILL)
        except ProcessLookupError:
            pass


def on_sig(signum, _f):
    kill_child()
    print("\nInterrompido.", file=sys.stderr)
    sys.exit(130)


def net_ok(timeout: float = 10.0) -> tuple[bool, str]:
    try:
        socket.getaddrinfo(HOST, 443)
    except OSError as e:
        return False, f"DNS: {e}"
    try:
        req = urllib.request.Request(REGISTRY + "-/ping", headers={"User-Agent": "npm-ci-resilient"})
        with urllib.request.urlopen(req, timeout=timeout, context=ssl.create_default_context()) as r:
            return (r.status < 500), f"HTTP {r.status}"
    except Exception as e:  # noqa: BLE001
        return False, f"HTTPS: {e}"


def wait_net(max_wait: int, fh) -> bool:
    end = time.time() + max_wait
    while True:
        ok, why = net_ok()
        if ok:
            return True
        if time.time() >= end:
            log(f"rede indisponivel: {why}", fh)
            return False
        log(f"aguardando rede ({why})...", fh)
        time.sleep(5)


def run(cmd: list[str], cwd: Path, env: dict, timeout: int, fh) -> tuple[int, str]:
    global CHILD
    tail: collections.deque[str] = collections.deque(maxlen=500)
    CHILD = subprocess.Popen(cmd, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             text=True, bufsize=1, errors="replace", start_new_session=True)

    def pump():
        assert CHILD and CHILD.stdout
        for line in CHILD.stdout:
            tail.append(line)
            fh.write(line)
            sys.stdout.write(line)
        fh.flush()

    t = threading.Thread(target=pump, daemon=True)
    t.start()
    try:
        rc = CHILD.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        log(f"TIMEOUT {timeout}s: matando process group", fh)
        kill_child()
        rc = 124
    t.join(timeout=5)
    CHILD = None
    return rc, "".join(tail)


def build_env(attempt: int) -> dict:
    env = dict(os.environ)
    env.update({
        "npm_config_audit": "false", "npm_config_fund": "false",
        "npm_config_update_notifier": "false", "npm_config_progress": "false",
        "npm_config_fetch_retries": "5", "npm_config_fetch_retry_mintimeout": "2000",
        "npm_config_fetch_retry_maxtimeout": "60000", "npm_config_fetch_timeout": "180000",
    })
    opts = env.get("NODE_OPTIONS", "")
    if "dns-result-order" not in opts:
        env["NODE_OPTIONS"] = (opts + " --dns-result-order=ipv4first").strip()
    if attempt >= 3:
        env["npm_config_maxsockets"] = "3"
    if attempt >= 5:
        env["npm_config_maxsockets"] = "1"
    return env


def classify(out: str) -> tuple[str, str]:
    for rx, why in FATAL:
        if rx.search(out):
            return "FATAL", why
    if CACHE.search(out):
        return "CACHE", "Cache npm corrompido/download truncado."
    if NET.search(out):
        return "NET", "Falha de rede transitoria."
    return "UNKNOWN", "Erro nao classificado (tratado como transitorio)."


def preflight(cwd: Path, fh) -> None:
    errs = []
    for f in ("package.json", "package-lock.json"):
        if not (cwd / f).is_file():
            errs.append(f"{f} ausente em {cwd}")
    for b in ("node", "npm"):
        if not shutil.which(b):
            errs.append(f"{b} nao esta no PATH")
    if errs:
        for e in errs:
            log("PREFLIGHT: " + e, fh)
        sys.exit(2)
    v = subprocess.run(["node", "-v"], capture_output=True, text=True).stdout.strip().lstrip("v")
    try:
        cur = tuple(int(x) for x in v.split(".")[:3])
        if cur < MIN_NODE:
            log(f"PREFLIGHT: node {v} < {'.'.join(map(str, MIN_NODE))}", fh)
            sys.exit(2)
    except ValueError:
        log(f"aviso: versao node ilegivel: {v}", fh)
    free = shutil.disk_usage(cwd).free // 2**20
    if free < MIN_FREE_MIB:
        log(f"PREFLIGHT: so {free} MiB livres (< {MIN_FREE_MIB})", fh)
        sys.exit(2)
    nm = cwd / "node_modules"
    if nm.exists() and not os.access(nm, os.W_OK):
        log("PREFLIGHT: node_modules nao gravavel (dono diferente?)", fh)
        sys.exit(2)
    reg = subprocess.run(["npm", "config", "get", "registry"], capture_output=True, text=True).stdout.strip()
    if reg.rstrip("/") != REGISTRY.rstrip("/"):
        log(f"aviso: registry = {reg} (esperado {REGISTRY})", fh)
    for k in ("HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"):
        if os.environ.get(k):
            log(f"aviso: proxy ativo {k}={os.environ[k]}", fh)
    log(f"preflight ok: node {v}, {free} MiB livres", fh)


def post_verify(cwd: Path, fh) -> bool:
    ok = True
    pkg = json.loads((cwd / "package.json").read_text())
    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    for dep, binname in (("tsx", "tsx"), ("vite", "vite"), ("vitest", "vitest"), ("typescript", "tsc")):
        if dep in deps and not (cwd / "node_modules" / ".bin" / binname).exists():
            log(f"POS-VERIFY: binario ausente: {binname}", fh)
            ok = False
    r = subprocess.run(["npm", "ls", "--depth=0"], cwd=cwd, capture_output=True, text=True)
    if r.returncode != 0:
        log("POS-VERIFY: npm ls reportou problemas:\n" + (r.stdout + r.stderr)[-1500:], fh)
        ok = False
    return ok


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--retries", type=int, default=6)
    ap.add_argument("--timeout", type=int, default=900, help="segundos por tentativa")
    ap.add_argument("--wait-net", type=int, default=300, help="espera max por rede entre tentativas")
    ap.add_argument("--no-offline-last", action="store_true")
    ap.add_argument("--verify-ts", action="store_true", help="roda npm run lint ao final")
    ap.add_argument("--cwd", default=".")
    a = ap.parse_args()

    cwd = Path(a.cwd).resolve()
    logdir = Path.home() / ".cache" / "npm-ci-resilient"
    logdir.mkdir(parents=True, exist_ok=True)
    logpath = logdir / f"npm-ci-{datetime.now():%Y%m%d-%H%M%S}.log"
    fh = logpath.open("w")
    signal.signal(signal.SIGINT, on_sig)
    signal.signal(signal.SIGTERM, on_sig)

    lockf = open(Path(tempfile.gettempdir()) / f"npm-ci-resilient-{hashlib.sha1(str(cwd).encode()).hexdigest()[:10]}.lock", "w")
    try:
        fcntl.flock(lockf, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        log("outra instancia ja roda neste projeto.", fh)
        return 2

    log(f"log: {logpath}", fh)
    preflight(cwd, fh)
    lock_p, pkg_p = cwd / "package-lock.json", cwd / "package.json"
    h_lock, h_pkg = sha(lock_p), sha(pkg_p)

    total = a.retries + (0 if a.no_offline_last else 1)
    for attempt in range(1, total + 1):
        offline = (not a.no_offline_last) and attempt == total
        if not offline:
            wait_net(a.wait_net, fh) or log("seguindo mesmo sem rede confirmada", fh)
        cmd = ["npm", "ci", "--no-audit", "--no-fund", "--offline" if offline else "--prefer-offline"]
        log(f"tentativa {attempt}/{total}: {' '.join(cmd)}", fh)
        rc, out = run(cmd, cwd, build_env(attempt), a.timeout, fh)

        if sha(lock_p) != h_lock or sha(pkg_p) != h_pkg:
            log("ABORT: package(-lock).json foi alterado durante o npm ci. Restaure: git checkout -- package.json package-lock.json", fh)
            return 5
        if rc == 0:
            log("npm ci OK", fh)
            if not post_verify(cwd, fh):
                return 6
            if a.verify_ts:
                log("npm run lint...", fh)
                if subprocess.run(["npm", "run", "lint"], cwd=cwd).returncode != 0:
                    log("POS-VERIFY: lint falhou", fh)
                    return 6
            log("CONCLUIDO sem alterar lockfile.", fh)
            return 0

        kind, why = classify(out if rc != 124 else "ETIMEDOUT " + out)
        log(f"falha rc={rc} tipo={kind}: {why}", fh)
        if kind == "FATAL":
            return 3
        if kind == "CACHE":
            cmdc = ["npm", "cache", "clean", "--force"] if attempt >= 2 else ["npm", "cache", "verify"]
            log("reparo de cache: " + " ".join(cmdc), fh)
            subprocess.run(cmdc, cwd=cwd, stdout=fh, stderr=subprocess.STDOUT)
        if attempt < total:
            delay = min(60, 2 ** attempt) + random.uniform(0, 2)
            log(f"backoff {delay:.1f}s", fh)
            time.sleep(delay)

    log(f"ESGOTADO. Log completo: {logpath}", fh)
    log("Diagnostico manual: npm ping; npm config get registry; dig +short registry.npmjs.org; sudo systemctl restart NetworkManager", fh)
    return 4


if __name__ == "__main__":
    sys.exit(main())
