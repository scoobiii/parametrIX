# Architecture CI Gates

The architecture contract workflow is a mandatory compatibility gate, not a replacement for the repository's functional CI.

| Gate | Required evidence | Failure policy |
|---|---|---|
| Architecture manifest | Parsed JSON and invariant checks | FAIL |
| Architecture baseline | Non-empty normative document | FAIL |
| Type and unit tests | Actual test reports | FAIL on test failure |
| Critical-code coverage | Lines/statements/functions/branches each >= 100% for declared critical packages | FAIL below threshold |
| MCP/API contract | Schema validation and protocol integration tests | FAIL for incompatible or unauthorized behavior |
| VUC verification | Verifier output, version, input/output hashes and proof references | FAIL or UNVERIFIED; never synthetic PASS |
| Security | Authentication, authorization, tenant isolation, secret redaction, limits and audit tests | FAIL |
| Accessibility | Automated WCAG-oriented scan plus documented manual review | FAIL on defined automated gate; manual review remains required |
| Cross-project compatibility | Pinned Harness/VUC/OIX contract versions and compatibility results | FAIL on unsupported contract |

## Interpretation of 100%

- 100% is enforced only for explicitly scoped critical packages and must be measured by the coverage tool.
- The architecture manifest's invariant count is not code coverage.
- k6 measures performance/load behavior, not source-code coverage.
- Passing an architecture contract does not certify the system, prove physical correctness or establish compliance with an ISO standard.
- Any skipped, mocked, unavailable or unexecuted mandatory gate is reported as UNVERIFIED and blocks release.

## Integration test matrix

1. Harness MCP client discovers and invokes a ParametrIX engineering tool using a pinned schema.
2. Harness invokes VUC verification; VUC also runs its CLI/proof suite without Harness.
3. OIX invokes generic ParametrIX capabilities and photonics-specific OIX capabilities without introducing photonics dependencies into the ParametrIX core.
4. Agent/model adapter can be changed without changing ParametrIX HMI contracts.
5. Unauthorized calls are denied; discovery alone grants no execution permission.
6. API/MCP and CI produce equivalent validation status for the same versioned validation engine and input fixture.


## Research citation versus verification evidence

A DOI, paper PDF, literature benchmark or bibliographic record is not an execution artifact and cannot satisfy a VUC gate. Photonics literature is curated by OIX; ParametrIX records which paper motivates a design choice; VUC verifies only the supplied, versioned data and evidence. Measurements, simulations and analytical estimates must remain distinct in reports.
