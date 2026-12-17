#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { freemem, totalmem } from 'node:os';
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
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 5000 }).trim().split('\n')[0];
  } catch {
    return null;
  }
}
function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}

const pkg = readJson(packagePath);
if (!pkg) {
  add('package-json', 'FAIL', 'package.json ausente ou inválido', true);
} else {
  add('package-json', 'PASS', 'package.json válido', true);
}
const lock = readJson(lockPath);
add('lockfile', lock ? 'PASS' : 'FAIL', lock ? `package-lock.json válido (lockfileVersion ${lock.lockfileVersion ?? 'desconhecida'})` : 'package-lock.json ausente ou inválido', true);

const nodeVersion = process.versions.node;
const [nodeMajor, nodeMinor, nodePatch] = nodeVersion.split('.').map(Number);
const requiredNode = pkg?.engines?.node ?? '>=24.15.0';
const requiredNodeMatch = requiredNode.match(/>=\s*(\d+)\.(\d+)\.(\d+)/);
const [minNodeMajor, minNodeMinor, minNodePatch] = requiredNodeMatch
  ? requiredNodeMatch.slice(1).map(Number)
  : [24, 15, 0];
const nodeOK = nodeMajor > minNodeMajor ||
  (nodeMajor === minNodeMajor && (nodeMinor > minNodeMinor ||
    (nodeMinor === minNodeMinor && nodePatch >= minNodePatch)));
add('node', nodeOK ? 'PASS' : 'FAIL', `Node ${nodeVersion}; requisito declarado: ${requiredNode}`, true);

const npmVersion = commandVersion('npm', ['--version']);
add('npm', npmVersion ? 'PASS' : 'FAIL', npmVersion ? `npm ${npmVersion}` : 'npm não encontrado', true);
const gitVersion = commandVersion('git', ['--version']);
add('git', gitVersion ? 'PASS' : 'FAIL', gitVersion ?? 'git não encontrado', true);

let distro = process.platform;
try {
  const osRelease = readFileSync('/etc/os-release', 'utf8');
  distro = osRelease.match(/^PRETTY_NAME=(.*)$/m)?.[1]?.replace(/^"|"$/g, '') ?? distro;
} catch {}
const arch = process.arch;
const platformSupported = process.platform === 'linux' && ['x64', 'arm64'].includes(arch);
add('platform', platformSupported ? 'PASS' : 'FAIL', `${distro}; ${process.platform}/${arch}${platformSupported ? '' : ' — plataforma ainda não homologada pelo onboarding'}`, true);

const termux = (process.env.PREFIX ?? '').startsWith('/data/data/com.termux') ||
  (process.env.PREFIX ?? '').includes('/com.termux/');
const android = existsSync('/system/build.prop') || Boolean(process.env.ANDROID_ROOT);
const profile = termux || android
  ? 'mobile-lite'
  : process.platform === 'linux' && arch === 'x64'
    ? 'linux-x64-desktop'
    : process.platform === 'linux' && arch === 'arm64'
      ? 'linux-arm64'
      : 'unsupported';
add('profile', 'PASS', `Perfil selecionado: ${profile}`);

const totalMiB = Math.round(totalmem() / 1024 / 1024);
const freeMiB = Math.round(freemem() / 1024 / 1024);
add('memory', freeMiB >= 512 ? 'PASS' : 'FAIL', `RAM disponível: ${freeMiB} MiB de ${totalMiB} MiB`, true);

let diskMiB = null;
try {
  const df = execFileSync('df', ['-Pk', root], { encoding: 'utf8', timeout: 5000 }).trim().split('\n');
  diskMiB = Math.floor(Number(df.at(-1).trim().split(/\s+/)[3]) / 1024);
} catch {}
add('disk', diskMiB === null ? 'WARN' : diskMiB >= 1024 ? 'PASS' : 'FAIL',
  diskMiB === null ? 'Não foi possível medir espaço em disco' : `Espaço disponível: ${diskMiB} MiB`, diskMiB !== null);

const nodeModules = existsSync(join(root, 'node_modules'));
const tsx = existsSync(join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx'));
const vite = existsSync(join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite'));
const depsInstalled = nodeModules && tsx && vite;
add('dependencies', depsInstalled ? 'PASS' : 'PENDING',
  depsInstalled ? 'node_modules, tsx e Vite encontrados' : 'Dependências ainda não instaladas; executar npm ci após revisar este diagnóstico');

const python = commandVersion('python3', ['--version']);
add('python3', python ? 'PASS' : 'WARN', python ?? 'Python 3 não encontrado; necessário apenas para fluxos CAD que o utilizem');
const optional = {};
for (const [name, args] of [['qwen', ['--version']], ['bend', ['--version']], ['freecadcmd', ['--version']], ['k6', ['version']]]) {
  optional[name] = commandVersion(name, args);
  add(`optional-${name}`, optional[name] ? 'PASS' : 'INFO', optional[name] ?? 'Opcional não instalado');
}

const status = errors.length ? 'BLOCKED' : depsInstalled ? 'READY' : 'READY_TO_INSTALL';
const result = {
  schema: 'parametrix.environment.v2',
  generatedAt: new Date().toISOString(),
  mode: ci ? 'ci' : 'diagnostic',
  platform: { os: process.platform, distro, arch, node: nodeVersion, npm: npmVersion, profile },
  resources: { memoryTotalMiB: totalMiB, memoryAvailableMiB: freeMiB, diskAvailableMiB: diskMiB },
  project: { name: pkg?.name ?? null, version: pkg?.version ?? null, nodeRequirement: requiredNode, lockfilePresent: Boolean(lock), nodeModulesPresent: nodeModules, tsxPresent: tsx, vitePresent: vite },
  optional,
  checks,
  errors,
  warnings,
  status,
  policy: 'Diagnóstico sem instalação. A ausência de dependências gera READY_TO_INSTALL, não incompatibilidade de plataforma. Prova em arquivo somente com --write-proof.',
};

if (writeProof) {
  mkdirSync(join(root, 'proof'), { recursive: true });
  writeFileSync(join(root, 'proof', 'environment-diagnostic.json'), JSON.stringify(result, null, 2) + '\n');
}
if (human) {
  console.log('===== PARAMETRIX ENVIRONMENT INTELLIGENCE =====');
  console.log(`Perfil: ${profile} | ${process.platform}/${arch} | ${distro}`);
  console.log(`Node: ${nodeVersion} | npm: ${npmVersion ?? 'ausente'} | RAM livre: ${freeMiB} MiB | Disco livre: ${diskMiB ?? 'desconhecido'} MiB`);
  for (const item of checks) console.log(`[${item.status}] ${item.id}: ${item.detail}`);
  console.log(`STATUS: ${status}`);
  if (status === 'READY_TO_INSTALL') console.log('PRÓXIMA AÇÃO SUGERIDA: revisar o lockfile e então executar npm ci. Nenhuma instalação foi iniciada.');
  if (status === 'BLOCKED') console.log('AÇÃO: resolver os bloqueios listados antes de instalar.');
  if (profile === 'mobile-lite') console.log('Perfil Mobile Lite detectado; comandos de baixo consumo devem ser usados somente neste perfil.');
} else {
  console.log(JSON.stringify(result, null, 2));
}
process.exit(errors.length || (ci && !depsInstalled) ? 1 : 0);
