# AAR-001 — Autoaperfeiçoamento Recursivo do ParametrIX

**Status:** implementação inicial do orquestrador  
**Versão do contrato:** `parametrix.recursive-improvement.v1`

## Objetivo

Permitir que uma IA proponha e produza a próxima geração do ParametrIX, usando a geração atual como baseline e um ciclo verificável de proposta, implementação isolada, testes, benchmark e decisão.

## Ciclo de vida

1. **Baseline imutável:** registrar geração, revisão Git e métricas de referência.
2. **Proposta por IA:** registrar provedor, modelo, objetivo, justificativa, riscos, arquivos e referência do patch.
3. **Workspace isolado:** aplicar a proposta em branch/worktree descartável; nunca escrever em `main`.
4. **Quality gates:** executar testes, typecheck, segurança, contratos CAD/CAE/CAM e evidências VUC.
5. **Benchmark A/B:** executar a mesma suíte na geração atual e candidata; comparar sucesso de tarefas, validade geométrica, simulação, cobertura, latência, custo e reprodutibilidade.
6. **Decisão:** rejeitar regressões; se houver ganho mensurável sem falhas, marcar `AWAITING_HUMAN_APPROVAL`.
7. **Promoção:** exige revisão humana e CI verde. O orquestrador não faz merge nem deploy.

## Invariantes de segurança e qualidade

- Nenhuma escrita automática em `main`, release, produção, credenciais ou dados de usuário.
- Toda geração tem pai, revisão candidata, branch, proveniência do modelo e hash SHA-256 do registro.
- Falha crítica bloqueia benchmark e promoção.
- Métricas ausentes, evidência ausente ou regressão resultam em rejeição.
- Um modelo não pode declarar o próprio resultado como prova: os gates e benchmarks são executados por adaptadores independentes.
- Uma geração só é "melhor" quando melhora ao menos uma métrica e não regride as demais dentro da tolerância definida.
- A decisão de aprovação é externa ao agente que produziu o patch.

## Contrato de integração

`src/kernel/recursiveSelfImprovement.ts` expõe `runRecursiveImprovementCycle`. O chamador injeta adaptadores reais para:
- `propose`: modelo de IA que cria a proposta/patch;
- `applyInIsolatedWorkspace`: executor de branch/worktree isolado;
- `runChecks`: CI e validações independentes;
- `benchmark`: benchmark A/B idêntico para baseline e candidata;
- `persist`: persistência auditável do registro.

O módulo implementa o fluxo de decisão e a trilha de evidências. Ele não finge possuir um provedor de IA, sandbox ou runner CI quando esses adaptadores não foram conectados.

## Critério para declarar superioridade a Astra/Fable

Não usar afirmações subjetivas ou comparação por quantidade de ferramentas. Criar um benchmark versionado, com prompts e artefatos fixos, avaliadores independentes e repetição. Comparar:
- taxa de conclusão correta em tarefas CAD/CAE/CAM reais;
- validade geométrica e conformidade de engenharia;
- correção dos resultados de simulação contra casos de referência;
- autonomia (intervenções humanas por tarefa);
- reprodutibilidade e taxa de regressão;
- latência, custo por tarefa e uso de recursos.

Só declarar superioridade em um domínio quando ParametrIX vencer de forma estatisticamente sustentada nesse domínio, sem falhar em critérios críticos. "Melhor que Astra/Fable" não é um estado global sem benchmark comum.

## Limite desta entrega

Esta primeira versão implementa o orquestrador e seus contratos. A conexão dos adaptadores com o provedor LLM escolhido, worktree isolado, CI e armazenamento persistente é etapa de integração; não declarar autoaperfeiçoamento autônomo operacional antes de provar essa integração ponta a ponta.
