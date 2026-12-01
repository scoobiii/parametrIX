# Ecossistema completo — computador heterogêneo portátil com computação fotônica

**Revisão:** 1.0 · **Data:** 2026-12-01  
**Estado:** arquitetura de referência; não declara produto fabricado ou validado.  
**Ownership:** ParametrIX = arquitetura física, CAD/CAE/CAM e integração; OIX = domínio fotônico e literatura; VUC = verificação independente; HIX = orquestração.

## 1. Escopo normativo

O produto é um **computador heterogêneo portátil completo**, com um **chip fotônico (PIC) individualizado e verificável**, subsistema eletrônico de controle, memória, armazenamento, alimentação, refrigeração, interfaces, firmware, sistema operacional, runtime e acessórios externos. O PIC não substitui automaticamente CPU, RAM, armazenamento ou sistema operacional.

O escopo inclui o ecossistema necessário para projetar, fabricar, montar, alimentar, conectar, calibrar, testar, operar, reparar e retirar o produto de serviço. A arquitetura não termina na carcaça do computador.

### Estados obrigatórios

| Estado | Significado |
|---|---|
| IMPLEMENTED | artefato identificado; não implica validação |
| IN_PROGRESS | trabalho iniciado, incompleto |
| NOT_IMPLEMENTED | requisito conhecido sem implementação comprovada |
| BLOCKED | depende de entrada, aprovação ou infraestrutura ausente |
| VALIDATED | critérios e evidências foram executados e aprovados |
| UNKNOWN | informação insuficiente; nunca converter em PASS |

Cada item do BOM e cada bloco do diagrama deve ter estado, responsável, revisão, interfaces, requisitos e referências de evidência. Diagramas são modelos arquiteturais, não prova de existência física.

## 2. Limites do sistema

~~~mermaid
flowchart TB
  USER["Usuário / operador"] --> HMI["HMI / interfaces do usuário"]
  subgraph SYSTEM["Computador heterogêneo portátil"]
    HOST["Host CPU / SoC / FPGA"]
    MEM["RAM / memória não volátil / storage"]
    PIC["PIC isolado: die óptico"]
    EOD["DAC / drivers RF / bias"]
    OED["Fotodetectores / TIA / ADC"]
    LASER["Fonte óptica interna ou módulo qualificado"]
    PM["Bateria / BMS / PMIC / reguladores"]
    TH["Sensores / dissipação térmica"]
    PKG["Package / interposer / PCB / fibra"]
    FW["Boot / firmware / OS / drivers / runtime"]
    HMI["Display / teclado / touch / áudio"]
    HOST <--> MEM
    HOST <--> FW
    HOST <--> EOD
    EOD --> PIC
    LASER --> PIC
    PIC --> OED
    OED --> HOST
    PM --> HOST
    PM --> EOD
    PM --> LASER
    PM --> PIC
    TH --- HOST
    TH --- PIC
    TH --- LASER
    PKG --- PIC
    PKG --- EOD
    PKG --- OED
  end
  subgraph ECOSYSTEM["Ecossistema externo"]
    CHG["Carregador / fonte / cabos"]
    DOCK["Dock / expansão / I/O"]
    OPT["Fibra / conectores / módulos ópticos"]
    PER["Display / teclado / mouse / áudio"]
    NET["Rede / transceptores / storage externo"]
    LAB["Calibração / metrologia / test fixtures"]
    MFG["Foundry / OSAT / PCB / montagem / fornecedores"]
    SERVICE["Peças / manutenção / reciclagem"]
  end
  CHG --> PM
  DOCK <--> HOST
  OPT <--> PIC
  PER <--> HOST
  NET <--> HOST
  LAB -. "caracterização" .-> SYSTEM
  MFG -. "processo autorizado" .-> SYSTEM
  SERVICE -. "ciclo de vida" .-> SYSTEM
  VUC["VUC: prova e verificação"] -.-> SYSTEM
  OIX["OIX: fotônica e literatura"] -.-> PIC
  HIX["HIX: agentes e tool routing"] -.-> FW
~~~

## 3. Decomposição do produto

| ID | Subsistema | Itens a decompor | Interfaces críticas |
|---|---|---|---|
| SYS-01 | Host e controle | CPU/SoC/FPGA, boot, clock, reset, watchdog, segurança, telemetria | PCIe/AXI/NoC, SPI, I2C, GPIO |
| SYS-02 | Memória e dados | RAM, cache, armazenamento, DMA, buffers, ECC | DDR/LPDDR, NVMe/eMMC, DMA |
| SYS-03 | PIC isolado | die, substrato, stack de materiais, ports, pads, fiducials, test structures, ID | óptica, RF, DC, térmica, mecânica |
| SYS-04 | Fonte óptica | laser, driver, monitor, estabilização, isolação e distribuição | comprimento de onda, potência, polarização |
| SYS-05 | Fotônica ativa | moduladores, MZI, phase shifters, arrays, dispositivos EO | eletrodos RF/DC e ports ópticos |
| SYS-06 | Fotônica passiva | guias, curvas, splitters, combiners, couplers, crossings, filtros, ressonadores | portas ópticas e alinhamento |
| SYS-07 | Leitura óptica | fotodiodos, TIA, ADC, referência, calibração, proteção contra saturação | potência óptica, banda, responsividade |
| SYS-08 | Gates e computação | portas lógicas/aritméticas, interconexão, controle e leitura | níveis, ruído, fan-out, cascateamento |
| SYS-09 | RF e conversão | DAC, drivers, bias tees, matching, filtros, clocks, ADC | impedância, S-parameters, jitter, ENOB |
| SYS-10 | Package/interposer | die attach, wirebond/flip-chip, interposer, PCB, conectores, acoplamento | CTE, stress, insertion loss, RF |
| SYS-11 | Energia | bateria, carregador, BMS, PMIC, rails, proteção, medição | tensão, corrente, ripple, transientes |
| SYS-12 | Térmica | spreaders, heat pipes, dissipadores, ventilação, sensores | resistência térmica, hot spots, acústica |
| SYS-13 | Mecânica/HMI | enclosure, blindagem, display, teclado, touch, áudio, conectores, serviço | GD&T, queda/vibração, IP, ergonomia |
| SYS-14 | Software | bootloader, firmware, OS, drivers, compilador, SDK, runtime, scheduler | ABI/API, precisão, sincronização |
| SYS-15 | Segurança/serviço | secure boot, atualização assinada, diagnóstico, reparo, peças, descarte | identidade, logs, rastreabilidade |

## 4. Catálogo de gates ópticos e funções

“Gate óptico” significa uma função lógica realizada por uma implementação fotônica identificada. Não presumir que toda porta CMOS tenha implementação fotônica eficiente, cascateável, estática, compacta ou de baixo consumo.

| Família | Funções a catalogar | Famílias físicas a avaliar | Riscos/aceitação |
|---|---|---|---|
| Lógica básica | NOT, buffer, AND, OR | interferência MZI, não linearidade, detecção coerente | contraste, limiar, ruído, fan-out |
| Lógica universal | NAND, NOR | redes interferométricas ou não lineares | cascateamento, margem lógica |
| Combinacional | XOR, XNOR, comparador, majority | interferência coerente, ressonadores, SOA-MZI | estabilidade de fase e tolerância |
| Seleção | MUX, DEMUX, decoder, encoder | switches MZI, rings, wavelength routing | crosstalk, perda, latência |
| Aritmética | half/full adder, subtractor, multiplier, accumulator | arquiteturas fotônicas específicas/híbridas | precisão, carry, não linearidade |
| Álgebra linear | MAC, MVM, matrix multiply, convolution | MZI mesh, difração, arrays de moduladores | calibração, precisão efetiva, I/O |
| Estado/memória | latch, flip-flop, register, buffer | soluções ópticas/óptico-eletrônicas específicas | retenção, refresh, bistabilidade |
| Controle | clock, reset, enable, interlock | normalmente eletrônico/híbrido | sincronização e fail-safe |

Para cada instância registrar: gate_id, função booleana/numérica, tabela verdade ou contrato matemático, arquitetura física, materiais, comprimento de onda, polarização, portas, bias, consumo total de parede, latência, taxa, BER/erro, contraste, fan-out, profundidade de cascata, sensibilidade térmica, calibração, modelo CAE, layout CAD, processo CAM e evidência VUC. Campos sem dados ficam UNKNOWN.

## 5. Ecossistema externo e acessórios

| Família | Componentes externos | Requisitos/interfaces |
|---|---|---|
| Carregamento | carregador AC/DC, fonte compatível, cabo, adaptadores, dock de energia | perfil de potência, proteção, ripple, temperatura, compatibilidade |
| Bateria | pack, BMS, conector, serviço e transporte | química selecionada, capacidade medida, ciclos, proteção |
| Docks | dock de mesa, expansão de portas, alimentação pass-through | compatibilidade elétrica, térmica e mecânica |
| Conectividade | USB, rede, Wi-Fi/Bluetooth se selecionados, transceptores e cabos | EMC/EMI, throughput, latência, certificação |
| Periféricos | monitor, teclado, mouse, touch, áudio, câmera, acessibilidade | protocolos, energia, drivers |
| Armazenamento | SSD externo, backup, adaptadores | integridade, criptografia, throughput |
| Óptica externa | patch cords, fibras, conectores, acopladores, transceptores, laser externo se justificado | comprimento de onda, limpeza, perda, alinhamento, interlocks |
| Refrigeração | dock térmico, base ventilada, instrumentação | fluxo de ar, ruído, limites térmicos |
| Laboratório | power meter, OSA, fonte óptica, power analyzer, osciloscópio, VNA, microscopia, metrologia | calibração vigente, incerteza, rastreabilidade |
| Produção | foundry PIC, wafer services, dicing, die attach, OSAT, PCB, montagem, fixtures | PDK/revisão, DRC, traveler, yield, sign-off |
| Serviço | peças, kits de limpeza óptica, ferramentas, diagnóstico, logística reversa | segurança, reparabilidade, serialização, descarte |

Acessórios são itens do ecossistema e devem ter BOM, revisão, compatibilidade, fornecedor qualificado, requisitos, testes e estado próprios. Não presumir que carregador, bateria, laser ou dock estejam incluídos até haver decisão de configuração e BOM.

## 6. CAD / CAE / CAM por domínio

### CAD
PIC (layout de dispositivos, cross-sections, layers, ports, pads, fiducials, test structures e die outline); package (die, interposer, wirebond/bumps, fibras, conectores, PCB e stack-up); placa eletrônica (DAC/ADC, drivers, TIA, clock, PMIC, BMS); mecânica (enclosure, bateria, dissipação, fixações, tolerâncias, manutenção); acessórios (carregador, dock, cabos, fixtures, módulos e embalagens). BOM vinculada a fabricante, MPN, datasheet, revisão, lifecycle e substitutos aprovados.

### CAE
Óptica (eigenmode, FDTD/FEM, circuit-level, dispersão, perdas, acoplamento, crosstalk, tolerância); RF/eletrônica (S-parameters, SI/PI, jitter, ruído, ENOB, bias, EMC); térmica (die/package/PCB/bateria/laser/driver); mecânica (vibração, queda, choque, CTE, stress, alinhamento); energia (wall-plug, conversores, bateria, autonomia); sistema (largura de banda, latência, precisão, throughput, falhas, segurança). Documentar convergência, incerteza e correlação com medição.

### CAM
CAM fica **BLOCKED** para PIC até existir foundry/process owner, PDK versionado, layer map, DRC/LVS aplicável, regras de mask, traveler aprovado, metrologia e sign-off formal. PCB, mecânica e acessórios também exigem desenhos liberados, materiais, tolerâncias, ferramentas, parâmetros qualificados e inspeção. G-code ou arquivos exportados não são autorização de fabricação.

## 7. Ciclo de vida do ecossistema

~~~mermaid
flowchart LR
  REQUIRE["Requisitos / ADR"] --> DESIGN["CAD + BOM"]
  DESIGN --> SIM["CAE + incerteza"]
  SIM --> REVIEW["Design review / VUC"]
  REVIEW -->|aprovado e processo disponível| CAM["CAM / traveler"]
  REVIEW -->|faltam dados| BLOCK["BLOCKED / retrabalho"]
  CAM --> FAB["Foundry / fornecedores"]
  FAB --> ASSEMBLY["Montagem / package"]
  ASSEMBLY --> TEST["Metrologia / teste / calibração"]
  TEST -->|critérios aprovados| RELEASE["Release controlado"]
  TEST -->|falha ou evidência ausente| NCR["NCR / investigação"]
  RELEASE --> OPERATE["Operação / carregamento / acessórios"]
  OPERATE --> SERVICE["Manutenção / atualização / peças"]
  SERVICE --> EOL["Descarte / reciclagem / retorno"]
  EOL --> REQUIRE
~~~

## 8. TOP500

TOP500 permanece **meta a demonstrar**. Comparação exige HPL/LINPACK medido e reprodutível, correção numérica, configuração completa, precisão/problema, latência, throughput, potência total de parede, energia por execução, refrigeração, host, memória, laser wall-plug, drivers, DAC/ADC, detectores, dimensões, massa, autonomia e incerteza. GOPS/TOPS/TMAC/s/Gbaud e eficiência de um kernel não são conversões automáticas para HPL/PFLOP/s.

## 9. Gates de engenharia

| Gate | Critério mínimo | Saída |
|---|---|---|
| G0 | requisitos mensuráveis e uso pretendido | baseline versionada |
| G1 | ownership, interfaces, contratos e FMEA inicial | arquitetura revisada |
| G2 | materiais, geometria, modelos e ports PIC | CAD preliminar |
| G3 | modelos, convergência, incerteza e correlação | relatório CAE |
| G4 | package/PCB/mecânica/energia integrados | design review |
| G5 | PDK/DRC/traveler/fornecedor e sign-off | autorização por processo |
| G6 | metrologia, bring-up e teste de componentes | caracterização |
| G7 | workloads, potência, térmica, confiabilidade e segurança | validação de produto |
| G8 | VUC, documentação, BOM, serviço e rastreabilidade | release controlado |

## 10. Evidência e regra zero-fake

Cada artefato deve registrar artifact_id, revision, owner, status, source_commit, tool/version, input_hashes, output_hash, environment, method, uncertainty e reviewer quando aplicável. Distinguir PAPER_REPORTED, ANALYTICAL, SIMULATED, MEASURED, MANUFACTURER_SPECIFIED e INDEPENDENTLY_VERIFIED. SHA-256 identifica conteúdo; não comprova verdade física. Fixture sintética valida apenas o software do fixture. PASS do VUC vale apenas para checks realmente executados. Sem PDK/DRC/traveler/sign-off, CAM de PIC permanece bloqueado. Nenhum componente deste documento é automaticamente implementado.

## 11. Ownership

- ParametrIX: requisitos de produto, CAD/CAE/CAM, BOM, package, sistema e integração.
- OIX: inventário fotônico, taxonomia de gates, literatura, claims e trade studies.
- VUC: verificadores independentes, contratos de evidência, hashes, resultados e CI.
- HIX: ciclo de vida de agentes, sessões, aprovação humana, tool routing e adapters.
- Foundry/fornecedor: autoridade sobre PDK, DRC, processo, traveler, yield e sign-off.
