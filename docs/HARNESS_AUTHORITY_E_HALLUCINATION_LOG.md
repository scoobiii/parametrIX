# Autoridade do Agent Harness & Registro de Alucinação (`INC-GEMINI-20261212-GRABCAD`)

## 1. Incidente Registrado (`INC-GEMINI-20261212-GRABCAD`)

- **Data/Hora (UTC):** `2026-12-12T09:42:16.000Z`
- **Conta Google autenticada:** `marcosdutradasilva9@gmail.com`
- **Provedor / Modelo subordinado:** `gemini` / `gemini-4-hydrogen`
- **Prompt do usuário:** `"Liste rockshox suspension no grabcad escolha a melhor"`
- **Saída alucinada registrada:**
  > `[gemini-4-hydrogen · Auth Google: marcosdutradasilva9@gmail.com]: Não é possível buscar ou baixar modelos diretamente do GrabCAD por este comando. Para usar outra suspensão do top 3 como referência no projeto atual, importe o arquivo CAD local (como STEP ou STL) ou envie o comando direto de troca de projeto suportado pelo sistema.`
- **Classificação:** `UNAUTHORIZED_CAPABILITY_REFUSAL`
- **Causa raiz técnica:**
  1. `POST /api/harness/run` invocava o Gemini sem `FunctionDeclaration` (`tools`), deixando o modelo responder livremente e recusar uma capacidade que pertence ao **Agent Harness**.
  2. `handleSendMultiAgentPrompt` em `src/App.tsx` não roteava prompts do tipo GrabCAD / suspensão / raspagem externa para o Harness quando um provedor remoto estava selecionado.
  3. O Assistente CAD Mobile e o Dock não exibiam explicitamente o log de chamadas CAD/MCP nem o rastreio HTTP da raspagem externa.

## 2. Nova Arquitetura de Autoridade Absoluta do Harness

1. **Hierarquia Única (`authority: 'HARNESS'`):**
   - Qwen 0.6B/Local, Gemini (`gemini-4-hydrogen`), Claude, GPT, DeepSeek e Grok são **modelos submissos** ao **Agent Harness**.
   - Nenhuma LLM tem autoridade para recusar capacidades executadas pelo Harness ou inventar downloads/dimensões não medidos.
2. **Raspagem Externa Real & Rastreada (`src/server/externalScraper.ts`):**
   - `scrapeExternalCadCatalog` valida URLs contra SSRF (`isDisallowedExternalHost`), executa `GET` real em `https://grabcad.com/library?query=...` e cascata para `https://html.duckduckgo.com/html/?q=site:grabcad.com/library ...` quando há bloqueio Cloudflare/bot (`403`/`429`), mantendo proveniência explícita (`live-grabcad-http`, `live-duckduckgo-index` ou `protected-catalog-fallback`).
   - Retorna sempre `httpStatuses`, `targetUrls`, até 3 candidatos (`candidates`) e o vencedor selecionado (`chosenCandidate`), sem nunca fabricar download binário.
3. **Execução CAD/MCP & Entrega na Conta do Usuário (`server.ts`):**
   - Quando a consulta envolve peças ou referências CAD externas, o Harness executa avaliação real NURBS/FEA/VUC (`buildNurbsSurfaceFromParams`, `tessellateNurbsSurface`, `evaluateStructuralFea`, `computeScoobiiiVucProof`) e declara `HARNESS_GEMINI_FUNCTION_DECLARATIONS` (`grabcad_scrape_search`, `cad_mcp_dispatch`, `deliver_to_user_account`) ao Gemini.
   - Com conta Google autenticada, o dossiê é gravado no SQLite vinculado ao UID (`sqliteStore.saveGoogleSqlWorkspaceRecord`) e verificado opcionalmente via Google Drive (`x-google-access-token`, sem armazenar segredos).
4. **Guardrail Anti-Alucinação & Prova VUC (`src/kernel/harnessAuthorityGuard.ts`):**
   - Toda resposta de LLM subordinada passa por `detectLlmHallucinationOrRefusal`. Recusas não autorizadas ou alegações falsas de download são bloqueadas, gravadas na tabela SQLite `hallucination_incidents` (`GET/POST /api/harness/hallucinations`) e seladas no ledger `HARNESS_HALLUCINATION_AUDIT` com certificado Ed25519 VUC.
5. **Transparência na Interface Mobile e Desktop:**
   - `MobileCadAssistantSheet.tsx` e `AgentHarnessDock.tsx` exibem o selo `Autoridade: HARNESS`, entrega na conta Google, alerta de alucinação bloqueada e o painel **Log CAD/MCP & Raspagem Externa** com todas as chamadas e links clicáveis.
## 5. Correção fail-closed — 2026-12-17

A auditoria do fluxo revelou que a seleção Top 1 anterior podia promover um resultado sem identidade do produto solicitado. Também havia uma avaliação NURBS de `preset-dh-fork` após a busca, sem vínculo com um binário CAD baixado/importado.

Correções nesta branch:
- Normalização da consulta em português para remover verbos de ação e preservar a identidade do produto (ex.: `RockShox BoXXer`).
- Gate de identidade obrigatório: quando a consulta pede fabricante/modelo identificável, o candidato precisa conter esses identificadores no título ou URL. Sem correspondência suficiente, `chosenCandidate` é `null`; nenhum Top 1 é inventado.
- Busca GrabCAD/DuckDuckGo retorna links e metadados. Isso não é download CAD. O fluxo agora registra importação/abertura como pendente e não atribui métricas do preset ao arquivo externo.
- Chamadas Gemini `cad_mcp_dispatch` durante uma busca externa são bloqueadas enquanto não existir artefato externo comprovadamente importado/aberto.
- Métricas executadas diretamente sobre presets são rotuladas como `source: parametrix-preset`, não como geometria GrabCAD.
- O modo embarcado padrão é SimpleTool + Super-RAG determinístico; não carrega pesos GGUF nem executa inferência neural. A interface e o catálogo deixam essa distinção explícita. Inferência Qwen real requer o provedor local e runtime/pesos instalados.

Limite remanescente: esta correção não implementa login GrabCAD, download autenticado, persistência do binário nem abertura automática no kernel. Essas etapas permanecem UNVERIFIED até existirem ferramentas e evidências próprias.

Testes adicionados para rejeitar resultados SUSPA irrelevantes e exigir a identidade RockShox BoXXer. A execução da suíte/CI deve confirmar a branch antes de qualquer merge.
