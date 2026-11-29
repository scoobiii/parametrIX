import { computeDeterministicVucHash } from './vucHash';
import type { HarnessLayer } from './qwenSimpleToolHarness';

export type BatchTaskStatus = 'pending' | 'committed' | 'failed';

export interface PrevaylerBatchTaskItem {
  seqIndex: number;
  ringSlot: number;
  componentId: string;
  componentTitle: string;
  layer: HarnessLayer;
  atomicPrompt: string;
  nurbsCheck: {
    uDivisions: number;
    vDivisions: number;
    watertightExpected: boolean;
  };
  bimClass: string;
  grasshopperNodeType: string;
  status: BatchTaskStatus;
  vucHash: string;
  resultSummary: string;
  committedAtIso?: string;
}

export interface PrevaylerJournalEntry {
  journalSeq: number;
  batchId: string;
  taskSeqIndex: number;
  action: 'ENQUEUE' | 'COMMIT' | 'RESUME';
  vucHash: string;
  timestampIso: string;
}

export interface PrevaylerBatchQueueState {
  batchId: string;
  rootPrompt: string;
  targetPresetId: string;
  ringCapacity: number;
  ringMask: number;
  sequenceCursor: number;
  lastCommittedIndex: number;
  crashRecoveryCount: number;
  status: 'idle' | 'running' | 'completed';
  items: PrevaylerBatchTaskItem[];
  journal: PrevaylerJournalEntry[];
  snapshotVucHash: string;
  updatedAtIso: string;
}

const UGEE1000BR_ATOMIC_STAGES: ReadonlyArray<{
  componentId: string;
  componentTitle: string;
  layer: HarnessLayer;
  atomicPrompt: string;
  bimClass: string;
  grasshopperNodeType: string;
}> = [
  {
    componentId: 'ugee-01-bellmouth',
    componentTitle: '01. Bocal Admissão Bellmouth Aerodinâmico',
    layer: 'cad',
    atomicPrompt: 'trocar projeto para turbina ugee1000br etanol inspecionar bocal bellmouth',
    bimClass: 'IfcDuctFitting',
    grasshopperNodeType: 'NurbsSurface · Bellmouth',
  },
  {
    componentId: 'ugee-02-impeller',
    componentTitle: '02. Impelidor Centrífugo Ti-6Al-4V',
    layer: 'cad',
    atomicPrompt: 'inspecionar rotor compressor centrifugo etanol nurbs ugee1000br',
    bimClass: 'IfcFan',
    grasshopperNodeType: 'RadialRib · Impeller',
  },
  {
    componentId: 'ugee-03-axial',
    componentTitle: '03. Compressor Axial & Difusor Radial',
    layer: 'cae',
    atomicPrompt: 'rodar FEA verificar tensao compressor axial ugee1000br',
    bimClass: 'IfcPump',
    grasshopperNodeType: 'StructuralFEA · Axial',
  },
  {
    componentId: 'ugee-04-combustor',
    componentTitle: '04. Câmara de Combustão Anular a Etanol',
    layer: 'cae',
    atomicPrompt: 'rodar FEA e otimizar curvatura massa camara combustao etanol',
    bimClass: 'IfcBurner',
    grasshopperNodeType: 'CurvatureOpt · Liner',
  },
  {
    componentId: 'ugee-05-ngv',
    componentTitle: '05. Estator Guia NGV Inconel 718',
    layer: 'cam',
    atomicPrompt: 'modo po metalico lpbf sinterizar estator ngv turbina',
    bimClass: 'IfcFlowController',
    grasshopperNodeType: 'AdditiveLPBF · NGV',
  },
  {
    componentId: 'ugee-06-power-turbine',
    componentTitle: '06. Rotor Turbina de Potência 5-Eixos',
    layer: 'cam',
    atomicPrompt: 'usinagem cnc 5 eixos executar toolpath rotor turbina',
    bimClass: 'IfcEngine',
    grasshopperNodeType: 'Cam5Axis · Blisk',
  },
  {
    componentId: 'ugee-07-exhaust-erp',
    componentTitle: '07. Difusor Exaustão + Fechamento ERP/VUC',
    layer: 'erp',
    atomicPrompt: 'lote 4 un lucro real registrar pedido turbina ugee1000br',
    bimClass: 'IfcDuctSegment',
    grasshopperNodeType: 'ErpBomSync · Exhaust',
  },
];

/**
 * Breaks complex multi-component prompts into small atomic Prevayler batch items
 * inside a power-of-two Ring Buffer so Qwen 0.5B handles one verified piece at a time.
 */
export function fractionatePromptToPrevaylerBatch(input: {
  prompt: string;
  targetPresetId?: string;
  batchId?: string;
}): PrevaylerBatchQueueState {
  const cleanPrompt = input.prompt.trim() || 'IAE UGEE1000BR Turbina Nacional a Etanol';
  const normalized = cleanPrompt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const isUgee = /(ugee|turbina|etanol|turbine|iaebr)/.test(normalized);
  const resolvedPreset =
    input.targetPresetId ||
    (isUgee
      ? 'preset-iae-ugee1000br'
      : /(garfo|boxxer|fork)/.test(normalized)
        ? 'preset-dh-fork'
        : 'preset-gear-m2-z24');

  const rawStages = isUgee
    ? UGEE1000BR_ATOMIC_STAGES
    : [
        {
          componentId: `${resolvedPreset}-cad`,
          componentTitle: `01. Núcleo CAD NURBS (${resolvedPreset})`,
          layer: 'cad' as HarnessLayer,
          atomicPrompt: `trocar projeto para ${resolvedPreset === 'preset-dh-fork' ? 'garfo downhill' : 'engrenagem m2 z24'}`,
          bimClass: 'IfcMechanicalFastener',
          grasshopperNodeType: 'NurbsSurface · Base',
        },
        {
          componentId: `${resolvedPreset}-cae`,
          componentTitle: '02. Validação FEA Estrutural & Curvatura',
          layer: 'cae' as HarnessLayer,
          atomicPrompt: 'rodar FEA e otimizar curvatura massa',
          bimClass: 'IfcStructuralAction',
          grasshopperNodeType: 'StructuralFEA · Solver',
        },
        {
          componentId: `${resolvedPreset}-cam`,
          componentTitle: '03. Estratégia CAM & Pós-Processamento',
          layer: 'cam' as HarnessLayer,
          atomicPrompt: 'usinagem cnc 5 eixos executar gcode',
          bimClass: 'IfcDiscreteAccessory',
          grasshopperNodeType: 'CamDispatch · GCode',
        },
        {
          componentId: `${resolvedPreset}-erp`,
          componentTitle: '04. Fechamento BOM, Custos & Selo VUC',
          layer: 'erp' as HarnessLayer,
          atomicPrompt: 'lote 10 un simples margem 28',
          bimClass: 'IfcCostItem',
          grasshopperNodeType: 'ErpBomSync · Ledger',
        },
      ];

  const ringCapacity = 8;
  const ringMask = ringCapacity - 1;
  const batchId =
    input.batchId ||
    `pv-${computeDeterministicVucHash('PREVAYLER_BATCH', { cleanPrompt, resolvedPreset }).slice(4, 14).toLowerCase()}`;
  const nowIso = new Date().toISOString();

  const items: PrevaylerBatchTaskItem[] = rawStages.map((st, idx) => ({
    seqIndex: idx,
    ringSlot: idx & ringMask,
    componentId: st.componentId,
    componentTitle: st.componentTitle,
    layer: st.layer,
    atomicPrompt: st.atomicPrompt,
    nurbsCheck: { uDivisions: 32, vDivisions: 32, watertightExpected: true },
    bimClass: st.bimClass,
    grasshopperNodeType: st.grasshopperNodeType,
    status: 'pending',
    vucHash: computeDeterministicVucHash('PREVAYLER_ITEM_INIT', { batchId, idx, id: st.componentId }),
    resultSummary: 'Aguardando execução atômica Qwen 0.5B + VUC',
  }));

  const snapshotVucHash = computeDeterministicVucHash('PREVAYLER_SNAPSHOT', {
    batchId,
    resolvedPreset,
    itemsCount: items.length,
    lastCommittedIndex: -1,
  });

  const journal: PrevaylerJournalEntry[] = [
    {
      journalSeq: 1,
      batchId,
      taskSeqIndex: 0,
      action: 'ENQUEUE',
      vucHash: snapshotVucHash,
      timestampIso: nowIso,
    },
  ];

  return {
    batchId,
    rootPrompt: cleanPrompt,
    targetPresetId: resolvedPreset,
    ringCapacity,
    ringMask,
    sequenceCursor: 0,
    lastCommittedIndex: -1,
    crashRecoveryCount: 0,
    status: 'running',
    items,
    journal,
    snapshotVucHash,
    updatedAtIso: nowIso,
  };
}

/**
 * Advances exactly one pending atomic task from the Ring Buffer and commits
 * an append-only Prevayler journal entry with its verified VUC hash.
 */
export function commitPrevaylerBatchStep(
  state: PrevaylerBatchQueueState,
  execution: {
    resultSummary: string;
    stepVucHash: string;
    ok?: boolean;
  }
): PrevaylerBatchQueueState {
  const nextIndex = state.items.findIndex((it) => it.status === 'pending');
  if (nextIndex === -1) {
    return {
      ...state,
      status: 'completed',
      updatedAtIso: new Date().toISOString(),
    };
  }

  const nowIso = new Date().toISOString();
  const isOk = execution.ok !== false;
  const updatedItems = state.items.map((item, idx) =>
    idx === nextIndex
      ? {
          ...item,
          status: (isOk ? 'committed' : 'failed') as BatchTaskStatus,
          vucHash: execution.stepVucHash,
          resultSummary: execution.resultSummary,
          committedAtIso: nowIso,
        }
      : item
  );

  const nextCursor = nextIndex + 1;
  const allDone = updatedItems.every((it) => it.status !== 'pending');
  const lastCommittedIndex = isOk ? nextIndex : state.lastCommittedIndex;
  const nextSnapshotVucHash = computeDeterministicVucHash('PREVAYLER_COMMIT', {
    batchId: state.batchId,
    nextIndex,
    stepVucHash: execution.stepVucHash,
  });

  const nextJournal: PrevaylerJournalEntry[] = [
    ...state.journal,
    {
      journalSeq: state.journal.length + 1,
      batchId: state.batchId,
      taskSeqIndex: nextIndex,
      action: 'COMMIT' as const,
      vucHash: nextSnapshotVucHash,
      timestampIso: nowIso,
    },
  ].slice(-64);

  return {
    ...state,
    sequenceCursor: nextCursor,
    lastCommittedIndex,
    status: allDone ? 'completed' : 'running',
    items: updatedItems,
    journal: nextJournal,
    snapshotVucHash: nextSnapshotVucHash,
    updatedAtIso: nowIso,
  };
}

/**
 * Resumes a Prevayler batch queue after an interrupted process / Termux crash
 * strictly from the last uncommitted ring buffer index without repeating finished steps.
 */
export function resumePrevaylerBatchFromCrash(
  state: PrevaylerBatchQueueState
): { resumedState: PrevaylerBatchQueueState; nextPendingItem: PrevaylerBatchTaskItem | null } {
  const nowIso = new Date().toISOString();
  const pendingIdx = state.items.findIndex((it) => it.status === 'pending');
  const resumeCursor = pendingIdx === -1 ? state.items.length : pendingIdx;
  const nextPendingItem = pendingIdx === -1 ? null : state.items[pendingIdx];

  const resumeVuc = computeDeterministicVucHash('PREVAYLER_RESUME', {
    batchId: state.batchId,
    resumeCursor,
    recoveryCount: state.crashRecoveryCount + 1,
  });

  const resumedState: PrevaylerBatchQueueState = {
    ...state,
    sequenceCursor: resumeCursor,
    crashRecoveryCount: state.crashRecoveryCount + 1,
    status: nextPendingItem ? 'running' : 'completed',
    journal: [
      ...state.journal,
      {
        journalSeq: state.journal.length + 1,
        batchId: state.batchId,
        taskSeqIndex: resumeCursor,
        action: 'RESUME' as const,
        vucHash: resumeVuc,
        timestampIso: nowIso,
      },
    ].slice(-64),
    snapshotVucHash: resumeVuc,
    updatedAtIso: nowIso,
  };

  return { resumedState, nextPendingItem };
}
