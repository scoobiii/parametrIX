# Guia Oficial de Credenciais, OAuth e Chaves (.env) — ParametrIX CAD Studio

Este documento detalha onde obter cada variável exibida no painel de variáveis de ambiente e no `.env.example`, quais scopes configurar e qual URL de callback registrar.

> **Importante:** Nunca commite `.env`, tokens ou segredos no GitHub (`scoobiii/parametrIX`). Preencha-os apenas no painel de segredos da plataforma ou em `.env` local (ignorado pelo `.gitignore`).

---

## 1. Variáveis Principais da Aplicação & Runtime

| Variável | Uso no ParametrIX | Onde obter |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Motor multimodal Gemini para geração de briefings CAD, OCR de desenhos e assistência multi-agente. | **Google AI Studio** → [aistudio.google.com/apikey](https://aistudio.google.com/apikey) → *Create API key*. |
| `APP_URL` | URL pública/base usada para links internos e `redirect_uri` de OAuth (`/auth/callback`). | Injetada automaticamente no runtime em nuvem; localmente defina `http://127.0.0.1:3000`. |

---

## 2. Login Único (OAuth 2.0) — Multi-Provedor (`POST /auth/callback`)

O popup **"Iniciar Sessão"** funciona imediatamente com **Google Login** ou **E-mail/Senha proprietário offline SQLite**, sem bloquear você. Caso queira habilitar login corporativo adicional via **Microsoft**, **Oracle** ou **Zoho**, configure as credenciais abaixo apontando o **Redirect URI** para:

```text
${APP_URL}/auth/callback
```
*(Exemplo local: `http://127.0.0.1:3000/auth/callback`)*

### Microsoft Entra ID (Azure AD)
- **Portal:** [portal.azure.com](https://portal.azure.com) → *Microsoft Entra ID* → *App registrations* → *New registration*.
- **Redirect URI (Web):** `${APP_URL}/auth/callback`.
- **Scopes:** `openid profile email User.Read`.
- **Variáveis:**
  - `MICROSOFT_OAUTH_CLIENT_ID`: *Application (client) ID* na aba *Overview*.
  - `MICROSOFT_OAUTH_CLIENT_SECRET`: *Certificates & secrets* → *New client secret* (copiar o *Value*).

### Oracle Cloud Infrastructure (OCI IAM / Identity Domains)
- **Portal:** [cloud.oracle.com](https://cloud.oracle.com) → *Identity & Security* → *Domains* → selecionar domínio padrão → *Integrated applications* → *Add application* → *Confidential Application*.
- **Redirect URI:** `${APP_URL}/auth/callback` (habilitar *Authorization Code*).
- **Variáveis:**
  - `ORACLE_OAUTH_CLIENT_ID`: *Client ID* da aplicação confidencial.
  - `ORACLE_OAUTH_CLIENT_SECRET`: *Client Secret*.
  - `ORACLE_OAUTH_AUTH_URL`: `<URL_DOMINIO_OCI>/oauth2/v1/authorize`
  - `ORACLE_OAUTH_TOKEN_URL`: `<URL_DOMINIO_OCI>/oauth2/v1/token`
  - `ORACLE_OAUTH_USERINFO_URL`: `<URL_DOMINIO_OCI>/oauth2/v1/userinfo`

### Zoho Accounts (OneAuth / ERP & CRM)
- **Portal:** [api-console.zoho.com](https://api-console.zoho.com) → *Add Client* → *Server-based Applications*.
- **Authorized Redirect URI:** `${APP_URL}/auth/callback`.
- **Variáveis:**
  - `ZOHO_OAUTH_CLIENT_ID`: *Client ID* gerado no Zoho API Console.
  - `ZOHO_OAUTH_CLIENT_SECRET`: *Client Secret*.
  - `ZOHO_OAUTH_DOMAIN`: `accounts.zoho.com` (ou `accounts.zoho.eu` / `accounts.zoho.in` conforme região da conta).

---

## 3. Chaves Opcionais de Modelos de Fronteira (Chat Harness & Produção)

Por padrão, **nenhuma chave é obrigatória** para rodar o ParametrIX: o **Harness SimpleTool + RAG determinístico** e o roteador **PersonaPlex WebGPU/WASM** operam sem download de pesos Qwen nem chaves pagas. A inferência Qwen GGUF é opcional e só ocorre com pesos e backend local ativos. Preencha apenas os provedores externos que desejar acionar por API ou por chave de sessão:

| Variável | Provedor | Onde obter a API Key | Endpoint padrão no Harness |
| :--- | :--- | :--- | :--- |
| `DEEPSEEK_API_KEY` | DeepSeek (Flash / V4) | [platform.deepseek.com/api_keys](https://platform.deepseek.com/api_keys) | `https://api.deepseek.com/v1` |
| `OPENAI_API_KEY` | OpenAI | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) | `https://api.openai.com/v1` |
| `ANTHROPIC_API_KEY` | Anthropic Claude | [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys) | `https://api.anthropic.com/v1` |
| `XAI_API_KEY` | xAI Grok | [console.x.ai](https://console.x.ai) | `https://api.x.ai/v1` |
| `QWEN_API_KEY` | Alibaba Cloud Model Studio (opcional para Qwen Cloud) | [modelstudio.console.alibabacloud.com](https://modelstudio.console.alibabacloud.com) | `https://dashscope.aliyuncs.com/compatible-mode/v1`; o llama-server local não exige chave |
| `QWEN_BASE_URL` | Endpoint Qwen local ou HTTPS allowlisted | Configuração local no Debian/proot | `http://127.0.0.1:11435/v1` (padrão); `:8080` alternativo ou `:11434/v1` Ollama |

---

## 4. Verificação do Runtime Local Qwen GGUF (Zero-Key)

No painel **Ecossistema → Compute (20%)**, o **Diagnóstico Automático Qwen GGUF** inspeciona `GET /api/local-llm/diagnostics` em tempo real (arquitetura ARM64/x64, Node >=24.15.0, Debian/proot, binários `llama-completion`/`llama-cli`/`llama-server`/`ollama`, pesos `.gguf`, RAG JSONL + playbook `-ctk q8_0 -ctv q8_0 --flash-attn`) e testa também os endpoints locais `:11435`, `:8080` e Ollama `:11434`, exibindo os modelos anunciados. Endpoint/model listados significam disponibilidade HTTP, não inferência executada; a UI só confirma Qwen após uma resposta não vazia do backend.
