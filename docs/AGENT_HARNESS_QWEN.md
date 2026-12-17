# Agent Harness + Qwen — contrato de execução

## Autoridade e responsabilidades

A autoridade de execução pertence ao **Agent Harness**. O modelo é subordinado e não pode inventar operações, resultados, arquivos, dimensões ou validações.

- **HMI / UX:** recebe texto, voz e ações do usuário; mostra estado, execução, logs e erros.
- **Agent Harness:** interpreta a intenção, seleciona a camada, aplica regras, prepara ações, coordena ferramentas e registra a trajetória.
- **SimpleTool + RAG local:** modo embarcado determinístico, sem pesos GGUF e sem inferência neural.
- **Qwen GGUF:** backend opcional de inferência local, executado pelo llama.cpp CLI ou por endpoint local compatível com OpenAI.
- **MCP:** executa operações publicadas pelo servidor e respeita os requisitos de sessão/arquivos/binários de cada ferramenta.
- **VUC:** registra hashes e evidências. Um hash/certificado de execução não prova, por si só, a correção física de uma geometria ou a segurança de um projeto.

## Modos apresentados na interface

| Modo | O que executa | Dependência | Como a UI deve apresentar |
|---|---|---|---|
| Harness local | SimpleTool + RAG determinístico + ações tipadas | Aplicação ParametrIX | Harness local; não chamar de inferência Qwen |
| Qwen GGUF local | Inferência neural com pesos instalados | llama.cpp + GGUF ou endpoint local | Qwen GGUF ativo somente após inferência real |
| Provedor remoto | Inferência via API autenticada | Credencial/endpoint configurado | Nome do provedor e estado de autenticação |

WebGPU detectado é apenas uma capacidade do navegador. Não significa que os pesos estejam carregados nem que exista backend de inferência WebGPU. O modo embarcado permanece SimpleTool + RAG até que um backend neural real seja implementado e testado.

## Qwen GGUF no Debian/proot

O endpoint local padrão do GUI é `http://127.0.0.1:11435/v1` (llama-server); `QWEN_BASE_URL` pode sobrescrever o padrão, e `QWEN_API_KEY` só é necessário para provedores remotos que exigem chave. `http://127.0.0.1:8080/v1` permanece como alternativa; Ollama usa `http://127.0.0.1:11434/v1`. O Harness consulta `/models` para descobrir o identificador servido e tenta esse modelo antes dos fallbacks. A descoberta não certifica inferência: somente uma resposta não vazia marca `upstreamUsed=true`. A rota `/api/agent/multi-chat` também usa `/v1/chat/completions` quando o provedor selecionado é `qwen`, mesmo com `offlineMode=false`; o provedor `local-llm` continua determinístico e não chama Qwen.

O runtime ParametrIX deve permanecer no Debian/proot, conforme a regra **Termux controla; Debian executa; Android compartilha arquivos**.

Instalação do modelo padrão Qwen3 0.6B Q4_K_M:

```bash
cd ~/parametrIX
npm run llm:install-qwen
```

Variantes opcionais Qwen2.5 0.5B:

```bash
MODEL_VARIANT=coder npm run llm:install-qwen
MODEL_VARIANT=instruct npm run llm:install-qwen
```

O script instala também `llama-server` e imprime o comando para iniciá-lo em `127.0.0.1:11435`; mantenha esse processo dentro do Debian/proot. O runner escolhe a variante solicitada pelo perfil especialista quando ela existe. Se não existir, pode usar um GGUF alternativo instalado; o campo `modelVariant`, o modelo no VUC e `modelUsed` devem identificar o arquivo realmente executado, não apenas a preferência do especialista.

O endpoint Harness é `POST /api/harness/run`. O Harness monta a trajetória e o contexto primeiro; o Qwen local é invocado apenas quando o usuário seleciona o backend Qwen e o runtime local está disponível. Sem binário/pesos/endpoint, a UI deve mostrar configuração necessária ou falha e não declarar inferência neural executada.

## Contrato de evidência

- `upstreamUsed=true` somente após resposta válida do backend Qwen.
- `qwenLocalBackend` identifica `llama-cpp-cli`, `local-http`, `ollama-local-http` ou `setup-needed`.
- A trajetória deve registrar inferência real, falha ou dependência ausente.
- O modo embarcado declara `executionMode=deterministic-harness` e `llmInferenceExecuted=false`.
- VUC deve identificar a variante GGUF realmente executada e a proveniência RAG.
- Não promover `UNVERIFIED` para `PASS` por existir hash, RAG ou resposta de LLM.

## Aceite

A UI do AgentHarnessDock e do MobileCadAssistantSheet deve mostrar um estado explícito: Harness determinístico sem inferência neural; Qwen com inferência executada e modelo usado; ou Qwen não executado com motivo/erro. O painel MCP descobre o catálogo HTTP, diferencia ferramentas CD1 e executa chamadas remotas pelo gateway real.

1. A UI distingue Harness determinístico, Qwen GGUF local e provedores remotos.
2. O diagnóstico identifica Node >=24.15.0, binário llama.cpp, cada variante GGUF, RAG e endpoints HTTP locais em :11435/:8080/:11434.
3. O runner respeita a variante solicitada e reporta o modelo efetivamente executado.
4. Sem pesos ou backend, nenhuma inferência Qwen é anunciada como executada.
5. Testes cobrem seleção de variante, fallback, diagnóstico e estados da interface.
6. O VUC registra a execução real, sem substituir validação geométrica ou revisão humana.
