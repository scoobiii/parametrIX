<!--
GOS3
ARQUIVO: docs/adr/ADR-001-neutral-engineering-interoperability.md
RESPONSABILIDADE: decisão arquitetural PDX-001
OWNER: parametrIX-platform (a designar)
VERSAO: 1.0.0
DATA: 2026-12-02
STATUS: PROPOSED
GATES: G0
CONSUMIDORES: ParametrIX Core, Dassault Adapter, CAE/CAM connectors, PIT/LEL-IPT, HIX, VUC
-->
# ADR-001 — Contrato neutro de interoperabilidade de engenharia

- **Status:** PROPOSED — aguardando aprovação PO e arquitetura
- **Data:** 2026-12-02
- **Contexto:** PDX-001
- **Decisores:** Product Owner, arquiteto ParametrIX, líderes CAD/CAE/CAM, dados e segurança (a designar)

## Contexto e problema

O ParametrIX precisa conectar engenharia de produto, CAD, CAE, materiais, processos, CAM, laboratórios, metrologia e PLM. O ecossistema Dassault Systèmes/3DEXPERIENCE é uma integração relevante; PIT/LEL–IPT pode fornecer serviços de P&D e validação. Licenças, APIs, versões, agenda e permissões ainda não foram confirmadas. Acoplar o núcleo a um fornecedor ou presumir acesso criaria dependência e risco de propriedade intelectual.

## Decisão proposta

1. **ParametrIX Core é autoridade do modelo canônico do projeto**, requisitos, configurações, revisões, relações e estado de workflow.
2. Integrações externas são **adapters substituíveis**, isolados por contratos versionados. Falha de um adapter não corrompe nem bloqueia a leitura dos dados canônicos.
3. O primeiro contrato suporta importação/exportação por arquivos e manifestos. APIs remotas entram apenas após confirmação documental de produto, versão, licença, autenticação, escopo e direito de uso.
4. STEP AP242 é o formato neutro preferencial para intercâmbio CAD/PMI quando a implementação de origem e destino suportar os recursos necessários. AP214/AP203, DXF, STL e 3MF são formatos complementares com perdas e limites declarados. Não prometer round-trip lossless.
5. Resultados CAE, decks, malhas e resultados CAM são artefatos específicos do solver/máquina, preservados com versão, unidades, coordenadas, parâmetros, ambiente e hashes. Não normalizar removendo dados de origem.
6. Laboratórios são inicialmente workflows documentais: amostra, plano, agenda, operador, equipamento, calibração, dados brutos, relatório e cadeia de custódia. Sem comando remoto de equipamento nesta fase.
7. HIX orquestra ferramentas autorizadas; VUC verifica integridade, proveniência e critérios independentemente; nenhum dos dois substitui aprovação do responsável técnico.
8. Dados de clientes e laboratórios são segregados por projeto/tenant e não podem ser exportados a fornecedor ou terceiro sem autorização.

## Alternativas consideradas

| Alternativa | Vantagem | Risco | Decisão |
|---|---|---|---|
| Núcleo dependente de 3DEXPERIENCE | integração profunda quando licenciada | lock-in, licença/API e portabilidade | rejeitada |
| Somente formatos neutros | portabilidade e simplicidade | perda de semântica/PMI e workflows nativos | insuficiente isoladamente |
| Núcleo neutro + adapters | portabilidade com integração profunda opcional | custo de contratos e testes por adapter | **selecionada** |

## Limites e consequências

- Adapter Dassault depende de confirmação de produtos, versões, licenças e interfaces autorizadas.
- STEP não substitui o modelo paramétrico nativo nem garante equivalência semântica.
- CAM não pode liberar G-code para máquina sem pós-processador, máquina, controlador, material, setup e simulação identificados e aprovados.
- Propriedades de materiais/compósitos exigem fonte, lote, direção, condição, método e incerteza; não inferir isotropia.
- Dados de laboratório permanecem UNVERIFIED até cadeia de custódia e evidência real.
- O contrato deve ser versionado e compatível; mudanças incompatíveis exigem nova versão maior e migração explícita.

## Contrato mínimo do artefato

Todo artefato de engenharia deve identificar: `artifact_id`, `project_id`, `artifact_type`, `schema_version`, `revision`, `units`, `coordinate_system` quando aplicável, `source_system`, `source_version`, `created_at`, `content_hash`, `provenance` e `validation_status`. Campos desconhecidos devem permanecer explicitamente desconhecidos; nunca preenchidos por inferência.

## Critérios G0

- [ ] PO e arquitetos aprovam este ADR.
- [ ] Owners CAD, CAE, CAM, materiais, laboratório, segurança e VUC designados.
- [ ] Demonstrador inicial selecionado e escopo de dados autorizado.
- [ ] Matriz de formatos e perdas aprovada.
- [ ] Política de segregação, IP e exportação aprovada.
- [ ] JSON Schema validado em CI e exemplos positivos/negativos definidos.
- [ ] Bloqueios de licença/API e diligência PIT registrados como dependências, não como integrações concluídas.

## Referências e dependências

- PIT — cadastro Dassault Systèmes, atualizado na página em 29/04/2024: https://pitsjc.org.br/empresas/dassault-systemes/
- PDX backlog: `docs/PIT-DASSAULT-ECOSYSTEM-BACKLOG.md`
- Integração de ecossistema: `docs/PIT-DASSAULT-ECOSYSTEM-INTEGRATION.md`

## Histórico

| Versão | Data | Alteração |
|---|---|---|
| 1.0.0 | 2026-12-02 | Primeira proposta de contrato neutro |
