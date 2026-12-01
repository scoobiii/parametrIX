# Complete Optical Computer Ecosystem — System Boundary

**Status:** normative architecture scope; not a claim of completed implementation.  
**Policy:** ZERO MOCK / ZERO FAKE / FAIL-CLOSED.  
**Owner:** ParametrIX — product architecture and CAD/CAE/CAM integration.

## 1. Product definition

The target is a **portable heterogeneous computer with a photonic compute subsystem**, including the complete host computer, an independently specified optical chip, all required optical/electrical interfaces, external accessories, service equipment and lifecycle infrastructure.

The optical chip is a first-class physical component with its own design package, device inventory, interface-control document, material/process assumptions, test plan and evidence. It must not exist only as a conceptual block inside a host diagram.

The product is not just a board, PIC, MZI or accelerator. The system boundary includes what is required to power, connect, operate, calibrate, service, manufacture and retire it.

## 2. System decomposition

### 2.1 Portable computer
- Host CPU/SoC, boot chain, RAM, persistent storage and memory controllers.
- Photonic subsystem host interface, DMA/data movement and synchronization.
- PMICs, battery pack, BMS, charging and protection.
- Thermal spreaders, heat pipes/fans or other justified cooling.
- Mainboard, high-speed interconnect, connectors, enclosure, shielding and HMI.
- Wired/wireless networking, display and peripheral interfaces.
- Firmware, bootloader, OS, drivers, compiler, runtime, SDK and diagnostics.

### 2.2 Isolated photonic chip / PIC
- Optical input/output facets or grating couplers and alignment datums.
- Optical source interface; on-chip source only if supported by selected process.
- Waveguides, bends, crossings, splitters, combiners, directional couplers and mode converters.
- Modulators, resonators, filters, interferometers and optical delay elements as required.
- Photodetectors, monitor taps and optical power monitors where supported.
- Electrical pads, RF launches, bias/control nets, detector outputs and thermal sensors.
- PIC die, substrate, passivation, package, fiber attach and thermal/mechanical interfaces.
- Test structures, alignment marks, process-control monitors and characterization access.

### 2.3 Optical logic and compute functions
The design inventory shall enumerate every required operation and implementation status. Assess AND, OR, NOT, NAND, NOR, XOR, XNOR, arithmetic primitives, multiply-accumulate, switching/routing, fan-out, synchronization and signal regeneration where applicable.

A Boolean truth table or diagram is not a physical gate implementation. For each proposed gate record:
- physical mechanism and device topology;
- input/output encoding (amplitude, phase, wavelength, polarization, time or other);
- wavelength, bandwidth and optical power assumptions;
- insertion loss, extinction/contrast, crosstalk, footprint, latency and energy;
- cascadability, fan-out, restoration/noise margin and tolerances;
- required laser, modulator, detector, driver and control circuitry;
- evidence class and validation method.

If a function is not physically realizable in the selected platform with verified cascadability and acceptable budgets, mark it NOT_IMPLEMENTED or RESEARCH_REQUIRED. Do not infer a universal optical logic family.

### 2.4 External ecosystem and accessories
- Chargers, AC/DC adapters, USB-C PD or selected charging interface, cables and power supplies.
- Battery packs, replaceable battery modules if designed, BMS service tools and transport accessories.
- Docks, expansion modules, displays, keyboards, pointing devices and audio interfaces.
- Network adapters, optical/electrical transceivers, external storage and debug/programming interfaces.
- External laser/source modules where required; optical amplifiers only if justified.
- Fiber assemblies, patch cords, connectors, adapters, attenuators, splitters and cleaning/inspection tools.
- Optical alignment fixtures, calibration standards, power meters, spectrum analyzers, probes and test fixtures.
- Thermal fixtures, environmental chambers, EMC/ESD equipment and metrology.
- Manufacturing fixtures, packaging, spare parts, repair tools, service manuals and recycling streams.

Accessories are separate configuration items with interfaces, ratings, compatibility, safety, suppliers and verification records. Their inclusion in the architecture does not imply selection or procurement.

## 3. Interface-control documents

Every component boundary requires a versioned ICD covering mechanical envelope/datums/tolerances; electrical voltage/current/connector/pinout/signal integrity/protection; optical wavelength/fiber/connector/polarization/power/loss budget; RF bandwidth/impedance/grounding; thermal interface and operating limits; protocol/timing/firmware/API/error behavior; serviceability and test access.

Unknown fields remain TBD with owner and closure gate. They must not be silently guessed.

## 4. CAD / CAE / CAM work products

| Domain | Controlled artifacts |
|---|---|
| Mechanical CAD | enclosure, PCB/package envelopes, mounting, cooling, dock and accessory assemblies |
| PIC CAD | layer-aware layout source, cells, routing, couplers, test structures, die/package outline |
| Electrical CAD | schematics, PCB, pin maps, stack-up and signal/power constraints |
| Optical CAE | mode/eigenmode, propagation, coupling, scattering, dispersion and circuit analyses as applicable |
| Electrical/RF CAE | driver, modulator, detector/TIA, SI/PI, transient and impedance analyses |
| Thermal/mechanical CAE | thermal, stress, expansion, vibration and environmental analyses |
| System CAE | power, throughput, latency, bandwidth, reliability and workload models |
| CAM | process-specific mask/wafer/package/PCB/assembly plans, travelers, inspection and metrology |

A CAD export, analytical model, CI smoke test or plot is not a fabrication release. CAM remains BLOCKED until the exact PDK/process revision, layer map, DRC/LVS as applicable, materials, tolerances, traveler, metrology plan and process-owner approval exist.

## 5. Lifecycle boundary

Include requirements, sourcing, fabrication, assembly, firmware provisioning, calibration, charging, operation, updates, diagnostics, maintenance, repair, refurbishment, secure data removal and recycling/disposal.

## 6. Mandatory status vocabulary

- NOT_IMPLEMENTED: no implementation exists.
- RESEARCH_REQUIRED: feasibility or architecture unresolved.
- SPECIFIED: requirements/interfaces defined; implementation may not exist.
- DESIGNED: controlled CAD/source artifacts exist.
- SIMULATED: named model ran with assumptions and tool/version.
- MEASURED: physical measurement exists with instrument/calibration/sample metadata.
- VERIFIED: acceptance criteria passed against identified evidence.
- QUALIFIED: qualification scope and authority recorded.
- RELEASED: approved configuration and release authority recorded.
- BLOCKED: prerequisite prevents progression.

No placeholder, mock, synthetic fixture or unrun workflow may count as implemented or verified. Synthetic data must be labelled SYNTHETIC_TEST_FIXTURE.

## 7. Acceptance invariants

1. Host, isolated PIC, every optical device/gate, accessory and lifecycle support item has a unique configuration ID.
2. Each item has an owner, maturity state, requirements, interfaces, source artifacts and verification plan.
3. No PASS without recorded execution and evidence reference.
4. Simulation and measurement are separate evidence classes.
5. SHA-256 proves artifact integrity, not physical truth, calibration, identity or process approval.
6. TOP500-class claims require reproducible HPL/LINPACK and full-system wall-power measurement; paper benchmarks or optical operation counts are not substitutes.
7. Manufacturing authorization requires foundry/process-owner sign-off.

## 8. Ownership boundaries

- ParametrIX: product/system architecture, CAD/CAE/CAM orchestration, host/accessory integration and engineering HMI.
- OIX: photonics domain knowledge, device/gate taxonomy, optical research and bibliography.
- HIX: runtime, agent/session lifecycle, tool routing, device adapters and orchestration contracts.
- VUC: independent verification, evidence schema, cryptographic binding and fail-closed gates.

This document defines scope and governance. It does not assert that any listed hardware, accessory, optical gate, manufacturing process or performance target has been built or validated.
