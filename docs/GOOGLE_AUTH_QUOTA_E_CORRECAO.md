# Diagnóstico e Correção: Login Google Cancelado e Cota Gratuita Google

Este documento explica **a causa exata** do erro exibido na tela de login móvel (`"Login Google cancelado antes da conclusão."`) e do bloqueio de faturamento `[OR_BACR2_59]`, além das correções aplicadas no código e de como todo cliente Google opera **100% na cota gratuita** sem necessidade de cartão de crédito.

---

## 1. Causa raiz do erro `"Login Google cancelado antes da conclusão."`

Nos testes em dispositivos Android dentro da visualização incorporada do Google AI Studio (`aistudio.google.com` exibindo o app em `<iframe>`), dois fatores técnicos causavam a interrupção do login (`auth/popup-closed-by-user` / `auth/cancelled-popup-request`):

1. **Escopo restrito do Google Drive acoplado ao login inicial (`src/firebase.ts`)**:
   - Anteriormente, `googleProvider` solicitava `https://www.googleapis.com/auth/drive.file` e o escopo restrito `https://www.googleapis.com/auth/drive.readonly` já no botão **Entrar com Google**.
   - Contas Google comuns recebem aviso de *"App não verificado pelo Google"* ou bloqueio de consentimento em escopos restritos do Drive; quando o usuário ou o navegador fecha essa tela intermediária, o Firebase retorna `auth/popup-closed-by-user`.
2. **Isolamento de pop-up em `<iframe>` mobile no Android Chrome (`AuthContext.tsx`)**:
   - Dentro do preview incorporado do AI Studio no Android Chrome, a partição de cookies/armazenamento de terceiros encerra a ligação `window.opener` do pop-up OAuth antes do retorno do token, gerando cancelamento imediato mesmo quando o usuário não fechou manualmente a janela.
   - Faltavam também inicialização explícita de `browserLocalPersistence`, consumo de `getRedirectResult(auth)` na montagem e instrução clara na UI para abrir o app em nova aba fora do `<iframe>`.

---

## 2. Todo cliente Google já possui Cota Gratuita (Free Tier)

O erro `[OR_BACR2_59]` (*"Não foi possível concluir a configuração de faturamento"*) acontece quando se tenta cadastrar um cartão ou perfil de pagamentos pago **sem necessidade**. Todo cliente Google já tem acesso automático às seguintes cotas gratuitas permanentes para usar o **ParametrIX**:

| Serviço Google | Cota Gratuita Padrão | Observação para o Operador |
| :--- | :--- | :--- |
| **Firebase Authentication (Login Google)** | Plano **Spark** gratuito (até **3.000 DAU** em contas Google) | Requer apenas escopos `email` + `profile` e domínio autorizado; **não exige cartão**. |
| **Cloud Firestore (Banco Nomeado Enterprise)** | **50.000 leituras/dia**, **40.000 escritas/dia**, **50.000 atualizações em tempo real/dia** | Reset diário automático à meia-noite (horário do Pacífico). Em caso de pico/offline, o SQLite local continua salvando tudo. |
| **Gemini API (AI Studio)** | Free Tier (**15 RPM / até 1.500 requisições/dia** nos modelos Flash/Lite) | Gerada gratuitamente no Google AI Studio via `GEMINI_API_KEY`; o Qwen Local + SimpleTool determinístico também roda 100% sem custo. |
| **SQLite Local Offline (`data/parametrix.sqlite`)** | Ilimitado localmente no servidor/dispositivo | Garante continuidade imediata mesmo sem rede ou antes da conclusão do OAuth. |

---

## 3. Correções aplicadas no projeto

1. **Separação de escopos no `src/firebase.ts`**:
   - `googleProvider` (usado no login inicial) agora solicita exclusivamente `email` e `profile` com `browserLocalPersistence` ativo — eliminando bloqueios de escopo restrito do Drive para clientes gratuitos.
   - `googleDriveProvider` foi separado para solicitar `https://www.googleapis.com/auth/drive.file` apenas sob demanda quando o usuário aciona a integração com o Google Drive.
2. **Diagnóstico claro + detecção de iframe mobile (`src/kernel/googleAuthDiagnostics.ts`, `src/contexts/AuthContext.tsx`, `src/components/OfflineAuthModal.tsx`)**:
   - Captura `getRedirectResult(auth)` na inicialização.
   - Traduz cada código (`auth/popup-closed-by-user`, `auth/popup-blocked`, `auth/unauthorized-domain`, `auth/operation-not-allowed`, `resource-exhausted`) para mensagem objetiva com **causa real** e **passos de correção**.
   - Quando detecta execução dentro de `<iframe>` mobile no AI Studio, exibe botão direto para **abrir o app em nova aba fora do preview** (resolvendo o isolamento de cookies/pop-up do Android Chrome), além da confirmação visível da **cota gratuita Google** e do botão **Continuar em modo offline SQLite**.
3. **Mensagens transparentes de cota na API Gemini (`server.ts`)**:
   - Respostas `429 / RESOURCE_EXHAUSTED` informam que o Free Tier reinicia automaticamente e que o motor local permanece ativo sem necessidade de faturamento pago.

---

## 4. Como o usuário corrige na prática em 10 segundos

1. Se estiver acessando no celular dentro do preview do AI Studio e o pop-up fechar sozinho: toque em **"Abrir app em nova aba fora do preview"** dentro do modal de login e selecione sua conta Google.
2. Se receber erro `auth/unauthorized-domain` em um novo domínio customizado: adicione o domínio em **Firebase Console > Authentication > Settings > Authorized domains** (funciona no plano gratuito Spark).
3. Não tente ativar perfil de faturamento pago caso apareça `[OR_BACR2_59]`: use a cota gratuita padrão do Google + modo SQLite offline normalmente.
