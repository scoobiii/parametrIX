#!/usr/bin/env bash
# ParametrIX onboarding: autodetecta o perfil e diagnostica sem instalar ou alterar o sistema.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v node >/dev/null 2>&1; then
  echo "BLOCKED: Node.js não encontrado. Instale o runtime conforme a documentação oficial."
  exit 1
fi

exec node scripts/diagnose-environment.mjs --human "$@"
