import { describe, expect, it, vi } from 'vitest';
import {
  runRecursiveImprovementCycle,
  type RecursiveImprovementAdapters,
} from '../src/kernel/recursiveSelfImprovement';

const baseline = {
  generation: 1,
  revision: 'abc123',
  metrics: { task_success: 70, geometry_validity: 90, test_coverage: 80 },
};

function adapters(overrides: Partial<RecursiveImprovementAdapters> = {}): RecursiveImprovementAdapters {
  return {
    propose: vi.fn(async () => ({
      summary: 'Improve CAD task planning',
      rationale: 'Reduce invalid tool sequences',
      provider: 'qwen-local',
      model: 'qwen-test',
      patchRef: 'candidate.patch',
      changedFiles: ['src/kernel/example.ts'],
      risks: ['Regression in old prompt routing'],
    })),
    applyInIsolatedWorkspace: vi.fn(async () => ({
      candidateRevision: 'def456',
      workspaceRef: '/isolated/candidate',
    })),
    runChecks: vi.fn(async () => [
      { name: 'unit', passed: true, critical: true, evidenceRef: 'ci://unit' },
      { name: 'typecheck', passed: true, critical: true, evidenceRef: 'ci://types' },
    ]),
    benchmark: vi.fn(async () => ({
      metrics: { task_success: 75, geometry_validity: 90, test_coverage: 82 },
      evidenceRef: 'bench://run-001',
    })),
    persist: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('recursive self-improvement cycle', () => {
  it('creates a candidate generation and stops at human approval', async () => {
    const ports = adapters();
    const result = await runRecursiveImprovementCycle(
      { baseline, objective: 'Improve CAD reliability', now: new Date('2026-12-17T00:00:00.000Z') },
      ports
    );

    expect(result.decision).toBe('AWAITING_HUMAN_APPROVAL');
    expect(result.generation).toBe(2);
    expect(result.candidateBranch).toMatch(/^evolution\/g0002-/);
    expect(result.approvalRequired).toBe(true);
    expect(result.autoMergeAllowed).toBe(false);
    expect(result.evidenceHash).toMatch(/^[a-f0-9]{64}$/);
    expect(ports.persist).toHaveBeenCalledWith(result);
  });

  it('rejects a candidate that regresses a baseline metric', async () => {
    const ports = adapters({
      benchmark: vi.fn(async () => ({
        metrics: { task_success: 75, geometry_validity: 84, test_coverage: 82 },
        evidenceRef: 'bench://regression',
      })),
    });
    const result = await runRecursiveImprovementCycle(
      { baseline, objective: 'Improve CAD reliability' },
      ports
    );

    expect(result.decision).toBe('REJECTED');
    expect(result.reasons).toContain('REGRESSION:geometry_validity:90->84');
  });

  it('rejects a candidate when a critical validation gate fails', async () => {
    const ports = adapters({
      runChecks: vi.fn(async () => [
        { name: 'unit', passed: false, critical: true, details: 'unit suite failed' },
      ]),
    });
    const result = await runRecursiveImprovementCycle(
      { baseline, objective: 'Improve CAD reliability' },
      ports
    );

    expect(result.decision).toBe('REJECTED');
    expect(result.reasons).toContain('CRITICAL_GATE_FAILED');
    expect(ports.benchmark).not.toHaveBeenCalled();
  });

  it('does not call the isolated workspace when the AI proposal is incomplete', async () => {
    const ports = adapters({
      propose: vi.fn(async () => ({
        summary: '',
        rationale: '',
        provider: '',
        model: '',
        patchRef: '',
        changedFiles: [],
        risks: [],
      })),
    });
    const result = await runRecursiveImprovementCycle(
      { baseline, objective: 'Improve CAD reliability' },
      ports
    );

    expect(result.decision).toBe('REJECTED');
    expect(result.reasons).toContain('AI_PROVENANCE_MISSING');
    expect(ports.applyInIsolatedWorkspace).not.toHaveBeenCalled();
  });

  it('does not claim improvement when all metrics are unchanged', async () => {
    const ports = adapters({
      benchmark: vi.fn(async () => ({
        metrics: { task_success: 70, geometry_validity: 90, test_coverage: 80 },
        evidenceRef: 'bench://same',
      })),
    });
    const result = await runRecursiveImprovementCycle(
      { baseline, objective: 'Improve CAD reliability' },
      ports
    );

    expect(result.decision).toBe('NO_MEASURABLE_IMPROVEMENT');
    expect(result.reasons).toContain('NO_METRIC_IMPROVED');
  });
});
