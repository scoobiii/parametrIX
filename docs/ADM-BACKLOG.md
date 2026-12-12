<!--
GOS3
file: ADM-BACKLOG.md
responsibility: prioritized delivery backlog and agile operating model for ADM/TURBIX integration
owner: turbix-delivery-office
version: 0.1.0
date: 2026-12-02
directory: docs
status: planned
tests: backlog-schema, acceptance-criteria-review, traceability-audit
gates: gos3-header, vuc, security-review, ci
consumers: Product Owner, Scrum Master, senior engineering team, HIX, VUC
-->

# TURBIX / ADM — Backlog Ágil e Plano de Entrega

**Versão:** 0.1.0 · **Data:** 2026-12-02 · **Estado:** PLANNED<br>
**Produto:** TURBIX — Industrial Turbine Engineering Platform<br>
**Integração:** ParametrIX ADM · **Orquestração:** HIX · **Verificação:** VUC

> Este backlog é planejamento. Itens não são considerados implementados até haver PR, CI executado, revisão e evidência VUC.

## 1. Equipe sênior e responsabilidades

| Papel | Responsabilidade | Aprovação / saída |
|---|---|---|
| Product Owner (PO) | Visão, valor, priorização, escopo e aceite do produto | Product backlog priorizado |
| Scrum Master / Agile Coach | Sprint, impedimentos, cerimônias, fluxo e melhoria | Sprint goal e retrospectiva |
| Engineering Manager / Tech Lead | Arquitetura, decisões técnicas, riscos e integração | ADRs e revisão arquitetural |
| Frontend Lead | HMI mobile-first, acessibilidade, dashboards, CAD/CAE/CAM | Componentes, testes e build |
| Backend Lead | APIs, serviços, filas, persistência, autenticação | Contratos, migrações e testes |
| Database / Security Engineer | RBAC, segredos, isolamento, backup, threat model | Security review e testes negativos |
| CAD / CAE / CAM Leads | Geometria, simulação, manufatura e rastreabilidade | Artefatos de engenharia verificáveis |
| Turbomachinery Lead | Ciclo, mapas, desempenho, materiais e requisitos de turbina | Revisão técnica de engenharia |
| Test & Reliability Lead | Unitário, integração, stress, performance e resiliência | Relatórios e SLOs |
| SDET / QA Automation | Framework de testes, cobertura, header-auditor e mock-detector | Gates automatizados |
| DevOps / SRE Lead | CI/CD, ambientes, artefatos, observabilidade, rollback | Pipelines reproduzíveis |
| Instrumentation / Metrology Lead | Dinamômetro, câmara climática, DAQ e calibração | Plano de instrumentação |
| HSE / Safety Engineer | Riscos, intertravamentos, limites e segurança de bancada | Aprovação de segurança |
| VUC Verification Lead | Proveniência, hashes, assinatura e verificação independente | Manifesto e resultado PASS/FAIL/UNVERIFIED |
| HIX Agent Orchestrator | Provisionamento, escopos, execução delegada e limites | Logs de execução e trilha de agentes |

Uma pessoa pode acumular papéis numa equipe pequena, mas responsabilidades de implementação, revisão e verificação devem permanecer segregadas nos gates críticos. O VUC não pode aprovar a própria evidência nem substituir o responsável humano por segurança.

## 2. Priorização

- **P0 — bloqueador:** segurança, integridade, identidade, contratos centrais e gates que impedem uso inseguro.
- **P1 — essencial:** fluxos funcionais de engenharia, automação e rastreabilidade.
- **P2 — evolução:** otimização, UX avançada, integrações adicionais e automação não crítica.

## 3. Product Backlog

| ID | Prioridade | Épico / História | Critérios de aceite | Dependências |
|---|---|---|---|---|
| TBX-001 | P0 | Criar repositório TURBIX e baseline de governança | README, LICENSE, CONTRIBUTING, GOVERNANCE, SECURITY, CODEOWNERS, versionamento e GOS3 definidos | Acesso/criação do repo |
| TBX-002 | P0 | GOS3 header-auditor | Verifica nome, caminho, responsabilidade, owner, versão semver, data ISO, status, testes e gates; fixtures positivas/negativas | TBX-001 |
| TBX-003 | P0 | Mock-detector com contexto | Distingue mocks permitidos em unitários de substituições proibidas em integração/prod; testa falsos positivos, falsos negativos e evasões | TBX-001 |
| TBX-004 | P0 | CI Quality Gate G0–G9 | Nenhum gate ausente vira PASS; resultados e artefatos associados ao SHA | TBX-002, TBX-003 |
| TBX-005 | P0 | Coverage enforcement | 100% linhas e branches para código próprio dentro do escopo; exclusões explícitas e auditadas; LCOV por pacote | TBX-004 |
| TBX-006 | P0 | ADM-DB seguro | RBAC, credencial curta via secret manager, DB isolado, migrações, backup/restore e auditoria sem segredos em logs | TBX-001, threat model |
| TBX-007 | P0 | VUC evidence contract | SHA-256, proveniência, timestamp, executor, ambiente, assinatura Ed25519 e estados trivalentes | TBX-001 |
| TBX-008 | P0 | HIX agent governance | Agentes com identidade, escopo mínimo, ferramentas permitidas, quotas, aprovação humana e logs | TBX-006, TBX-007 |
| TBX-009 | P1 | Frontend HMI | Mobile-first, estados explícitos, acessibilidade, dashboards e cobertura frontend | TBX-004 |
| TBX-010 | P1 | Backend API | APIs versionadas, OpenAPI, autenticação/autorização, validação, filas e cobertura backend | TBX-006 |
| TBX-011 | P1 | Engineering Core | Unidades, contratos, geometria, termodinâmica e validação numérica determinística | TBX-007 |
| TBX-012 | P1 | CAD → CAE → CAM | Fluxo rastreável com versões de modelo, malha, solver, toolpath e BOM; sem liberação automática de máquina | TBX-009, TBX-010, TBX-011 |
| TBX-013 | P1 | ERP e cadeia de materiais | BOM, fornecedores, lote, estoque, ordens, custos e rastreabilidade por configuração | TBX-010, TBX-012 |
| TBX-014 | P1 | k6 smoke/load/stress/spike/soak | Cenários, thresholds, hardware, parâmetros, JSON bruto e resumo versionados; SLO por endpoint | TBX-010 |
| TBX-015 | P1 | Stress e recuperação | Saturação controlada, falhas injetadas, recuperação e integridade dos dados demonstradas | TBX-006, TBX-010 |
| TBX-016 | P1 | Instrumentação do dinamômetro | Contrato de adaptador, calibração, torque/RPM/potência, overspeed e parada de emergência; simulador identificado como sintético | TBX-007, revisão HSE |
| TBX-017 | P1 | Câmara climática | Contrato de adaptador, uniformidade, rampas, soak, sensores redundantes e intertravamentos | TBX-007, revisão HSE |
| TBX-018 | P1 | DAQ e metrologia | Sincronização, calibração, incerteza, dados brutos imutáveis e cadeia de custódia | TBX-016, TBX-017 |
| TBX-019 | P1 | Plano de ensaios de turbina | Condição de referência normativa aplicável e envelopes quente/frio aprovados pelo fabricante/engenharia; limites de abortagem | TBX-016–018 |
| TBX-020 | P1 | VUC para resultados de ensaio | Valida integridade, calibração, configuração, origem e completude; UNVERIFIED para evidência ausente | TBX-007, TBX-019 |
| TBX-021 | P2 | Observabilidade e SRE | Logs estruturados, métricas, tracing, alertas, SLO/SLI e runbooks | TBX-004, TBX-010 |
| TBX-022 | P2 | Matriz ARM64/x64 | Instalação e testes reproduzíveis nas arquiteturas suportadas; artefatos identificados | TBX-004 |
| TBX-023 | P2 | Documentação e treinamento | Guias operador, desenvolvedor, administrador e laboratório com rastreabilidade de versão | Épicos P0/P1 |

## 4. Plano de Sprints sugerido

Sprints de duas semanas; datas devem ser definidas pelo PO após confirmação de capacidade da equipe.

### Sprint 0 — Fundação e governança
- TBX-001: repositório e políticas.
- TBX-002: header-auditor.
- TBX-003: mock-detector.
- TBX-004: pipeline G0–G9 esqueleto.
- Entrega: baseline versionado; nenhum gate declara PASS sem execução.

### Sprint 1 — Segurança e evidências
- TBX-006: ADM-DB e segredos.
- TBX-007: contrato de evidências VUC.
- TBX-008: governança HIX.
- TBX-005: cobertura 100% linhas/branches.
- Entrega: ambiente de testes isolado e evidência verificável.

### Sprint 2 — HMI e serviços
- TBX-009: frontend.
- TBX-010: backend.
- TBX-011: Engineering Core.
- Entrega: fluxos CAD/CAE/CAM com contratos e integração real.

### Sprint 3 — Qualidade operacional
- TBX-014: k6.
- TBX-015: stress/resiliência.
- TBX-021: observabilidade.
- TBX-022: ARM64/x64.
- Entrega: relatórios reproduzíveis por SHA, ambiente e hardware.

### Sprint 4 — Laboratório e validação
- TBX-016: dinamômetro.
- TBX-017: câmara climática.
- TBX-018: DAQ/metrologia.
- TBX-019: plano de ensaios.
- TBX-020: VUC de ensaios.
- Entrega: primeiro fluxo de ensaio em ambiente controlado, inicialmente com simuladores identificados; hardware real somente após HSE, calibração e comissionamento.

## 5. Scrum e fluxo de trabalho

- Sprint Planning: selecionar itens Ready e declarar Sprint Goal.
- Daily Scrum: 15 minutos; progresso, próximo passo e impedimentos.
- Refinement: dividir histórias, estimar, identificar riscos e dependências.
- Sprint Review: demonstrar software executável e evidências; não aceitar slides como prova de funcionamento.
- Retrospective: ações de melhoria com owner e prazo.
- Kanban complementar: Ready → In Progress → Review → CI → VUC → Accepted.
- Limitar WIP; item bloqueado mantém impedimento explícito e não é marcado como concluído.

## 6. Definition of Ready (DoR)

Uma história só entra no Sprint quando possui:
- objetivo e usuário/beneficiário identificados;
- responsabilidade e owner;
- critérios de aceite verificáveis;
- dependências, riscos e interfaces identificados;
- requisitos de segurança e dados classificados;
- plano de teste e evidência esperado;
- cabeçalho GOS3/manifesto definido para os artefatos.

## 7. Definition of Done (DoD)

Um item só é concluído quando:
- implementação revisada e vinculada ao issue;
- GOS3 válido em arquivos sujeitos à política;
- lint, type-check, segurança e testes aplicáveis executados;
- 100% linhas e branches no escopo exigido, com relatório;
- integração usa serviços reais quando declara integração;
- mocks e dados sintéticos declarados e não apresentados como dados reais;
- stress/performance/k6 aprovados quando aplicáveis;
- evidências VUC vinculadas ao SHA, ambiente e executor;
- documentação, changelog e rollback atualizados;
- revisão humana e aprovações de domínio registradas.

## 8. DevOps / CI-CD

1. PR abre pipeline com G0 Repository integrity e G1 Mock detection.
2. G2 static quality e segurança de dependências.
3. G3 cobertura unitária frontend/backend/core.
4. G4 integração com DB de teste isolado, filas e contratos.
5. G5 stress/resiliência e recuperação.
6. G6 performance e k6 (smoke, load, stress, spike, soak).
7. G7 validação de engenharia e consistência numérica.
8. G8 VUC verifica proveniência, hashes e evidências.
9. G9 release exige revisão, aprovação humana, SBOM, artefatos reproduzíveis e plano de rollback.

Falha, gate ignorado ou evidência inconclusiva resulta em FAIL ou UNVERIFIED conforme a política; nunca PASS por omissão.

## 9. Métricas de acompanhamento

- Cobertura: 100% linhas e branches do código próprio no escopo publicado.
- Headers: 100% dos arquivos sujeitos à política.
- Mock detector: 100% dos casos de referência, com métricas de falsos positivos/negativos.
- Integração: todos os contratos e cenários críticos executados contra serviços reais.
- k6: todos os cenários obrigatórios e thresholds aprovados.
- Segurança: nenhuma vulnerabilidade crítica/alta sem mitigação formal aprovada.
- SRE: SLO por classe de endpoint; tarefas CAD/CAE longas têm SLO próprio.
- VUC: evidência íntegra, reproduzível e associada ao commit.

## 10. Riscos e bloqueios conhecidos

- Repositório `scoobiii/turbix` não foi localizado pela integração GitHub nesta atualização; criação/configuração do repositório precisa ser realizada antes do Sprint 0.
- PR ParametrIX #20 contém apenas o primeiro incremento ADM; ainda não comprova cobertura integral nem implementação de secret manager, RBAC server-side, agentes HIX provisionados ou adaptadores físicos.
- Não há equipamento identificado, certificado ou conectado nesta entrega.
- Normas, edições, limites ambientais e procedimentos devem ser confirmados por engenheiros responsáveis, fabricante, laboratório e autoridades aplicáveis.

## 11. Regra de aceite final

Nenhum código, agente, teste ou evidência pode aprovar a si próprio sem verificação independente. Cobertura de software não certifica a turbina, não prova segurança física e não substitui ensaios reais, calibração ou certificação regulatória.
