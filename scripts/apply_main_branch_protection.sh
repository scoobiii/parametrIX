#!/usr/bin/env bash
set -euo pipefail

REPO="${GITHUB_REPOSITORY:-scoobiii/parametrIX}"
command -v gh >/dev/null 2>&1 || { echo "FAIL: GitHub CLI (gh) nao encontrado." >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "FAIL: autentique com gh auth login." >&2; exit 1; }

RULESET_ID="$(gh api "/repos/${REPO}/rulesets" --jq '.[] | select(.name == "protect-main") | .id' | head -n 1)"
PAYLOAD="$(cat <<'JSON'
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
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": false,
        "require_last_push_approval": true,
        "required_review_thread_resolution": true
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "ci-gate" },
          { "context": "MCP / REST / WebSocket k6 Contract" },
          { "context": "Bend + HVM2 + Lean4 + Z3 optical proof toolchain" },
          { "context": "dependency-audit" },
          { "context": "codeql-analysis" },
          { "context": "architecture-contract" },
          { "context": "static-quality" }
        ]
      }
    },
    {
      "type": "copilot_code_review",
      "parameters": {
        "review_on_push": true,
        "review_draft_pull_requests": true
      }
    }
  ]
}
JSON
)"

if [[ -n "${RULESET_ID}" ]]; then
  gh api --method PUT "/repos/${REPO}/rulesets/${RULESET_ID}" --input - <<<"${PAYLOAD}" >/dev/null
else
  gh api --method POST "/repos/${REPO}/rulesets" --input - <<<"${PAYLOAD}" >/dev/null
fi

echo "PASS: protect-main atualizado em ${REPO}; checks CI + k6 + segurança + qualidade exigidos."
