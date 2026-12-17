import { computeDeterministicVucHash } from './vucHash';

export type OnboardPlatformProfileId =
  | 'mobile-lite'
  | 'wsl2-desktop'
  | 'windows-desktop'
  | 'macos-desktop'
  | 'linux-vm'
  | 'container-runtime'
  | 'server-baremetal'
  | 'linux-desktop'
  | 'unsupported';

export type OnboardPlatformCategory = 'mobile' | 'desktop' | 'vm' | 'container' | 'server' | 'unknown';

export type OnboardHypervisorType =
  | 'none'
  | 'proot'
  | 'wsl2'
  | 'kvm-qemu'
  | 'vmware'
  | 'virtualbox'
  | 'hyper-v'
  | 'xen'
  | 'parallels'
  | 'docker'
  | 'podman'
  | 'lxc'
  | 'cloud-sandbox';

export type Cd1ArchitecturalRole =
  | 'field-capture-lite'
  | 'workstation-cad-cam'
  | 'compute-vision-gis-node'
  | 'ci-ephemeral-runner';

export interface HostEnvironmentSignals {
  platform: string; // process.platform ('linux' | 'darwin' | 'win32' | ...)
  arch: string; // process.arch ('x64' | 'arm64' | ...)
  distro: string;
  nodeVersion: string;
  nodeExecPath?: string;
  cpuCount: number;
  totalMemoryMiB: number;
  freeMemoryMiB: number;
  prefixEnv?: string;
  androidRootPresent?: boolean;
  isProot?: boolean;
  procVersion?: string;
  cpuInfo?: string;
  dmiVendor?: string;
  dmiProduct?: string;
  systemdDetectVirt?: string;
  hasDockerEnv?: boolean;
  hasContainerEnv?: boolean;
  cgroupContent?: string;
  hasDesktopDisplay?: boolean;
  isCiEnv?: boolean;
  hasGpuDevice?: boolean;
}

export interface PlatformOnboardProfile {
  schema: 'parametrix.platform-onboard.v3';
  profile: OnboardPlatformProfileId;
  category: OnboardPlatformCategory;
  hypervisor: OnboardHypervisorType;
  label: string;
  supported: boolean;
  nodeSupported: boolean;
  termuxNodeConflict: boolean;
  hardwareHint: string;
  cd1Role: Cd1ArchitecturalRole;
  recommendedHeapMb: number;
  recommendedWorkers: number;
  recommendedStepTimeoutMs: number;
  recommendedPathPrefix: string | null;
  recommendedStartCommand: string;
  recommendedVerifyCommand: string;
  notes: string[];
  vucHash: string;
}

function parseNodeMajor(version: string): number {
  const clean = version.replace(/^v/i, '').trim();
  const major = Number(clean.split('.')[0]);
  return Number.isFinite(major) ? major : 0;
}

function detectHypervisor(signals: HostEnvironmentSignals): OnboardHypervisorType {
  const virt = (signals.systemdDetectVirt ?? '').toLowerCase().trim();
  const procVer = (signals.procVersion ?? '').toLowerCase();
  const vendorProduct = `${signals.dmiVendor ?? ''} ${signals.dmiProduct ?? ''}`.toLowerCase();
  const cgroup = (signals.cgroupContent ?? '').toLowerCase();
  const cpu = (signals.cpuInfo ?? '').toLowerCase();

  if (signals.isProot) return 'proot';
  if (procVer.includes('microsoft') || procVer.includes('wsl') || virt === 'wsl') return 'wsl2';
  if (signals.hasDockerEnv || virt === 'docker' || cgroup.includes('docker')) return 'docker';
  if (signals.hasContainerEnv || virt === 'podman' || cgroup.includes('libpod')) return 'podman';
  if (virt === 'lxc' || cgroup.includes('lxc')) return 'lxc';
  if (
    virt === 'kvm' ||
    virt === 'qemu' ||
    vendorProduct.includes('qemu') ||
    vendorProduct.includes('kvm') ||
    vendorProduct.includes('bochs') ||
    vendorProduct.includes('google compute')
  ) {
    return 'kvm-qemu';
  }
  if (virt === 'vmware' || vendorProduct.includes('vmware')) return 'vmware';
  if (virt === 'oracle' || vendorProduct.includes('virtualbox') || vendorProduct.includes('innotek')) {
    return 'virtualbox';
  }
  if (virt === 'microsoft' || vendorProduct.includes('hyper-v') || vendorProduct.includes('virtual machine')) {
    return 'hyper-v';
  }
  if (virt === 'xen' || vendorProduct.includes('xen')) return 'xen';
  if (virt === 'parallels' || vendorProduct.includes('parallels')) return 'parallels';
  if (signals.isCiEnv || cgroup.includes('kubepods') || cgroup.includes('containerd')) {
    return 'cloud-sandbox';
  }
  if (cpu.includes('hypervisor')) return 'kvm-qemu';
  return 'none';
}

function detectEnterpriseServerHardware(signals: HostEnvironmentSignals): string | null {
  const vendorProduct = `${signals.dmiVendor ?? ''} ${signals.dmiProduct ?? ''}`.trim();
  const lower = vendorProduct.toLowerCase();
  if (/(x3550|system x|ibm|lenovo thinksystem)/.test(lower)) {
    return vendorProduct;
  }
  if (/(poweredge|proliant|supermicro|rack|blade|xeon|epyc)/.test(lower)) {
    return vendorProduct;
  }
  return null;
}

function computeRecommendedHeapMb(
  profile: OnboardPlatformProfileId,
  totalMemoryMiB: number,
  freeMemoryMiB: number
): number {
  if (profile === 'mobile-lite') {
    return 384;
  }
  const safeBudget = Math.max(512, Math.floor(Math.min(totalMemoryMiB * 0.5, Math.max(freeMemoryMiB * 0.75, 1024))));
  if (profile === 'server-baremetal') {
    return Math.min(4096, Math.max(1024, safeBudget));
  }
  if (profile === 'linux-vm' || profile === 'container-runtime') {
    return Math.min(2048, Math.max(768, safeBudget));
  }
  return Math.min(3072, Math.max(1024, safeBudget));
}

export function detectPlatformOnboardProfile(signals: HostEnvironmentSignals): PlatformOnboardProfile {
  const platform = signals.platform;
  const arch = signals.arch;
  const nodeMajor = parseNodeMajor(signals.nodeVersion);
  const nodeSupported = nodeMajor >= 22;

  const prefix = signals.prefixEnv ?? '';
  const isTermuxEnv = prefix.startsWith('/data/data/com.termux') || prefix.includes('/com.termux/');
  const isAndroidHost = Boolean(signals.androidRootPresent) || isTermuxEnv || Boolean(signals.isProot);
  const termuxNodeConflict = Boolean(
    signals.nodeExecPath && signals.nodeExecPath.includes('/com.termux/')
  );

  const hypervisor = detectHypervisor(signals);
  const serverHardware = detectEnterpriseServerHardware(signals);
  const supportedArch = ['x64', 'arm64'].includes(arch);

  let profile: OnboardPlatformProfileId = 'unsupported';
  let category: OnboardPlatformCategory = 'unknown';
  let label = `Plataforma não homologada (${platform}/${arch})`;
  let cd1Role: Cd1ArchitecturalRole = 'workstation-cad-cam';
  let hardwareHint = serverHardware ?? `${signals.distro} (${platform}/${arch}, ${signals.cpuCount} vCPU)`;
  const notes: string[] = [];

  if (isAndroidHost) {
    profile = 'mobile-lite';
    category = 'mobile';
    label = 'Android Termux / proot-distro Debian (MOBILE_LITE)';
    cd1Role = 'field-capture-lite';
    notes.push('Use Node >= 22 Linux ARM64 (/usr/local/node22/bin/node); evite Node do Termux em proot.');
    if (termuxNodeConflict) {
      notes.push('CONFLITO DETECTADO: processo usando Node do Termux quebra rolldown/dlopen dentro do proot.');
    }
  } else if (platform === 'win32' && supportedArch) {
    profile = 'windows-desktop';
    category = 'desktop';
    label = `Windows Desktop (${arch})`;
    cd1Role = 'workstation-cad-cam';
    notes.push('Use PowerShell ou Git Bash com Node >= 22; para fluxos GIS/OpenCV Linux nativos, WSL2 é recomendado.');
  } else if (platform === 'darwin' && supportedArch) {
    profile = 'macos-desktop';
    category = 'desktop';
    label = arch === 'arm64' ? 'macOS Apple Silicon Desktop (arm64)' : 'macOS Intel Desktop (x64)';
    cd1Role = 'workstation-cad-cam';
    notes.push('Node >= 22 via Homebrew/NVM suportado; FreeCAD e GDAL opcionais via brew.');
  } else if (platform === 'linux' && supportedArch) {
    if (hypervisor === 'wsl2') {
      profile = 'wsl2-desktop';
      category = 'desktop';
      label = `Windows WSL2 Linux Desktop (${arch})`;
      cd1Role = 'workstation-cad-cam';
      notes.push('WSL2 detectado: prefira clonar o repositório em ~/parametrIX (filesystem Linux) para máxima velocidade I/O.');
    } else if (
      hypervisor === 'docker' ||
      hypervisor === 'podman' ||
      hypervisor === 'lxc' ||
      hypervisor === 'cloud-sandbox'
    ) {
      profile = 'container-runtime';
      category = 'container';
      label = `Container / Sandbox (${hypervisor.toUpperCase()} · ${arch})`;
      cd1Role = 'ci-ephemeral-runner';
      notes.push('Ambiente containerizado detectado: persistência SQLite deve apontar para volume montado se precisar reter estado.');
    } else if (
      hypervisor === 'kvm-qemu' ||
      hypervisor === 'vmware' ||
      hypervisor === 'virtualbox' ||
      hypervisor === 'hyper-v' ||
      hypervisor === 'xen' ||
      hypervisor === 'parallels'
    ) {
      profile = 'linux-vm';
      category = 'vm';
      label = `Máquina Virtual Linux (${hypervisor.toUpperCase()} · ${arch})`;
      cd1Role = 'compute-vision-gis-node';
      notes.push(`Hypervisor ${hypervisor} detectado: adequado para servidor ParametrIX, CI local, GIS e processamento de visão computacional.`);
    } else if (serverHardware || !signals.hasDesktopDisplay) {
      profile = 'server-baremetal';
      category = 'server';
      label = serverHardware
        ? `Servidor Bare-Metal (${serverHardware} · ${arch})`
        : `Servidor Linux Headless (${arch})`;
      cd1Role = 'compute-vision-gis-node';
      hardwareHint = serverHardware ?? `Linux Server Headless (${signals.cpuCount} CPU, ${signals.totalMemoryMiB} MiB RAM)`;
      notes.push('Servidor headless/bare-metal detectado: ideal como nó pesado CD1 (OpenCV, YOLO/SAM, OCR, COLMAP, PDAL, GDAL, FreeCAD).');
    } else {
      profile = 'linux-desktop';
      category = 'desktop';
      label = `Linux Desktop Workstation (${arch})`;
      cd1Role = 'workstation-cad-cam';
      notes.push('Workstation Linux com sessão gráfica detectada: suporta viewer 3D WebGL, FreeCAD, QGIS e testes paralelos.');
    }
  } else {
    notes.push(`Plataforma ${platform}/${arch} fora da matriz homologada (Linux/macOS/Windows x64/arm64).`);
  }

  if (signals.hasGpuDevice) {
    notes.push('GPU detectada no host: aceleração disponível para visão computacional e inferência local Qwen/Ollama.');
  }

  const supported = profile !== 'unsupported';
  const recommendedHeapMb = computeRecommendedHeapMb(profile, signals.totalMemoryMiB, signals.freeMemoryMiB);
  const recommendedWorkers =
    profile === 'mobile-lite' ? 1 : Math.max(1, Math.min(4, Math.floor(signals.cpuCount / 2) || 1));
  const recommendedStepTimeoutMs = profile === 'mobile-lite' ? 90000 : 30000;
  const recommendedPathPrefix =
    profile === 'mobile-lite' ? 'export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH' : null;

  const recommendedStartCommand =
    profile === 'windows-desktop'
      ? `set NODE_OPTIONS=--max-old-space-size=${recommendedHeapMb} && npm run dev`
      : profile === 'mobile-lite'
        ? `export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH && NODE_OPTIONS="--max-old-space-size=${recommendedHeapMb}" npm run dev`
        : `NODE_OPTIONS="--max-old-space-size=${recommendedHeapMb}" npm run dev`;

  const recommendedVerifyCommand =
    'npm run onboard && npm run lint && npm test -- --run --coverage --coverage.thresholds.lines=100 --coverage.thresholds.functions=100 --coverage.thresholds.branches=100 --coverage.thresholds.statements=100 && npm run audit:cad && npm run build && npm run vuc:proof';

  const vucHash = computeDeterministicVucHash('PLATFORM_ONBOARD_V3', {
    profile,
    category,
    hypervisor,
    platform,
    arch,
    nodeMajor,
    supported,
    recommendedHeapMb,
    cd1Role,
  });

  return {
    schema: 'parametrix.platform-onboard.v3',
    profile,
    category,
    hypervisor,
    label,
    supported,
    nodeSupported,
    termuxNodeConflict,
    hardwareHint,
    cd1Role,
    recommendedHeapMb,
    recommendedWorkers,
    recommendedStepTimeoutMs,
    recommendedPathPrefix,
    recommendedStartCommand,
    recommendedVerifyCommand,
    notes,
    vucHash,
  };
}
