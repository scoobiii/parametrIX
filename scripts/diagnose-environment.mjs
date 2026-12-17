#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { cpus, freemem, totalmem } from 'node:os';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const ci = argv.includes('--ci');
const human = argv.includes('--human');
const writeProof = argv.includes('--write-proof');
const root = process.cwd();
const packagePath = join(root, 'package.json');
const lockPath = join(root, 'package-lock.json');
const errors = [];
const warnings = [];
const checks = [];

function add(id, status, detail, required = false) {
  checks.push({ id, status, detail, required });
  if (status === 'FAIL' && required) errors.push({ id, detail });
  if (status === 'WARN') warnings.push({ id, detail });
}

function commandVersion(command, args) {
  try {
    return execFileSync(command, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 5000,
    })
      .trim()
      .split('\n')[0];
  } catch {
    return null;
  }
}

function readTextSafe(filePath) {
  try {
    return readFileSync(filePath, 'utf8').trim();
  } catch {
    return '';
  }
}

function readJson(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function detectHypervisor(signals) {
  const virt = (signals.systemdDetectVirt || '').toLowerCase().trim();
  const procVer = (signals.procVersion || '').toLowerCase();
  const vendorProduct = `${signals.dmiVendor || ''} ${signals.dmiProduct || ''}`.toLowerCase();
  const cgroup = (signals.cgroupContent || '').toLowerCase();
  const cpu = (signals.cpuInfo || '').toLowerCase();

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
  if (signals.isCiEnv || cgroup.includes('kubepods') || cgroup.includes('containerd')) return 'cloud-sandbox';
  if (cpu.includes('hypervisor')) return 'kvm-qemu';
  return 'none';
}

function detectHostProfile(signals) {
  const { platform, arch, totalMemoryMiB, freeMemoryMiB, cpuCount } = signals;
  const prefix = signals.prefixEnv || '';
  const isTermux = prefix.startsWith('/data/data/com.termux') || prefix.includes('/com.termux/');
  const isAndroid = Boolean(signals.androidRootPresent) || isTermux || Boolean(signals.isProot);
  const termuxNodeConflict = Boolean(signals.nodeExecPath && signals.nodeExecPath.includes('/com.termux/'));
  const hypervisor = detectHypervisor(signals);
  const vendorProduct = `${signals.dmiVendor || ''} ${signals.dmiProduct || ''}`.trim();
  const isServerHw = /(x3550|system x|ibm|lenovo thinksystem|poweredge|proliant|supermicro|rack|blade|xeon|epyc)/i.test(
    vendorProduct
  );
  const supportedArch = ['x64', 'arm64'].includes(arch);

  let profile = 'unsupported';
  let category = 'unknown';
  let label = `Plataforma não homologada (${platform}/${arch})`;
  let cd1Role = 'workstation-cad-cam';

  if (isAndroid) {
    profile = 'mobile-lite';
    category = 'mobile';
    label = 'Android Termux / proot-distro Debian (MOBILE_LITE)';
    cd1Role = 'field-capture-lite';
  } else if (platform === 'win32' && supportedArch) {
    profile = 'windows-desktop';
    category = 'desktop';
    label = `Windows Desktop (${arch})`;
    cd1Role = 'workstation-cad-cam';
  } else if (platform === 'darwin' && supportedArch) {
    profile = 'macos-desktop';
    category = 'desktop';
    label = arch === 'arm64' ? 'macOS Apple Silicon Desktop (arm64)' : 'macOS Intel Desktop (x64)';
    cd1Role = 'workstation-cad-cam';
  } else if (platform === 'linux' && supportedArch) {
    if (hypervisor === 'wsl2') {
      profile = 'wsl2-desktop';
      category = 'desktop';
      label = `Windows WSL2 Linux Desktop (${arch})`;
      cd1Role = 'workstation-cad-cam';
    } else if (['docker', 'podman', 'lxc', 'cloud-sandbox'].includes(hypervisor)) {
      profile = 'container-runtime';
      category = 'container';
      label = `Container / Sandbox (${hypervisor.toUpperCase()} · ${arch})`;
      cd1Role = 'ci-ephemeral-runner';
    } else if (['kvm-qemu', 'vmware', 'virtualbox', 'hyper-v', 'xen', 'parallels'].includes(hypervisor)) {
      profile = 'linux-vm';
      category = 'vm';
      label = `Máquina Virtual Linux (${hypervisor.toUpperCase()} · ${arch})`;
      cd1Role = 'compute-vision-gis-node';
    } else if (isServerHw || !signals.hasDesktopDisplay) {
      profile = 'server-baremetal';
      category = 'server';
      label = isServerHw ? `Servidor Bare-Metal (${vendorProduct} · ${arch})` : `Servidor Linux Headless (${arch})`;
      cd1Role = 'compute-vision-gis-node';
    } else {
      profile = 'linux-desktop';
      category = 'desktop';
      label = `Linux Desktop Workstation (${arch})`;
      cd1Role = 'workstation-cad-cam';
    }
  }

  const safeBudget = Math.max(512, Math.floor(Math.min(totalMemoryMiB * 0.5, Math.max(freeMemoryMiB * 0.75, 1024))));
  const recommendedHeapMb =
    profile === 'mobile-lite'
      ? 384
      : profile === 'server-baremetal'
        ? Math.min(4096, Math.max(1024, safeBudget))
        : profile === 'linux-vm' || profile === 'container-runtime'
          ? Math.min(2048, Math.max(768, safeBudget))
          : Math.min(3072, Math.max(1024, safeBudget));

  const recommendedWorkers =
    profile === 'mobile-lite' ? 1 : Math.max(1, Math.min(4, Math.floor(cpuCount / 2) || 1));

  const recommendedStartCommand =
    profile === 'windows-desktop'
      ? `set NODE_OPTIONS=--max-old-space-size=${recommendedHeapMb} && npm run dev`
      : profile === 'mobile-lite'
        ? `export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH && NODE_OPTIONS="--max-old-space-size=${recommendedHeapMb}" npm run dev`
        : `NODE_OPTIONS="--max-old-space-size=${recommendedHeapMb}" npm run dev`;

  return {
    profile,
    category,
    hypervisor,
    label,
    supported: profile !== 'unsupported',
    termuxNodeConflict,
    hardwareHint: vendorProduct || `${signals.distro} (${platform}/${arch}, ${cpuCount} vCPU)`,
    cd1Role,
    recommendedHeapMb,
    recommendedWorkers,
    recommendedStepTimeoutMs: profile === 'mobile-lite' ? 90000 : 30000,
    recommendedStartCommand,
  };
}

const pkg = readJson(packagePath);
add('package-json', pkg ? 'PASS' : 'FAIL', pkg ? 'package.json válido' : 'package.json ausente ou inválido', true);

const lock = readJson(lockPath);
add(
  'lockfile',
  lock ? 'PASS' : 'FAIL',
  lock
    ? `package-lock.json válido (lockfileVersion ${lock.lockfileVersion ?? 'desconhecida'})`
    : 'package-lock.json ausente ou inválido',
  true
);

const nodeVersion = process.versions.node;
const [nodeMajor, nodeMinor] = nodeVersion.split('.').map(Number);
const requiredNode = pkg?.engines?.node ?? '>=22.0.0';
const nodeOK = nodeMajor > 22 || (nodeMajor === 22 && nodeMinor >= 0);
add('node', nodeOK ? 'PASS' : 'FAIL', `Node ${nodeVersion} (${process.execPath}); requisito: ${requiredNode}`, true);

const npmVersion = commandVersion('npm', ['--version']);
add('npm', npmVersion ? 'PASS' : 'FAIL', npmVersion ? `npm ${npmVersion}` : 'npm não encontrado', true);

const gitVersion = commandVersion('git', ['--version']);
add('git', gitVersion ? 'PASS' : 'FAIL', gitVersion ?? 'git não encontrado', true);

let distro = process.platform;
if (process.platform === 'linux') {
  const osRelease = readTextSafe('/etc/os-release');
  distro = osRelease.match(/^PRETTY_NAME=(.*)$/m)?.[1]?.replace(/^"|"$/g, '') ?? 'Linux';
} else if (process.platform === 'darwin') {
  distro = `macOS ${commandVersion('sw_vers', ['-productVersion']) ?? ''}`.trim();
} else if (process.platform === 'win32') {
  distro = `Windows ${process.env.OS ?? ''}`.trim();
}

const totalMiB = Math.round(totalmem() / 1024 / 1024);
const freeMiB = Math.round(freemem() / 1024 / 1024);
const cpuCount = cpus().length || 1;
const arch = process.arch;

const procStatus = readTextSafe('/proc/self/status');
const isProot =
  Boolean(process.env.PROOT_TMP_DIR) ||
  readTextSafe('/proc/self/maps').includes('proot') ||
  (existsSync('/system/build.prop') && existsSync('/etc/debian_version'));

const detected = detectHostProfile({
  platform: process.platform,
  arch,
  distro,
  nodeExecPath: process.execPath,
  cpuCount,
  totalMemoryMiB: totalMiB,
  freeMemoryMiB: freeMiB,
  prefixEnv: process.env.PREFIX ?? '',
  androidRootPresent: existsSync('/system/build.prop') || Boolean(process.env.ANDROID_ROOT),
  isProot,
  procVersion: readTextSafe('/proc/version'),
  cpuInfo: readTextSafe('/proc/cpuinfo').slice(0, 4096),
  dmiVendor: readTextSafe('/sys/class/dmi/id/sys_vendor'),
  dmiProduct: readTextSafe('/sys/class/dmi/id/product_name'),
  systemdDetectVirt: commandVersion('systemd-detect-virt', []) ?? '',
  hasDockerEnv: existsSync('/.dockerenv'),
  hasContainerEnv: existsSync('/run/.containerenv'),
  cgroupContent: readTextSafe('/proc/1/cgroup') || procStatus,
  hasDesktopDisplay: Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY || process.env.XDG_CURRENT_DESKTOP),
  isCiEnv: Boolean(process.env.CI || process.env.GITHUB_ACTIONS || process.env.K_SERVICE),
});

add(
  'platform',
  detected.supported ? 'PASS' : 'FAIL',
  `${detected.label} | ${distro} (${process.platform}/${arch}) | hypervisor=${detected.hypervisor}`,
  true
);
add('profile', 'PASS', `Perfil: ${detected.profile} (${detected.category}) · papel CD1: ${detected.cd1Role}`);

if (detected.termuxNodeConflict) {
  add(
    'termux-node-guard',
    'FAIL',
    `Node do Termux detectado (${process.execPath}) — use export PATH=/usr/local/node22/bin:/usr/bin:/usr/local/bin:$PATH`,
    true
  );
} else {
  add('termux-node-guard', 'PASS', 'Sem conflito de binário Node Termux/proot');
}

add('memory', freeMiB >= 256 ? 'PASS' : 'FAIL', `RAM livre: ${freeMiB} MiB de ${totalMiB} MiB · heap recomendado: ${detected.recommendedHeapMb} MB`, true);

let diskMiB = null;
if (process.platform !== 'win32') {
  try {
    const df = execFileSync('df', ['-Pk', root], { encoding: 'utf8', timeout: 5000 }).trim().split('\n');
    diskMiB = Math.floor(Number(df.at(-1).trim().split(/\s+/)[3]) / 1024);
  } catch {}
}
add(
  'disk',
  diskMiB === null ? 'WARN' : diskMiB >= 1024 ? 'PASS' : 'FAIL',
  diskMiB === null ? 'Medição de disco indisponível nesta plataforma' : `Espaço disponível: ${diskMiB} MiB`,
  diskMiB !== null
);

const nodeModules = existsSync(join(root, 'node_modules'));
const tsx = existsSync(join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx'));
const vite = existsSync(join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite'));
const depsInstalled = nodeModules && tsx && vite;
add(
  'dependencies',
  depsInstalled ? 'PASS' : 'PENDING',
  depsInstalled
    ? 'node_modules, tsx e Vite encontrados'
    : 'Dependências ainda não instaladas; executar npm ci após revisar este diagnóstico'
);

const python = commandVersion('python3', ['--version']) || commandVersion('python', ['--version']);
add('python3', python ? 'PASS' : 'WARN', python ?? 'Python 3 não encontrado; necessário apenas para fluxos CAD/CV/GIS nativos');

const optional = {};
const nativeToolSpec = [
  ['freecadcmd', ['--version']],
  ['gdalinfo', ['--version']],
  ['pdal', ['--version']],
  ['colmap', ['--help']],
  ['tesseract', ['--version']],
  ['ollama', ['--version']],
  ['llama-server', ['--version']],
  ['docker', ['--version']],
  ['nvidia-smi', ['--query-gpu=name', '--format=csv,noheader']],
  ['qwen', ['--version']],
  ['k6', ['version']],
];
for (const [name, args] of nativeToolSpec) {
  optional[name] = commandVersion(name, args);
  add(`optional-${name}`, optional[name] ? 'PASS' : 'INFO', optional[name] ?? 'Opcional não instalado');
}

const status = errors.length ? 'BLOCKED' : depsInstalled ? 'READY' : 'READY_TO_INSTALL';
const result = {
  schema: 'parametrix.environment.v3',
  generatedAt: new Date().toISOString(),
  mode: ci ? 'ci' : 'diagnostic',
  platform: {
    os: process.platform,
    distro,
    arch,
    node: nodeVersion,
    nodeExecPath: process.execPath,
    npm: npmVersion,
    profile: detected.profile,
    category: detected.category,
    hypervisor: detected.hypervisor,
    label: detected.label,
    hardwareHint: detected.hardwareHint,
    cd1Role: detected.cd1Role,
  },
  resources: {
    cpuCount,
    memoryTotalMiB: totalMiB,
    memoryAvailableMiB: freeMiB,
    diskAvailableMiB: diskMiB,
  },
  recommendations: {
    heapMb: detected.recommendedHeapMb,
    workers: detected.recommendedWorkers,
    stepTimeoutMs: detected.recommendedStepTimeoutMs,
    startCommand: detected.recommendedStartCommand,
  },
  project: {
    name: pkg?.name ?? null,
    version: pkg?.version ?? null,
    nodeRequirement: requiredNode,
    lockfilePresent: Boolean(lock),
    nodeModulesPresent: nodeModules,
    tsxPresent: tsx,
    vitePresent: vite,
  },
  optional,
  checks,
  errors,
  warnings,
  status,
  policy:
    'Diagnóstico multiplataforma somente leitura (Mobile/Desktop/VM/Container/Servidor). Sem instalação automática e sem encerrar processos. Prova em arquivo somente com --write-proof.',
};

if (writeProof) {
  mkdirSync(join(root, 'proof'), { recursive: true });
  writeFileSync(join(root, 'proof', 'environment-diagnostic.json'), JSON.stringify(result, null, 2) + '\n');
}

if (human) {
  console.log('===== PARAMETRIX MULTI-PLATFORM ONBOARD INTELLIGENCE (v3) =====');
  console.log(`Plataforma: ${detected.label}`);
  console.log(`Perfil: ${detected.profile} (${detected.category}) | Hypervisor: ${detected.hypervisor} | Papel CD1: ${detected.cd1Role}`);
  console.log(`SO: ${distro} (${process.platform}/${arch}) | CPUs: ${cpuCount} | RAM livre: ${freeMiB}/${totalMiB} MiB | Disco: ${diskMiB ?? 'N/D'} MiB`);
  console.log(`Node: ${nodeVersion} (${process.execPath}) | npm: ${npmVersion ?? 'ausente'}`);
  for (const item of checks) console.log(`[${item.status}] ${item.id}: ${item.detail}`);
  console.log(`STATUS: ${status}`);
  console.log(`INICIAR RECOMENDADO: ${detected.recommendedStartCommand}`);
  if (status === 'READY_TO_INSTALL') {
    console.log('PRÓXIMA AÇÃO SUGERIDA: revisar o lockfile e então executar npm ci. Nenhuma instalação foi iniciada.');
  }
  if (status === 'BLOCKED') {
    console.log('AÇÃO: resolver os bloqueios listados antes de iniciar o servidor.');
  }
} else {
  console.log(JSON.stringify(result, null, 2));
}

if (errors.length || (ci && !depsInstalled)) {
  process.exitCode = 1;
}
