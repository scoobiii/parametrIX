import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { FreeCADEngine } from '../backends/freecad-engine';
import type { GeometryEngine, GeometryResult, PrevaylerBatchState } from '../core/geometry-engine';

export interface TurbineModuleSpec {
  id: string;
  label: string;
  type: string;
  params: Record<string, number | string> & { thickness_mm: number };
}

export interface TurbineJournalState {
  completed: string[];
  results: Record<
    string,
    {
      stepPath: string;
      volume: number;
      sha256: string;
      bbox: { x: number; y: number; z: number };
    }
  >;
}

export interface TurbineStageStatus {
  stageIndex: number;
  id: string;
  label: string;
  type: string;
  expectedThicknessMm: number;
  status: 'validated' | 'pending';
  vucHealth: 'PASS' | 'PENDING';
  volumeMm3: number | null;
  bbox: { x: number; y: number; z: number } | null;
  sha256: string | null;
  stepPath: string | null;
  source: 'freecad-jsonl' | 'sqlite-prevayler' | 'pending';
}

export interface TurbinePrevaylerStatusSnapshot {
  journalPath: string;
  journalExists: boolean;
  totalStages: number;
  completedStages: number;
  progressPct: number;
  overallVucHealth: 'PASS' | 'IN_PROGRESS' | 'PENDING';
  stages: TurbineStageStatus[];
}

export interface TurbineOrchestratorOptions {
  journalPath?: string;
  engine?: GeometryEngine;
  modules?: TurbineModuleSpec[];
}

export interface TurbineOrchestratorResult {
  ok: boolean;
  journalPath: string;
  completed: string[];
  failedModuleId?: string;
  error?: string;
  lastResult?: GeometryResult;
}

export const UGEE1000BR_TURBINE_MODULES: TurbineModuleSpec[] = [
  {
    id: 'stage_1_bellmouth',
    label: '01 Bocal Admissão Bellmouth',
    type: 'turbine_bellmouth',
    params: { outer_r: 62, inner_r: 46, thickness_mm: 48 },
  },
  {
    id: 'stage_2_impeller',
    label: '02 Impeller Centrífugo Ti-6Al-4V',
    type: 'turbine_impeller',
    params: { hub_r: 24, outer_r: 50, thickness_mm: 28, blades: 12 },
  },
  {
    id: 'stage_3_axial',
    label: '03 Compressor Axial Estágios',
    type: 'turbine_axial',
    params: { hub_r: 28, outer_r: 48, thickness_mm: 42, blades: 18 },
  },
  {
    id: 'stage_4_combustor',
    label: '04 Câmara Combustão Anular Etanol',
    type: 'turbine_combustor',
    params: { outer_r: 57, inner_r: 42, thickness_mm: 60, injectors: 8 },
  },
  {
    id: 'stage_5_ngv',
    label: '05 Estator Guia NGV Inconel',
    type: 'turbine_ngv',
    params: { hub_r: 24, inner_r: 41, outer_r: 48, thickness_mm: 24, blades: 18 },
  },
  {
    id: 'stage_6_rotor',
    label: '06 Rotor Turbina Potência',
    type: 'turbine_rotor',
    params: { hub_r: 26, outer_r: 50, thickness_mm: 30, blades: 20 },
  },
  {
    id: 'stage_7_diffuser',
    label: '07 Difusor Exaustão Térmico',
    type: 'turbine_diffuser',
    params: { outer_r: 50, outlet_r: 37, wall_mm: 6, thickness_mm: 52 },
  },
];

export function getDefaultTurbineJournalPath(): string {
  return path.join(os.homedir(), '.parametrix_turbine.jsonl');
}

export function getState(journalPath: string = getDefaultTurbineJournalPath()): TurbineJournalState {
  if (!fs.existsSync(journalPath)) {
    return { completed: [], results: {} };
  }
  const lines = fs
    .readFileSync(journalPath, 'utf-8')
    .trim()
    .split('\n')
    .filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return { completed: [], results: {} };
  }
  const parsed = JSON.parse(lines[lines.length - 1]) as Partial<TurbineJournalState>;
  return {
    completed: Array.isArray(parsed.completed) ? parsed.completed : [],
    results: parsed.results ?? {},
  };
}

export function commitState(journalPath: string, state: TurbineJournalState): void {
  fs.mkdirSync(path.dirname(journalPath), { recursive: true });
  fs.appendFileSync(journalPath, `${JSON.stringify(state)}\n`, 'utf-8');
}

export function buildTurbinePrevaylerStatus(options: {
  journalPath?: string;
  modules?: TurbineModuleSpec[];
  sqliteBatch?: PrevaylerBatchState | null;
} = {}): TurbinePrevaylerStatusSnapshot {
  const journalPath = options.journalPath ?? getDefaultTurbineJournalPath();
  const modules = options.modules ?? UGEE1000BR_TURBINE_MODULES;
  const journalExists = fs.existsSync(journalPath);
  const state = getState(journalPath);
  const sqliteItems = options.sqliteBatch?.items ?? [];

  const stages: TurbineStageStatus[] = modules.map((mod, idx) => {
    const jsonlDone = state.completed.includes(mod.id);
    const meta = state.results[mod.id];
    const sqliteMatch = sqliteItems[idx];
    const sqliteDone = sqliteMatch?.status === 'done';

    if (jsonlDone) {
      return {
        stageIndex: idx + 1,
        id: mod.id,
        label: mod.label,
        type: mod.type,
        expectedThicknessMm: mod.params.thickness_mm,
        status: 'validated',
        vucHealth: 'PASS',
        volumeMm3: meta ? meta.volume : null,
        bbox: meta ? meta.bbox : null,
        sha256: meta ? meta.sha256 : null,
        stepPath: meta ? meta.stepPath : null,
        source: 'freecad-jsonl',
      };
    }

    if (sqliteDone) {
      return {
        stageIndex: idx + 1,
        id: mod.id,
        label: mod.label,
        type: mod.type,
        expectedThicknessMm: mod.params.thickness_mm,
        status: 'validated',
        vucHealth: 'PASS',
        volumeMm3: null,
        bbox: null,
        sha256: sqliteMatch.stepVucHash ?? null,
        stepPath: null,
        source: 'sqlite-prevayler',
      };
    }

    return {
      stageIndex: idx + 1,
      id: mod.id,
      label: mod.label,
      type: mod.type,
      expectedThicknessMm: mod.params.thickness_mm,
      status: 'pending',
      vucHealth: 'PENDING',
      volumeMm3: null,
      bbox: null,
      sha256: null,
      stepPath: null,
      source: 'pending',
    };
  });

  const completedStages = stages.filter((s) => s.status === 'validated').length;
  const totalStages = stages.length;
  const progressPct = totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0;
  const overallVucHealth: TurbinePrevaylerStatusSnapshot['overallVucHealth'] =
    completedStages === totalStages && totalStages > 0
      ? 'PASS'
      : completedStages > 0
        ? 'IN_PROGRESS'
        : 'PENDING';

  return {
    journalPath,
    journalExists,
    totalStages,
    completedStages,
    progressPct,
    overallVucHealth,
    stages,
  };
}

export async function buildTurbineUGEE1000BR(
  options: TurbineOrchestratorOptions = {}
): Promise<TurbineOrchestratorResult> {
  const journalPath = options.journalPath ?? getDefaultTurbineJournalPath();
  const engine = options.engine ?? new FreeCADEngine();
  const modules = options.modules ?? UGEE1000BR_TURBINE_MODULES;
  const state = getState(journalPath);
  let lastResult: GeometryResult | undefined;

  for (const mod of modules) {
    if (state.completed.includes(mod.id)) {
      continue;
    }

    try {
      const result = await engine.generatePart({ type: mod.type, params: mod.params });
      const isValid = await engine.validateStep(result.stepPath, {
        thickness: mod.params.thickness_mm,
      });
      if (!isValid) {
        return {
          ok: false,
          journalPath,
          completed: [...state.completed],
          failedModuleId: mod.id,
          error: `VUC rejeitou a geometria do módulo ${mod.id}`,
        };
      }

      state.completed.push(mod.id);
      state.results[mod.id] = {
        stepPath: result.stepPath,
        volume: result.meta.volume,
        sha256: result.meta.sha256,
        bbox: result.meta.bbox,
      };
      commitState(journalPath, state);
      lastResult = result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        journalPath,
        completed: [...state.completed],
        failedModuleId: mod.id,
        error: message,
      };
    }
  }

  return {
    ok: true,
    journalPath,
    completed: [...state.completed],
    lastResult,
  };
}

/* v8 ignore start */
const entryHref = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === entryHref) {
  void buildTurbineUGEE1000BR().then((res) => {
    console.log(JSON.stringify(res, null, 2));
  });
}
/* v8 ignore stop */
