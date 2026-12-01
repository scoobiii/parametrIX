# Arquitetura integrada — computador óptico portátil (CAD / CAE / CAM)

**Rev. 0.1 — 2026-12-01 | Estado: CONCEITUAL / PROPOSTA DE ARQUITETURA**
Documento de arquitetura lógica e física de referência. Não é layout de fabricação, PDK, netlist, dimensionamento térmico validado ou prova de desempenho TOP500.

**Ownership:** ParametrIX = arquitetura e CAD/CAE/CAM; OIX = pesquisa e claims científicos; VUC = verificação independente; HIX = orquestração.

## 1. Princípio arquitetural e decisões

O produto inicial é um **computador portátil heterogêneo com acelerador fotônico**. PICs (photonic integrated circuits) executam kernels ópticos especializados; CPU/SoC/FPGA, memória, DAC/ADC, drivers, detectores e software sustentam controle, precisão, armazenamento e compatibilidade geral. Não presumimos que um PIC substitua CPU, RAM, armazenamento ou sistema operacional.

| ADR | Decisão proposta | Evidência que a orienta | Estado |
|---|---|---|---|
| ADR-001 | Separar computação óptica, controle eletrônico e movimentação de dados | tensor core TFLN 2024; conversão EO 2025 | PROPOSTA |
| ADR-002 | Avaliar TFLN/LNOI para funções EO ativas | tensor core 2024; EO computing 2025; Mazzi & Barbosa 2023 | PROPOSTA; precisa trade study |
| ADR-003 | Avaliar SiN para roteamento passivo e integração híbrida LN/SiN | Zhang 2021; Li 2022; revisão heterogênea 2024 | PROPOSTA |
| ADR-004 | Manter fonte laser, detectores e integração monolítica em aberto | dependem de comprimento de onda, potência, eficiência, foundry e package | OPEN |
| ADR-005 | Começar com MVM/convolução; ray tracing em ramo especializado separado | tensor core 2024; convolution 2025; ray tracing 2025 | PROPOSTA |
| ADR-006 | Bloquear CAM até existir PDK, layer map, DRC e aprovação do processo | evidência de processo não é transferível automaticamente entre foundries | BLOCKED |
| ADR-007 | Comparar com TOP500 somente por HPL/LINPACK medido | artigos de aceleradores não equivalem a HPL | OBRIGATÓRIO |

### 1.1 Contexto do sistema — Mermaid

\`\`\`mermaid
flowchart TB
  USER["Usuário / aplicações"] --> OS["OS + runtime"]
  OS --> SDK["SDK / compilador de workloads"]
  SDK --> SCHED["Scheduler CPU x acelerador óptico"]
  SCHED --> HOST["CPU / SoC / FPGA"]
  SCHED --> PIC["Computação fotônica"]
  HOST <--> MEM["Memória + DMA + armazenamento"]
  HOST <--> IO["USB / rede / display"]
  HOST --> EO["DAC + drivers RF + conversão E/O"]
  LASER["Fonte óptica + monitor de potência"] --> PIC
  EO --> PIC
  PIC --> OE["Detectores + TIA + ADC / O-E"]
  OE --> HOST
  POWER["Bateria + PMIC + reguladores"] --> HOST
  POWER --> EO
  POWER --> LASER
  POWER --> PIC
  THERM["Sensores + dissipação térmica"] --- HOST
  THERM --- EO
  THERM --- LASER
  THERM --- PIC
  PACKAGE["Package + interposer + PCB"] --- PIC
  PACKAGE --- EO
  PACKAGE --- OE
  VUC["VUC: evidências e verificação"] -.-> SDK
  OIX["OIX: literatura e claims"] -.-> SDK
  HIX["HIX: agentes e sessões"] -.-> SDK
\`\`\`

## 2. Componentes e interfaces

| ID | Componente | Responsabilidade | Interfaces |
|---|---|---|---|
| C01 | Host compute/control | boot, OS, scheduling, controle, fallback, telemetria | PCIe/AXI/NoC, SPI, I2C, GPIO |
| C02 | Memory/data movement | buffers, pesos, DMA, cache, armazenamento | DDR/LPDDR, DMA, PCIe/AXI |
| C03 | Optical source | laser, estabilização, monitoramento e distribuição óptica | fibra/waveguide, monitor PD, control bus |
| C04 | Active photonic PIC | moduladores EO, MZI mesh, MVM/convolução | RF electrodes, optical I/O, sensores |
| C05 | Passive PIC | waveguides, bends, splitters, couplers, rings | optical ports, alinhamento |
| C06 | E/O + RF drive | DAC, drivers, bias, matching e RF | digital bus, RF diferencial, eletrodos |
| C07 | O/E + readout | fotodetectores, TIA, ADC e calibração | óptico, analógico, digital |
| C08 | Package/interconnect | die attach, interposer, PCB, acoplamento óptico/RF | óptico, RF, potência, mecânico |
| C09 | Power/thermal | bateria, PMIC, rails, dissipação, sensores | DC, telemetry, interfaces térmicas |
| C10 | Enclosure/HMI | estrutura portátil, conectores, display, serviço | mecânico, USB/rede, térmico |
| C11 | Software/runtime | compiler, workload graph, drivers, scheduler, calibration | APIs, firmware, telemetry |
| C12 | VUC verifier | invariantes, provenance, evidências CAE/CAM e benchmark | bundles, hashes, atestações |
| C13 | OIX research | papers, claims, limites e decisões rastreáveis | DOI, BibTeX, claim records |
| C14 | HIX orchestration | sessões, papéis, tool routing e revisão humana | contratos versionados |

### 2.1 Contratos entre componentes

| Interface | Origem → destino | Dados/contrato | Teste |
|---|---|---|---|
| IF-01 | CPU → DAC/RF | encoding, shape, precisão, sample rate, timing | loopback e timing |
| IF-02 | RF driver → PIC | amplitude, impedância, banda, bias, retorno RF | S-parameters e transferência |
| IF-03 | laser → PIC | wavelength, linewidth, potência, polarização, estabilidade | espectro e power meter |
| IF-04 | PIC → detector | faixa óptica, comprimento de onda, responsividade, saturação | sweep calibrado |
| IF-05 | ADC → CPU | ganho, banda, ENOB, sampling, noise, clipping flags | caracterização ADC |
| IF-06 | CPU ↔ memória | bandwidth, latency, capacity, coherency | benchmark memória/DMA |
| IF-07 | package ↔ PIC | alinhamento, insertion loss, CTE, stress | tolerância + metrologia |
| IF-08 | power → loads | tensão/corrente, ripple, transient, telemetry | power analyzer |
| IF-09 | thermal → hot spots | posição de sensores, resistência térmica, limites | regime transiente/estável |
| IF-10 | runtime ↔ accelerator | workload schema, data layout, precisão, erro permitido | comparação com referência |

## 3. UML de cada componente — Mermaid class diagrams

Os diagramas são UML lógico (classes, composição e dependências), não pinout nem layout físico. Interfaces numéricas dependem de requisitos e datasheets selecionados.

### C01 — Host compute/control

\`\`\`mermaid
classDiagram
 class HostController {
  +boot()
  +schedule(workload)
  +configureOpticalEngine(config)
  +calibrate()
  +readTelemetry()
  +fallbackToCPU()
 }
 class RuntimeScheduler {
  +classify(workload)
  +dispatch()
  +checkCapability()
 }
 class DeviceDriver {
  +configureDMA()
  +writeRegisters()
  +readStatus()
 }
 class SafetySupervisor {
  +checkInterlocks()
  +limitPower()
  +enterSafeState()
 }
 HostController *-- RuntimeScheduler
 HostController *-- DeviceDriver
 HostController *-- SafetySupervisor
 DeviceDriver --> PhotonicAccelerator : control/status
 SafetySupervisor --> PowerThermalManager : interlock
\`\`\`
**CAD:** board outline, connectors, keep-outs, stack-up e fixações. **CAE:** SI/PI, timing, EMC/EMI, consumo e térmico. **CAM:** PCB e montagem após seleção de componentes e regras fabris.

### C02 — Memory/data movement

\`\`\`mermaid
classDiagram
 class MemorySubsystem {
  +allocateBuffer()
  +pinBuffer()
  +transferDMA()
  +checkECC()
 }
 class HostMemory
 class DMAEngine {
  +submitDescriptor()
  +reportCompletion()
 }
 class BufferManager {
  +validateShape()
  +trackOwnership()
 }
 MemorySubsystem *-- HostMemory
 MemorySubsystem *-- DMAEngine
 MemorySubsystem *-- BufferManager
 DMAEngine --> PhotonicAccelerator : input/output buffers
\`\`\`
**CAD:** canais, memória, roteamento, terminação e conectores. **CAE:** SI/PI, largura de banda, latência, contenção e térmico. **CAM:** stack-up, impedância controlada e assembly conforme fornecedor.

### C03 — Optical source

\`\`\`mermaid
classDiagram
 class OpticalSourceAssembly {
  +enable()
  +setPower(setpoint)
  +lockWavelength()
  +readPower()
  +shutdown()
 }
 class LaserModule
 class OpticalPowerMonitor
 class WavelengthController
 class SafetyInterlock
 OpticalSourceAssembly *-- LaserModule
 OpticalSourceAssembly *-- OpticalPowerMonitor
 OpticalSourceAssembly *-- WavelengthController
 OpticalSourceAssembly *-- SafetyInterlock
 WavelengthController --> LaserModule : setpoint
 OpticalPowerMonitor --> WavelengthController : feedback
\`\`\`
**CAD:** volume, suporte, dissipação, fibra/conector e isolamento. **CAE:** estabilidade térmica, ruído, wall-plug efficiency, consumo e segurança óptica. **CAM:** módulo qualificado ou processo aprovado; não presumir fabricação interna do laser.

### C04 — Active photonic PIC (TFLN candidate)

\`\`\`mermaid
classDiagram
 class PhotonicComputePIC {
  +encodeOpticalInputs()
  +applyWeights()
  +propagate()
  +readOpticalOutputs()
  +reportHealth()
 }
 class EOModulatorArray
 class MZIMesh
 class WeightBank
 class OpticalMonitor
 class ThermalTuner
 PhotonicComputePIC *-- EOModulatorArray
 PhotonicComputePIC *-- MZIMesh
 PhotonicComputePIC *-- WeightBank
 PhotonicComputePIC *-- OpticalMonitor
 PhotonicComputePIC *-- ThermalTuner
 EOModulatorArray --> MZIMesh
 WeightBank --> MZIMesh
 MZIMesh --> OpticalMonitor
\`\`\`
**CAD:** crystal cut/orientation, cross-section, eletrodos, topologia MZI, bends, couplers, pads, test structures e optical ports. **CAE:** eigenmode, effective index, dispersão, FDTD/FEM, circuito MZI, crosstalk, perdas, RF co-design e thermal drift. **CAM:** layer mapping, lithography, resist, etch, cladding, annealing e metrologia apenas sob PDK/revisão de foundry. TFLN é candidato para funções EO ativas; papers não fornecem PDK pronto.

### C05 — Passive photonic routing (SiN/LNOI candidate)

\`\`\`mermaid
classDiagram
 class PassiveRoutingPIC {
  +route(inputPort, outputPort)
  +split(powerRatio)
  +couple()
  +monitorLoss()
 }
 class WaveguideNetwork
 class Bend
 class DirectionalCoupler
 class Splitter
 class Microring
 PassiveRoutingPIC *-- WaveguideNetwork
 WaveguideNetwork *-- Bend
 WaveguideNetwork *-- DirectionalCoupler
 WaveguideNetwork *-- Splitter
 WaveguideNetwork *-- Microring
\`\`\`
**CAD:** path topology, bend geometry, coupling gaps, ring radii, cross-section, routing e alignment marks. **CAE:** mode solving, bend/coupler loss, FSR, Q, group index, polarização e variação de processo. **CAM:** etch depth, sidewall roughness, resolução litográfica e uniformidade wafer dependem de dados do processo.

### C06 — E/O + RF drive

\`\`\`mermaid
classDiagram
 class ElectroOpticDrive {
  +encode(samples)
  +setBias()
  +driveElectrodes()
  +measureRF()
 }
 class DAC
 class RFDriver
 class BiasController
 class ImpedanceNetwork
 ElectroOpticDrive *-- DAC
 ElectroOpticDrive *-- RFDriver
 ElectroOpticDrive *-- BiasController
 ElectroOpticDrive *-- ImpedanceNetwork
 DAC --> RFDriver
 RFDriver --> ImpedanceNetwork
 ImpedanceNetwork --> EOModulatorArray
\`\`\`
**CAD:** RF pads, transmission lines, ground return, impedance transitions e connector launch. **CAE:** S-parameters, impedância, microwave loss, velocity matching, RF heating, crosstalk. **CAM:** PCB controlled-impedance e metal stack só com regras do fornecedor/PDK.

### C07 — O/E + readout

\`\`\`mermaid
classDiagram
 class OpticalReadout {
  +detect()
  +transimpedance()
  +sampleADC()
  +calibrateOffset()
  +flagSaturation()
 }
 class Photodetector
 class TIA
 class ADC
 class CalibrationEngine
 OpticalReadout *-- Photodetector
 OpticalReadout *-- TIA
 OpticalReadout *-- ADC
 OpticalReadout *-- CalibrationEngine
 Photodetector --> TIA
 TIA --> ADC
 ADC --> CalibrationEngine
\`\`\`
**CAD:** detector placement, mode overlap, RF/analog path, shielding e separação térmica. **CAE:** responsivity, dark current, noise, bandwidth, saturation, TIA stability e ADC ENOB. **CAM:** detector bonding/integration e analog PCB conforme processo/vendor.

### C08 — Package/interposer/interconnect

\`\`\`mermaid
classDiagram
 class PhotonicPackage {
  +alignPIC()
  +attachDie()
  +routeOptical()
  +routeRF()
  +inspectAssembly()
 }
 class Interposer
 class OpticalCoupler
 class RFInterconnect
 class DieAttach
 class DatumSystem
 PhotonicPackage *-- Interposer
 PhotonicPackage *-- OpticalCoupler
 PhotonicPackage *-- RFInterconnect
 PhotonicPackage *-- DieAttach
 PhotonicPackage *-- DatumSystem
 OpticalCoupler --> PassiveRoutingPIC
 RFInterconnect --> ElectroOpticDrive
 DieAttach --> PhotonicComputePIC
\`\`\`
**CAD:** datum scheme, alignment stack, die/interposer/PCB, couplers, RF escape, adesivos, underfill e serviceability. **CAE:** tolerance stack, thermo-mechanical stress, CTE mismatch, warpage, vibration, insertion loss e RF parasitics. **CAM:** transfer printing, bonding, die attach e sequência de alinhamento requerem materiais, tooling e metrologia qualificados.

### C09 — Power/thermal

\`\`\`mermaid
classDiagram
 class PowerThermalManager {
  +measureRails()
  +estimateEnergy()
  +controlCooling()
  +enforceLimits()
  +logThermalState()
 }
 class Battery
 class PMIC
 class PowerTree
 class ThermalSpreaders
 class TemperatureSensors
 PowerThermalManager *-- Battery
 PowerThermalManager *-- PMIC
 PowerThermalManager *-- PowerTree
 PowerThermalManager *-- ThermalSpreaders
 PowerThermalManager *-- TemperatureSensors
 PMIC --> PowerTree
 TemperatureSensors --> PowerThermalManager
\`\`\`
**CAD:** battery envelope, rail placement, heat spreader, thermal interface e enclosure. **CAE:** electrical losses, transient/steady thermal, hotspot, battery derating e touch-temperature. **CAM:** pack e thermal stack via fornecedores qualificados; não selecionar células sem requisitos.

### C10 — Enclosure/HMI

\`\`\`mermaid
classDiagram
 class PortableEnclosure {
  +mountSubsystems()
  +protectOptics()
  +manageThermalPath()
  +provideServiceAccess()
 }
 class Chassis
 class DisplayAndControls
 class ExternalConnectors
 class EnvironmentalProtection
 PortableEnclosure *-- Chassis
 PortableEnclosure *-- DisplayAndControls
 PortableEnclosure *-- ExternalConnectors
 PortableEnclosure *-- EnvironmentalProtection
\`\`\`
**CAD:** envelope, fixação, conectores, service panels, display e ergonomia. **CAE:** modal/vibração, shock, ingress quando aplicável, thermal, stiffness e cargas nos conectores. **CAM:** CNC/3D print/sheet metal/molding só após material, tolerâncias e fornecedor.

### C11 — Software/compiler/runtime

\`\`\`mermaid
classDiagram
 class PhotonicRuntime {
  +compile(graph)
  +selectBackend()
  +calibrateDevice()
  +execute()
  +collectMetrics()
 }
 class WorkloadGraph
 class ReferenceBackend
 class PhotonicBackend
 class CalibrationDatabase
 class Telemetry
 PhotonicRuntime *-- WorkloadGraph
 PhotonicRuntime *-- ReferenceBackend
 PhotonicRuntime *-- PhotonicBackend
 PhotonicRuntime *-- CalibrationDatabase
 PhotonicRuntime *-- Telemetry
 PhotonicBackend --> PhotonicComputePIC
 ReferenceBackend --> HostController
\`\`\`
**CAD:** register map e topologia exposta ao software devem corresponder à revisão física. **CAE:** erro numérico, fixed-point/quantização, sensibilidade de calibração, throughput, latency e data movement. **CAM:** release de software junto com BOM, firmware compatibility e manufacturing test interface.

### C12 — VUC verification/evidence

\`\`\`mermaid
classDiagram
 class VUCVerifier {
  +validateSchema(bundle)
  +verifyHashes(bundle)
  +runInvariants(model)
  +checkProvenance()
  +issueVerdict()
 }
 class EvidenceBundle
 class CADChecks
 class CAEChecks
 class CAMGate
 class BenchmarkGate
 VUCVerifier *-- EvidenceBundle
 VUCVerifier *-- CADChecks
 VUCVerifier *-- CAEChecks
 VUCVerifier *-- CAMGate
 VUCVerifier *-- BenchmarkGate
 EvidenceBundle --> ArtifactStore
\`\`\`
**CAD:** units, topology, finite geometry, constraints e provenance. **CAE:** solver/version, mesh convergence, boundary conditions e material model. **CAM:** PDK, DRC, traveler, sign-off e metrologia. **Benchmark:** HPL config, resultado, residual, power boundary e revisão independente. VUC PASS aplica-se apenas aos testes executados.

### C13 — OIX research knowledge base

\`\`\`mermaid
classDiagram
 class OIXResearchCatalog {
  +registerPaper()
  +extractClaim()
  +mapClaimToDecision()
  +recordLicense()
  +markEvidenceMaturity()
 }
 class BibliographicRecord
 class ClaimRecord
 class DecisionRecord
 class ProcessEvidence
 OIXResearchCatalog *-- BibliographicRecord
 OIXResearchCatalog *-- ClaimRecord
 OIXResearchCatalog *-- DecisionRecord
 OIXResearchCatalog *-- ProcessEvidence
 BibliographicRecord --> ClaimRecord
 ClaimRecord --> DecisionRecord
\`\`\`
OIX mantém DOI, versão consultada, licença, condições experimentais, claims verificáveis, limites de generalização e decisões suportadas. OIX não aprova DRC nem fabricação.

### C14 — HIX orchestration

\`\`\`mermaid
classDiagram
 class HIXOrchestrator {
  +createSession()
  +assignRole()
  +routeToolCall()
  +collectArtifacts()
  +requestHumanReview()
 }
 class ResearchAgent
 class CADAgent
 class CAEAgent
 class CAMPlanner
 class VerificationAgent
 class BenchmarkAgent
 HIXOrchestrator *-- ResearchAgent
 HIXOrchestrator *-- CADAgent
 HIXOrchestrator *-- CAEAgent
 HIXOrchestrator *-- CAMPlanner
 HIXOrchestrator *-- VerificationAgent
 HIXOrchestrator *-- BenchmarkAgent
 VerificationAgent --> VUCVerifier
 ResearchAgent --> OIXResearchCatalog
\`\`\`
HIX orquestra sessões/ferramentas, não inventa dados nem substitui revisão humana. CAMPlanner deve retornar REQUIRES_PDK sem dados de foundry.

## 4. UML do sistema integrado

### 4.1 Component diagram — PlantUML

\`\`\`plantuml
@startuml PortableOpticalComputer_Component
skinparam componentStyle rectangle
actor User
package "Portable Optical Computer" {
 [OS + Runtime] as Runtime
 [Host SoC / CPU / FPGA] as Host
 [Memory + DMA] as Memory
 [Laser Source] as Laser
 [E/O DAC + RF Drivers] as EO
 [TFLN Active PIC] as ActivePIC
 [SiN / LNOI Passive PIC] as PassivePIC
 [Photodetector + TIA + ADC] as OE
 [Package / Interposer / PCB] as Package
 [Battery + PMIC] as Power
 [Thermal System] as Thermal
 [Enclosure + HMI] as Enclosure
}
package "Engineering & Assurance Plane" {
 [ParametrIX CAD/CAE/CAM] as Param
 [OIX Literature / Claims] as OIX
 [VUC Verification] as VUC
 [HIX Agent Orchestration] as HIX
}
User --> Runtime
Runtime --> Host
Host <--> Memory
Host --> EO : samples/control
EO --> ActivePIC : RF
Laser --> ActivePIC : optical carrier
ActivePIC <--> PassivePIC : optical ports
PassivePIC --> OE : optical output
OE --> Host : digitized result
Power --> Host
Power --> EO
Power --> Laser
Power --> ActivePIC
Package .. ActivePIC
Package .. PassivePIC
Package .. EO
Package .. OE
Thermal .. ActivePIC
Thermal .. Laser
Thermal .. Host
Enclosure .. Package
Enclosure .. Thermal
Param .. ActivePIC : CAD/CAE/CAM
Param .. Package
OIX --> Param : paper claims
VUC --> Param : evidence verdict
HIX --> OIX
HIX --> Param
HIX --> VUC
@enduml
\`\`\`

### 4.2 Deployment diagram — PlantUML

\`\`\`plantuml
@startuml PortableOpticalComputer_Deployment
node "Portable enclosure" {
 node "Compute board" {
  artifact "SoC / CPU / FPGA"
  artifact "DDR / LPDDR memory"
  artifact "PMIC + power monitors"
 }
 node "Photonic engine module" {
  artifact "TFLN active PIC"
  artifact "SiN/LNOI passive PIC"
  artifact "Laser module"
  artifact "Photodetector array"
 }
 node "Mixed-signal board" {
  artifact "DAC + RF drivers"
  artifact "TIA + ADC"
  artifact "Bias / calibration"
 }
 node "Thermal and battery assembly" {
  artifact "Battery pack"
  artifact "Heat spreader / sensors"
 }
 node "External I/O" {
  artifact "USB / network / display"
 }
}
cloud "Engineering workstation / CI" {
 artifact "ParametrIX CAD/CAE/CAM"
 artifact "OIX literature catalog"
 artifact "VUC evidence verifier"
 artifact "HIX agent orchestration"
}
"Compute board" .. "Photonic engine module" : control + DMA
"Mixed-signal board" .. "Photonic engine module" : RF + analog
"Thermal and battery assembly" .. "Compute board" : DC + telemetry
"Thermal and battery assembly" .. "Photonic engine module" : DC + thermal
"Engineering workstation / CI" .. "Compute board" : firmware / telemetry
@enduml
\`\`\`

### 4.3 Sequence diagram — execução de workload

\`\`\`mermaid
sequenceDiagram
 autonumber
 participant APP as Application
 participant RT as Runtime/Scheduler
 participant CPU as Host Controller
 participant MEM as Memory/DMA
 participant EO as DAC/RF Drive
 participant LAS as Laser
 participant PIC as Photonic PIC
 participant OE as Detector/TIA/ADC
 APP->>RT: submit graph + precision + tolerance
 RT->>CPU: capability + calibration status
 CPU->>LAS: enable + lock + safe power
 LAS-->>CPU: wavelength/power stable
 CPU->>PIC: configure bias and weights
 CPU->>MEM: allocate + DMA input
 MEM-->>EO: encoded samples
 EO->>PIC: RF modulation
 PIC->>OE: optical outputs
 OE->>CPU: digitized result + saturation flags
 CPU->>RT: result + telemetry
 RT->>APP: output + numerical error metadata
\`\`\`

### 4.4 State machine — maturidade e liberação

\`\`\`mermaid
stateDiagram-v2
 [*] --> Requirements
 Requirements --> ResearchTraceability
 ResearchTraceability --> ArchitectureTradeStudy
 ArchitectureTradeStudy --> CADConcept
 CADConcept --> CAEAnalysis
 CAEAnalysis --> PDKGate
 PDKGate --> CAMPlanning: PDK + layer map + DRC
 PDKGate --> Blocked: missing process authority
 Blocked --> PDKGate: approved process inputs
 CAMPlanning --> PrototypeFabrication: process owner approval
 PrototypeFabrication --> Metrology
 Metrology --> MeasuredValidation
 MeasuredValidation --> SystemBenchmark
 SystemBenchmark --> IndependentReview
 IndependentReview --> Release
 Release --> [*]
 CAEAnalysis --> CADConcept: design correction
 Metrology --> CADConcept: out of tolerance
 MeasuredValidation --> CAEAnalysis: model correlation fails
\`\`\`

### 4.5 Interface contracts — PlantUML

\`\`\`plantuml
@startuml PortableOpticalComputer_Interfaces
interface IWorkload {
 +tensorShape
 +precision
 +errorTolerance
 +deadline
}
interface IOpticalControl {
 +setBias()
 +setWeights()
 +setLaserState()
 +readHealth()
}
interface IOpticalData {
 +writeInputBuffer()
 +readOutputBuffer()
 +getSaturationFlags()
}
interface IPowerTelemetry {
 +readRailPower()
 +readBatteryState()
 +readThermalSensors()
}
interface IEvidence {
 +artifactHash
 +sourceClass
 +toolVersion
 +commitSha
 +uncertainty
}
IWorkload <|.. RuntimeScheduler
IOpticalControl <|.. HostController
IOpticalData <|.. PhotonicAcceleratorDriver
IPowerTelemetry <|.. PowerThermalManager
IEvidence <|.. VUCEvidenceAdapter
RuntimeScheduler --> HostController
HostController --> PhotonicAcceleratorDriver
PhotonicAcceleratorDriver --> PhotonicComputePIC
PowerThermalManager --> HostController
VUCEvidenceAdapter --> VUCVerifier
@enduml
\`\`\`

## 5. Contribuição decisiva de cada paper para CAD / CAE / CAM

“Decisivo” aqui significa orientar uma decisão de projeto específica, não provar o sistema inteiro. Não transportar números de um paper para outro stack sem validar materiais, wavelength, geometria, solver e método de medição. O DOI identifica a obra; OIX deve registrar a versão realmente consultada e sua licença.

| Paper / DOI | Decisão CAD | CAE que orienta | Consequência CAM | Peso e limite |
|---|---|---|---|---|
| Mazzi & Barbosa 2023, organic-resist TFLN waveguides/rings, 10.1109/OMN/SBFotonIOPC58971 | incluir rota de waveguide/ring TFLN e variáveis de resist | estudar perfil, rugosidade, perdas e repetibilidade | exigir dados de resist, exposição, revelação, etch e metrologia | **ALTO para investigação CAM**; texto integral IEEE não verificado, sem receita ou valores inferidos |
| Younesi et al. 2025, wafer-scale LNOI, 10.1364/OME.540146 | cross-section e uniformidade wafer | perdas, dispersão e variação espacial | uniformidade e controle de processo/metrologia | **ALTO para waveguide/wafer**; stack específico |
| Zhang et al. 2021, vertical LN/SiN coupling, 10.3390/mi12030235 | avaliar stack e acoplamento vertical | overlap modal, eficiência e sensibilidade a gap/alinhamento | tolerâncias de deposição, transferência e bonding | **ALTO para arquitetura híbrida**; não é PDK universal |
| Li et al. 2022, transfer-printed LN rings on SiN, 10.1364/OME.474200 | separar PIC ativo/passivo | perdas de interface e tolerância de posicionamento | transfer printing, adesão, alinhamento, inspeção e yield | **ALTO para package/CAM híbrido**; demonstrador não prova produção portátil |
| Chen et al. 2022, 515 nm femtosecond laser LN microrings, 10.1109/LPT.2022.3176972 | rota alternativa de microring | geometria, rugosidade e perda | laser ablation como opção de prototipagem | **MÉDIO**; escala/throughput industrial não presumidos |
| Wei et al. 2023, multimode LN microring, 10.1364/OL.489387 | avaliar ressonador multimodo | modos, Q, FSR e crosstalk modal | tolerância geométrica e controle de perdas | **MÉDIO**; Q não é desempenho de sistema |
| Shi et al. 2024, EBL loss/annealing, 10.1016/j.optmat.2024.115049 | incluir annealing como variável de processo | sensibilidade da perda a EBL e pós-processo | janela EBL/annealing e caracterização pré/pós | **ALTO para CAM de EBL**; não copiar receita térmica |
| Zhuang et al. 2023, wet-etched TFLN microrings, 10.1002/adma.202208113 | comparar wet etch e dry etch | rugosidade, sidewall, Q, acoplamento | wet etch como rota candidata sob qualificação | **ALTO para decisão de etch**; química é foundry-specific |
| Kim et al. 2024, x-cut LNOI rib waveguides, 10.4218/etrij.2024-0137 | rib geometry e crystal orientation | modos, polarização, confinamento e perda | corte cristalino, espessura residual e etch depth | **ALTO para CAD/CAE de waveguide**; não é PDK universal |
| Wang et al. 2025, high-Q large-FSR TFLN ring, 10.1364/OL.559207 | trade-off raio/FSR/Q | FSR, Q, group index e acoplamento | controle dimensional e rugosidade | **MÉDIO/ALTO para rings**; ring pode não integrar o primeiro compute core |
| TFLN tensor core 2024, 10.1038/s41467-024-53261-x | topologia MVM/tensor e interfaces | precisão, erro, throughput, perdas e I/O | requisitos de moduladores, pesos e test structures | **ALTO para compute core**; 120 GOPS não é HPL |
| TFLN EO computing 2025, 10.1038/s41467-025-62635-8 | particionar conversão EO e eletrônica | energia de conversão, bandwidth, perdas e I/O | eletrodos, drivers e integração | **ALTO para co-design**; normalizar fronteira energética |
| TFLN convolution 2025, 10.1002/lpor.202401583 | paralelismo e convolution datapath | convenção MAC, Gbaud, precisão, throughput e energia | número/arranjo de moduladores e canais | **ALTO para workload**; TMAC/s não é HPL |
| TFLN ray tracing 2025, 10.1038/s41467-025-61234-x | núcleo ray-box dedicado se workload justificar | latência, precisão geométrica, throughput e energia/op | layout e interface de dados específicos | **ALTO para trilha ray tracing; baixo para CPU universal** |
| Heterogeneous TFLN review 2024, 10.1002/lpor.202400649 | comparar TFLN/Si/SiN/III-V e stack | perdas de interface, compatibilidade térmica, RF/óptica | selecionar rotas de integração e riscos | **ALTO para trade study**; revisão não qualifica foundry |
| Photonic quantum devices review 2025, 10.1186/s40580-025-00530-0 | identificar componentes reutilizáveis | estabilidade, perdas, fontes e detectores | trilha quântica futura | **BAIXO para primeiro computador clássico**; não é requisito para HPL |
| Micro-transfer printing review 2026, 10.1002/nap2.70042 | modularidade e integração heterogênea | yield, alinhamento, perdas e confiabilidade | pick/transfer/bond/inspect | **ALTO para integração híbrida**; validar processo/licença |

### 5.1 Paper → artefato ParametrIX

| Artefato | Referências prioritárias | Decisão/saída |
|---|---|---|
| PIC_ACTIVE_TFLN | tensor core 2024; EO computing 2025; convolution 2025; Mazzi 2023 | topology, electrode interfaces, waveguide/resist process variables |
| PIC_PASSIVE_SIN_LNOI | Younesi 2025; Zhang 2021; Li 2022; Kim 2024 | cross-section, coupling, routing, hybrid stack |
| RING_FILTER_TESTCELL | Mazzi 2023; Wei 2023; Zhuang 2023; Wang 2025; Shi 2024 | radius/gap, Q/FSR model, process variants |
| RF_DRIVER_BOARD | EO computing 2025; convolution 2025 | driver channels, bandwidth, RF interfaces |
| OPTICAL_PACKAGE | Zhang 2021; Li 2022; heterogeneous review 2024; transfer printing review 2026 | datum scheme, attach, alignment tolerance |
| THERMAL_POWER_MODEL | EO computing 2025; tensor core 2024; convolution 2025; ray tracing 2025 | full-system power boundary and thermal cases |
| RAY_BOX_ACCELERATOR | ray tracing 2025 | specialized kernel and workload benchmark |
| CAM_PROCESS_TRAVELER | Mazzi 2023; Younesi 2025; Shi 2024; Zhuang 2023; Li 2022 | process option checklist, not manufacturing recipe |
| HPL_BENCHMARK_PACKAGE | HPL methodology and measured platform data | raw HPL, correctness, full-system power, independent review |

## 6. CAD / CAE / CAM workflows

### 6.1 CAD hierarchy — Mermaid

\`\`\`mermaid
flowchart TB
 SYS["PortableOpticalComputer Assembly"]
 SYS --> ENC["Enclosure Assembly"]
 SYS --> ELEC["Electronics Assembly"]
 SYS --> PHOT["Photonic Assembly"]
 SYS --> PWR["Power/Thermal Assembly"]
 ELEC --> HOST["Host Board"]
 ELEC --> RF["RF Driver Board"]
 ELEC --> READ["Readout Board"]
 PHOT --> ACTIVE["TFLN Active PIC"]
 PHOT --> PASSIVE["SiN/LNOI Passive PIC"]
 PHOT --> SOURCE["Laser Source"]
 PHOT --> DET["Detector Array"]
 PWR --> BAT["Battery / PMIC"]
 PWR --> COOL["Heat spreader / sensors"]
 ACTIVE --> MZI["MZI / MVM cell"]
 PASSIVE --> WG["Waveguide / coupler / bend"]
 PASSIVE --> RING["Microring test cell"]
\`\`\`

Cada objeto CAD deve carregar: component_id, revision, units, coordinate_frame, material_id, source_claim_ids, requirement_ids, model_fidelity, manufacturing_status e artifact_sha256.

### 6.2 CAE workflow — Mermaid

\`\`\`mermaid
flowchart TD
 CAD["Parametric CAD + requirements"] --> CHECK["Geometry/unit checks"]
 CHECK --> MODE["Eigenmode / material dispersion"]
 MODE --> FDTD["FDTD/FEM: bends, couplers, transitions"]
 FDTD --> CIRCUIT["Circuit model: MZI / ring / network"]
 CIRCUIT --> RF["RF / electrode co-simulation"]
 RF --> THERM["Thermal / mechanical co-analysis"]
 THERM --> SYSTEM["System energy, latency, throughput"]
 SYSTEM --> CORR["Correlation with measured test coupons"]
 CORR --> VUC["VUC evidence gate"]
 VUC -->|PASS scoped checks| REVIEW["Engineering review"]
 VUC -->|FAIL / UNVERIFIED| FIX["Revise model / acquire evidence"]
 FIX --> CAD
\`\`\`

### 6.3 CAM workflow — fail-closed

\`\`\`mermaid
flowchart TD
 LAYOUT["PIC layout + package design"] --> PDK{"Named foundry PDK + revision?"}
 PDK -->|No| BLOCK["BLOCKED: REQUIRES_PDK"]
 PDK -->|Yes| MAP["Layer map + design rules"]
 MAP --> DRC["DRC / density / mask checks"]
 DRC -->|Fail| REWORK["Revise CAD"]
 REWORK --> LAYOUT
 DRC -->|Pass| TRAVELER["Approved process traveler"]
 TRAVELER --> SIGN["Process owner / foundry sign-off"]
 SIGN -->|Missing| BLOCK
 SIGN -->|Approved| TAPEOUT["Release manufacturing package"]
 TAPEOUT --> METRO["Metrology + test coupons"]
 METRO --> VUC["VUC provenance + result checks"]
\`\`\`

## 7. Evidence contract

Cada artefato deve declarar a classe:
- LITERATURE: paper, DOI, versão, condições e claim delimitado.
- ANALYTICAL: equação/modelo simplificado; não é solução física completa.
- SIMULATED: solver, versão, malha, materiais, contornos, convergência e hashes.
- MEASURED: instrumento, calibração, amostra, ambiente, incerteza e raw data.
- DECLARED: requisito ou dado de fornecedor ainda não verificado.
- MISSING: evidência ausente.

VUC não pode reclassificar SIMULATED como MEASURED automaticamente. SHA-256 prova integridade, não identidade do operador nem veracidade física.

## 8. TOP500: contrato de desempenho

A TOP500 compara resultado HPL/LINPACK medido. GOPS/TOPS/TMAC/s, Gbaud ou fJ/op de um núcleo não podem ser convertidos diretamente em PFLOP/s HPL.

Para qualquer alegação:
1. HPL version, compiler, libraries, problem size, precision, process/grid mapping e raw output.
2. Residual/correctness checks e repetibilidade.
3. Potência de parede total: laser wall-plug, drivers, DAC/ADC, TIA/detectors, host, memória, PMIC e cooling.
4. Throughput sustentado, latency, utilização, temperatura em regime, energia por execução e incerteza.
5. Dimensões, massa e autonomia para sustentar “portátil”.
6. Revisão independente e evidência de submissão/aceitação antes de alegar posição oficial.

## 9. Gates de desenvolvimento

| Gate | Entrega | Aceite | Estado inicial |
|---|---|---|---|
| G0 | workload, precisão, autonomia, massa, envelope, custo, potência | requisitos testáveis aprovados | OPEN |
| G1 | TFLN vs SiN vs SOI vs híbrido | trade study quantitativo com fontes/incertezas | OPEN |
| G2 | PIC concept MZI/MVM ou convolution | CAD paramétrico e modelo analítico rastreável | PARTIAL |
| G3 | eigenmode + FDTD/FEM + RF + thermal | convergência e correlação com test coupon | NOT IMPLEMENTED |
| G4 | package prototype | tolerância, SI/PI e thermal stack verificados | NOT IMPLEMENTED |
| G5 | PDK, DRC, traveler e metrology | foundry/process-owner approval | BLOCKED |
| G6 | protótipo medido | raw measurements, calibração e incerteza | NOT STARTED |
| G7 | HPL + application suite + power | HPL medido reproduzível e fronteira energética completa | NOT STARTED |
| G8 | portabilidade | massa, dimensões, bateria, thermal e vibração aprovados | NOT STARTED |

## 10. Dados ainda necessários para congelar a arquitetura

Não escolher dimensões ou materiais finais sem:
- workload primário/secundário; HPL obrigatório ou acelerador de aplicações;
- wavelength, banda óptica e arquitetura da fonte;
- precisão numérica, faixa dinâmica, tolerância de erro e frequência de atualização;
- throughput/latency e tamanho de tensores;
- autonomia, massa, volume, temperatura superficial e ambiente;
- potência total, incluindo eficiência wall-plug do laser e conversores;
- foundry/PDK TFLN, SiN ou híbrido, stack, layer map, DRC e bonding;
- fornecedores de laser, detector, ADC/DAC, RF drivers, memória, bateria e package.

## 11. Referências e ownership

Catálogo canônico OIX: https://github.com/scoobiii/oix/blob/main/docs/research/TFLN-REFERENCE-CATALOG.md  
BibTeX: https://github.com/scoobiii/oix/blob/main/docs/research/tfln-photonics.bib

- OIX: papers, claims, funding landscape e interpretação científica.
- ParametrIX: requisitos, arquitetura, CAD/CAE/CAM e artefatos.
- VUC: verificação independente, evidências e benchmark gates.
- HIX: orquestração, papéis e tool routing.

**Regra de liberação:** sem PDK, DRC, aprovação do dono do processo e metrologia, não existe pacote CAM liberado. Sem HPL medido, não existe alegação TOP500.
