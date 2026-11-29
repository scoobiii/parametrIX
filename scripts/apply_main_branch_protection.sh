#!/usr/bin/env bash
set -euo pipefail

REPO="${GITHUB_REPOSITORY:-scoobiii/parametrIX}"

if ! command -v gh >/dev/null 2>&1; then
  echo "INFO: gh CLI nao encontrado. Configure manualmente em Settings -> Rules -> Rulesets (docs/governance/MAIN_BRANCH_PROTECTION.md)."
elif ! gh auth status >/dev/null 2>&1; then
  echo "INFO: Autentique antes com: gh auth login"
else
  echo "INFO: Aplicando ruleset protect-main (Push soh via PR + ci-gate obrigatorio) em $REPO..."
  gh api \
    --method POST \
    -H "Accept: application/vnd.github+json" \
    "/repos/${REPO}/rulesets" \
    --input - <<'JSON'
{
  "name": "protect-main",
  "target": "branch",
  "enforcement": "active",
  "conditions": {
    "ref_name": {
      "include": ["refs/heads/main"],
      "exclude": []
    }
  },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "required_linear_history" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "ci-gate" }
        ]
      }
    }
  ]
}
JSON
  echo "PASS: Ruleset protect-main aplicado em ${REPO}."
fi
