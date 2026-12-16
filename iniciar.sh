#!/usr/bin/env bash
# ParametrIX Boot & Watchdog Entrypoint (Termux + proot Debian ARM64)
# Script anti-crash e resumivel: nunca usa exit, pkill ou kill para preservar a sessao.

set -u

export PATH="/usr/local/node22/bin:/usr/bin:/usr/local/bin:${PATH:-}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR" || true

BOOT_OK=1

echo "=== [ParametrIX Iniciar] Verificando Node.js >= 22 ==="
NODE_BIN="$(command -v node || true)"
NODE_VER="$(node --version 2>/dev/null || echo 'ausente')"
NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
echo "Node: ${NODE_BIN:-ausente} (${NODE_VER})"

if [ "${NODE_MAJOR:-0}" -lt 22 ]; then
  echo "[FAIL] Node >= 22 obrigatorio em /usr/local/node22/bin ou /usr/bin."
  BOOT_OK=0
fi

if [ "$BOOT_OK" -eq 1 ]; then
  if [ ! -x "$ROOT_DIR/node_modules/.bin/tsx" ] || [ ! -x "$ROOT_DIR/node_modules/.bin/vite" ] || [ ! -x "$ROOT_DIR/node_modules/.bin/tsc" ]; then
    echo "=== [ParametrIX Iniciar] Instalando dependencias com npm ci ==="
    if ! npm ci --no-audit --no-fund; then
      echo "[AVISO] npm ci falhou (lockfile x64 vs ARM64 ou npm 11); executando npm install..."
      if ! npm install --no-audit --no-fund; then
        echo "[AVISO] npm install padrao falhou; tentando com --legacy-peer-deps..."
        if ! npm install --legacy-peer-deps --no-audit --no-fund; then
          echo "[FAIL] Falha ao instalar node_modules."
          BOOT_OK=0
        fi
      fi
    fi
  else
    echo "[PASS] Dependencias ja instaladas em node_modules."
  fi
fi

if [ "$BOOT_OK" -eq 1 ]; then
  echo "=== [ParametrIX Iniciar] Executando onboard ==="
  if ! npm run onboard; then
    echo "[FAIL] Onboard reprovado."
    BOOT_OK=0
  fi
fi

if [ "$BOOT_OK" -eq 1 ]; then
  echo "=== [ParametrIX Iniciar] Validando audit:cad ==="
  if ! npm run audit:cad; then
    echo "[FAIL] audit:cad abaixo de 26/26; servidor bloqueado."
    BOOT_OK=0
  fi
fi

if [ "$BOOT_OK" -eq 1 ]; then
  echo "=== [ParametrIX Iniciar] Validando cobertura 100% ==="
  if ! npm test -- --run --coverage --coverage.thresholds.lines=100 --coverage.thresholds.functions=100 --coverage.thresholds.branches=100 --coverage.thresholds.statements=100; then
    echo "[FAIL] test:coverage abaixo de 100%; servidor bloqueado."
    BOOT_OK=0
  fi
fi

if [ "$BOOT_OK" -eq 1 ]; then
  echo "=== [ParametrIX Iniciar] Gerando prova VUC (SHA-256 + Ed25519) ==="
  npm run vuc:proof || true
  echo "=== [ParametrIX Iniciar] Subindo ParametrIX na porta 3000 ==="
  PORT="${PORT:-3000}" NODE_OPTIONS="--max-old-space-size=384" "$ROOT_DIR/node_modules/.bin/tsx" "$ROOT_DIR/server.ts"
else
  echo "[PARADO] Corriga os passos [FAIL] acima e execute novamente: bash iniciar.sh"
fi
