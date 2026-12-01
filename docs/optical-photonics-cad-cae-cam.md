# Parametric photonics CAD / CAE / CAM validation

## Scope

The optical-photonics kernel introduces a deterministic, parameterized Mach–Zehnder electro-optic switch model for early architecture screening across TFLN, SiN, and SOI platform labels.

It generates:
- a dimensioned SVG top-view MZI layout (CAD visualization);
- a sampled bar/cross-port transfer curve (analytical CAE visualization);
- a platform-dependent CAM process planning sequence;
- a VUC physics report with SHA-256 provenance.

## Analytical model

For the ideal balanced MZI:
- phase shift: `φ = π · V / Vπ`;
- normalized bar/cross port powers: `cos²(φ/2)` and `sin²(φ/2)`;
- insertion loss transmission: `T = 10^(-IL[dB]/10)`;
- output power: `Pout = T · (Pbar + Pcross)`;
- loss balance: `Plost = 1 - Pout`.

VUC checks valid input ranges, nonnegative port powers, output power bounds, and power/loss balance. Its hash is a deterministic integrity fingerprint, not a digital signature. The existing ParametrIX CI VUC certificate remains the Ed25519-signed artifact.

## Strict engineering boundary

This is not a full-wave optical solver. It does not calculate effective index, modal confinement, bend radiation, scattering, electrode overlap, RF velocity matching, thermal drift, quantum state fidelity, or fabrication yield. Those require a validated photonics PDK and independent electromagnetic/thermal solvers plus mesh/convergence studies.

CAM steps are planning placeholders, not foundry recipes. All CAM stages remain `requires_pdk` until the target process design kit, design rules, layer map, and foundry constraints are configured.

## Coverage and proof gates

- The optical kernel is included in the repository's global 100% V8 coverage gate.
- An isolated optical-kernel test command enforces 100% lines, functions, branches, and statements.
- CI installs and runs Bend 2, HVM2, Lean 4, and Z3 smoke/proof checks.
- The current Bend law is a compiler/proof-pipeline smoke fixture only. Its present proposition is a reflexive Nat equality; it is **not** a formal proof of the MZI power-conservation equation. The analytical CAE checks and tests remain the evidence for the implemented screening model. A nontrivial formal optical theorem is still pending.
- VUC generates the signed CI evidence certificate after the main build and test gates.
- No 100% coverage or physical validation claim is made until GitHub Actions produces a successful run and artifacts.
