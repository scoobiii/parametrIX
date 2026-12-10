#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const args = process.argv.slice(2);
const command = args[0] || 'serve';

function readPackageVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    return `${pkg.name}@${pkg.version}`;
  } catch {
    return '@scoobiii/parametrix';
  }
}

function resolveTsxInvocation() {
  try {
    const tsxCli = require.resolve('tsx/cli');
    return { bin: process.execPath, prefixArgs: [tsxCli] };
  } catch {
    const candidates = [
      path.join(rootDir, 'node_modules', '.bin', 'tsx'),
      path.resolve(rootDir, '..', '.bin', 'tsx'),
      path.resolve(rootDir, '..', '..', '.bin', 'tsx'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return { bin: candidate, prefixArgs: [] };
      }
    }
    return { bin: 'tsx', prefixArgs: [] };
  }
}

function runSubprocess(binArgs) {
  const { bin, prefixArgs } = resolveTsxInvocation();
  const child = spawn(bin, [...prefixArgs, ...binArgs], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=384',
    },
  });
  child.on('exit', (code) => {
    process.exitCode = code ?? 0;
  });
}

if (command === '--version' || command === '-v' || command === 'version') {
  console.log(readPackageVersion());
} else if (command === 'doctor' || command === 'diagnostics') {
  runSubprocess([
    '-e',
    "import { inspectLocalQwenDiagnostics } from './src/server/localQwenRunner.ts'; console.log(JSON.stringify(inspectLocalQwenDiagnostics(), null, 2));",
  ]);
} else if (command === 'mcp-stdio') {
  const child = spawn('python3', [path.join(rootDir, 'scripts/hermes/parametrix_mcp_stdio.py')], {
    cwd: rootDir,
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', (code) => { process.exitCode = code ?? 0; });
} else if (command === 'vuc') {
  runSubprocess(['scripts/generate_vuc_proof.ts']);
} else if (command === 'help' || command === '--help' || command === '-h') {
  console.log(
    [
      `${readPackageVersion()} — ParametrIX CAD Studio CLI`,
      'Uso:',
      '  parametrix serve        Inicia o servidor Express + Vite + WebSocket na porta 3000',
      '  parametrix doctor       Executa diagnostico real do runtime Qwen 0.5B e Node >= 24.15',
      '  parametrix mcp-stdio    Inicia a bridge MCP STDIO para o servidor HTTP local',
      '  parametrix vuc          Emite certificado VUC SHA-256 + Ed25519 em proof/vuc-latest.json',
      '  parametrix --version    Exibe nome e versao do pacote npm',
    ].join('\n')
  );
} else {
  runSubprocess(['server.ts']);
}
