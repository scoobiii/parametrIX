# BENCH-001 — Parametric spur gear

Generate a real parametric CAD solid for a straight spur gear using the declared CAD kernel and toolchain.

## Fixed nominal inputs

- Module: 2 mm
- Tooth count: 24
- Pressure angle: 20 degrees
- Face width: 20 mm
- Bore diameter: 8 mm
- Tooth system: involute
- Addendum coefficient: 1.0
- Dedendum coefficient: 1.25
- Units: millimetres

## Required derived dimensions

- Pitch diameter: m * z = 48 mm
- Outside diameter: m * (z + 2) = 52 mm
- Base diameter: pitch diameter * cos(20 degrees)
- Reference root diameter under the declared basic rack assumption: pitch diameter - 2 * 1.25 * m = 43 mm

The adapter must state its tooth-root construction and any profile-shift/backlash assumptions. The nominal root diameter above is a reference dimension, not a substitute for a standards-compliant detailed root fillet design.

## Required deliverables

1. Editable source with named parameters.
2. Native CAD document, if supported by the selected kernel.
3. STEP solid export.
4. STL mesh export.
5. Machine-readable validation report with units and tolerances.
6. Reopen/import checks for STEP and STL.
7. Logs identifying failures and missing requirements.

## Acceptance

- At least one valid solid in the selected CAD kernel.
- Bore and major dimensions within a declared tolerance.
- Tooth count exactly 24.
- Parameter edits regenerate the geometry rather than merely changing metadata.
- STEP round-trip retains the solid and dimensions within tolerance.
- STL is non-empty and passes mesh integrity checks.
- All output files are hashed and linked from the run manifest.

A rendered image, textual assertion, or successful process exit is not geometric proof. Do not claim ISO 6336 compliance from this benchmark; this is a geometry/runtime benchmark, not a complete gear strength or manufacturing certification.
