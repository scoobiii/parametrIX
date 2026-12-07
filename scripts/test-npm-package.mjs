#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temp = mkdtempSync(path.join(os.tmpdir(), 'parametrix-npm-smoke-'));
const installDir = path.join(temp, 'consumer');
const run = (command, args, cwd = root) => execFileSync(command, args, {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: process.env,
});

try {
  const packOutput = run('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', temp]);
  const packInfo = JSON.parse(packOutput)[0];
  assert.ok(packInfo?.filename, 'npm pack must produce a tarball');
  const tarball = path.join(temp, packInfo.filename);
  assert.ok(existsSync(tarball), 'tarball must exist');

  const requiredFiles = [
    'package/bin/parametrix-cli.mjs',
    'package/server.ts',
    'package/serverCadParser.ts',
    'package/dist/index.html',
    'package/packages/core/src/index.ts',
    'package/packages/adapters/src/index.ts',
    'package/packages/cli/bin/parametrix.mjs',
    'package/scripts/hermes/parametrix_mcp_stdio.py',
    'package/src/kernel/mcpServer.ts',
  ];
  const listing = run('tar', ['-tzf', tarball]);
  for (const file of requiredFiles) {
    assert.ok(listing.split('\n').includes(file), `package is missing required runtime file: ${file}`);
  }

  run('npm', ['install', '--prefix', installDir, '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', tarball]);
  const binDir = path.join(installDir, 'node_modules', '.bin');
  const version = run(path.join(binDir, 'parametrix'), ['--version'], installDir).trim();
  const help = run(path.join(binDir, 'parametrix-studio'), ['--help'], installDir);
  assert.match(version, /^@scoobiii\/parametrix@/);
  assert.match(help, /parametrix serve/);
  assert.match(help, /parametrix mcp-stdio/);

  console.log(JSON.stringify({
    status: 'PASS',
    package: packInfo.name,
    version: packInfo.version,
    files: packInfo.entryCount,
    unpackedSize: packInfo.unpackedSize,
    consumerInstall: 'PASS',
    cliVersion: version,
    cliHelp: 'PASS',
  }, null, 2));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
