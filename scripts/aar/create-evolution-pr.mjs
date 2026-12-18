#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, statSync } from 'node:fs';

const objective = process.env.AAR_OBJECTIVE?.trim();
const base = process.env.AAR_BASE_REF?.trim() || 'main';
if (base !== 'main') throw new Error('AAR_BASE_REF_MUST_BE_MAIN');
const apiBase = process.env.AAR_BASE_URL?.replace(/\/$/, '');
const model = process.env.AAR_MODEL?.trim();
const apiKey = process.env.AAR_API_KEY;
if (!objective || !apiBase || !model || !apiKey) throw new Error('AAR_CONFIG_MISSING');
if (!/^https:\/\//.test(apiBase)) throw new Error('AAR_BASE_URL must use HTTPS.');

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function buildContext() {
  const tracked = git(['ls-files']).split('\n').filter(Boolean);
  const eligible = tracked.filter((p) =>
    /^(src|tests|packages|docs)\//.test(p) &&
    !/(^|\/)(\.env[^/]*|secrets?|credentials?|private|service-account)[^/]*$/i.test(p)
  );
  const paths = [...new Set(['README.md', 'package.json', 'docs/ADM-BACKLOG.md', 'docs/ARCHITECTURE.md',
    'docs/architecture/RECURSIVE_SELF_IMPROVEMENT.md', ...eligible])];
  let context = '';
  for (const path of paths) {
    try {
      if (!statSync(path).isFile()) continue;
      if (/(^|\/)(\.env[^/]*|secrets?|credentials?|private|service-account)[^/]*$/i.test(path)) continue;
      const content = readFileSync(path, 'utf8');
      if (content.length > 18000) continue;
      context += '\n\n===== FILE: ' + path + ' =====\n' + content;
      if (context.length > 105000) break;
    } catch {}
  }
  return { eligible, context };
}
function extractPatch(raw) {
  const fence = String.fromCharCode(96).repeat(3);
  const first = raw.indexOf(fence);
  const last = raw.lastIndexOf(fence);
  return (first >= 0 && last > first ? raw.slice(first + fence.length, last).replace(/^diff\s*\n/i, '') : raw).trim() + '\n';
}
function validatePatch(patch) {
  const files = [...patch.matchAll(/^diff --git a\/(.+?) b\/(.+)$/gm)];
  if (!files.length) throw new Error('AAR_PATCH_EMPTY');
  for (const match of files) {
    const path = match[2];
    if (path.startsWith('/') || path.split('/').includes('..')) throw new Error('AAR_PATH_TRAVERSAL: ' + path);
    if (!/^(src|tests|packages|docs)\//.test(path)) throw new Error('AAR_PATH_BLOCKED: ' + path);
    if (/(^|\/)(\.env[^/]*|secrets?|credentials?|private|service-account)[^/]*$/i.test(path)) {
      throw new Error('AAR_SENSITIVE_PATH_BLOCKED: ' + path);
    }
  }
}
async function main() {
  const baseline = git(['rev-parse', 'HEAD']);
  const { eligible, context } = buildContext();
  const system = [
    'You are the ParametrIX senior engineering evolution agent running inside GitHub Actions.',
    'Return ONLY a valid unified git diff. No markdown fences or explanation.',
    'Improve the repository against the objective. Follow existing architecture and style.',
    'Add or update tests for every behavior change and relevant documentation.',
    'Never modify workflows, package manifests, lockfiles, secrets, credentials or generated artifacts.',
    'Only modify src/, tests/, packages/, docs/. Never weaken tests, security, coverage, lint or CI.',
    'Do not claim tests passed; independent PR workflows execute them. If no safe useful change is possible, return exactly NO_CHANGE.'
  ].join('\n');
  const user = 'BASE_REF=' + base + '\nBASE_SHA=' + baseline + '\nOBJECTIVE:\n' + objective +
    '\n\nALLOWED_TRACKED_PATHS:\n' + eligible.join('\n') + '\n\nREPOSITORY_CONTEXT:\n' + context;
  const response = await fetch(apiBase + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + apiKey },
    body: JSON.stringify({ model, temperature: 0, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(180000)
  });
  if (!response.ok) throw new Error('AAR_MODEL_HTTP_' + response.status + ': ' + (await response.text()).slice(0, 1000));
  const payload = await response.json();
  const raw = payload.choices?.[0]?.message?.content;
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('AAR_MODEL_EMPTY_RESPONSE');
  if (raw.trim() === 'NO_CHANGE') throw new Error('AAR_NO_SAFE_CHANGE');
  const patch = extractPatch(raw);
  validatePatch(patch);
  writeFileSync('/tmp/parametrix-aar.patch', patch, { mode: 0o600 });
  execFileSync('git', ['apply', '--check', '/tmp/parametrix-aar.patch'], { stdio: 'inherit' });
  execFileSync('git', ['apply', '/tmp/parametrix-aar.patch'], { stdio: 'inherit' });
  const changed = git(['diff', '--name-only']).split('\n').filter(Boolean);
  if (!changed.length) throw new Error('AAR_PATCH_NO_EFFECT');
  for (const path of changed) if (!/^(src|tests|packages|docs)\//.test(path)) throw new Error('AAR_CHANGED_PATH_BLOCKED: ' + path);
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const branch = 'evolution/aar-' + stamp;
  execFileSync('git', ['switch', '-c', branch], { stdio: 'inherit' });
  execFileSync('git', ['add', '--', ...changed], { stdio: 'inherit' });
  execFileSync('git', ['-c', 'user.name=github-actions[bot]', '-c',
    'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit', '-m', 'feat(aar): evolve ParametrIX with CI-generated candidate'], { stdio: 'inherit' });
  execFileSync('git', ['push', 'origin', branch], { stdio: 'inherit' });
  const body = [
    '## AAR — candidato evolutivo gerado no GitHub Actions', '',
    '- Baseline: ' + baseline,
    '- Objetivo: ' + objective,
    '- Branch: ' + branch,
    '- Proveniência: modelo configurado no workflow AAR.',
    '- Escopo permitido: src/, tests/, packages/, docs/.',
    '- O agente não executou nem declarou PASS para os testes.',
    '- CI independente e branch protection controlam a promoção.'
  ].join('\n');
  const url = execFileSync('gh', ['pr', 'create', '--base', base, '--head', branch,
    '--title', 'feat(aar): evolução automatizada do ParametrIX', '--body', body], { encoding: 'utf8' }).trim();
  execFileSync('gh', ['pr', 'checks', url, '--watch', '--fail-fast'], { stdio: 'inherit' });
  const checks = JSON.parse(execFileSync('gh', ['pr', 'checks', url, '--json', 'name,state'], { encoding: 'utf8' }));
  const requiredChecks = [
    'ci-gate',
    'MCP / REST / WebSocket k6 Contract',
    'Bend + HVM2 + Lean4 + Z3 optical proof toolchain',
    'dependency-audit',
    'codeql-analysis',
    'architecture-contract',
    'static-quality'
  ];
  const checkStates = new Map(checks.map((check) => [check.name, check.state]));
  const missing = requiredChecks.filter((name) => checkStates.get(name) !== 'SUCCESS');
  if (missing.length) throw new Error('AAR_REQUIRED_CHECKS_NOT_GREEN: ' + missing.join(', '));
  execFileSync('gh', ['pr', 'merge', url, '--auto', '--squash'], { stdio: 'inherit' });
  console.log(JSON.stringify({ status: 'PR_CREATED_AUTOMERGE_ENABLED', base, baseline, branch, changed, pullRequest: url }));
}
await main();
