#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PROTECTED_REFS = new Set(['refs/heads/main', 'refs/heads/master']);

export function evaluatePrePushLines(stdinText) {
  const lines = String(stdinText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const blocked = [];
  const allowed = [];

  for (const line of lines) {
    const parts = line.split(/\s+/);
    const localRef = parts[0] ?? '';
    const localSha = parts[1] ?? '';
    const remoteRef = parts[2] ?? '';
    const remoteSha = parts[3] ?? '';

    if (PROTECTED_REFS.has(remoteRef) || PROTECTED_REFS.has(localRef)) {
      blocked.push({ localRef, localSha, remoteRef, remoteSha });
    } else {
      allowed.push({ localRef, localSha, remoteRef, remoteSha });
    }
  }

  return {
    ok: blocked.length === 0,
    blocked,
    allowed,
  };
}

export function formatBlockedMessage(blocked, remoteName = 'origin') {
  const refs = blocked.map((item) => item.remoteRef || item.localRef).join(', ');
  return [
    `[BLOQUEADO] Push direto em branch protegida (${refs}) nao e permitido.`,
    'Politica ativa: Push soh via PR.',
    `Crie uma branch de trabalho e abra um Pull Request no ${remoteName}:`,
    '  npm run git:pr',
    'Ou manualmente:',
    '  git checkout -b feat/sua-alteracao && git push -u origin HEAD',
  ].join('\n');
}

const isCliEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntry) {
  let stdinText = '';
  try {
    stdinText = readFileSync(0, 'utf8');
  } catch {
    stdinText = '';
  }

  const result = evaluatePrePushLines(stdinText);
  if (!result.ok) {
    const remoteName = process.argv[2] || 'origin';
    console.error(formatBlockedMessage(result.blocked, remoteName));
    process.exitCode = 1;
  }
}
