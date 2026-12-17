# ParametrIX MCP — contrato, acesso e operação

## Endpoint HTTP principal

O servidor ParametrIX usa JSON-RPC 2.0 em:

    POST http://127.0.0.1:<PORT>/api/mcp

A porta padrão do servidor é **3000**; a variável de ambiente `PORT` pode sobrescrevê-la. A porta **3001** é uma escolha operacional opcional, não o padrão do repositório.

O handler implementa `initialize` (protocolo `2024-11-05`), `notifications/initialized`, `ping`, `tools/list` e `tools/call`. O handshake está implementado em `server.ts`.

## Catálogo e limites de execução

O catálogo HTTP combina:
- `SERVER_MCP_TOOLS`, declaradas em `server.ts`: operações stateless executadas no servidor.
- `MCP_TOOLS_CATALOG`, declaradas em `src/kernel/mcpServer.ts`: operações do kernel. Ferramentas dependentes da cena 3D exigem uma sessão de navegador/relay; as ferramentas explicitamente stateless executam sem essa sessão.

`tools/list` no processo em execução é a fonte de verdade. Não presuma que uma ferramenta presente em um arquivo, onboarding ou cliente esteja registrada e executável: confirme sua presença em `tools/list` e teste `tools/call`.

## Inicialização e chamada

Inicie o backend dentro do Debian/proot:

```bash
mkdir -p data/cd1
PORT=3000 CD1_DATA_DIR="$PWD/data/cd1" npm run dev
```

Inicialize a sessão:

```bash
curl -sS http://127.0.0.1:3000/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"parametrix-client","version":"1.0"}}}'
```

Confirme a inicialização com a notificação MCP (sem `id`, portanto sem resposta JSON-RPC). O servidor responde **HTTP 202 Accepted** com corpo vazio; não tente interpretar um payload JSON nessa etapa:

```bash
curl -i -sS http://127.0.0.1:3000/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
```

Liste as ferramentas:

```bash
curl -sS http://127.0.0.1:3000/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
```

Chame uma ferramenta stateless:

```bash
curl -sS http://127.0.0.1:3000/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"cad_get_agent_onboarding","arguments":{}}}'
```

## CD1 GeoPackage — HTTP MCP integrado + STDIO direto

As ferramentas `cd1_init`, `cd1_list_layers`, `cd1_add_feature`, `cd1_add_evidence` e `cd1_validate` estão registradas no catálogo HTTP principal. O gateway encaminha as chamadas ao adaptador Python local, usando `CD1_DATA_DIR` e `CD1_PYTHON_BIN` (padrão `python3`). Instale GDAL/OGR no Debian com `npm run geo:install`.

Exemplo de validação pelo gateway HTTP:

```bash
curl -sS http://127.0.0.1:3000/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"cd1_validate","arguments":{}}}'
```

Se Python/GDAL/OGR ou o GeoPackage não estiverem disponíveis, a chamada retorna erro JSON-RPC; a ferramenta não simula PASS.

```bash
mkdir -p data/cd1
CD1_DATA_DIR="$PWD/data/cd1" npm run cd1:mcp
```

No GUI, o painel MCP consulta `tools/list` ao abrir, mescla ferramentas HTTP que não existem no catálogo local e mostra CD1 na categoria **CD1 Geoespacial**. Chamadas dessas ferramentas usam o gateway HTTP real e aparecem no log JSON-RPC.

O comando direto permanece em execução aguardando JSON-RPC STDIO. Use-o quando o cliente precisar do processo CD1 isolado. Para clientes conectados ao gateway HTTP, não é necessário iniciar um segundo processo: use `POST /api/mcp`. Consulte [CD1_LOCAL_MCP.md](CD1_LOCAL_MCP.md) para armazenamento, CRS, evidências e fluxo QField.

`scripts/hermes/parametrix_mcp_stdio.py` é o adaptador STDIO→HTTP genérico: ele encaminha o catálogo HTTP completo, incluindo CD1. `npm run cd1:mcp` inicia diretamente o servidor Python CD1 e não depende do backend HTTP.

## Configuração de clientes

Clientes HTTP locais devem apontar para `http://127.0.0.1:3000/api/mcp` (ou para a porta definida em `PORT`). O adaptador STDIO→HTTP pode ser iniciado com `PARAMETRIX_URL` e `MCP_TOKEN` configurados no ambiente:

```bash
PARAMETRIX_URL=http://127.0.0.1:3000 MCP_TOKEN="$MCP_TOKEN" \
  python3 scripts/hermes/parametrix_mcp_stdio.py
```

Não grave tokens em arquivos versionados, screenshots ou prompts.

## Acesso remoto e segurança

O acesso remoto por túnel é opcional. O túnel deve apontar para a mesma porta em que o backend está escutando. Quando `tunnelGuard` está ativo, apenas `POST /api/mcp` é exposto e o token Bearer configurado em `MCP_TOKEN` é obrigatório. Não exponha o processo CD1 STDIO diretamente à rede. O gateway HTTP usa o subprocesso local e aplica o mesmo tunnelGuard/MCP_TOKEN do endpoint principal.

A ferramenta MCP de briefing CAD recebe `base64Data`; não envie URLs arbitrárias como se fossem argumentos aceitos por ela. A ingestão por URL é um fluxo REST separado e deve manter os controles de SSRF, tamanho e timeout definidos no servidor.

## Critério de saúde do conector

Uma integração só é considerada operacional quando:
1. `initialize` responde com a versão de protocolo esperada;
2. `tools/list` retorna o catálogo realmente registrado;
3. cada ferramenta publicada tem schema compatível com seu handler;
4. `tools/call` produz resultado ou erro JSON-RPC tipado, sem sucesso simulado;
5. ferramentas que exigem navegador, arquivos ou binários informam dependências ausentes;
6. o teste de integração exercita o mesmo endpoint e processo usados em produção.

Consulte [TESTING.md](TESTING.md) e `scripts/k6/` para os gates automatizados.
