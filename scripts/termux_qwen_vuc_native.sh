#!/usr/bin/env bash
# ParametrIX Native Qwen 0.5B + VUC Proof Runner (Termux + proot Debian ARM64)
# Script anti-crash e resumavel: nunca usa exit/pkill/kill para preservar a sessao.

set -u

export PATH="/usr/local/node22/bin:/usr/bin:/usr/local/bin:${PATH:-}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR" || true

echo "=== [ParametrIX Nativo] Validando runtime Node >= 22 + Rolldown ==="
node_bin="$(command -v node || true)"
node_ver="$(node --version 2>/dev/null || echo 'ausente')"
echo "Node ativo: ${node_bin} (${node_ver})"

if [ -f "scripts/onboard_anticagada.sh" ]; then
  bash scripts/onboard_anticagada.sh || echo "[AVISO] Onboard retornou alertas; prosseguindo de modo resumavel."
fi

TSX_BIN="./node_modules/.bin/tsx"
if [ ! -x "$TSX_BIN" ]; then
  echo "[ERRO] tsx local ausente em $TSX_BIN. Execute: npm ci --legacy-peer-deps"
else
  echo "=== [ParametrIX Nativo] Sonda Qwen 0.5B + Playbook KV Q8_0 ==="
  "$TSX_BIN" -e "import { inspectLocalQwenDiagnostics } from './src/server/localQwenRunner.ts'; const r = inspectLocalQwenDiagnostics(); console.log(JSON.stringify({ readiness: r.readiness, hostPlatform: r.hostPlatform, nodeVersion: r.nodeVersion, nodeValid: r.nodeValid, cpuCores: r.cpuCores, freeRamGb: r.freeRamGb, statusSummary: r.statusSummary, commandPreview: r.optimizationPlaybook.commandPreview, vucId: r.vucCertificate.vuc_id }, null, 2));" || true

  echo "=== [ParametrIX Nativo] Emitindo prova formal SHA-256 + Ed25519 VUC ==="
  "$TSX_BIN" scripts/generate_vuc_proof.ts || true

  if [ "${1:-}" = "--serve" ]; then
    echo "=== [ParametrIX Nativo] Subindo ParametrIX na porta 3000 (HEAP 384MB MOBILE_LITE) ==="
    NODE_OPTIONS="--max-old-space-size=384" "$TSX_BIN" server.ts
  else
    echo "=== Concluido. Para iniciar o servidor MOBILE_LITE, execute: bash scripts/termux_qwen_vuc_native.sh --serve ==="
  fi
fi
