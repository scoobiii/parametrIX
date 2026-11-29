import { describe, it, expect } from 'vitest';
import {
  GITHUB_ACTIONS_WEB_URL,
  buildPrCompareUrl,
  classifyWorkflowRunBadge,
  extractProductionAndDevelopmentBadges,
} from '../src/kernel/githubActionsStatus';

describe('githubActionsStatus kernel', () => {
  it('classifica runs de produção e desenvolvimento em tempo real corretamente', () => {
    const { production, development } = extractProductionAndDevelopmentBadges([
      {
        id: 201,
        name: 'Full Quality Matrix',
        path: '.github/workflows/quality-suite.yml',
        status: 'in_progress',
        conclusion: null,
        head_branch: 'feat/pr-only',
        head_sha: '1234567890abcdef',
        event: 'pull_request',
        html_url: 'https://github.com/scoobiii/parametrIX/actions/runs/201',
        run_number: 88,
        updated_at: '2026-11-28T17:00:00Z',
      },
      {
        id: 200,
        name: 'Mandatory CI Gate (Onboard + 100% Coverage + CAD Audit + Build + VUC Proof)',
        path: '.github/workflows/ci.yml',
        status: 'completed',
        conclusion: 'success',
        head_branch: 'main',
        head_sha: 'abcdef1234567890',
        event: 'push',
        html_url: 'https://github.com/scoobiii/parametrIX/actions/runs/200',
        run_number: 87,
        updated_at: '2026-11-28T16:50:00Z',
      },
    ]);

    expect(production.state).toBe('passing');
    expect(production.statusLabel).toBe('PASS');
    expect(production.shortSha).toBe('abcdef1');
    expect(production.runNumber).toBe(87);
    expect(production.url).toContain('/runs/200');

    expect(development.state).toBe('running');
    expect(development.statusLabel).toBe('RUNNING');
    expect(development.branch).toBe('feat/pr-only');
    expect(development.event).toBe('pull_request');
  });

  it('cobre falhas, cancelamentos, conclusões neutras e modo offline honesto', () => {
    const failed = classifyWorkflowRunBadge(
      {
        name: 'Sandbox',
        status: 'completed',
        conclusion: 'failure',
        head_branch: 'pr/fix',
        head_sha: null,
        html_url: null,
      },
      'development',
      'Dev',
    );
    expect(failed.state).toBe('failing');
    expect(failed.statusLabel).toBe('FAIL');
    expect(failed.shortSha).toBe('-------');
    expect(failed.url).toBe(GITHUB_ACTIONS_WEB_URL);

    const cancelled = classifyWorkflowRunBadge(
      { status: 'completed', conclusion: 'cancelled' },
      'production',
      'Prod',
    );
    expect(cancelled.state).toBe('failing');
    expect(cancelled.statusLabel).toBe('CANCELLED');

    const neutral = classifyWorkflowRunBadge(
      { status: 'completed', conclusion: 'neutral' },
      'development',
      'Dev',
    );
    expect(neutral.state).toBe('offline');
    expect(neutral.statusLabel).toBe('NEUTRAL');

    const empty = extractProductionAndDevelopmentBadges([]);
    expect(empty.production.state).toBe('offline');
    expect(empty.development.state).toBe('offline');
  });

  it('cobre fallbacks de detecção de branch main/PR e buildPrCompareUrl', () => {
    const res = extractProductionAndDevelopmentBadges([
      {
        name: 'Deploy Check',
        status: 'queued',
        head_branch: 'main',
        event: 'push',
      },
      {
        name: 'Topic Workflow',
        status: 'completed',
        conclusion: 'timed_out',
        head_branch: 'chore/sync',
        event: 'push',
      },
    ]);
    expect(res.production.state).toBe('running');
    expect(res.development.state).toBe('failing');

    const singleMain = extractProductionAndDevelopmentBadges([
      { name: 'Manual Main', status: 'completed', conclusion: 'success', head_branch: 'main', event: 'schedule' },
      { name: 'Second Run', status: 'completed', conclusion: 'success', head_branch: 'main', event: 'schedule' },
    ]);
    expect(singleMain.production.workflowName).toBe('Manual Main');
    expect(singleMain.development.workflowName).toBe('Second Run');

    const undefinedFields = extractProductionAndDevelopmentBadges([
      { path: '.github/workflows/pages.yml', status: 'completed', conclusion: 'success' },
      {},
    ]);
    expect(undefinedFields.production.state).toBe('passing');
    expect(undefinedFields.development.state).toBe('offline');

    const mainWithoutEvent = extractProductionAndDevelopmentBadges([
      { head_branch: 'main', status: 'completed', conclusion: 'success' },
    ]);
    expect(mainWithoutEvent.production.state).toBe('passing');
    expect(mainWithoutEvent.development.state).toBe('offline');

    const nonArray = extractProductionAndDevelopmentBadges(null as unknown as []);
    expect(nonArray.production.state).toBe('offline');
    expect(nonArray.development.state).toBe('offline');

    expect(buildPrCompareUrl()).toContain('/main...HEAD?expand=1');
    expect(buildPrCompareUrl('')).toContain('/main...HEAD?expand=1');
    expect(buildPrCompareUrl('main')).toContain('/main...HEAD?expand=1');
    expect(buildPrCompareUrl('refs/heads/feat/vuc-badge')).toContain('/main...feat%2Fvuc-badge?expand=1');
  });
});
