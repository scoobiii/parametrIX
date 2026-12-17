#!/usr/bin/env bash
# ParametrIX Harness/Qwen GGUF diagnostics + VUC proof (execute only inside Debian proot)
# Execute no Debian/proot; o launcher não encerra processos externos nem altera o Termux.

set -u

export PATH="/usr/bin:/bin:/usr/local/bin:${PATH:-}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR" || true

if [ ! -f /etc/debian_version ]; then
  echo "[BLOQUEADO] Este comando deve ser executado dentro do Debian/proot. Termux é somente o launcher."
  if [ "${BASH_SOURCE[0]}" != "$0" ]; then return 1; else exit 1; fi
fi

echo "=== [ParametrIX Debian] Validando runtime Node >= 24.15.0 ==="
node_bin="$(command -v node || true)"
node_ver="$(node --version 2>/dev/null || echo 'ausente')"
echo "Node ativo: ${node_bin} (${node_ver})"

if ! node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>24 || (a===24 && b>=15) ? 0 : 1)"; then
  echo "[BLOQUEADO] ParametrIX requer Node >=24.15.0 dentro do Debian/proot. Termux não executa o runtime."
  if [ "${BASH_SOURCE[0]}" != "$0" ]; then return 1; else exit 1; fi
fi

if [ -f "scripts/onboard_anticagada.sh" ]; then
  bash scripts/onboard_anticagada.sh || echo "[AVISO] Onboard retornou alertas; prosseguindo de modo resumavel."
fi

TSX_BIN="./node_modules/.bin/tsx"
if [ ! -x "$TSX_BIN" ]; then
  echo "[ERRO] tsx local ausente em $TSX_BIN. Verifique o onboarding e execute npm ci dentro do Debian/proot."
else
  echo "=== [ParametrIX] Diagnóstico Harness + Qwen GGUF + Playbook KV Q8_0 ==="
  "$TSX_BIN" -e "import { inspectLocalQwenDiagnostics } from './src/server/localQwenRunner.ts'; const r = inspectLocalQwenDiagnostics(); console.log(JSON.stringify({ readiness: r.readiness, hostPlatform: r.hostPlatform, nodeVersion: r.nodeVersion, nodeValid: r.nodeValid, cpuCores: r.cpuCores, freeRamGb: r.freeRamGb, statusSummary: r.statusSummary, commandPreview: r.optimizationPlaybook.commandPreview, vucId: r.vucCertificate.vuc_id }, null, 2));" || true

  echo "=== [ParametrIX] Emitindo prova formal SHA-256 + Ed25519 VUC ==="
  "$TSX_BIN" scripts/generate_vuc_proof.ts || true

  if [ "${1:-}" = "--serve" ]; then
    echo "=== [ParametrIX Debian] Subindo ParametrIX na porta 3000 (HEAP 384MB MOBILE_LITE) ==="
    NODE_OPTIONS="--max-old-space-size=384" "$TSX_BIN" server.ts
  else
    echo "=== Concluido. Para iniciar o servidor MOBILE_LITE, execute: bash scripts/termux_qwen_vuc_native.sh --serve ==="
  fi
fi
