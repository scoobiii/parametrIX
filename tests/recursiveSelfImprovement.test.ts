import { describe, expect, it, vi } from 'vitest';
import {
  runRecursiveImprovementCycle,
  type RecursiveImprovementAdapters,
} from '../src/kernel/recursiveSelfImprovement';

const baseline = {
  generation: 1,
  revision: 'abc123',
  metrics: { task_success: 70, geometry_validity: 90, test_coverage: 80, latency: 250 },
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
      metrics: { task_success: 75, geometry_validity: 90, test_coverage: 82, latency: 200 },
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
        metrics: { task_success: 75, geometry_validity: 84, test_coverage: 82, latency: 200 },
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
        metrics: { task_success: 70, geometry_validity: 90, test_coverage: 80, latency: 250 },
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

  it('rejects invalid baseline, missing revision and missing objective', async () => {
    const ports = adapters();
    await expect(runRecursiveImprovementCycle({ baseline: { ...baseline, generation: 0 }, objective: 'x' }, ports))
      .rejects.toThrow('BASELINE_GENERATION_INVALID');
    await expect(runRecursiveImprovementCycle({ baseline: { ...baseline, revision: ' ' }, objective: 'x' }, ports))
      .rejects.toThrow('BASELINE_REVISION_MISSING');
    await expect(runRecursiveImprovementCycle({ baseline, objective: ' ' }, ports))
      .rejects.toThrow('IMPROVEMENT_OBJECTIVE_MISSING');
  });

  it('rejects an isolated workspace without a candidate revision', async () => {
    const ports = adapters({
      applyInIsolatedWorkspace: vi.fn(async () => ({ candidateRevision: '', workspaceRef: '/tmp/candidate' })),
    });
    const result = await runRecursiveImprovementCycle({ baseline, objective: 'Improve CAD reliability' }, ports);
    expect(result.reasons).toContain('ISOLATED_WORKSPACE_NOT_PROVEN');
    expect(ports.runChecks).not.toHaveBeenCalled();
  });

  it('rejects empty gate results and gates without evidence references', async () => {
    const empty = adapters({ runChecks: vi.fn(async () => []) });
    const emptyResult = await runRecursiveImprovementCycle({ baseline, objective: 'Improve CAD reliability' }, empty);
    expect(emptyResult.reasons).toContain('VALIDATION_EVIDENCE_MISSING');

    const missingEvidence = adapters({
      runChecks: vi.fn(async () => [{ name: 'unit', passed: true, critical: true }]),
    });
    const evidenceResult = await runRecursiveImprovementCycle({ baseline, objective: 'Improve CAD reliability' }, missingEvidence);
    expect(evidenceResult.reasons).toContain('GATE_EVIDENCE_MISSING');
    expect(missingEvidence.benchmark).not.toHaveBeenCalled();
  });

  it('rejects non-critical gate failures without running benchmark', async () => {
    const ports = adapters({
      runChecks: vi.fn(async () => [{ name: 'style', passed: false, critical: false, evidenceRef: 'ci://style' }]),
    });
    const result = await runRecursiveImprovementCycle({ baseline, objective: 'Improve CAD reliability' }, ports);
    expect(result.reasons).toContain('ONE_OR_MORE_GATES_FAILED');
    expect(result.reasons).not.toContain('CRITICAL_GATE_FAILED');
    expect(ports.benchmark).not.toHaveBeenCalled();
  });

  it('treats lower latency as improvement and higher latency as regression', async () => {
    const improved = adapters({
      benchmark: vi.fn(async () => ({
        metrics: { task_success: 70, geometry_validity: 90, test_coverage: 80, latency: 180 },
        evidenceRef: 'bench://latency-improved',
      })),
    });
    const improvedResult = await runRecursiveImprovementCycle({ baseline, objective: 'Reduce latency' }, improved);
    expect(improvedResult.decision).toBe('AWAITING_HUMAN_APPROVAL');

    const regressed = adapters({
      benchmark: vi.fn(async () => ({
        metrics: { task_success: 70, geometry_validity: 90, test_coverage: 80, latency: 300 },
        evidenceRef: 'bench://latency-regressed',
      })),
    });
    const regressedResult = await runRecursiveImprovementCycle({ baseline, objective: 'Reduce latency' }, regressed);
    expect(regressedResult.reasons).toContain('REGRESSION:latency:250->300');
  });

  it('rejects missing and negative candidate metrics', async () => {
    const missing = adapters({
      benchmark: vi.fn(async () => ({
        metrics: { task_success: 75, geometry_validity: 90, test_coverage: 82 },
        evidenceRef: 'bench://missing-latency',
      })),
    });
    const missingResult = await runRecursiveImprovementCycle({ baseline, objective: 'Improve CAD reliability' }, missing);
    expect(missingResult.reasons).toContain('METRIC_MISSING_OR_INVALID:latency');

    const invalid = adapters({
      benchmark: vi.fn(async () => ({
        metrics: { task_success: 75, geometry_validity: 90, test_coverage: 82, latency: -1 },
        evidenceRef: 'bench://negative',
      })),
    });
    const invalidResult = await runRecursiveImprovementCycle({ baseline, objective: 'Improve CAD reliability' }, invalid);
    expect(invalidResult.reasons).toContain('METRIC_MISSING_OR_INVALID:latency');
    expect(invalidResult.reasons).toContain('METRIC_INVALID:latency');
  });

  it('rejects missing benchmark evidence and empty baseline metrics', async () => {
    const noEvidence = adapters({
      benchmark: vi.fn(async () => ({
        metrics: { task_success: 75, geometry_validity: 90, test_coverage: 82, latency: 200 },
        evidenceRef: '',
      })),
    });
    const noEvidenceResult = await runRecursiveImprovementCycle({ baseline, objective: 'Improve CAD reliability' }, noEvidence);
    expect(noEvidenceResult.reasons).toContain('BENCHMARK_EVIDENCE_MISSING');

    const noBaselineMetrics = adapters({
      benchmark: vi.fn(async () => ({ metrics: {}, evidenceRef: 'bench://empty' })),
    });
    const emptyResult = await runRecursiveImprovementCycle(
      { baseline: { ...baseline, metrics: {} }, objective: 'Improve CAD reliability' },
      noBaselineMetrics
    );
    expect(emptyResult.reasons).toContain('BASELINE_METRICS_MISSING');
  });


  it('rejects invalid baseline metrics and continues without comparing them', async () => {
    const ports = adapters();
    const invalidBaseline = {
      ...baseline,
      metrics: { task_success: -1, geometry_validity: Number.NaN, test_coverage: 80, latency: 250 },
    };
    const result = await runRecursiveImprovementCycle(
      { baseline: invalidBaseline, objective: 'Validate baseline integrity' },
      ports
    );

    expect(result.decision).toBe('REJECTED');
    expect(result.reasons).toContain('BASELINE_METRIC_INVALID:task_success');
    expect(result.reasons).toContain('BASELINE_METRIC_INVALID:geometry_validity');
    expect(ports.persist).toHaveBeenCalledWith(result);
  });

});
