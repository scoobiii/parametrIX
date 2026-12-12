<!--
GOS3
ARQUIVO: docs/PIT-DASSAULT-ECOSYSTEM-BACKLOG.md
RESPONSABILIDADE: backlog de integração CAD/CAE/CAM, PLM, materiais e laboratório
OWNER: parametrIX-product (a designar)
VERSAO: 0.1.0
DATA: 2026-12-02
STATUS: PROPOSED / PLANNED
GATES: G0-G7 conforme arquitetura
CONSUMIDORES: ParametrIX, HIX, VUC, TURBIX, MEX Energia
-->
# ParametrIX — Product Backlog: Dassault + PIT/LEL–IPT

**Versão:** 0.1.0 · **Data:** 2026-12-02 · **Status:** backlog proposto, não implementado<br>
**Modelo:** Scrum + DevOps + engenharia de sistemas · **PO:** a designar

## Objetivo do épico

Integrar o ecossistema Dassault Systèmes / 3DEXPERIENCE e as capacidades de engenharia, materiais, processos e ensaios atribuídas ao PIT/LEL–IPT ao ParametrIX, mantendo núcleo neutro, adaptadores versionados, proveniência VUC e orquestração HIX com aprovação humana.

## Regras de planejamento

- IDs são itens de backlog, não Issues/PRs GitHub até serem efetivamente criados.
- Nenhuma API, licença, acesso laboratorial, parceria ou equipamento é presumido.
- Formatos nativos exigem autorização e contrato de interface.
- Sem dados reais e autorizados, integração fica UNVERIFIED.
- Não aceitar mock/stub como evidência de integração.
- GOS3 obrigatório em código, schemas, workflows e documentos executáveis.
- VUC verifica evidências; HIX orquestra; ParametrIX mantém o modelo de engenharia.
- Segurança e liberação física sempre exigem pessoa responsável habilitada.

## Equipe sênior proposta

| Papel | Responsabilidade | Owner |
|---|---|---|
| Product Owner | prioridade, valor e aceite | a designar |
| Engineering Manager / Scrum Master | fluxo, impedimentos e cadência | a designar |
| Arquiteto PLM/Interoperabilidade | modelo neutro e contratos | a designar |
| Líder CAD | geometria, assemblies, PMI | a designar |
| Líder CAE | solver, malha, materiais e correlação | a designar |
| Líder CAM/Manufatura | processo, pós-processador e fabricação | a designar |
| Líder Materiais/Compósitos | catálogo, layup e propriedades | a designar |
| Líder Laboratório/Metrologia | plano, calibração e cadeia de custódia | a designar |
| VUC Quality Engineer | evidência independente e gates | a designar |
| HIX Integration Engineer | agentes e adapters autorizados | a designar |
| Security / Data Governance | RBAC, IP e segregação | a designar |
| Responsável técnico | aprovação de engenharia e segurança | a designar |

## Épicos e itens priorizados

| ID | Prioridade | Item | Entregável | Aceitação / Gate |
|---|---|---|---|---|
| PDX-001 | P0 | Requisitos e ADR de interoperabilidade | ADR, casos de uso, owners, matriz de formatos | G0 aprovado; sem formato/API presumido |
| PDX-002 | P0 | Catálogo de sistemas Dassault | inventário CATIA/SIMULIA/DELMIA/ENOVIA, versões, licenças e APIs | fontes oficiais/contratuais registradas |
| PDX-003 | P0 | Diligência PIT/LEL–IPT | matriz equipamento × processo × envelope × norma × custo × agenda | confirmação escrita do laboratório |
| PDX-004 | P0 | Modelo de dados neutro | schema de produto, assembly, PMI, material, processo e revisão | JSON Schema versionado e testes |
| PDX-005 | P1 | Importação/exportação STEP AP242 | adapter CAD neutro | round-trip com geometria, unidade, coordenadas e PMI avaliados |
| PDX-006 | P1 | Adaptador Dassault autorizado | connector 3DEXPERIENCE/CATIA | autenticação/licença e integração real; sem credencial em CI |
| PDX-007 | P1 | Inventário CAE | catálogo de solvers, formatos, versão e capabilities | solver real detectado e manifestado |
| PDX-008 | P1 | Casos CAE de referência | estrutural estático, modal, térmico e dinâmico | benchmark com referência independente |
| PDX-009 | P1 | Crashworthiness e não linearidade | requisitos de material, contato, taxa e energia | caso de referência e revisão especializada |
| PDX-010 | P1 | Catálogo de materiais | metais, polímeros, matrizes, reforços e nanocompósitos | cada propriedade com fonte, direção, condição e incerteza |
| PDX-011 | P1 | Catálogo de processos | ATL/AFP, wet lay-up, RTM, infusão, pultrusão, FDM, autoclave, FSW etc. | envelopes confirmados pelo laboratório |
| PDX-012 | P1 | Planejamento CAM | setup, ferramenta, máquina, fixação e pós-processador | simulação e revisão para máquina/controlador definidos |
| PDX-013 | P1 | Conector laboratorial documental | amostra, plano, agenda, operador, calibração e dados | campanha real documentada e cadeia de custódia |
| PDX-014 | P1 | Metrologia e inspeção | laser tracker, CMM e nuvem de pontos | relatório de desvio com referência e incerteza |
| PDX-015 | P2 | Envelhecimento e durabilidade | névoa salina, UV e condicionamento | método, norma, parâmetros e dados confirmados |
| PDX-016 | P2 | Correlação CAE × ensaio | comparação, erro, sensibilidade e incerteza | relatório reprodutível; critérios aprovados |
| PDX-017 | P2 | Digital Thread / PLM | revisão, baseline, ECO/ECN, lote e histórico | rastreabilidade de requisito a ensaio |
| PDX-018 | P2 | Integração HIX | workflow de agentes para CAD/CAE/CAM e laboratório | tool allowlist, policy e auditoria |
| PDX-019 | P2 | Evidência VUC | manifesto, hashes, proveniência e assinatura | verificação independente; sem elevar dado sintético a PASS |
| PDX-020 | P2 | Segurança e governança de dados | RBAC, segregação, auditoria e política de exportação | threat model e testes de autorização |
| PDX-021 | P3 | Demonstrador compósito estrutural | peça/cupom e pacote CAD/CAE/CAM | ensaio real e correlação aprovados |
| PDX-022 | P3 | Demonstrador turbomáquina | componente não crítico ou fixture de teste | dados autorizados; revisão de responsável técnico |
| PDX-023 | P3 | Demonstrador mobilidade | estrutura leve/prótese/assento ou exoesqueleto | requisitos de usuário, segurança e ensaio aplicável |
| PDX-024 | P3 | Digital Twin de processo | modelo virtual conectado a dados de processo | sincronização e limites de validade demonstrados |

## Sprints propostos

| Sprint | Duração sugerida | Escopo | Saída |
|---|---:|---|---|
| S0 | 1 semana | PDX-001 a PDX-004 | requisitos, ADR, inventários e schema neutro |
| S1 | 2 semanas | PDX-005 a PDX-007 | round-trip CAD e inventário CAE |
| S2 | 2 semanas | PDX-008 a PDX-011 | benchmark CAE e catálogo de materiais/processos |
| S3 | 2 semanas | PDX-012 a PDX-015 | CAM, laboratório documental e metrologia |
| S4 | 2 semanas | PDX-016 a PDX-020 | correlação, PLM, HIX, VUC e segurança |
| S5 | conforme laboratório | PDX-021 a PDX-024 | demonstradores e Digital Twin |

Durações são estimativas de planejamento e dependem de acesso, licenças, dados, equipamentos e disponibilidade de especialistas.

## Definition of Ready (DoR)

- problema e usuário definidos;
- owner e aprovador nomeados;
- fonte de requisitos identificada;
- interface, unidades e formatos definidos;
- dependências, licenças, dados e ambiente conhecidos;
- risco e plano de verificação registrados;
- critérios de aceitação objetivos e reproduzíveis.

## Definition of Done (DoD)

- código/documentação com GOS3 e revisão;
- testes reais adequados ao nível do item;
- zero mock no caminho de produção para declarar integração;
- artefatos e logs com versão e hash;
- VUC verifica proveniência quando aplicável;
- CI e cobertura reportadas por escopo, sem arredondamento;
- riscos, limitações e rollback documentados;
- revisão de domínio e aprovação humana registradas.

## Quality gates

| Gate | Critério | Regra |
|---|---|---|
| G0 | requisitos e arquitetura | aprovação PO + arquitetos |
| G1 | interoperabilidade CAD/PLM | round-trip e inspeção de perdas |
| G2 | CAE | benchmark independente e convergência |
| G3 | materiais/processos | dados rastreáveis e envelope confirmado |
| G4 | CAM | máquina, controlador e pós-processador identificados |
| G5 | ensaios | calibração, operador e cadeia de custódia |
| G6 | correlação | erro, incerteza e validade documentados |
| G7 | liberação | responsável técnico autoriza; VUC não substitui RT |

## Métricas de fluxo e qualidade

- lead time por item e por PR;
- throughput por sprint;
- taxa de retrabalho;
- defeitos escapados;
- cobertura de testes por pacote e branches/lines;
- percentual de requisitos rastreados a evidência;
- round-trip pass rate por formato e classe de geometria;
- correlação CAE × teste com erro e incerteza;
- campanhas laboratoriais com cadeia de custódia completa;
- itens UNVERIFIED e tempo de resolução.

Não há meta numérica de cobertura declarada até baseline e toolchains serem inspecionados; onde existir meta institucional de 100%, medir linhas e branches separadamente e não confundir cobertura com validação física.

## Próxima PR executável

**PDX-001 — Requirements & Interoperability ADR**<br>
Escopo: casos de uso prioritários, formatos, modelo neutro, owners, riscos de IP/licenciamento, interface de dados e critérios G0.<br>
Bloqueios: confirmar interlocutor PIT/LEL–IPT, identificar produtos/licenças Dassault e selecionar demonstrador.<br>
Não incluir ainda integração API proprietária ou controle de máquinas.


## Atualização PDX-001 — 2026-12-02

**Estado:** IMPLEMENTAÇÃO DOCUMENTAL + CONTRATO DE DADOS SUBMETIDOS; G0 ainda BLOCKED aguardando aprovação humana.

| Entrega | Artefato | Estado |
|---|---|---|
| ADR neutro | `docs/adr/ADR-001-neutral-engineering-interoperability.md` | PROPOSED |
| Requisitos e aceitação | `docs/requirements/PDX-001-requirements-acceptance.md` | PROPOSED |
| Schema canônico Draft 2020-12 | `schemas/engineering-artifact-1.0.0.schema.json` | IMPLEMENTED; CI pendente |
| Fixtures | `tests/contracts/pdx-001/` | 1 válida + 5 inválidas |
| Validador | `scripts/validate_pdx001_contract.py` | IMPLEMENTED; CI pendente |
| Workflow | `.github/workflows/pdx-001-contract.yml` | IMPLEMENTED; execução pendente |

**PR de execução:** será aberto como PR dedicado a partir deste backlog. O PDX-001 não implementa conexão Dassault, solver, CAM, comando de máquina ou conexão laboratorial. Integrações reais permanecem UNVERIFIED.

### Critérios G0 atualizados

- [ ] Aprovar ADR-001 (PO + arquitetura + líderes de domínio).
- [ ] Nomear owners e aprovadores.
- [ ] Selecionar demonstrador e dataset autorizado.
- [ ] Aprovar matriz de formatos, política de IP e segregação.
- [ ] CI do schema e das fixtures PASS.
- [ ] Confirmar escopo de APIs/licenças Dassault e interlocutor PIT/LEL–IPT.

**Próximo:** PDX-002 catálogo Dassault/licenças e PDX-003 diligência PIT/LEL–IPT, em paralelo após G0.
