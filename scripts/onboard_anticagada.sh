#!/usr/bin/env bash
# ParametrIX Multi-Platform Onboard (anti-crash, somente leitura, sem exit abrupto e sem pkill/kill).
# Autodetecta: Android Termux/proot (MOBILE_LITE), Desktop (Linux/macOS/Windows/WSL2),
# VMs (KVM/QEMU, VMware, VirtualBox, Hyper-V, Xen), Containers (Docker/Podman/LXC) e Servidores Bare-Metal (ex: IBM x3550 M2).

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || true

# Em Termux/proot-distro Debian, prioriza automaticamente /usr/local/node22/bin se existir
if [ -d "/usr/local/node22/bin" ]; then
  export PATH="/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH"
fi

if ! command -v node >/dev/null 2>&1; then
  echo "BLOCKED: Node.js (>= 22) não encontrado no PATH."
  echo "Consulte docs/ONBOARD_PLATFORMS.md para instalar o runtime na sua plataforma (Mobile, Desktop, VM ou Servidor)."
  return 1 2>/dev/null || false
else
  node scripts/diagnose-environment.mjs --human "$@"
fi
