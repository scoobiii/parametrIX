# Empacotamento Multi-Alvo: Pacote NPM, Docker, Termux Nativo (Qwen + VUC) e Android PWA / APK

Este guia descreve os quatro formatos oficiais de distribuição do **ParametrIX CAD Studio**:

1. **Pacote NPM + CLI (`parametrix`)**
2. **Contêiner Docker / Docker Compose**
3. **Mobile Android — Termux + proot Debian Nativo (`Qwen 0.5B + VUC`)**
4. **Android Primeiro Nível — PWA Instalável & TWA/APK**

---

## 1. Pacote NPM & CLI (`parametrix`)

O arquivo `package.json` expõe o binário executável `./bin/parametrix-cli.mjs` via campo `"bin"`:

```bash
# Validar empacotamento sem publicar
npm run pack:check

# Testar a CLI localmente
node ./bin/parametrix-cli.mjs doctor
node ./bin/parametrix-cli.mjs vuc
node ./bin/parametrix-cli.mjs serve
```

---

## 2. Docker & Docker Compose

O `Dockerfile` usa imagem oficial `node:22-bookworm-slim`, pré-executa `npm run build` (gerando PWA e bundle de produção) e inicia `tsx server.ts` na porta `3000` com volume persistente para `/app/data` (SQLite offline) e `/app/proof` (certificados VUC).

```bash
# Build e execução via Compose
docker compose up --build -d

# Verificar saúde e certificado VUC
curl -fsS http://127.0.0.1:3000/api/local-llm/diagnostics
curl -fsS http://127.0.0.1:3000/api/vuc/latest-proof
```

---

## 3. Termux + proot-Debian (Qwen 0.5B + VUC Nativo Anti-Crash)

No Android com **Termux + proot-distro Debian (`aarch64`)**, nunca execute o Node do Termux (`/data/data/com.termux/files/usr/bin/node`) nem scripts com `exit` ou `pkill`:

```bash
export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH
bash scripts/termux_qwen_vuc_native.sh
```

O script `scripts/termux_qwen_vuc_native.sh` é resumável e executa:
1. `bash scripts/onboard_anticagada.sh` para validar Node >= 22 Linux ARM64 e binding Rolldown;
2. `npm run vuc:proof` para emitir prova formal **SHA-256 + Ed25519** em `proof/vuc-latest.json`;
3. `tsx server.ts` com `NODE_OPTIONS="--max-old-space-size=384"` caso o usuário passe `--serve`.

---

## 4. Android App de Primeiro Nível (PWA Offline + APK via Bubblewrap TWA)

O ParametrIX já embarca **Service Worker Workbox** (`vite-plugin-pwa`), ícones reais (`192x192`, `512x512`, `maskable 512x512`, `apple-touch-icon`), manifest completo e botão de instalação nativo na barra superior.

Para empacotar a versão instalada em **`.apk` Android assinado** apontando para o seu domínio HTTPS (ex. Cloud Run ou GitHub Pages + backend):

```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://SEU_DOMINIO/manifest.webmanifest
bubblewrap build
```

Consulte também [`docs/ONBOARD_PLATFORMS.md`](./ONBOARD_PLATFORMS.md) (autodetecção Mobile/Desktop/VM/Container/Servidor) e [`docs/ENV_CREDENTIALS_GUIDE.md`](./ENV_CREDENTIALS_GUIDE.md) para configurar OAuth e provedores opcionais.
