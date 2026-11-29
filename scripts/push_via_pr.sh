#!/usr/bin/env bash
set -euo pipefail

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "ERRO: Nenhum repositorio .git encontrado aqui. Execute no clone local com git configurado."
else
  REPO_ROOT="$(git rev-parse --show-toplevel)"
  cd "$REPO_ROOT"

  bash scripts/install_pr_only_hooks.sh

  CURRENT_BRANCH="$(git branch --show-current)"
  TARGET_BRANCH="${1:-$CURRENT_BRANCH}"

  if [ -z "$TARGET_BRANCH" ] || [ "$TARGET_BRANCH" = "main" ] || [ "$TARGET_BRANCH" = "master" ]; then
    STAMP="$(date -u +%Y%m%d-%H%M%S)"
    TARGET_BRANCH="pr/parametrix-$STAMP"
    echo "INFO: Branch atual e '$CURRENT_BRANCH'. Criando branch de PR '$TARGET_BRANCH'..."
    git checkout -b "$TARGET_BRANCH"
  elif [ "$TARGET_BRANCH" != "$CURRENT_BRANCH" ]; then
    git checkout -b "$TARGET_BRANCH" 2>/dev/null || git checkout "$TARGET_BRANCH"
  fi

  if [ -n "$(git status --porcelain)" ]; then
    echo "INFO: Alteracoes pendentes detectadas. Verifique git status antes de commitar na branch '$TARGET_BRANCH'."
  fi

  echo "INFO: Executando validacao antes do push para '$TARGET_BRANCH'..."
  npm run lint
  npm run audit:cad
  npm run build
  npm run vuc:proof

  echo "INFO: Enviando branch '$TARGET_BRANCH' para origin (sem push direto na main)..."
  git push -u origin "$TARGET_BRANCH"

  if command -v gh >/dev/null 2>&1; then
    gh pr create --base main --head "$TARGET_BRANCH" --fill || echo "INFO: PR ja existente ou revise no GitHub."
  else
    echo "INFO: Instale/autentique gh CLI ou abra o PR em:"
    echo "https://github.com/scoobiii/parametrIX/compare/main...${TARGET_BRANCH}?expand=1"
  fi
fi
