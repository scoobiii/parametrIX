# ParametrIX Reference Architecture

Status: normative project architecture baseline (proposed; ratification via PR review).
Version: 1.1.0
Scope: ParametrIX, HIX (Harness), VUC and OIX integration boundaries.

## 1. Product boundaries

- **ParametrIX** is the generic engineering platform and human-machine interface (HMI): CAD, CAE, CAM, project data, libraries and engineering workflows across domains. It incorporates HIX as its Harness runtime.
- **HIX (Harness ParametrIX)** is the agent runtime integrated into ParametrIX. HIX = Harness = Harness ParametrIX; these names refer to the same system, not separate or competing runtimes. HIX provides agent execution/session lifecycle, MCP client capability, tool routing, policy enforcement and LLM-provider adapters. Its repository and release lifecycle may be versioned independently, but it is a ParametrIX component, not a separate product competing with ParametrIX.
- **VUC** is an independently versioned verification system. It exposes verification through API/MCP and CLI; its own CI can execute proofs without HIX or ParametrIX.
- **OIX** is the domain-specialized optical/photonics computing ecosystem. It composes specialized photonics tools and may consume generic ParametrIX services and VUC verification.
- **Agent** owns task reasoning and model operation: selecting/configuring the LLM, deciding when to invoke tools and interpreting tool results. HIX supplies runtime capabilities, adapters and policy boundaries; it does not silently replace agent decisions.

## 2. Dependency direction

Allowed integration is through versioned public contracts (MCP, HTTP API, CLI and declared file formats). No product may import another product's private source tree or runtime internals.

- ParametrIX incorporates and invokes HIX through a version-pinned integration contract.
- HIX is the Harness runtime of ParametrIX and an MCP client. It may connect to ParametrIX, VUC, OIX or third-party MCP servers; it is not a second agent runtime and is not a replacement for the ParametrIX platform.
- VUC exposes verification tools, but its proof execution and CI must not depend on HIX or ParametrIX.
- OIX owns photonics-specific domain behavior; it must not move photonics-only assumptions into ParametrIX generic core.
- Agents initiate tool connections and invocations under explicit identity, authorization and policy. MCP discovery is not authorization.

## 3. MCP placement

MCP client capability belongs natively in HIX because HIX is the Harness runtime integrated into ParametrIX. MCP servers belong beside the domain capabilities they expose:
- ParametrIX MCP server: generic engineering operations.
- VUC MCP server: independent verification operations and evidence retrieval.
- OIX MCP server: photonics-specific operations.

A product may also expose HTTP APIs and CLI commands. MCP is an integration protocol, not the domain kernel and not the CI gate.

## 4. Shared execution and evidence contract

Every operation must carry:
- contract name and semantic version;
- request ID and correlation/trace ID;
- authenticated principal, tenant/workspace and declared scopes;
- operation/tool identifier and input schema version;
- start/end timestamps and terminal status: PASS, FAIL or UNVERIFIED;
- result reference, error category and evidence references/hashes when applicable.

Never treat missing evidence, unavailable verifier, timeout, mock, skipped test or unsupported capability as PASS. Fail closed for authorization and mandatory verification. Redact secrets and sensitive payloads from logs. Enforce tenant isolation, bounded execution, cancellation and idempotency where applicable.

## 5. API, MCP and CI responsibilities

- **API/MCP:** on-demand discovery and execution by authorized agents and users. Responses report status and evidence; they do not waive release gates.
- **CLI:** deterministic local/CI entry point for the same domain validation engines.
- **CI:** mandatory independent gates on pull requests and protected branches. It validates each repository's own code and contracts; integration CI validates compatibility across pinned contract versions.
- The API/MCP and CI paths must call the same validation implementation or a versioned executable contract. No duplicate rule implementations and no API-only bypass.

## 6. Quality and coverage policy

100% coverage is a measurable threshold for the explicitly declared critical verification packages, measured separately for lines, statements, functions and branches. CI fails below any threshold. Exclusions must be explicit, justified, reviewed and reported; generated code and unreachable code cannot be silently used to inflate coverage. Coverage does not prove correctness, safety, performance, accessibility or physical validity.

Integration tests must exercise real protocol boundaries and real authorization decisions. Mocks may be used for isolated unit tests but must be labelled and cannot satisfy integration/release gates. Missing external systems yield UNVERIFIED or a failing mandatory gate, never synthetic success.

## 7. Security and governance

Apply least privilege, deny-by-default authorization, per-tool scopes, tenant isolation, secret redaction, audit events, rate/concurrency limits, timeouts, input validation and SSRF protections for any URL-fetching tool. MCP tool discovery never grants invocation rights. Human approval is required for destructive, irreversible, manufacturing, deployment or safety-critical actions according to the product's risk policy.

## 8. Standards alignment (not a conformity claim)

Architecture and lifecycle artifacts should be reviewed against applicable editions of:
- ISO/IEC/IEEE 42010 — architecture description;
- ISO/IEC 25010 — product quality model;
- ISO/IEC/IEEE 12207 and 15288 — software/system life-cycle processes;
- ISO/IEC/IEEE 29148 — requirements engineering;
- ISO/IEC 27001 and 27034 — information/application security;
- WCAG 2.2 — web accessibility requirements where applicable;
- MCP specification and JSON Schema/OpenAPI contracts for interoperability.

This document establishes engineering alignment targets. It does not claim certification, accreditation, regulatory compliance or manufacturer qualification. Applicability, edition, controls and objective evidence must be recorded per project and release.

## 9. Change control

Any boundary change requires an architecture decision record (ADR), contract version impact analysis, migration/deprecation plan, security review and CI evidence. HIX and VUC retain independent repository-level CI; ParametrIX integrates a pinned HIX version and tests compatibility without coupling the VUC proof engine to HIX.


## 10. Domain research and external reference ownership

OIX owns photonics-domain research curation, including the TFLN/LNOI bibliography. ParametrIX consumes that work through public documentation and versioned domain capabilities; it does not treat literature values as a PDK, DRC rule or validation result.

Reference index: [OIX TFLN / LNOI reference catalog](https://github.com/scoobiii/oix/blob/main/docs/research/TFLN-REFERENCE-CATALOG.md). The ParametrIX-specific analytical MZI and future microring scope are documented in [the TFLN engineering review](../research/TFLN_ORGANIC_RESIST_WAVEGUIDES_RING_RESONATORS_REVIEW.md).
