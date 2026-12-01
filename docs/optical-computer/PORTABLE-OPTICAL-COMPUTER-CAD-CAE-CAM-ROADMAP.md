# Portable optical-computing system — CAD / CAE / CAM roadmap

**Status:** research and requirements baseline; not a product design, fabrication package or TOP500 performance claim. OIX owns photonics literature; VUC owns independent verification.

## 1. Product hypothesis and architecture candidates

Develop a handheld/portable heterogeneous computer using photonic integrated circuits as workload-specific compute engines, coupled to electronic control, memory, conversion, power management and software. The optical chip is an accelerator, not automatically a complete general-purpose computer.

Compare TFLN/LNOI for high-speed electro-optic modulation; SiN for low-loss passive routing/resonators; silicon photonics for dense routing/electronic-photonic integration; and hybrid TFLN + SiN/silicon + III-V source/detector options. Do not lock a stack before trade studies.

Candidate primitives: matrix-vector/matrix-matrix multiplication, convolution, optical switching/interferometric networks and specialized ray-box operations. Each needs a workload contract: input/output, precision, dynamic range, calibration, throughput, latency, error tolerance, I/O and energy boundary. Quantum photonics is an optional research branch, not a prerequisite for a classical accelerator.

## 2. CAD work packages

**Photonic integrated circuit:** parameterized waveguides, bends, splitters, couplers, MZI meshes, resonators, crystal orientation, electrodes, RF ports, laser/detector interfaces, coupling structures, keep-outs, alignment marks and test structures.

**Package and electronics:** photonic/electronic dies, interposer, PCB, connectors, RF path lengths, optical coupling datum scheme, power distribution, battery envelope, service access and thermal interfaces.

**Portable enclosure:** dimensions and mass are requirements to be elicited, not guessed. Model ergonomics, connector access, heat spreader, touch-temperature constraints, battery/charging, replaceable modules, assembly tolerances and serviceability.

CAD artifacts retain units, coordinate frames, material IDs, parameter versions and requirement links. SVG is visualization, not a fabrication mask.

## 3. CAE work packages and model fidelity

| Domain | Required analysis | Required evidence |
|---|---|---|
| Optical modes | eigenmode, effective index, confinement, polarization | validated solver, mesh convergence, material dispersion |
| Circuit optics | MZI response, resonator spectrum, crosstalk | analytical screening correlated with full-wave and measurement |
| Full-wave EM | FDTD/FEM bends, couplers, discontinuities | solver/version, mesh convergence, boundary conditions |
| RF/electrode | impedance, S-parameters, microwave loss, velocity matching | calibrated stack and package parasitics |
| Thermal | steady/transient temperature and drift | include laser, drivers, converters, processor and battery losses |
| Mechanical | modal, vibration, shock, expansion and alignment | package materials and load cases |
| Power/system | laser wall-plug, DAC/ADC, drivers, detectors, memory, host, cooling | full system boundary |
| Reliability | tolerance, Monte Carlo, yield sensitivity and aging | sourced distributions or explicitly assumed inputs |

Every simulation records solver/version, material model, boundary conditions, mesh, convergence, units, inputs and output hashes. Synthetic outputs are labelled SIMULATED.

## 4. CAM and manufacturing readiness

CAM remains planning-only until a named PDK/foundry and process revision are supplied. Required data: process stack, layer map, design-rule deck, lithography/resist/mask compatibility, exposure/development windows, etch selectivity/depth/sidewall/roughness limits, cleaning, resist removal, annealing, cladding, dicing, bonding/transfer printing, packaging, alignment tolerances, test coupons and metrology.

Mazzi & Barbosa (2023), DOI 10.1109/OMN/SBFotonIOPC58971, is a research lead for organic-resist TFLN waveguides and rings, but the full IEEE text was not verified. Do not infer recipe, dimensions, yield or loss from its title. No process instruction may be generated from an unverified citation.

Fabrication release requires foundry-approved PDK, DRC-clean layout, applicable LVS/electrical checks, process traveler approved by process owner, risk review, metrology plan and signed release. Until then label outputs CONCEPT_ONLY / REQUIRES_PDK.

## 5. TOP500-oriented benchmark contract

TOP500 is based on measured HPL/LINPACK performance. Optical MAC/s, baud rate, one kernel, theoretical FLOPS or simulation do not establish TOP500-class performance.

Publish HPL version/configuration/problem size/precision; achieved sustained result and correctness residuals; complete system inventory and dataflow; wall power including laser wall-plug, drivers, converters, detectors, memory, host, regulators and cooling; energy/run, latency, throughput, utilization and temperature; dimensions, mass, battery runtime and thermal steady state; reproducible software, calibration, raw traces, uncertainty and independent review.

Benchmark application workloads (inference, convolution, signal processing, ray tracing) separately. A specialized-kernel win is not a general-purpose win.

## 6. Research-to-engineering traceability

| Reference | Engineering use | Work package |
|---|---|---|
| Mazzi & Barbosa 2023, DOI 10.1109/OMN/SBFotonIOPC58971 | process-route research; no unverified recipe transfer | CAM provenance and PDK gate |
| Younesi et al. 2025, DOI 10.1364/OME.540146 | wafer-scale LNOI and loss context | waveguide CAD, CAE loss/tolerance |
| Zhang et al. 2021, DOI 10.3390/mi12030235 | vertical LN/SiN coupling | stack/coupler/package CAD |
| Li et al. 2022, DOI 10.1364/OME.474200 | transfer-printed hybrid assembly | die/interposer CAD and CAM planning |
| Shi et al. 2024, DOI 10.1016/j.optmat.2024.115049 | EBL/annealing variation | process window/yield analysis |
| Zhuang et al. 2023, DOI 10.1002/adma.202208113 | wet-etched TFLN rings | ring geometry and CAE |
| Kim et al. 2024, DOI 10.4218/etrij.2024-0137 | rib geometry/crystal orientation | waveguide CAD/mode solver |
| TFLN tensor core 2024, DOI 10.1038/s41467-024-53261-x | compute-core architecture | accelerator block diagram/I/O |
| TFLN EO computing 2025, DOI 10.1038/s41467-025-62635-8 | electro-optic energy accounting | system power/thermal CAE |
| TFLN convolution 2025, DOI 10.1002/lpor.202401583 | convolution workload/parallelism | workload/benchmark harness |
| TFLN ray tracing 2025, DOI 10.1038/s41467-025-61234-x | specialized spatial kernel | ray-box geometry/application benchmark |
| Heterogeneous integration review 2024, DOI 10.1002/lpor.202400649 | materials/integration options | architecture trade study |
| Micro-transfer printing review 2026, DOI 10.1002/nap2.70042 | hybrid assembly routes | package/CAM process map |

Full literature and funding landscape: [OIX photonic-computing catalog](https://github.com/scoobiii/oix/blob/main/docs/research/TFLN-REFERENCE-CATALOG.md).

## 7. Milestones and acceptance gates

M0 requirements: workload, portability envelope, precision, power and thermal limits approved.  
M1 architecture: compare TFLN, SiN, silicon and hybrid stacks.  
M2 analytical prototype: parameterized MZI/convolution/ray-box models; synthetic evidence labelled.  
M3 physics correlation: eigenmode/full-wave/RF/thermal solvers with convergence.  
M4 package prototype: optical alignment, electronics, thermal and power budgets.  
M5 fabrication readiness: named PDK, DRC, traveler, metrology and foundry review.  
M6 measured prototype: device/system measurements, uncertainty and calibration.  
M7 benchmark claim: reproducible HPL/application results, complete wall-power boundary and independent review.

No milestone is skipped by a paper citation, simulation plot or software unit test.

## 8. Current implementation boundary

The current ParametrIX optical kernel is an analytical MZI screening model. It is not FDTD/FEM, eigenmode, RF, thermal, packaging, PDK/DRC or a physical prototype. CAM remains conceptual. VUC currently validates stated analytical MZI invariants only. These limits remain until separately implemented and evidenced.

Publisher PDFs are not copied unless the exact version's license permits redistribution. Bibliographic metadata is not a substitute for reading and independently validating the full paper.
