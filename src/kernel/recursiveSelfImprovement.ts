import { createHash } from 'node:crypto';

export type ImprovementMetric =
  | 'task_success'
  | 'geometry_validity'
  | 'simulation_validity'
  | 'test_coverage'
  | 'latency'
  | 'cost_efficiency'
  | 'reproducibility';

export interface GenerationBaseline {
  generation: number;
  revision: string;
  metrics: Partial<Record<ImprovementMetric, number>>;
}

export interface ImprovementProposal {
  summary: string;
  rationale: string;
  provider: string;
  model: string;
  patchRef: string;
  changedFiles: string[];
  risks: string[];
}

export interface GateCheck {
  name: string;
  passed: boolean;
  critical: boolean;
  evidenceRef?: string;
  details?: string;
}

export interface CandidateBenchmark {
  metrics: Partial<Record<ImprovementMetric, number>>;
  evidenceRef: string;
}

export type ImprovementDecision =
  | 'AWAITING_HUMAN_APPROVAL'
  | 'REJECTED'
  | 'NO_MEASURABLE_IMPROVEMENT';

export interface ImprovementCycleRecord {
  schema: 'parametrix.recursive-improvement.v1';
  cycleId: string;
  generation: number;
  parentRevision: string;
  candidateRevision: string;
  candidateBranch: string;
  proposal: ImprovementProposal;
  checks: GateCheck[];
  benchmark: CandidateBenchmark | null;
  decision: ImprovementDecision;
  reasons: string[];
  approvalRequired: true;
  autoMergeAllowed: false;
  createdAt: string;
  evidenceHash: string;
}

export interface RecursiveImprovementAdapters {
  propose(input: {
    baseline: GenerationBaseline;
    nextGeneration: number;
    objective: string;
  }): Promise<ImprovementProposal>;
  applyInIsolatedWorkspace(input: {
    proposal: ImprovementProposal;
    candidateBranch: string;
    parentRevision: string;
  }): Promise<{ candidateRevision: string; workspaceRef: string }>;
  runChecks(input: {
    candidateRevision: string;
    workspaceRef: string;
  }): Promise<GateCheck[]>;
  benchmark(input: {
    baseline: GenerationBaseline;
    candidateRevision: string;
    workspaceRef: string;
  }): Promise<CandidateBenchmark>;
  persist(record: ImprovementCycleRecord): Promise<void>;
}

export interface RecursiveImprovementOptions {
  baseline: GenerationBaseline;
  objective: string;
  now?: Date;
  metricTolerance?: number;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function validateProposal(proposal: ImprovementProposal): string[] {
  const reasons: string[] = [];
  if (!proposal.summary.trim()) reasons.push('PROPOSAL_SUMMARY_MISSING');
  if (!proposal.rationale.trim()) reasons.push('PROPOSAL_RATIONALE_MISSING');
  if (!proposal.provider.trim() || !proposal.model.trim()) reasons.push('AI_PROVENANCE_MISSING');
  if (!proposal.patchRef.trim()) reasons.push('PATCH_REFERENCE_MISSING');
  if (proposal.changedFiles.length === 0) reasons.push('NO_CHANGED_FILES');
  return reasons;
}

function compareMetrics(
  baseline: GenerationBaseline,
  candidate: CandidateBenchmark,
  tolerance: number
): { improved: boolean; reasons: string[] } {
  const reasons: string[] = [];
  let improved = false;
  const keys = Object.keys(baseline.metrics) as ImprovementMetric[];
  const higherIsBetter = new Set<ImprovementMetric>([
    'task_success',
    'geometry_validity',
    'simulation_validity',
    'test_coverage',
    'cost_efficiency',
    'reproducibility',
  ]);

  if (keys.length === 0) reasons.push('BASELINE_METRICS_MISSING');
  for (const key of keys) {
    const before = baseline.metrics[key];
    const after = candidate.metrics[key];
    if (before === undefined || !Number.isFinite(before) || before < 0) {
      reasons.push(`BASELINE_METRIC_INVALID:${key}`);
      continue;
    }
    if (after === undefined || !Number.isFinite(after) || after < 0) {
      reasons.push(`METRIC_MISSING_OR_INVALID:${key}`);
      continue;
    }
    const higher = higherIsBetter.has(key);
    if (higher ? after < before - tolerance : after > before + tolerance) {
      reasons.push(`REGRESSION:${key}:${before}->${after}`);
    }
    if (higher ? after > before + tolerance : after < before - tolerance) improved = true;
  }
  for (const [key, value] of Object.entries(candidate.metrics)) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      reasons.push(`METRIC_INVALID:${key}`);
    }
  }
  return { improved, reasons };
}

/**
 * Runs one bounded self-improvement iteration. It never merges, deploys, or
 * replaces the active generation. All candidate code is evaluated in an
 * adapter-provided isolated workspace and remains subject to human approval.
 */
export async function runRecursiveImprovementCycle(
  options: RecursiveImprovementOptions,
  adapters: RecursiveImprovementAdapters
): Promise<ImprovementCycleRecord> {
  const { baseline } = options;
  if (!Number.isInteger(baseline.generation) || baseline.generation < 1) {
    throw new Error('BASELINE_GENERATION_INVALID');
  }
  if (!baseline.revision.trim()) throw new Error('BASELINE_REVISION_MISSING');
  if (!options.objective.trim()) throw new Error('IMPROVEMENT_OBJECTIVE_MISSING');

  const nextGeneration = baseline.generation + 1;
  const timestamp = (options.now ?? new Date()).toISOString();
  const cycleId = `aar-g${String(nextGeneration).padStart(4, '0')}-${sha256(baseline.revision + options.objective).slice(0, 10)}`;
  const candidateBranch = `evolution/g${String(nextGeneration).padStart(4, '0')}-${cycleId.slice(-10)}`;

  const proposal = await adapters.propose({
    baseline,
    nextGeneration,
    objective: options.objective,
  });
  const reasons = validateProposal(proposal);
  let candidateRevision = '';
  let checks: GateCheck[] = [];
  let benchmark: CandidateBenchmark | null = null;
  let decision: ImprovementDecision = 'REJECTED';

  if (reasons.length === 0) {
    const workspace = await adapters.applyInIsolatedWorkspace({
      proposal,
      candidateBranch,
      parentRevision: baseline.revision,
    });
    candidateRevision = workspace.candidateRevision;
    if (!candidateRevision.trim() || !workspace.workspaceRef.trim()) {
      reasons.push('ISOLATED_WORKSPACE_NOT_PROVEN');
    } else {
      checks = await adapters.runChecks({
        candidateRevision,
        workspaceRef: workspace.workspaceRef,
      });
      if (checks.length === 0) reasons.push('VALIDATION_EVIDENCE_MISSING');
      if (checks.some((check) => !check.name.trim() || !check.evidenceRef?.trim())) reasons.push('GATE_EVIDENCE_MISSING');
      if (checks.some((check) => !check.passed && check.critical)) {
        reasons.push('CRITICAL_GATE_FAILED');
      }
      if (checks.some((check) => !check.passed)) reasons.push('ONE_OR_MORE_GATES_FAILED');

      if (reasons.length === 0) {
        benchmark = await adapters.benchmark({
          baseline,
          candidateRevision,
          workspaceRef: workspace.workspaceRef,
        });
        if (!benchmark.evidenceRef.trim()) reasons.push('BENCHMARK_EVIDENCE_MISSING');
        const comparison = compareMetrics(
          baseline,
          benchmark,
          options.metricTolerance ?? 0.01
        );
        reasons.push(...comparison.reasons);
        if (reasons.length === 0) {
          decision = comparison.improved
            ? 'AWAITING_HUMAN_APPROVAL'
            : 'NO_MEASURABLE_IMPROVEMENT';
          if (!comparison.improved) reasons.push('NO_METRIC_IMPROVED');
        }
      }
    }
  }

  const unsigned = {
    schema: 'parametrix.recursive-improvement.v1' as const,
    cycleId,
    generation: nextGeneration,
    parentRevision: baseline.revision,
    candidateRevision,
    candidateBranch,
    proposal,
    checks,
    benchmark,
    decision,
    reasons,
    approvalRequired: true as const,
    autoMergeAllowed: false as const,
    createdAt: timestamp,
  };
  const record: ImprovementCycleRecord = {
    ...unsigned,
    evidenceHash: sha256(canonical(unsigned)),
  };
  await adapters.persist(record);
  return record;
}
