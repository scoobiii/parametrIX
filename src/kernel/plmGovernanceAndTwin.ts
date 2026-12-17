import type {
  CamSettings,
  EvaluatedMesh,
  FeaSettings,
  MaterialFinish,
  PlmBomItem,
  PlmRoleAssignment,
  PlmUserRole,
  PlmVariantConfiguration,
  PlmVariantOption,
  SolverDeckExportResult,
  ToolpathResult,
  VirtualTwinStateReport,
  VirtualTwinTelemetrySample,
} from '../types/cad';
import { computeDeterministicVucHash } from './vucHash';

export const DEFAULT_PLM_ADMIN_EMAILS = new Set<string>([
  'marcosdutradasilva9@gmail.com',
  'sobrinhosj@gmail.com',
]);

export type PlmProtectedAction =
  | 'CREATE_REVISION'
  | 'RELEASE_REVISION'
  | 'CREATE_ECO'
  | 'APPROVE_ECO'
  | 'ASSIGN_ROLE'
  | 'CERTIFY_CAM_RELEASE';

const ROLE_CAPABILITIES: Record<PlmUserRole, Set<PlmProtectedAction>> = {
  ENGINEER: new Set(['CREATE_REVISION', 'CREATE_ECO']),
  CAM_OPERATOR: new Set(['CREATE_REVISION', 'CERTIFY_CAM_RELEASE']),
  QUALITY_AUDITOR: new Set(['CREATE_REVISION', 'RELEASE_REVISION', 'CREATE_ECO', 'APPROVE_ECO', 'CERTIFY_CAM_RELEASE']),
  PLM_ADMIN: new Set([
    'CREATE_REVISION',
    'RELEASE_REVISION',
    'CREATE_ECO',
    'APPROVE_ECO',
    'ASSIGN_ROLE',
    'CERTIFY_CAM_RELEASE',
  ]),
};

export function resolveEffectivePlmRole(
  email: string | null | undefined,
  assignments: PlmRoleAssignment[] = []
): PlmUserRole {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return 'ENGINEER';
  const found = assignments.find((a) => a.email.trim().toLowerCase() === normalized);
  if (found) return found.role;
  if (DEFAULT_PLM_ADMIN_EMAILS.has(normalized)) return 'PLM_ADMIN';
  return 'ENGINEER';
}

export function authorizePlmAction(
  role: PlmUserRole,
  action: PlmProtectedAction
): { allowed: boolean; reason: string } {
  const allowed = ROLE_CAPABILITIES[role].has(action);
  return allowed
    ? { allowed: true, reason: `Ação ${action} autorizada para perfil ${role}.` }
    : {
        allowed: false,
        reason: `Acesso negado: perfil ${role} não possui permissão para ${action}. Requer QUALITY_AUDITOR ou PLM_ADMIN.`,
      };
}

export const PLM_VARIANT_OPTIONS_CATALOG: PlmVariantOption[] = [
  {
    optionCode: 'COOL-LIQUID',
    label: 'Refrigeração Líquida CDU',
    value: 'COOLING=LIQUID_LOOP',
    massDeltaKg: 1.45,
    costDeltaBrl: 1850,
  },
  {
    optionCode: 'COOL-AIR',
    label: 'Dissipação Passiva / Ar Forçado',
    value: 'COOLING=FORCED_AIR',
    massDeltaKg: 0.35,
    costDeltaBrl: 420,
  },
  {
    optionCode: 'MAT-TI64',
    label: 'Upgrade Estrutural Ti-6Al-4V Grau 5',
    value: 'MATERIAL=TI6AL4V',
    massDeltaKg: 0.62,
    costDeltaBrl: 4200,
    materialOverride: 'titanium',
  },
  {
    optionCode: 'MAT-CFRP',
    label: 'Estrutura Compósito CFRP Epóxi',
    value: 'MATERIAL=CARBON_FIBER',
    massDeltaKg: -0.78,
    costDeltaBrl: 2900,
    materialOverride: 'carbon-fiber',
  },
  {
    optionCode: 'CERT-AERO',
    label: 'Pacote Rastreabilidade AS9100 + NDT',
    value: 'REGION=AERO_AS9100',
    massDeltaKg: 0.05,
    costDeltaBrl: 3100,
  },
];

export function resolveVariantConfiguration(input: {
  partNumber: string;
  baseRevision: string;
  baseBom: PlmBomItem[];
  selectedOptionCodes: string[];
}): PlmVariantConfiguration {
  const selectedOptions = PLM_VARIANT_OPTIONS_CATALOG.filter((opt) =>
    input.selectedOptionCodes.includes(opt.optionCode)
  );
  const baseMass = input.baseBom.reduce((acc, item) => acc + item.estimatedMassKg, 0);
  const deltaMass = selectedOptions.reduce((acc, o) => acc + o.massDeltaKg, 0);
  const deltaCost = selectedOptions.reduce((acc, o) => acc + o.costDeltaBrl, 0);

  const resolvedMassKg = Number(Math.max(0.05, baseMass + deltaMass).toFixed(3));
  const resolvedCostDeltaBrl = Number(deltaCost.toFixed(2));
  const resolvedBomCount = input.baseBom.length + selectedOptions.length;
  const vucHash = computeDeterministicVucHash('PLM_VARIANT_CONFIG', {
    partNumber: input.partNumber,
    baseRevision: input.baseRevision,
    selectedOptionCodes: selectedOptions.map((o) => o.optionCode),
    resolvedMassKg,
    resolvedCostDeltaBrl,
  });

  return {
    variantId: `VAR-${vucHash.slice(4, 14)}`,
    partNumber: input.partNumber,
    baseRevision: input.baseRevision,
    selectedOptions,
    resolvedBomCount,
    resolvedMassKg,
    resolvedCostDeltaBrl,
    vucHash,
  };
}

export function evaluateVirtualTwinTick(input: {
  sample: VirtualTwinTelemetrySample;
  previousCumulativeDamage?: number;
  maxSpindleTempC?: number;
  nominalCurrentA?: number;
}): VirtualTwinStateReport {
  const { sample } = input;
  const prevDamage = Math.max(0, Math.min(1, input.previousCumulativeDamage ?? 0));
  const maxTempC = Math.max(50, input.maxSpindleTempC ?? 85);
  const nominalA = Math.max(1, input.nominalCurrentA ?? 12);

  const tempExcess = Math.max(0, sample.spindleTempC - maxTempC);
  const thermalDeratePct = Number(Math.min(100, tempExcess * 3.2).toFixed(1));

  // Stress amplification from vibration (ISO 10816 baseline 2.8 mm/s) + motor current overload
  const vibFactor = Math.max(0.25, sample.vibrationRmsMmS / 2.8);
  const currentFactor = Math.max(0.25, sample.motorCurrentA / nominalA);
  const effectiveStressRatio = 0.28 * vibFactor * currentFactor;

  // Basquin cycle consumption over dutySeconds (assuming 1 Hz effective stress cycles)
  const cycles = Math.max(1, sample.dutySeconds);
  const nf = Math.max(1e3, Math.pow(Math.max(0.05, effectiveStressRatio), -3.5) * 1e6);
  const incrementalFatigueDamage = Number((cycles / nf).toFixed(8));
  const cumulativeFatigueDamage = Number(
    Math.min(1, prevDamage + incrementalFatigueDamage).toFixed(8)
  );
  const remainingLifePct = Number(Math.max(0, (1 - cumulativeFatigueDamage) * 100).toFixed(3));

  let healthStatus: VirtualTwinStateReport['healthStatus'] = 'NOMINAL';
  let recommendedAction = 'Operação nominal dentro do envelope térmico e vibracional.';

  if (
    sample.spindleTempC >= maxTempC + 15 ||
    sample.vibrationRmsMmS >= 7.1 ||
    sample.coolantFlowLpm < 1.0 ||
    cumulativeFatigueDamage >= 0.9
  ) {
    healthStatus = 'CRITICAL_STOP';
    recommendedAction =
      'Parada imediata recomendada: sobrecarga térmica/vibracional ou dano acumulado crítico.';
  } else if (
    thermalDeratePct > 0 ||
    sample.vibrationRmsMmS >= 4.5 ||
    cumulativeFatigueDamage >= 0.7
  ) {
    healthStatus = 'DERATE_WARNING';
    recommendedAction = `Aplicar derating de avanço/potência (${thermalDeratePct}%) e programar inspeção preventiva.`;
  }

  return {
    machineId: sample.machineId,
    sourceProtocol: sample.sourceProtocol,
    thermalDeratePct,
    incrementalFatigueDamage,
    cumulativeFatigueDamage,
    remainingLifePct,
    healthStatus,
    recommendedAction,
    vucHash: computeDeterministicVucHash('VIRTUAL_TWIN_TICK', {
      machineId: sample.machineId,
      spindleTempC: sample.spindleTempC,
      vibrationRmsMmS: sample.vibrationRmsMmS,
      cumulativeFatigueDamage,
      healthStatus,
    }),
    evaluatedAt: new Date().toISOString(),
  };
}

const MATERIAL_ELASTIC_SI: Record<MaterialFinish, { eMpa: number; nu: number; densityTonneMm3: number }> = {
  aluminum: { eMpa: 69000, nu: 0.33, densityTonneMm3: 2.7e-9 },
  titanium: { eMpa: 114000, nu: 0.34, densityTonneMm3: 4.43e-9 },
  'carbon-fiber': { eMpa: 72000, nu: 0.28, densityTonneMm3: 1.55e-9 },
  'matte-plastic': { eMpa: 2300, nu: 0.38, densityTonneMm3: 1.05e-9 },
  oak: { eMpa: 11000, nu: 0.3, densityTonneMm3: 0.72e-9 },
  glass: { eMpa: 70000, nu: 0.22, densityTonneMm3: 2.5e-9 },
  clay: { eMpa: 450, nu: 0.4, densityTonneMm3: 1.65e-9 },
};

export function generateSolverDecks(input: {
  partName: string;
  meshData: EvaluatedMesh;
  feaSettings: FeaSettings;
  materialFinish: MaterialFinish;
  camSettings: CamSettings;
  toolpath: ToolpathResult;
}): SolverDeckExportResult {
  const { partName, meshData, feaSettings, materialFinish, camSettings, toolpath } = input;
  const mat = MATERIAL_ELASTIC_SI[materialFinish];

  // Export the whole mesh up to a generous bound: a truncated element set leaves
  // unconstrained nodes and produces meaningless displacements.
  const maxNodes = Math.min(meshData.vertexCount, Math.floor(meshData.positions.length / 3), 50000);
  const nodeLines: string[] = [];
  for (let i = 0; i < maxNodes; i++) {
    const x = meshData.positions[i * 3].toFixed(4);
    const y = meshData.positions[i * 3 + 1].toFixed(4);
    const z = meshData.positions[i * 3 + 2].toFixed(4);
    nodeLines.push(`${i + 1}, ${x}, ${y}, ${z}`);
  }

  const elemLines: string[] = [];
  const usedNodeIds: number[] = [];
  const maxTris = Math.min(Math.floor(meshData.indices.length / 3), 50000);
  for (let t = 0; t < maxTris; t++) {
    const n1 = meshData.indices[t * 3] + 1;
    const n2 = meshData.indices[t * 3 + 1] + 1;
    const n3 = meshData.indices[t * 3 + 2] + 1;
    if (n1 <= maxNodes && n2 <= maxNodes && n3 <= maxNodes) {
      elemLines.push(`${t + 1}, ${n1}, ${n2}, ${n3}`);
      usedNodeIds.push(n1, n2, n3);
    }
  }

  // Only nodes referenced by an exported element carry stiffness in CalculiX.
  // Loading an orphan node yields a converged job with all-zero displacement.
  const connectedNodes = Array.from(new Set(usedNodeIds)).sort((a, b) => a - b);
  const nodeX = (id: number) => meshData.positions[(id - 1) * 3];
  const loadNode = connectedNodes.length > 0
    ? connectedNodes.reduce((best, id) => (nodeX(id) > nodeX(best) ? id : best), connectedNodes[0])
    : Math.max(1, maxNodes);
  const supportEdgeX = connectedNodes.length > 0
    ? Math.min(...connectedNodes.map(nodeX))
    : 0;
  const supportNodes = connectedNodes.filter((id) => Math.abs(nodeX(id) - supportEdgeX) <= 1e-6);
  const boundaryLines = supportNodes.length > 0
    ? supportNodes.map((id) => `${id}, 1, 6`)
    : ['1, 1, 6'];
  const deckTruncated = maxNodes < meshData.vertexCount || maxTris < meshData.triangleCount;
  const calculixInp = [
    `*HEADING`,
    `ParametrIX CalculiX 3D Shell Deck - ${partName}`,
    `** PARAMETRIX_DECK_INTEGRITY=${deckTruncated ? 'TRUNCATED' : 'FULL'}`,
    `*NODE, NSET=NALL`,
    ...nodeLines,
    `*ELEMENT, TYPE=S3, ELSET=EALL`,
    ...elemLines,
    `*MATERIAL, NAME=${materialFinish.toUpperCase()}`,
    `*ELASTIC`,
    `${mat.eMpa}, ${mat.nu}`,
    `*DENSITY`,
    `${mat.densityTonneMm3}`,
    `*SHELL SECTION, ELSET=EALL, MATERIAL=${materialFinish.toUpperCase()}`,
    `3.0`,
    `*BOUNDARY`,
    ...boundaryLines,
    `*STEP`,
    `*STATIC`,
    `*CLOAD`,
    `${loadNode}, 3, -${feaSettings.loadNewtons.toFixed(1)}`,
    `*NODE FILE`,
    `U`,
    `*EL FILE`,
    `S`,
    `*END STEP`,
  ].join('\n');

  const freecadMacroPy = [
    `import FreeCAD, Part, Fem`,
    `doc = FreeCAD.newDocument("ParametrIX_${partName.replace(/[^a-zA-Z0-9_]/g, '_')}")`,
    `# Target Material: ${materialFinish}, Load: ${feaSettings.loadNewtons} N, Target SF: ${feaSettings.targetSafetyFactor}`,
    `# Machine: ${camSettings.machineType}, Post: ${camSettings.postFormat}, Tool: ${camSettings.toolId}`,
    `print("PARAMETRIX_FREECAD_SCRIPT_READY")`,
  ].join('\n');

  const [bx, by, bz] = meshData.boundingBox.size;
  const camoticsXml = [
    `<camotics>`,
    `  <units v="METRIC"/>`,
    `  <resolution v="0.5"/>`,
    `  <workpiece automatic="false" margin="5">`,
    `    <min x="${(-bx / 2).toFixed(2)}" y="${(-by / 2).toFixed(2)}" z="0"/>`,
    `    <max x="${(bx / 2).toFixed(2)}" y="${(by / 2).toFixed(2)}" z="${bz.toFixed(2)}"/>`,
    `  </workpiece>`,
    `  <tool_table>`,
    `    <tool number="1" shape="BALLNOSE" diameter="8" length="40"/>`,
    `  </tool_table>`,
    `  <!-- Points=${toolpath.points.length} Post=${camSettings.postFormat} -->`,
    `</camotics>`,
  ].join('\n');

  const deckSha256 = computeDeterministicVucHash('SOLVER_DECK_EXPORT', {
    partName,
    nodeCount: maxNodes,
    elemCount: elemLines.length,
    calculixInpLen: calculixInp.length,
    camoticsXmlLen: camoticsXml.length,
  });

  return {
    calculixInp,
    freecadMacroPy,
    camoticsXml,
    deckSha256,
  };
}
