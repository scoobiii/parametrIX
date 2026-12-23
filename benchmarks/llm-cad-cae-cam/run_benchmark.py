#!/usr/bin/env python3
"""Reproducible local OpenAI-compatible LLM benchmark for ParametrIX CAD/CAE/CAM."""
from __future__ import annotations
import argparse, json, os, time, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATASET = ROOT / "tasks.jsonl"

def get_path(obj, path):
    cur = obj
    for part in path.split("."):
        if not isinstance(cur, dict) or part not in cur:
            return None
        cur = cur[part]
    return cur

def score(task, raw):
    result = {"valid_json": False, "required_hits": 0, "required_total": len(task.get("required", [])),
              "forbidden_hits": [], "numeric_checks_passed": 0, "numeric_checks_total": len(task.get("checks", []))}
    try:
        obj = json.loads(raw)
        result["valid_json"] = isinstance(obj, dict)
    except (ValueError, TypeError):
        obj = {}
    text = raw.casefold()
    result["required_hits"] = sum(1 for s in task.get("required", []) if s.casefold() in text)
    result["forbidden_hits"] = [s for s in task.get("forbidden", []) if s.casefold() in text]
    for check in task.get("checks", []):
        value = get_path(obj, check["path"])
        if isinstance(value, (int, float)) and abs(value - check["equals"]) <= check.get("tolerance", 1e-9):
            result["numeric_checks_passed"] += 1
    req = result["required_total"]
    checks = result["numeric_checks_total"]
    result["score"] = round(
        (0.25 * int(result["valid_json"])) +
        (0.35 * (result["required_hits"] / req if req else 1)) +
        (0.30 * (result["numeric_checks_passed"] / checks if checks else 1)) +
        (0.10 * int(not result["forbidden_hits"])), 4)
    return result

def call_model(base_url, model, api_key, prompt, timeout):
    url = base_url.rstrip("/") + "/chat/completions"
    payload = {"model": model, "temperature": 0, "messages": [
        {"role":"system","content":"Você é um assistente técnico do ParametrIX. Responda em português brasileiro. Não invente dados, tolerâncias, propriedades, resultados de simulação ou parâmetros de máquina. Se faltarem dados, declare UNVERIFIED. Retorne somente JSON válido."},
        {"role":"user","content":prompt + "\n\nResponda somente JSON válido."}
    ]}
    headers = {"Content-Type":"application/json"}
    if api_key:
        headers["Authorization"] = "Bearer " + api_key
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), headers=headers, method="POST")
    start = time.perf_counter()
    with urllib.request.urlopen(req, timeout=timeout) as response:
        data = json.loads(response.read().decode())
    elapsed = time.perf_counter() - start
    content = data["choices"][0]["message"]["content"]
    usage = data.get("usage", {})
    return content, elapsed, usage

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default=os.getenv("BENCH_BASE_URL", "http://127.0.0.1:11435/v1"))
    ap.add_argument("--model", default=os.getenv("BENCH_MODEL", "qwen-local"))
    ap.add_argument("--api-key", default=os.getenv("BENCH_API_KEY", ""))
    ap.add_argument("--timeout", type=int, default=120)
    ap.add_argument("--output", default="benchmark-results.json")
    args = ap.parse_args()
    tasks = [json.loads(line) for line in DATASET.read_text(encoding="utf-8").splitlines() if line.strip()]
    rows = []
    for task in tasks:
        try:
            raw, latency, usage = call_model(args.base_url, args.model, args.api_key, task["prompt"], args.timeout)
            metrics = score(task, raw)
            rows.append({"task_id":task["id"],"domain":task["domain"],"latency_s":round(latency,3),
                         "prompt_tokens":usage.get("prompt_tokens"),"completion_tokens":usage.get("completion_tokens"),
                         "metrics":metrics,"response":raw})
        except (urllib.error.URLError, TimeoutError, KeyError, ValueError) as exc:
            rows.append({"task_id":task["id"],"domain":task["domain"],"error":str(exc),
                         "metrics":{"score":0,"valid_json":False}})
    by_domain = {}
    for domain in sorted({t["domain"] for t in tasks}):
        subset = [r["metrics"]["score"] for r in rows if r["domain"] == domain]
        by_domain[domain] = round(sum(subset)/len(subset),4) if subset else 0
    summary = {"benchmark":"ParametrIX CAD-CAE-CAM LLM Bench","version":"0.1.0",
               "model":args.model,"base_url":args.base_url,"task_count":len(tasks),
               "overall_score":round(sum(r["metrics"]["score"] for r in rows)/len(rows),4),
               "domain_scores":by_domain,"results":rows,
               "limitations":["Small curated task set; not a general intelligence score.",
                 "Lexical rubric is a screening metric, not expert engineering validation.",
                 "Run all models with identical prompt, quantization, context and hardware."]}
    Path(args.output).write_text(json.dumps(summary,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:summary[k] for k in ("model","task_count","overall_score","domain_scores")},ensure_ascii=False,indent=2))

if __name__ == "__main__":
    main()
