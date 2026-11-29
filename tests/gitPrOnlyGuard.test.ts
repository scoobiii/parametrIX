import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { evaluatePrePushLines, formatBlockedMessage } from '../scripts/git_pr_only_guard.mjs';

describe('git_pr_only_guard (Push soh via PR)', () => {
  it('bloqueia push direto para refs/heads/main e refs/heads/master', () => {
    const resMain = evaluatePrePushLines('refs/heads/main abc123 refs/heads/main def456');
    expect(resMain.ok).toBe(false);
    expect(resMain.blocked).toHaveLength(1);
    expect(formatBlockedMessage(resMain.blocked, 'origin')).toContain('Push soh via PR');

    const resMaster = evaluatePrePushLines('(delete) 0000000 refs/heads/master def456');
    expect(resMaster.ok).toBe(false);
    expect(resMaster.blocked).toHaveLength(1);
  });

  it('permite push para branch de Pull Request ou tag', () => {
    const res = evaluatePrePushLines(
      'refs/heads/feat/ugee-vuc abc123 refs/heads/feat/ugee-vuc 0000000\nrefs/tags/v1.0.0 aaa111 refs/tags/v1.0.0 0000000',
    );
    expect(res.ok).toBe(true);
    expect(res.blocked).toHaveLength(0);
    expect(res.allowed).toHaveLength(2);
  });

  it('executa CLI pre-push guard retornando erro em push para main e 0 em branch de PR', () => {
    const script = resolve(process.cwd(), 'scripts/git_pr_only_guard.mjs');
    const okOut = execFileSync(process.execPath, [script, 'origin'], {
      input: 'refs/heads/pr/turbine-stage-7 abc123 refs/heads/pr/turbine-stage-7 0000000\n',
      encoding: 'utf8',
    });
    expect(okOut).toBe('');

    let exitStatus = 0;
    let stderrText = '';
    try {
      execFileSync(process.execPath, [script, 'origin'], {
        input: 'refs/heads/main abc123 refs/heads/main def456\n',
        encoding: 'utf8',
      });
    } catch (err: any) {
      exitStatus = err.status ?? 1;
      stderrText = String(err.stderr ?? '');
    }
    expect(exitStatus).toBe(1);
    expect(stderrText).toContain('Push soh via PR');
  });
});
