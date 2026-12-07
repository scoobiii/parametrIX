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

**Versão:** 1.0.0  
**Data:** 2026-12-07  
**Finalidade:** distinguir código existente, execução observada, integração qualificada e capacidade ainda planejada.  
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
| CAE avançado: MEF 3D não linear, impacto, fadiga, térmico, CFD e eletromagnético acoplados | PARTIAL / UNVERIFIED | `src/kernel/structuralFea.ts` é identificado no PR #24 como estimador heurístico, não FEM validado. Há arquitetura/backlog CAE no PR #21 e contrato de artefato CAE no PR #22. | Adapter FreeCAD FEM + CalculiX executado; Elmer/CFD/EM quando aplicável; benchmarks analíticos; contato, não linearidade, impacto, fadiga e acoplamentos validados por caso; convergência, sensibilidade e revisão independente. |
| CAM 3D 3–5 eixos, ferramentas, pós por máquina e colisão | PARTIAL / UNVERIFIED | `src/kernel/camRobotics.ts` e documentação CAM existem; PR #24 classifica a rota como planejamento preliminar, sem máquina, pós, fixture, colisão ou NC qualificado. | FreeCAD Path/CAMotics executados; biblioteca de ferramentas; cinemática da máquina; pós por controlador; colisão ferramenta/porta-ferramenta/peça/fixação/máquina; validação com máquina real antes de NC. |
| PLM: aprovações, ACL/RBAC, assinatura, auditoria e variantes | PARTIAL / UNVERIFIED | README descreve persistência Firebase por usuário; PR #21/#22 definem requisitos PLM, RBAC, auditoria e rastreabilidade, mas não comprovam workflow PLM completo. | Implementar e testar RBAC server-side, segregação tenant/projeto, fluxo ECO/ECN, assinatura ancorada em identidade confiável, trilha append-only e variantes/revisões imutáveis. |
| Montagens enormes: milhares de peças, restrições e interferência | PARTIAL / UNVERIFIED | README descreve importação STEP com hierarquia de subcomponentes; PR #24 confirma que o importador é apenas inspeção preliminar. | Fixtures de 1k/5k/10k componentes, constraints reais, detecção de interferência, consumo de memória/tempo, edição incremental e benchmark reproduzível. |
| Superfícies complexas / formas livres | PARTIAL | README documenta NURBS, curvatura e OpenCASCADE WASM; isso não demonstra robustez equivalente ao CATIA nem continuidade de superfície industrial. | Casos NURBS adversariais, G0/G1/G2, trim/booleans, singularidades, tolerância de aproximação, STEP round-trip e comparação com referência independente. |
| Gêmeo virtual de produto/fábrica com sensores | PLANNED / UNVERIFIED | PR #21 lista Digital Twin como backlog PDX-024; não há evidência de sincronização validada com sensores reais. | Conectores de telemetria, identidade/calibração dos sensores, timestamping, qualidade de dados, sincronização, modelo de estado, validação contra medições e limites de validade. |
| Normas, materiais, parafusos, perfis e desenho automático | PARTIAL / UNVERIFIED | README cita ISO 2768 e normas por segmento. PR #24 alerta que um helper de tolerância usa limiar de triângulos e não verifica tolerância metrológica/desenho. | Biblioteca versionada/licenciada com fonte e edição; materiais com propriedades rastreáveis; verificadores de desenho, GD&T e tolerâncias testados contra casos normativos licenciados. |
| Certificações, garantia, treinamento e responsabilidade contratual | NOT_IMPLEMENTED | Não foi apresentada evidência de certificação organizacional/processual, garantia ou contrato de suporte. | Sistema de qualidade, auditoria externa, escopo de certificação, profissionais habilitados, contratos, SLA, garantia, treinamento registrado e responsabilidade definida. |

## 3. Caminho aberto que será qualificado

| Caminho prático | Estado | Critério mínimo antes de anunciar suporte |
|---|---|---|
| FreeCAD FEM + CalculiX | UNVERIFIED | Instalação detectada, caso 3D reproduzível, input/output preservados, benchmark analítico e relatório VUC. |
| Elmer para CFD/EM/multifísica | PLANNED | Caso de referência por física/acoplamento, convergência e comparação independente. |
| FreeCAD Path | UNVERIFIED | Toolpath executado e pós-processador qualificado para máquina/controlador identificados. |
| CAMotics | UNVERIFIED | Simulação de remoção de material e comparação com stock/peça; não equivale sozinho a simulação completa de colisão multieixos. |
| Biblioteca normativa própria | PLANNED | Fonte/edição/licença, unidades, escopo, propriedades, hash, revisão e testes de conformidade. |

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

- PR #21: arquitetura e backlog de ecossistema; manter como visão/planejamento.
- PR #22: contrato neutro PDX-001, schema e fixtures; é a fundação técnica, mas sua CI específica apresentou fixture de unidade inválida aceita.
- PR #23: contrato documental de certificação HIX; não instala nem certifica engines.
- PR #24: estudo BoXXer/Tornado; preserva bloqueios de engenharia e não deve ser promovido a CAD/CAE/CAM implementado.

## 8. Próximas entregas recomendadas

1. Corrigir e deixar verde o contrato PDX-001 e o lockfile global.
2. Implementar VEP Core: schema por peça, provenance, manifest e state machine.
3. Implementar primeiro template FreeCAD/CadQuery com validação B-Rep e testes.
4. Qualificar FreeCAD FEM + CalculiX em benchmark estrutural simples.
5. Qualificar FreeCAD Path + CAMotics em máquina virtual identificada, sem liberação de NC real.
6. Implementar biblioteca normativa com fontes/licenças e CI por template.
7. Expandir para foto/metrologia, RAG, PLM e Digital Twin.

**Decisão desta revisão:** manter todos os requisitos industriais como metas; declarar apenas as capacidades parciais explicitadas acima. Não marcar nenhum item da lista industrial como concluído.
