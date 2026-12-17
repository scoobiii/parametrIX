# Onboard Multiplataforma — Mobile, Desktop, VM, Container e Servidor Bare-Metal

O comando oficial **`npm run onboard`** (via [`scripts/onboard_anticagada.sh`](../scripts/onboard_anticagada.sh) e [`scripts/diagnose-environment.mjs`](../scripts/diagnose-environment.mjs)) e o endpoint REST **`GET /api/system/onboard-profile`** (implementado no kernel determinístico [`src/kernel/platformOnboard.ts`](../src/kernel/platformOnboard.ts)) fazem **autodetecção somente leitura e anti-crash** da plataforma onde o ParametrIX está rodando.

> **Política anti-crash:** o onboard **nunca** usa `pkill` ou `kill`, **nunca** instala pacotes sem autorização e **nunca** altera seu sistema. Ele apenas mede o ambiente real, detecta conflitos (como o Node do Termux dentro do `proot`) e informa os parâmetros exatos recomendados.

---

## 1. Matriz de Plataformas Autodetectadas

| Perfil (`profile`) | Categoria | Ambientes Detectados | Papel na Arquitetura CD1 | Heap Recomendado | Timeout STEP/OCCT |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `mobile-lite` | `mobile` | Android Termux + `proot-distro` Debian (`arm64`) | `field-capture-lite` (captura QField/campo) | `384 MB` | `90 000 ms` |
| `linux-desktop` | `desktop` | Workstation Linux com X11/Wayland (`x64`/`arm64`) | `workstation-cad-cam` (Viewer 3D + FreeCAD/QGIS) | `1024–3072 MB` | `30 000 ms` |
| `wsl2-desktop` | `desktop` | Windows 10/11 + WSL2 (`x64`/`arm64`) | `workstation-cad-cam` | `1024–3072 MB` | `30 000 ms` |
| `windows-desktop` | `desktop` | Windows nativo PowerShell/Git Bash (`x64`/`arm64`) | `workstation-cad-cam` | `1024–3072 MB` | `30 000 ms` |
| `macos-desktop` | `desktop` | macOS Apple Silicon (`arm64`) ou Intel (`x64`) | `workstation-cad-cam` | `1024–3072 MB` | `30 000 ms` |
| `linux-vm` | `vm` | Máquinas Virtuais **KVM/QEMU, VMware, VirtualBox, Hyper-V, Xen, Parallels, Cloud VM** | `compute-vision-gis-node` (servidor + CV/GIS) | `768–2048 MB` | `30 000 ms` |
| `container-runtime` | `container` | **Docker, Podman, LXC, Kubernetes, Cloud Run, GitHub Actions** | `ci-ephemeral-runner` | `768–2048 MB` | `30 000 ms` |
| `server-baremetal` | `server` | Servidores físicos headless (ex.: **IBM System x3550 M2**, Xeon, PowerEdge, ProLiant, Supermicro) | `compute-vision-gis-node` (nó pesado OpenCV/YOLO/SAM/COLMAP/PDAL/GDAL/FreeCAD) | `1024–4096 MB` | `30 000 ms` |

---

## 2. Como a Autodetecção Funciona (Sinais Reais do Host)

O detector lê exclusivamente sinais reais do sistema operacional — sem adivinhação nem mocks:

1. **Mobile / Android / proot:** verifica `PREFIX` (`com.termux`), `/system/build.prop`, `ANDROID_ROOT`, `PROOT_TMP_DIR` e `/proc/self/maps`. Também detecta imediatamente o **conflito de binário Termux Node** (`/data/data/com.termux/files/usr/bin/node`), que quebra `rolldown`/dlopen dentro do `proot`.
2. **WSL2 / Windows / macOS:** identifica `process.platform` (`win32`, `darwin`, `linux`) e `/proc/version` (`Microsoft` / `WSL`).
3. **Hypervisors & VMs:** cruza `systemd-detect-virt`, `/sys/class/dmi/id/sys_vendor`, `/sys/class/dmi/id/product_name` e flag `hypervisor` em `/proc/cpuinfo` para distinguir **KVM/QEMU**, **VMware**, **VirtualBox**, **Hyper-V**, **Xen** e **Parallels**.
4. **Containers & Sandboxes:** detecta `/.dockerenv`, `/run/.containerenv`, `/proc/1/cgroup` (`docker`, `libpod`, `lxc`, `kubepods`, `containerd`) e variáveis `CI` / `GITHUB_ACTIONS` / `K_SERVICE`.
5. **Servidores Bare-Metal (ex. IBM x3550 M2) vs Linux Desktop:** verifica assinatura DMI do chassi (`IBM`, `System x`, `x3550`, `PowerEdge`, `ProLiant`, `Supermicro`, `Xeon`, `EPYC`) e presença de sessão gráfica (`DISPLAY`, `WAYLAND_DISPLAY`, `XDG_CURRENT_DESKTOP`).
6. **Toolchain Nativa CAD/CV/GIS/LLM (opcional, honesta):** mede presença real de `python3`, `freecadcmd`, `gdalinfo`, `pdal`, `colmap`, `tesseract`, `ollama`, `llama-server`, `docker`, `nvidia-smi`, `qwen` e `k6`. Ferramentas ausentes aparecem como `INFO` (não bloqueiam o app web/Node).

---

## 3. Comandos Rápidos por Plataforma

### A) Android Termux + proot-distro Debian (`mobile-lite`)

```bash
export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH
npm run onboard
NODE_OPTIONS="--max-old-space-size=384" npm run dev
```

### B) Linux Desktop Workstation (`linux-desktop`) ou VM Linux (`linux-vm`: KVM / VMware / VirtualBox / Hyper-V)

```bash
npm run onboard
npm run dev
```

> Para diagnóstico em JSON (integração com scripts/Ansible/CI) ou gravação da evidência em `proof/environment-diagnostic.json`:
> ```bash
> node scripts/diagnose-environment.mjs --human --write-proof
> node scripts/diagnose-environment.mjs
> ```

### C) Servidor Bare-Metal CD1 — IBM System x3550 M2 (`server-baremetal`)

```bash
npm run onboard
bash scripts/geo/doctor.sh
NODE_OPTIONS="--max-old-space-size=4096" npm run dev
```

Consulte também [`docs/CD1_GEOSPATIAL_RUNTIME.md`](./CD1_GEOSPATIAL_RUNTIME.md) para instalar o stack GIS/fotogrametria Debian (`scripts/geo/install_debian.sh`).

### D) Windows Nativo (`windows-desktop`) e WSL2 (`wsl2-desktop`)

No **Windows PowerShell / CMD** (sem depender de `bash`):
```powershell
node scripts/diagnose-environment.mjs --human
npm run dev
```

No **WSL2 (Ubuntu/Debian)** (recomendado para máxima velocidade I/O e ferramentas Linux nativas):
```bash
npm run onboard
npm run dev
```

### E) macOS Apple Silicon / Intel (`macos-desktop`)

```bash
npm run onboard
npm run dev
```

### F) Docker / Podman (`container-runtime`)

```bash
docker compose up --build -d
curl -fsS http://127.0.0.1:3000/api/system/onboard-profile
```

---

## 4. API REST & Verificação Formal VUC

Com o servidor ParametrIX rodando na porta `3000`, qualquer cliente, dashboard ou agente MCP pode consultar o perfil detectado ao vivo com certificado **SHA-256 + Ed25519**:

```bash
curl -s http://127.0.0.1:3000/api/system/onboard-profile
```

Campos principais retornados:
- `profile.profile`: identificador canônico (`mobile-lite`, `linux-desktop`, `wsl2-desktop`, `windows-desktop`, `macos-desktop`, `linux-vm`, `container-runtime`, `server-baremetal`).
- `profile.hypervisor`: hypervisor ou runtime detectado (`none`, `proot`, `wsl2`, `kvm-qemu`, `vmware`, `virtualbox`, `hyper-v`, `xen`, `docker`, `podman`, `lxc`, `cloud-sandbox`).
- `profile.cd1Role`: papel automático na arquitetura distribuída CD1.
- `profile.recommendedHeapMb`, `profile.recommendedWorkers`, `profile.recommendedStepTimeoutMs`, `profile.recommendedStartCommand`.
- `certificate`: certificado formal VUC **Ed25519** verificável via `POST /api/vuc/formal-verify`.

---

## 5. Gate Obrigatório de Validação (Local, Desktop, VM e CI)

```bash
npm run onboard && npm run lint && npm test -- --run --coverage --coverage.thresholds.lines=100 --coverage.thresholds.functions=100 --coverage.thresholds.branches=100 --coverage.thresholds.statements=100 && npm run audit:cad && npm run build && npm run vuc:proof
```
