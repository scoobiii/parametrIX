#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { hostname, platform, release, totalmem, cpus } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const taskPath = resolve(root, process.env.BENCH_TASK_FILE || 'bench/agent-runtime-comparison/tasks/gear-iso-001.md');
const outputDir = resolve(root, process.env.BENCH_OUTPUT_DIR || 'bench-results');
const repetitions = Number.parseInt(process.env.BENCH_REPETITIONS || '10', 10);
const rawAdapters = process.env.BENCH_ADAPTERS_JSON;

function fail(message) {
  console.error(`BENCH-001: ${message}`);
  process.exit(2);
}
function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}
function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
}
function sampleProcess(pid) {
  const result = spawnSync('ps', ['-o', 'rss=,pcpu=', '-p', String(pid)], { encoding: 'utf8' });
  if (result.status !== 0 || !result.stdout.trim()) return null;
  const [rssKb, cpuPct] = result.stdout.trim().split(/\s+/).map(Number);
  if (!Number.isFinite(rssKb) || !Number.isFinite(cpuPct)) return null;
  return { rssBytes: rssKb * 1024, cpuPercent: cpuPct };
}
function redactEnv(env = {}) {
  return Object.fromEntries(Object.keys(env).map((key) => [key, '[REDACTED]']));
}

async function runOne(adapter, prompt, index, adapterIndex) {
  const stdoutPath = join(outputDir, `${adapter.name}-${String(index + 1).padStart(2, '0')}.stdout.txt`);
  const stderrPath = join(outputDir, `${adapter.name}-${String(index + 1).padStart(2, '0')}.stderr.txt`);
  const started = process.hrtime.bigint();
  const child = spawn(adapter.command, adapter.args || [], {
    cwd: root,
    env: { ...process.env, ...(adapter.env || {}) },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  let peakRssBytes = 0;
  const cpuSamples = [];
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  child.stdin.end(prompt);

  const sampler = setInterval(() => {
    const sample = sampleProcess(child.pid);
    if (sample) {
      peakRssBytes = Math.max(peakRssBytes, sample.rssBytes);
      cpuSamples.push(sample.cpuPercent);
    }
  }, 200);

  const outcome = await new Promise((resolvePromise) => {
    child.once('error', (error) => resolvePromise({ code: null, signal: null, error: error.message }));
    child.once('close', (code, signal) => resolvePromise({ code, signal, error: null }));
  });
  clearInterval(sampler);
  const wallMs = Number(process.hrtime.bigint() - started) / 1e6;
  await Promise.all([
    writeFile(stdoutPath, stdout),
    writeFile(stderrPath, stderr),
  ]);
  return {
    adapter: adapter.name,
    adapterIndex,
    repetition: index + 1,
    command: adapter.command,
    args: adapter.args || [],
    exitCode: outcome.code,
    signal: outcome.signal,
    spawnError: outcome.error,
    passedProcess: outcome.code === 0 && !outcome.error,
    wallMs: Number(wallMs.toFixed(3)),
    sampledPeakRssBytes: peakRssBytes || null,
    sampledCpuPercentMean: cpuSamples.length ? Number((cpuSamples.reduce((a, b) => a + b, 0) / cpuSamples.length).toFixed(3)) : null,
    sampledCpuPercentMax: cpuSamples.length ? Number(Math.max(...cpuSamples).toFixed(3)) : null,
    stdoutPath: stdoutPath.slice(root.length + 1),
    stderrPath: stderrPath.slice(root.length + 1),
    stdoutSha256: sha256(stdout),
    stderrSha256: sha256(stderr),
  };
}

if (!rawAdapters) fail('BENCH_ADAPTERS_JSON is required; refusing to invent adapter commands.');
if (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > 1000) fail('BENCH_REPETITIONS must be an integer between 1 and 1000.');
let adapters;
try { adapters = JSON.parse(rawAdapters); } catch { fail('BENCH_ADAPTERS_JSON is not valid JSON.'); }
if (!Array.isArray(adapters) || adapters.length < 2) fail('At least two adapters are required for a comparison.');
const names = new Set();
for (const adapter of adapters) {
  if (!adapter || typeof adapter.name !== 'string' || !/^[a-zA-Z0-9._-]{1,50}$/.test(adapter.name)) fail('Every adapter needs a safe, unique name.');
  if (names.has(adapter.name)) fail(`Duplicate adapter name: ${adapter.name}`);
  names.add(adapter.name);
  if (typeof adapter.command !== 'string' || !adapter.command.trim()) fail(`Adapter ${adapter.name} needs an executable command.`);
  if (adapter.args !== undefined && (!Array.isArray(adapter.args) || !adapter.args.every((x) => typeof x === 'string'))) fail(`Adapter ${adapter.name} args must be an array of strings.`);
  if (adapter.env !== undefined && (!adapter.env || typeof adapter.env !== 'object' || Array.isArray(adapter.env))) fail(`Adapter ${adapter.name} env must be an object.`);
}

const prompt = await readFile(taskPath, 'utf8');
await mkdir(outputDir, { recursive: true });
const runs = [];
for (let adapterIndex = 0; adapterIndex < adapters.length; adapterIndex += 1) {
  const adapter = adapters[adapterIndex];
  for (let i = 0; i < repetitions; i += 1) {
    console.log(`[${adapter.name}] ${i + 1}/${repetitions}`);
    runs.push(await runOne(adapter, prompt, i, adapterIndex));
  }
}
const summaries = adapters.map((adapter) => {
  const own = runs.filter((run) => run.adapter === adapter.name);
  const latencies = own.map((run) => run.wallMs);
  return {
    name: adapter.name,
    repetitions: own.length,
    processSuccesses: own.filter((run) => run.passedProcess).length,
    processSuccessRate: own.length ? own.filter((run) => run.passedProcess).length / own.length : 0,
    latencyMs: { p50: percentile(latencies, 0.50), p95: percentile(latencies, 0.95), min: Math.min(...latencies), max: Math.max(...latencies) },
    sampledPeakRssBytes: own.reduce((max, run) => Math.max(max, run.sampledPeakRssBytes || 0), 0) || null,
    runs: own,
  };
});
const summary = {
  benchmark: 'BENCH-001',
  status: 'process-measurements-only',
  generatedAt: new Date().toISOString(),
  repositoryCommit: process.env.GITHUB_SHA || process.env.GIT_COMMIT || null,
  host: { hostname: hostname(), platform: platform(), release: release(), architecture: process.arch, cpuModel: cpus()[0]?.model || null, logicalCpus: cpus().length, totalMemoryBytes: totalmem() },
  runtime: { node: process.version },
  task: { path: taskPath.slice(root.length + 1), sha256: sha256(prompt) },
  repetitions,
  adapters: adapters.map((adapter) => ({ name: adapter.name, command: adapter.command, args: adapter.args || [], envKeys: Object.keys(adapter.env || {}), envValues: redactEnv(adapter.env) })),
  results: summaries,
  limitations: [
    'Process exit and text output do not prove CAD correctness.',
    'RSS/CPU are sampled for the direct adapter process only; child-process trees and accelerator memory are not fully accounted for.',
    'CAD kernel validation, artifact round-trip, dimensional checks, and VUC evidence must be supplied by separate validators.',
    'No benchmark has been run merely by installing this runner.',
  ],
};
await writeFile(join(outputDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`Wrote ${join(outputDir, 'summary.json')}`);
