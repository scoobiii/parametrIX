<!--
GOS3
ARQUIVO: docs/engineering/ENGINEERING-CAPABILITY-BASELINE.md
RESPONSABILIDADE: baseline verificável das capacidades CAD/CAE/CAM/PLM e VEP
OWNER: parametrIX-engineering (a designar)
VERSAO: 1.0.0
DATA: 2026-12-07
STATUS: BASELINE / PARTIAL / UNVERIFIED
GATES: capability-baseline-ci; VUC evidence gate; domain acceptance
CONSUMIDORES: ParametrIX, HIX, VUC, TURBIX
-->
# ParametrIX — Engineering Capability Baseline

**Versão:** 1.0.0<br>
**Data:** 2026-12-07<br>
**Finalidade:** distinguir código existente, execução observada, integração qualificada e capacidade ainda planejada.<br>
**Regra:** documentação, nome de módulo, arquivo de código ou CI verde não comprovam desempenho industrial nem validade física.

## 1. Escala de status

| Status | Significado |
|---|---|
| `PASS` | Critério quantitativo definido e evidência reproduzível revisada. |
| `PARTIAL` | Há implementação ou ensaio limitado, mas não cobre o requisito completo. |
| `UNVERIFIED` | Há indicação ou plano, mas falta execução/evidência suficiente. |
| `NOT_IMPLEMENTED` | Não foi encontrada implementação funcional no escopo inspecionado. |
| `PLANNED` | Está no roadmap, sem alegação de implementação. |
| `FAIL` | Um critério executado foi reprovado. |

Nenhuma das capacidades industriais abaixo recebe PASS nesta revisão.

## 2. Matriz de capacidades industriais

| Requisito-alvo | Estado atual comprovável | O que existe / evidência | O que falta para PASS |
|---|---|---|---|
| CAE avançado: MEF 3D não linear, impacto, fadiga, térmico, CFD e eletromagnético acoplados | PARTIAL / UNVERIFIED | `src/kernel/structuralFea.ts` e `src/kernel/multiphysicsCae.ts` implementam acoplamento analítico explícito (`heuristic-not-fem`) e `src/kernel/plmGovernanceAndTwin.ts` gera decks reais `.inp` (CalculiX) + `.py` (FreeCAD) com `src/server/externalSolverBridge.ts` e `docker/Dockerfile.engineering`. | Executar `ccx`/FreeCAD FEM no ambiente Docker/worker com binários instalados; Elmer/CFD/EM quando aplicável; benchmarks analíticos; contato, não linearidade e revisão independente. |
| CAM 3D 3–5 eixos, ferramentas, pós por máquina e colisão | PARTIAL / UNVERIFIED | `src/kernel/camRobotics.ts`, `src/kernel/camCertification.ts` e `simulateCamSweptCollision` em `src/kernel/assemblyInterferenceAndSurfaces.ts` verificam envelope, colisão varrida de fresa/cone/morsa G54, mergulho G00 e exportam `.xml` CAMotics mantendo bloqueio (`canExecuteOnMachine: false`) sem dry-run/CMM. | FreeCAD Path/CAMotics executados com binários instalados; validação cinemática completa por controlador; dry-run e inspeção CMM em máquina real antes de liberar NC. |
| PLM: aprovações, ACL/RBAC, assinatura, auditoria e variantes | PARTIAL / UNVERIFIED | RBAC server-side (`ENGINEER`, `QUALITY_AUDITOR`, `CAM_OPERATOR`, `PLM_ADMIN`) em `server.ts` / `plmGovernanceAndTwin.ts`, fluxo ECO/revisões no SQLite/Firestore, configurador de variantes BOM e certificado Ed25519 VUC ativo. | Auditoria externa de trilha append-only multi-tenant em produção, calibração de identidade corporativa completa e política de retenção/arquivamento de revisões imutáveis. |
| Montagens enormes: milhares de peças, restrições e interferência | PARTIAL / UNVERIFIED | `solveAssemblyAndInterference` em `src/kernel/assemblyInterferenceAndSurfaces.ts` resolve mates (`distance`, `coincident`, `concentric`, `gear-ratio`) e detecção 3D de interferência AABB rotacionada. | Fixtures de 1k/5k/10k componentes em B-Rep exato, edição incremental em escala e benchmark reproduzível de memória/latência. |
| Superfícies complexas / formas livres | PARTIAL | `evaluateNurbsContinuityAndSurfaceQuality` mede lacuna G0, salto tangente G1, variação de curvatura G2 e índice Classe-A sobre NURBS + OpenCASCADE WASM (`brepTrimmedStatus: ANALYTICAL_NURBS_ONLY`). | Casos NURBS adversariais, trim/booleans OCCT verificados, singularidades, tolerância de aproximação, STEP round-trip e comparação com referência independente. |
| Gêmeo virtual de produto/fábrica com sensores | PARTIAL / UNVERIFIED | `evaluateVirtualTwinTick` e rotas `/api/twin/*` integram telemetria (MQTT/OPC-UA) com derating térmico e dano acumulado Palmgren-Miner persistido no SQLite + prova VUC. | Calibração metrológica de sensores físicos reais em chão de fábrica, calibração experimental de curvas S-N e limites operacionais validados por ensaio. |
| Normas, materiais, parafusos, perfis e desenho automático | PARTIAL / UNVERIFIED | `src/kernel/engineeringStandardsLibrary.ts` tabela parafusos DIN/ISO M4–M20, perfis estruturais NBR/AISC (flambagem de Euler), ajustes ISO 286-2 (`H7/g6..p6`) e auditoria automática GD&T de 5 pontos; normas com ensaio físico exigido permanecem `UNVERIFIED`. | Corpus normativo licenciado com edição/fonte completa e ensaios destrutivos/metrológicos em laboratório físico credenciado. |
| Certificações, garantia, treinamento e responsabilidade contratual | NOT_IMPLEMENTED | Não foi apresentada evidência de certificação organizacional/processual, garantia ou contrato de suporte. | Sistema de qualidade, auditoria externa, escopo de certificação, profissionais habilitados, contratos, SLA, garantia, treinamento registrado e responsabilidade definida. |

## 3. Caminho aberto que será qualificado

| Caminho prático | Estado | Critério mínimo antes de anunciar suporte |
|---|---|---|
| FreeCAD FEM + CalculiX | UNVERIFIED | Sonda em tempo real (`GET /api/toolchain/probe`) e imagem Docker (`docker/Dockerfile.engineering`) prontas; falta execução em ambiente com binários instalados + benchmark analítico + VUC. |
| Elmer para CFD/EM/multifísica | PLANNED | Caso de referência por física/acoplamento, convergência e comparação independente. |
| FreeCAD Path | UNVERIFIED | Script `.py` exportável e porta-pinça varrido no kernel; falta execução com binário FreeCAD instalado em controlador qualificado. |
| CAMotics | UNVERIFIED | Exportação `.xml` e sonda de binário implementadas; falta execução do binário CAMotics contra stock/peça no worker Docker. |
| Biblioteca normativa própria | PARTIAL / UNVERIFIED | Implementada para parafusos métricos, perfis NBR/AISC, ajustes ISO 286-2 e GD&T; falta corpus normativo integral licenciado e ensaio físico em laboratório. |

## 4. Protótipo externo recebido — evidência limitada

O pacote `parametrix-vep-test-bundle.zip` contém um ensaio independente em OpenSCAD + trimesh de uma bucha sintética (Ø30, furo Ø10, comprimento 20 mm). O relatório registra:
- malha não vazia, fechada e com um componente;
- caixa envolvente dentro de 0,02 mm;
- volume comparado com fórmula analítica, erro relativo aproximado de 0,0202%;
- fixture negativa com Ø31 rejeitada.

**Escopo estrito:** smoke test de malha em fixture sintética. Não é integração no ParametrIX, não é B-Rep, não prova tolerância de fabricação, material, resistência, encaixe ou adequação para uso. O STL não carrega unidade; o teste assume mm a partir do fixture.

## 5. Sete entregas VEP e seus critérios

| Entrega | Estado nesta revisão | Critério de aceite |
|---|---|---|
| Schema JSON por peça + templates FreeCAD/CadQuery | PARTIAL | schemas versionados por família; template gera sólido paramétrico e BOM; fixtures positivas/negativas. |
| Validador de envelope, volume, furos e tolerâncias com bloqueio de exportação | PARTIAL | validação geométrica por kernel, tolerâncias por característica, teste de export fail-closed e round-trip. |
| Foto/régua → parâmetros com incerteza por cota | NOT_IMPLEMENTED | calibração, perspectiva, escala, rastreabilidade e incerteza propagada por dimensão. |
| RAG de peças medidas + normas ABNT | PLANNED | corpus autorizado, edição da norma, fonte, chunk provenance, retrieval test e sem inferência de valor normativo ausente. |
| STEP + DXF 3 vistas + render + BOM + relatório | PARTIAL | artefatos vinculados à revisão; desenho cotado; round-trip e checklist de consistência. |
| CI automático por template | NOT_IMPLEMENTED | cada template com teste positivo, negativo, regressão geométrica e artefatos CI. |
| MCP para agentes | PARTIAL | existe endpoint MCP geral documentado; tools VEP tipadas, schemas de entrada/saída, autorização, idempotência e testes MCP ainda faltam. |

## 6. Gates de promoção

1. `IMPLEMENTED` exige código rastreável.
2. `EXECUTED` exige log de execução real com versão e ambiente.
3. `BENCHMARKED` exige referência independente e tolerância pré-definida.
4. `VERIFIED` exige evidência íntegra, proveniência e verificação VUC.
5. `CERTIFIED` exige revisão de domínio e autoridade competente, quando aplicável.

A ausência de qualquer prova obrigatória resulta em `UNVERIFIED` ou `BLOCKED`; nunca em PASS por inferência do LLM.

## 7. Alinhamento dos PRs existentes

- PR #21: arquitetura e backlog de ecossistema; substituído/expandido pelos documentos do PR #22.
- PR #22: contrato neutro PDX-001, schema Draft 2020-12 e fixtures (com `validate=success` após correção da fixture de unidade); sincronizado no workspace.
- PR #23: contrato documental de certificação HIX; sincronizado no workspace (não instala nem certifica engines).
- PR #24: estudo BoXXer/Tornado e teste de determinismo do harness; sincronizados no workspace mantendo bloqueios de engenharia.
- PR #25: baseline de capacidades industriais atualizado com os kernels de normas, montagens 3D, RBAC PLM, variantes, gêmeo virtual e exportação CalculiX/FreeCAD/CAMotics.

## 8. Próximas entregas recomendadas

1. Corrigir e deixar verde o contrato PDX-001 e o lockfile global.
2. Implementar VEP Core: schema por peça, provenance, manifest e state machine.
3. Implementar primeiro template FreeCAD/CadQuery com validação B-Rep e testes.
4. Qualificar FreeCAD FEM + CalculiX em benchmark estrutural simples.
5. Qualificar FreeCAD Path + CAMotics em máquina virtual identificada, sem liberação de NC real.
6. Implementar biblioteca normativa com fontes/licenças e CI por template.
7. Expandir para foto/metrologia, RAG, PLM e Digital Twin.

**Decisão desta revisão:** manter todos os requisitos industriais como metas; declarar apenas as capacidades parciais explicitadas acima. Não marcar nenhum item da lista industrial como concluído.
