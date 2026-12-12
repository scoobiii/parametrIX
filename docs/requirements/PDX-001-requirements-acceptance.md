<!--
GOS3
ARQUIVO: docs/requirements/PDX-001-requirements-acceptance.md
RESPONSABILIDADE: requisitos e aceitação PDX-001
OWNER: parametrIX-product (a designar)
VERSAO: 1.0.0
DATA: 2026-12-02
STATUS: PROPOSED
GATES: G0
CONSUMIDORES: ParametrIX Core, HIX, VUC, adapters CAD/CAE/CAM e laboratório
-->
# PDX-001 — Requirements & Interoperability Acceptance

**Status:** PROPOSED / aguardando PO e arquitetura<br>
**Escopo:** contrato canônico de artefatos e fronteira de adapters. Não implementa integração proprietária nem controle de máquinas.

## Personas e casos de uso

| UC | Ator | Caso de uso | Resultado verificável |
|---|---|---|---|
| UC-01 | Engenheiro CAD | importar/exportar modelo neutro | relatório de importação, unidades, coordenadas, entidades e perdas |
| UC-02 | Engenheiro CAE | registrar caso e resultado de solver | manifesto reproduzível com versão, parâmetros, malha e hashes |
| UC-03 | Engenheiro de materiais | associar material/layup a componente | propriedades com fonte, direção, lote e condições |
| UC-04 | Engenheiro CAM | preparar pacote de fabricação | máquina/controlador/pós-processador e revisão identificados |
| UC-05 | Técnico de laboratório | registrar campanha de ensaio | cadeia de custódia, calibração, dados brutos e relatório |
| UC-06 | Quality/VUC | verificar evidência | PASS/FAIL/UNVERIFIED com razões e proveniência |
| UC-07 | HIX | orquestrar ação autorizada | execução auditável, allowlist e aprovação humana quando exigida |
| UC-08 | Gestor PLM | consultar baseline e revisão | histórico de revisão, autoria e relações rastreáveis |

## Requisitos funcionais

| ID | Requisito | Prioridade | Verificação |
|---|---|---|---|
| PDX1-FR-001 | Cada artefato possui ID estável e tipo explícito | MUST | schema + teste |
| PDX1-FR-002 | Artefato referencia projeto, revisão e schema version | MUST | schema + teste |
| PDX1-FR-003 | Origem identifica sistema e versão; ausência fica UNVERIFIED | MUST | testes negativos |
| PDX1-FR-004 | Arquivos possuem SHA-256 e tamanho; hash é recalculado na ingestão | MUST | fixture binária e mismatch |
| PDX1-FR-005 | Unidades e sistema de coordenadas são explícitos quando aplicáveis | MUST | validação de metadados |
| PDX1-FR-006 | Importação registra formato, versão do parser e relatório de perdas | MUST | teste de ingestão |
| PDX1-FR-007 | Conversão não declara equivalência sem round-trip comparativo | MUST | teste de estado |
| PDX1-FR-008 | Resultados CAE preservam solver, versão, estudo, malha e parâmetros | MUST | schema + fixture |
| PDX1-FR-009 | Dados de materiais incluem fonte, lote, direção, condição e incerteza | MUST | schema + negativos |
| PDX1-FR-010 | CAM identifica máquina, controlador, pós-processador e revisão | MUST | schema + teste |
| PDX1-FR-011 | Campanha laboratorial registra amostra, plano, operador, equipamento e calibração | MUST | schema + teste |
| PDX1-FR-012 | Dados brutos são imutáveis após ingestão; correções geram nova revisão | MUST | teste de API/serviço |
| PDX1-FR-013 | VUC verifica hash, origem, assinatura quando aplicável e critérios | MUST | vetores VUC |
| PDX1-FR-014 | HIX executa apenas ferramentas allowlisted e autorizadas | MUST | teste de policy |
| PDX1-FR-015 | Liberação de fabricação/operação exige aprovação humana registrada | MUST | teste fail-closed |
| PDX1-FR-016 | Exportação respeita ACL, tenant, IP e autorização do projeto | MUST | testes de autorização |

## Requisitos não funcionais

| ID | Requisito | Critério inicial |
|---|---|---|
| PDX1-NFR-001 | Portabilidade | core sem dependência obrigatória de SDK comercial |
| PDX1-NFR-002 | Compatibilidade | schema versionado e política de migração |
| PDX1-NFR-003 | Segurança | deny-by-default, RBAC e trilha de auditoria |
| PDX1-NFR-004 | Integridade | hash calculado sobre bytes exatos do arquivo |
| PDX1-NFR-005 | Observabilidade | logs estruturados com correlation_id |
| PDX1-NFR-006 | Reprodutibilidade | toolchain, versão, parâmetros e ambiente registrados |
| PDX1-NFR-007 | Privacidade/IP | segregação por projeto e exportação autorizada |
| PDX1-NFR-008 | Robustez | metadado crítico ausente impede promoção para PASS |

## Matriz de formatos e limites

| Formato | Uso previsto | Limites a testar |
|---|---|---|
| STEP AP242 | geometria, assembly e PMI quando suportado | entidades, PMI semântica, cores, unidades e referências |
| STEP AP214/AP203 | compatibilidade CAD legada | perdas de PMI e metadados |
| DXF | perfis e desenhos 2D | unidades, layers, entidades e escala |
| STL | malha para impressão/inspeção | unidades implícitas, tolerância, watertightness |
| 3MF | pacote de manufatura aditiva | extensões, materiais e metadados |
| formatos nativos | preservação de intenção paramétrica | somente adapter autorizado e licenciado |
| formatos CAE | decks, malhas e resultados | dependência de solver e versão |
| G-code | saída de pós-processador | máquina, controlador, versão e validação obrigatórios |

## Critérios de aceitação PDX-001

1. ADR-001 aprovado pelos papéis decisores.
2. Schema JSON validado por ferramenta JSON Schema Draft 2020-12.
3. Pelo menos um exemplo válido e cinco inválidos cobrindo hash ausente, origem ausente, unidade inválida, revisão ausente e estado PASS sem evidência.
4. Matriz de requisitos com IDs únicos e cada requisito ligado a um teste ou gate futuro.
5. Nenhum teste usa mock para declarar conexão Dassault ou laboratório.
6. CI executa validação do schema e dos exemplos; resultado anexado ao PR.
7. Owners, demonstrador e política de dados registrados.
8. Critérios de equivalência CAD e correlação CAE permanecem pendentes até datasets autorizados.

## Fora de escopo

- autenticação/API real Dassault;
- import/export CAD funcional e round-trip de kernel;
- execução de solver ou pós-processador CAM;
- conexão remota a equipamento PIT/LEL-IPT;
- validação física, certificação ou liberação industrial.

## Gate

G0 permanece BLOCKED até aprovação humana dos decisores e resolução dos itens obrigatórios. A existência deste documento não é aprovação.
