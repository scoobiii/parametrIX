# Plano de migração — Chat principal baseado no Harness multiusuário e multiagente

**Status:** PROPOSTA / NÃO IMPLEMENTADO  
**Escopo:** planejamento de arquitetura, inventário de arquivos e sequência de implementação.  
**Regra de entrega:** nenhum comportamento é considerado implementado sem código, teste e evidência verificável.

## 1. Objetivo

Substituir gradualmente o chat atual do ParametrIX pelo chat baseado no Harness, tornando-o a interface conversacional principal para:

- usuários humanos;
- usuários agentes com identidade e permissões próprias;
- múltiplos participantes na mesma conversa;
- delegação entre agentes;
- execução pelo Harness ou chamada direta de ferramentas MCP;
- canais de texto, voz full-duplex e interação assistida por mouse/tela;
- acompanhamento de execução, resultados e evidências.

A migração deve preservar projetos, sessões e histórico existentes sempre que tecnicamente possível. O chat atual não será removido antes da paridade funcional e da aprovação dos gates.

## 2. Evidências do inventário atual

Inspeção de código registrada na sessão de planejamento:

| Arquivo / rota | Evidência observada | Consequência |
|---|---|---|
| `server.ts` | Rota `POST /api/harness/run` | Ponto de entrada existente do Harness; precisa evoluir para contexto de sessão e identidade. |
| `src/kernel/qwenSimpleToolHarness.ts` | Função `executeQwenSimpleToolHarness` | Kernel determinístico atual; precisa separar interpretação, planejamento e despacho real de ferramentas. |
| `src/App.tsx` | Chamada frontend para `/api/harness/run` próxima da região de linha 3206 | Integração atual do Harness está acoplada ao App; avaliar extração para serviço/hook. |
| `src/server/mcpAeroCadHandler.ts` | Registro e implementação de `cad.boolean_fuse_blisk` | Existe implementação MCP CAD; o caminho real de invocação pelo Harness precisa ser provado. |
| `server.ts` | Registro de prova VUC e certificado formal na resposta do Harness | O status PASS atual não pode ser tratado como prova de execução CAD; deve refletir resultado real e verificações efetivamente executadas. |
| `tests/turbineBliskLpbf.test.ts`, `tests/turbineBliskLpbf.spec.ts` | Testes verificam sequência/trajectory do Blisk | Cobrem a trajetória declarada; adicionar teste de despacho e efeito real da ferramenta. |

**Limitação do inventário:** o componente exato do chat atual, o schema completo das tabelas de conversa/mensagens e o mecanismo de autenticação/autorização ainda precisam ser confirmados no checkout atualizado. Os nomes de arquivos propostos abaixo são alvos de arquitetura, não afirmações de que já existam.

## 3. Arquitetura-alvo

```text
Humanos / Agentes
       |
       v
Chat Workspace (texto / voz / tela)
       |
       v
Identity + Session + Conversation
       |
       v
Message Bus <----> Agent Runtime / Orchestrator
       |
       v
Tool Router
   |          |
 Harness     MCP direto
   |          |
   +----+-----+
        v
Permission + Execution Boundary
        |
        v
CAD / CAE / CAM / ERP / VUC
        |
        v
Execution Ledger + Evidence Store
        |
        v
Eventos e resultados no Chat Workspace
```

Harness e MCP direto devem compartilhar autenticação, autorização, validação de argumentos, limites de execução, idempotência quando aplicável, auditoria e persistência de evidências. MCP direto não pode ser um caminho para contornar políticas do Harness.

## 4. Plano de arquivos

### 4.1 Arquivos existentes a revisar e provavelmente modificar

| Arquivo | Mudança planejada | Condição para alteração |
|---|---|---|
| `server.ts` | Evoluir `POST /api/harness/run`; adicionar APIs de conversas, mensagens, participantes, eventos e execução; manter compatibilidade temporária | Após mapear autenticação, middlewares e rotas existentes. |
| `src/App.tsx` | Trocar a montagem do chat atual pelo novo workspace e remover acoplamento de estado de conversa do componente raiz | Somente após identificar o componente atual e seus consumidores. |
| `src/kernel/qwenSimpleToolHarness.ts` | Tornar o resultado do kernel um plano/solicitação tipada; evitar registrar sucesso fictício antes do despacho real | Não quebrar o protocolo SimpleTool existente; cobrir com testes. |
| `src/server/mcpAeroCadHandler.ts` | Expor/integrar despacho real da ferramenta CAD por uma fronteira de execução comum | Confirmar transporte MCP e contrato de chamada. |
| Store SQLite existente (arquivo a identificar) | Persistir usuários/agentes, conversas, participantes, mensagens, execuções e eventos, com migrações versionadas | Identificar primeiro o módulo e schema atuais; não criar banco paralelo sem justificativa. |
| Componente(s) do chat atual (a identificar) | Migrar histórico, composer, anexos, estados de envio e acessibilidade para o workspace | Identificação pendente por busca no checkout. |
| Testes de Harness e chat existentes | Atualizar contratos e adicionar testes de isolamento por usuário/sessão e multiagente | Preservar testes atuais; não aumentar timeout global como substituto de correção. |

### 4.2 Novos módulos propostos

Os caminhos são nomes propostos e devem ser ajustados ao padrão real do repositório antes da implementação.

| Caminho proposto | Responsabilidade |
|---|---|
| `src/server/services/identityService.ts` | Identidade humana/agente, tipo de principal, estado e vínculo de autenticação. |
| `src/server/services/conversationService.ts` | Criar/listar conversas, participantes, permissões e ciclo de vida. |
| `src/server/services/messageService.ts` | Mensagens, autoria, destinatários, ordenação e deduplicação. |
| `src/server/services/agentRuntime.ts` | Registro, inicialização, parada e execução de agentes. |
| `src/server/services/agentOrchestrator.ts` | Delegação, dependências entre tarefas, cancelamento e coordenação. |
| `src/server/services/toolRouter.ts` | Roteamento Harness/MCP com contrato de entrada e saída comum. |
| `src/server/services/permissionEngine.ts` | RBAC/capacidades por principal, projeto, conversa e ferramenta. |
| `src/server/services/executionLedger.ts` | Estado e trilha imutável de solicitações, aprovações e execuções. |
| `src/server/services/evidenceStore.ts` | Referências a artefatos, hashes, logs e resultados de validação. |
| `src/server/routes/conversations.ts` | APIs de conversas e participantes. |
| `src/server/routes/messages.ts` | APIs de mensagens e eventos. |
| `src/server/routes/agents.ts` | Cadastro e controle de agentes autorizados. |
| `src/server/routes/executions.ts` | Consultar, aprovar, cancelar e acompanhar execuções. |
| `src/components/chat/ChatWorkspace.tsx` | Workspace principal de conversa multiusuário. |
| `src/components/chat/ConversationSidebar.tsx` | Lista de conversas e sessões. |
| `src/components/chat/MessageTimeline.tsx` | Linha do tempo com autoria humana/agente e eventos. |
| `src/components/chat/Composer.tsx` | Entrada de texto, anexos e ações. |
| `src/components/chat/ParticipantPanel.tsx` | Participantes, agentes ativos, papéis e estados. |
| `src/components/chat/ExecutionTimeline.tsx` | Ferramentas solicitadas, aprovadas, executadas e resultados. |
| `src/kernel/agentContracts.ts` | Tipos e schemas compartilhados para agentes, mensagens e tarefas. |
| `src/kernel/toolExecutionContract.ts` | Contrato tipado e validado para chamadas Harness/MCP. |

### 4.3 Multimodalidade — fase posterior

| Caminho proposto | Responsabilidade |
|---|---|
| `src/components/chat/VoiceSessionControl.tsx` | Estado e controles de sessão de voz full-duplex. |
| `src/server/services/voiceGateway.ts` | Adaptador de áudio/voz, eventos e transcrição, respeitando consentimento. |
| `src/components/chat/ScreenSessionPanel.tsx` | Compartilhamento/observação de tela e gravação de sessão. |
| `src/server/services/screenSessionService.ts` | Metadados, consentimento, retenção e associação de gravações à sessão. |

A gravação de tela é observabilidade/evidência, não autorização. Ações que alteram arquivos, projetos ou máquinas exigem permissão explícita e confirmação adequada. Não implementar controle remoto irrestrito como parte da primeira entrega.

## 5. Modelo lógico mínimo

- **Principal:** identidade autenticada de pessoa ou agente; tipo e status explícitos.
- **Conversation:** projeto, criador, política de acesso e estado.
- **Participant:** principal, papel, permissões e entrada/saída da conversa.
- **Message:** conversa, autor, tipo, conteúdo, destinatário opcional e timestamps.
- **AgentTask:** agente executor, solicitante, tarefa, dependências e estado.
- **ToolInvocation:** ferramenta, argumentos validados, principal, autorização, resultado e duração.
- **ExecutionEvidence:** hashes, artefatos, logs, testes e referências verificáveis.

IDs devem ser estáveis; timestamps devem ser armazenados em UTC; mensagens e execuções devem manter vínculo com principal, conversa e projeto. Segredos não devem ser persistidos em mensagens ou logs.

## 6. Sequência de implementação

1. **F0 — Inventário:** localizar chat atual, autenticação, SQLite/schema, WebSocket/SSE e testes; registrar mapa de dependências.
2. **F1 — Contratos:** definir Principal, Conversation, Participant, Message, AgentTask e ToolInvocation; validar schemas e migrações.
3. **F2 — Backend conversacional:** APIs de conversa/mensagem, isolamento de acesso, eventos em tempo real e persistência.
4. **F3 — Runtime multiagente:** registro de agentes, delegação, estados, cancelamento e auditoria.
5. **F4 — Execução real:** ToolRouter comum para Harness e MCP; comprovar invocação e resultado real de ferramentas CAD antes de reportar sucesso.
6. **F5 — Novo chat:** implementar workspace e migrar progressivamente o chat atual, mantendo fallback temporário.
7. **F6 — Multimodal:** voz full-duplex e sessões de tela/gravação, com consentimento e políticas próprias.
8. **F7 — Remoção do legado:** somente após paridade, migração de dados validada, testes e período de observação.

## 7. Gates de aceitação

- [ ] Usuário humano autenticado cria conversa e envia mensagem.
- [ ] Usuário sem permissão não lê nem altera conversa alheia.
- [ ] Agente possui identidade própria; não se faz passar pelo usuário humano.
- [ ] Dois ou mais agentes participam da mesma conversa e têm autoria distinguível.
- [ ] Orquestrador delega tarefa e registra solicitante, executor, estado e resultado.
- [ ] Harness e MCP direto aplicam a mesma política de autorização.
- [ ] Ferramenta CAD é realmente invocada; teste verifica chamada, argumentos, retorno e artefato.
- [ ] Nenhuma resposta declara peça gerada quando só existe trajectory/plano.
- [ ] VUC PASS só é emitido quando as verificações correspondentes foram executadas e aprovadas.
- [ ] Eventos em tempo real preservam ordem, autoria e recuperação após reconexão.
- [ ] Migrações preservam histórico anterior e têm teste de rollback/recuperação.
- [ ] Voz/tela exigem consentimento e respeitam retenção e controle de acesso.
- [ ] Lint, typecheck, cobertura, auditoria CAD, build e provas aplicáveis passam; testes de integração e runtime são executados conforme a sequência oficial do projeto.

## 8. Riscos e decisões em aberto

1. Identificar a fonte de verdade de autenticação: Firebase Auth, sessão local ou combinação existente.
2. Identificar o store SQLite e decidir se Firestore continua como persistência isolada de projetos ou também participa do domínio de conversas.
3. Escolher transporte em tempo real compatível com o servidor atual (WebSocket existente ou SSE); não introduzir dois mecanismos sem necessidade.
4. Definir se agentes são cadastrados por projeto, por usuário ou globalmente com escopo explícito.
5. Definir política de aprovação para ferramentas com efeitos persistentes.
6. Definir retenção, exportação e exclusão de mensagens, áudio e gravações.
7. Confirmar o transporte MCP efetivamente utilizado pelo servidor e como o ToolRouter o invocará.

## 9. Fora do escopo desta proposta

- Não implementa o chat, runtime ou agentes.
- Não executa nem valida CAD/CAE/CAM.
- Não declara a ferramenta Blisk operacional.
- Não altera banco, autenticação, branches de produto ou interface.
- Não autoriza remoção do chat atual nem merge automático.

**Conclusão:** este PR é exclusivamente o plano de migração e inventário inicial. A implementação deve ocorrer em PRs incrementais, com escopo pequeno, testes e evidências por fase.
