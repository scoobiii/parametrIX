#!/usr/bin/env bash
set -euo pipefail

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "INFO: Diretorio atual nao possui .git. Execute este script no clone local (ex.: Termux/proot)."
else
  REPO_ROOT="$(git rev-parse --show-toplevel)"
  mkdir -p "$REPO_ROOT/.githooks"
  cat <<'HOOK' > "$REPO_ROOT/.githooks/pre-push"
#!/usr/bin/env sh
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
exec node "$REPO_ROOT/scripts/git_pr_only_guard.mjs" "$@"
HOOK
  chmod +x "$REPO_ROOT/.githooks/pre-push" "$REPO_ROOT/scripts/"*.sh "$REPO_ROOT/scripts/git_pr_only_guard.mjs"
  git -C "$REPO_ROOT" config core.hooksPath .githooks
  git -C "$REPO_ROOT" config push.default current
  echo "PASS: Hook .githooks/pre-push ativado. Pushes diretos em main/master estao bloqueados localmente."
fi
