# ParametrIX library — industrial gas turbine reference

**Example ID:** `GT-NG-INDUSTRIAL-001`<br>
**Status:** `UNVERIFIED / RESEARCH REFERENCE`<br>
**Purpose:** reusable digital-engineering example, not a production turbine design.

## Included component tree

1. Inlet and axial compressor
2. Natural-gas combustor (interface and thermal envelope only)
3. Turbine stages and rotor
4. Bearings, shaft and casing
5. Exhaust / optional heat-recovery interface
6. Generator and instrumentation boundary

The example intentionally contains no manufacturing-ready hot-section blade,
combustor, fuel-train, pressure-vessel or rotor dimensions. Those require
qualified design authority, material data, validated solvers and physical tests.

## Toolchain adapters

| Task | Reference implementation |
|---|---|
| Blade/flow-path research | NASA pyturbo-aero |
| Meanline/radial equilibrium | NASA turbo-design |
| Cycle model | OpenMDAO pyCycle |
| CAD kernel | Open CASCADE / FreeCAD / CadQuery |
| Mesh | Gmsh / meshio |
| CFD | SU2 / OpenFOAM |
| Evidence | VUC GT-1 contract |
| Orchestration | HIX workflow |

## Library files

- `example.json`: machine-readable example manifest.
- `evidence-template.json`: evidence envelope for each analysis.
- `sources.json`: upstream source registry and limitations.

All example results are synthetic or absent until independently reproduced.
The UI must display UNVERIFIED for every absent experiment or unvalidated solver.
