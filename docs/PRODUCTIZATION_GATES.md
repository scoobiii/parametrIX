# ParametrIX — Productization Gates

**Status:** engineering plan; no certification claim  
**Baseline:** `main` at 2026-12-15  
**Target niche:** offline verification of catalog mechanical components for Brazilian industry.

This document separates implemented capabilities, required engineering work, and evidence required before product claims.

## 1. Reproducible mirror and quality baseline

The canonical repository is `scoobiii/parametrIX`. Local mirrors must be created from an explicit remote commit, not reconstructed from a ZIP or a working directory with unknown Git ancestry.

Required environment:
- Node.js 24.22.3
- npm 11.19.1
- clean `npm ci` from the committed lockfile

Required gates:
1. `npm run lint`
2. `npm run test:coverage` — V8 thresholds: 100% lines, functions, branches, statements for the configured include set.
3. `npm run test:optical-coverage`
4. `npm run audit:cad`
5. `npm run build`
6. `npm run vuc:proof`
7. `npm run quality:static`
8. `npm run quality:runtime`
9. `npm run test:k6`

A green CI run is evidence for the commit and environment that ran it. It does not establish physical validation, standards conformity, or production certification. Coverage is code coverage, not validation of engineering models.

## 2. Real CAE with CalculiX (ccx)

### Current limitation

The current structural kernel explicitly labels its estimate `preliminary-analytical-estimate` / `heuristic-not-fem`. The external bridge can write a CalculiX input deck and invoke `ccx`, but execution alone is not an integrated CAE result. Existing tests that put a shell script named `ccx` on PATH validate process handling only; they are not solver validation.

The current deck exporter caps the mesh to 600 nodes / 400 triangles and emits S3 shell elements. This is not an acceptable general-purpose mesh policy for gears, forks, or arbitrary library parts. Boundary conditions and loads must be derived from the component's actual interfaces and load case, not fixed to an arbitrary first node.

### Implementation sequence

1. **Mesh contract:** define supported element families, units, coordinate frame, mesh quality checks, connected components, element orientation, and mesh-size limits. Reject unsupported/degenerate meshes; never silently truncate.
2. **Load-case contract:** define physically meaningful supports, contact/interface assumptions, load distribution, load combinations, and material cards for each component family. Record every assumption.
3. **Deck generation:** generate a complete CalculiX deck for the selected mesh and load case. Validate node/element references, section assignments, constraints, material definitions, and solver step before execution.
4. **Isolated execution:** execute the resolved `ccx` binary in a per-run temporary directory with timeout, resource limits, captured version, exit code, and preserved input/output artifacts. Do not delete evidence before artifact collection.
5. **Result ingestion:** parse solver status and the relevant `.dat` / `.frd` results; map displacement and stress fields to the source mesh; reject missing, non-finite, unconverged, or incomplete result sets.
6. **Result provenance:** record SHA-256 of input deck, mesh, material/load-case definition, solver binary/version, result files, and post-processing code. Separate solver output from derived safety-factor calculations.
7. **UI/API integration:** expose explicit states `NOT_CONFIGURED`, `DECK_READY`, `SOLVER_RUNNING`, `SOLVED`, `FAILED`, and `RESULT_INVALID`. Never substitute a heuristic result when the user requested CalculiX.
8. **Catalog rollout:** enable only for library items with supported geometry, material, and validated load-case definitions. Keep heuristic estimates clearly labeled as preliminary where no real solver run exists.

### Acceptance tests

- Unit tests for deck syntax, mesh references, material units, boundary conditions, and invalid input rejection.
- Process tests for missing binary, timeout, non-zero exit, malformed output, and cleanup/evidence retention.
- Integration tests on a pinned CalculiX version using a known benchmark specimen with a published/reference solution and explicit tolerance.
- Regression tests for gear and suspension fork load cases, including mesh refinement/convergence studies.
- A CI job without a real `ccx` installation must report `EXTERNAL_BINARY_MISSING`; it must not claim CAE PASS.

## 3. RockShox BoXXer reference model

The repository currently contains a procedural OBJ generator named `buildRhinoRockShoxForkObj` and a RockShox BoXXer workspace preset. This is a generated reference geometry, not proof of manufacturer-authentic dimensions or a validated production CAD model.

For the requested replacement of the blocky toy-like bicycle/fork visualization:
1. ingest the actual user-supplied RockShox reference image/CAD file or a lawfully sourced dimensioned model;
2. identify the exact BoXXer generation, wheel size, travel, offset, axle standard, crown/stanchion dimensions, brake mount, and damper configuration;
3. model the fork as a multi-part assembly (upper tubes, lower legs, crowns, steerer, axle, brake mounts, seals and damper interfaces);
4. preserve source provenance and distinguish image-derived visual reconstruction from dimensioned engineering geometry;
5. compare critical dimensions against the source drawing/model and attach a deviation report.

A photograph can guide visual reconstruction but cannot establish hidden geometry, tolerances, material grade, or certification. Do not label reconstructed geometry as OEM or ISO-conforming without dimensional source evidence.

## 4. Automatic ISO / ABNT gear verifier

Create a versioned, machine-readable ruleset for the selected gear family. The current code references ISO 53, ISO 21771, ISO 54 and ISO 2768; these references do not yet constitute a complete automated conformity checker.

Each rule must include:
- exact standard designation, edition/year, corrigenda and applicable national adoption (ABNT NBR ISO where applicable);
- clause/table identifier and source provenance;
- applicability conditions and required input fields;
- deterministic formula, units, rounding policy, acceptance limits and uncertainty treatment;
- test vectors and independently reviewed expected results;
- result state: `PASS`, `FAIL`, `NOT_APPLICABLE`, or `NOT_CHECKED`.

For spur gears, assess the applicable geometry/profile, module, tooth count, pressure angle, center distance, backlash, quality/tolerance class, material, load capacity, root bending and contact stress requirements. Do not hard-code a numeric limit without the controlling standard edition and clause.

The signed report must contain input/model/deck/result hashes, ruleset version, standard editions, measured values, margins, failed and unchecked clauses, tool versions, timestamp, signer identity/key ID, signature algorithm and signature. Signature verification must be independently testable. A signature proves report integrity and signer possession of a key; it does not prove the engineering assumptions or test data are correct.

## 5. Statistical model benchmark

Use the existing benchmark workstream `bench/agent-runtime-comparison` and preserve its reproducibility conventions. Compare six arms:

| Model family | Without ParametrIX | With ParametrIX |
|---|---:|---:|
| Astra | N repetitions | N repetitions |
| Claude | N repetitions | N repetitions |
| Qwen 0.5B local | N repetitions | N repetitions |

Protocol:
- freeze the exact prompt, system instructions, model/version, decoding settings, tool availability, input CAD and standards ruleset;
- use paired repetitions and randomized arm order; separate cold-start and warm-start measurements;
- start with N=10 pilot repetitions, then calculate the sample size needed for the desired confidence/power before making a superiority claim;
- score **normative conformity**, not visual resemblance: clause-level pass/fail, severity-weighted violations, missing evidence, invalid assumptions, and false claims;
- use blinded independent adjudication for ambiguous outputs;
- report per-arm distributions, paired differences, confidence intervals, effect sizes, failure rates, latency p50/p95, peak RSS, CPU time, token usage and cost;
- preserve raw prompts/responses, structured scorecards, stdout/stderr, model/runtime versions, hardware inventory and SHA-256 hashes;
- publish all runs, including failures and timeouts. Do not cherry-pick the best geometry or prompt.

The primary outcome is the difference in standards-conformity score between paired with/without-ParametrIX runs. The benchmark must be capable of falsifying the claim that ParametrIX improves conformity.

## 6. Product positioning

Initial niche: **offline verification of catalog mechanical components for Brazilian industry**.

Initial supported families should be deliberately narrow:
1. spur gears with a complete, reviewed standards ruleset;
2. one suspension fork family (RockShox BoXXer) with dimensioned reference evidence and validated load cases.

Product claims must distinguish:
- CAD geometry generated/imported;
- analytical estimate;
- CalculiX run completed;
- numerical result independently benchmarked;
- standards clauses automatically checked;
- physical test completed;
- certification issued by an authorized body.

Do not position as a general-purpose CAD replacement or publish an app-store launch claim until the two component families pass the evidence gates above.

## 7. Release gate

A component is not eligible for a conformity/release claim unless:
- geometry and units are traceable;
- material and load-case assumptions are reviewed;
- real solver execution and convergence evidence exist where CAE is claimed;
- all applicable normative clauses are checked or explicitly marked NOT_CHECKED;
- independent benchmark specimens pass within declared tolerances;
- report signature verifies and all input/output hashes resolve;
- physical tests/certification required by the applicable standard are completed by competent parties.

Any missing item blocks the conformity claim. A 100% software coverage result does not waive any of these gates.
