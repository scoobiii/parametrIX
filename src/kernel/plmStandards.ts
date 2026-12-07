import type {
  ApplicationSegment,
  CadComponentPart,
  CamCertificationReport,
  EngineeringStandardEntry,
  EvaluatedMesh,
  FeaResult,
  ImportedCadModel,
  LayerToleranceComplianceReport,
  MaterialFinish,
  MultiphysicsCaeReport,
  PartEngineeringProfile,
  PlmBomItem,
  PlmChangeOrder,
  PlmComplianceDossier,
  PlmLifecycleState,
  PlmRevisionRecord,
  PlmTraceabilityMatrixRow,
  ScoobiiiVucProofReport,
  VerificationVerdict,
} from '../types/cad';
import type { FatigueCycleAnalysisReport } from './fatigueAnalysis';
import { computeDeterministicVucHash } from './vucHash';

const ALL_SEGMENTS: ApplicationSegment[] = [
  'ciclismo-mobilidade',
  'automotivo',
  'aeroespacial',
  'arquitetura-bim',
  'industrial-cnc',
  'robotica',
  'medico',
];

export const ENGINEERING_STANDARDS_REGISTRY: EngineeringStandardEntry[] = [
  {
    code: 'ISO 2768-1 / -2',
    organization: 'ISO',
    title: 'Tolerâncias Gerais Lineares, Angulares e Geométricas',
    domain: 'CAD/GD&T',
    applicableSegments: ALL_SEGMENTS,
    verificationMethod: 'Avaliação de flecha sagital NURBS + desvio elástico FEA por camada.',
    requiresPhysicalTest: false,
  },
  {
    code: 'ASME Y14.5-2018',
    organization: 'ASME',
    title: 'Dimensionamento Geométrico e Toleranciamento (GD&T)',
    domain: 'CAD/GD&T',
    applicableSegments: ['industrial-cnc', 'aeroespacial', 'automotivo', 'robotica', 'ciclismo-mobilidade', 'medico'],
    verificationMethod: 'Tolerâncias de perfil, posição e planicidade por subcomponente.',
    requiresPhysicalTest: false,
  },
  {
    code: 'ISO 10303-21 (STEP AP214/AP242)',
    organization: 'ISO',
    title: 'Representação e Troca Neutra de Dados de Produto CAD B-Rep',
    domain: 'CAD/GD&T',
    applicableSegments: ALL_SEGMENTS,
    verificationMethod: 'Digest SHA-256 geométrico e validação de topologia B-Rep/malha.',
    requiresPhysicalTest: false,
  },
  {
    code: 'ISO 9001 / ISO 10007',
    organization: 'ISO',
    title: 'Gestão da Qualidade e Gestão de Configuração (PLM/ECO)',
    domain: 'Qualidade/PLM',
    applicableSegments: ALL_SEGMENTS,
    verificationMethod: 'Rastreabilidade de revisão BOM, ECO e assinatura criptográfica VUC.',
    requiresPhysicalTest: false,
  },
  {
    code: 'ISO 2314 / ASME PTC 22',
    organization: 'ASME',
    title: 'Ensaios de Desempenho Térmico de Turbinas a Gás',
    domain: 'Turbomáquinas',
    applicableSegments: ['aeroespacial'],
    verificationMethod: 'Termodinâmica acoplada + instrumentação em banco de provas.',
    requiresPhysicalTest: true,
  },
  {
    code: 'ISO 21789 / ISO 11042',
    organization: 'ISO',
    title: 'Segurança e Emissões de Sistemas de Turbinas a Gás',
    domain: 'Turbomáquinas',
    applicableSegments: ['aeroespacial'],
    verificationMethod: 'Contenção térmica, análise modal e medição física de emissões NOx/CO.',
    requiresPhysicalTest: true,
  },
  {
    code: 'AS9100 Rev D / NASA-STD-5019',
    organization: 'NASA',
    title: 'Qualidade Aeroespacial & Controle de Fratura/Fadiga',
    domain: 'CAE/Multifísica',
    applicableSegments: ['aeroespacial'],
    verificationMethod: 'Fator de segurança acoplado ≥ 2.2, fadiga Basquin S-N e NDE físico.',
    requiresPhysicalTest: true,
  },
  {
    code: 'ISO 4210-6 / ASTM F2043',
    organization: 'ISO',
    title: 'Segurança Estrutural e Fadiga de Garfos & Conjuntos MTB/Downhill',
    domain: 'CAE/Multifísica',
    applicableSegments: ['ciclismo-mobilidade'],
    verificationMethod: 'Impacto frontal, fadiga cíclica de coroa/bengalas e ensaio físico ISO 4210.',
    requiresPhysicalTest: true,
  },
  {
    code: 'ISO 26262 / SAE J2530',
    organization: 'SAE',
    title: 'Integridade Mecânica Automotiva e Rodas/Suspensão',
    domain: 'CAE/Multifísica',
    applicableSegments: ['automotivo'],
    verificationMethod: 'Análise termo-estrutural + fadiga sob cargas de frenagem/curva.',
    requiresPhysicalTest: true,
  },
  {
    code: 'ISO 16739-1 (IFC4) / ABNT NBR 8800',
    organization: 'ABNT',
    title: 'Estruturas Metálicas BIM e Dimensionamento ELU/ELS',
    domain: 'CAD/GD&T',
    applicableSegments: ['arquitetura-bim'],
    verificationMethod: 'Classes IfcBeam/IfcMember, carga distribuída e flecha máxima.',
    requiresPhysicalTest: false,
  },
  {
    code: 'ISO 10218-1 / ISO/TS 15066',
    organization: 'ISO',
    title: 'Requisitos de Segurança para Robôs Industriais & Células CAM',
    domain: 'CAM/Manufatura',
    applicableSegments: ['robotica', 'industrial-cnc'],
    verificationMethod: 'Envelope cinemático, colisão de fixação e certificação CAM física.',
    requiresPhysicalTest: true,
  },
  {
    code: 'ISO 13485 / ISO 10993',
    organization: 'ISO',
    title: 'Dispositivos Médicos — Qualidade e Biocompatibilidade',
    domain: 'Qualidade/PLM',
    applicableSegments: ['medico'],
    verificationMethod: 'Rastreabilidade PLM completa + certificação biológica/clínica externa.',
    requiresPhysicalTest: true,
  },
  {
    code: 'ISO/ASTM 52900 / 52907',
    organization: 'ASTM',
    title: 'Manufatura Aditiva LPBF/SLA — Terminologia e Qualificação de Pó/Resina',
    domain: 'CAM/Manufatura',
    applicableSegments: ['aeroespacial', 'medico', 'industrial-cnc'],
    verificationMethod: 'Controle de espessura de camada, VED, atmosfera inerte e cupom mecânico.',
    requiresPhysicalTest: true,
  },
];

export function computeCadGeometrySha256(input: {
  meshData: EvaluatedMesh;
  importedModel?: ImportedCadModel | null;
  partProfile: PartEngineeringProfile;
}): string {
  const bbox = input.importedModel ? input.importedModel.boundingBox : input.meshData.boundingBox;
  return computeDeterministicVucHash('PLM_CAD_GEOMETRY', {
    partName: input.partProfile.partName,
    modelCode: input.partProfile.modelCode,
    filename: input.importedModel?.filename ?? 'nurbs-parametric',
    triangleCount: input.importedModel?.triangleCount ?? input.meshData.triangleCount,
    sizeMm: bbox.size,
  });
}

export function buildPlmBomItems(input: {
  components: CadComponentPart[];
  partProfile: PartEngineeringProfile;
  materialFinish: MaterialFinish;
  totalMassKg: number;
}): PlmBomItem[] {
  const comps = input.components;
  if (comps.length === 0) {
    return [
      {
        itemNo: 1,
        componentId: 'ROOT-PART',
        partNumber: `PN-${input.partProfile.modelCode.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase() || 'PMX01'}`,
        name: input.partProfile.partName,
        material: input.materialFinish,
        processLabel: 'Manufatura Paramétrica CNC/Aditiva',
        toleranceSpec: 'ISO 2768-mK',
        estimatedMassKg: Number(input.totalMassKg.toFixed(3)),
      },
    ];
  }
  const perCompFallback = input.totalMassKg / comps.length;
  return comps.map((c, idx) => ({
    itemNo: idx + 1,
    componentId: c.id,
    partNumber: `PN-${c.id.replace(/[^A-Z0-9-]/gi, '').toUpperCase()}-${String(idx + 1).padStart(2, '0')}`,
    name: c.name,
    material: c.inferredMaterial,
    processLabel: c.manufacturingProcess?.processLabel ?? 'Usinagem CNC',
    toleranceSpec: c.manufacturingProcess?.toleranceSpec ?? 'ISO 2768-m',
    estimatedMassKg: Number(Math.max(0.01, perCompFallback).toFixed(3)),
  }));
}

export function evaluatePlmComplianceDossier(input: {
  partNumber: string;
  revisionCode: string;
  lifecycleState: PlmLifecycleState;
  partProfile: PartEngineeringProfile;
  meshData: EvaluatedMesh;
  components: CadComponentPart[];
  materialFinish: MaterialFinish;
  feaResult: FeaResult;
  layerComplianceReport: LayerToleranceComplianceReport;
  scoobiiiProof: ScoobiiiVucProofReport;
  multiphysicsReport?: MultiphysicsCaeReport;
  fatigueReport?: FatigueCycleAnalysisReport;
  camCertReport?: CamCertificationReport;
  importedModel?: ImportedCadModel | null;
}): PlmComplianceDossier {
  const {
    partNumber,
    revisionCode,
    lifecycleState,
    partProfile,
    meshData,
    components,
    materialFinish,
    feaResult,
    layerComplianceReport,
    scoobiiiProof,
    multiphysicsReport,
    fatigueReport,
    camCertReport,
    importedModel,
  } = input;

  const cadSha256 = computeCadGeometrySha256({ meshData, importedModel, partProfile });
  const bom = buildPlmBomItems({
    components,
    partProfile,
    materialFinish,
    totalMassKg: feaResult.totalMassKg,
  });

  const segmentStandards = ENGINEERING_STANDARDS_REGISTRY.filter((std) =>
    std.applicableSegments.includes(partProfile.segment)
  );

  const standardsEvaluated: PlmTraceabilityMatrixRow[] = segmentStandards.map((std, idx) => {
    const reqId = `REQ-${partProfile.segment.slice(0, 4).toUpperCase()}-${String(idx + 1).padStart(2, '0')}`;
    let verdict: VerificationVerdict = 'UNVERIFIED';
    let criterionText = std.verificationMethod;
    let measuredEvidence = 'Sem evidência registrada.';

    if (std.code.startsWith('ISO 2768')) {
      verdict = layerComplianceReport.overallStatus === 'conforme' ? 'PASS' : 'FAIL';
      criterionText = 'Desvio sagital NURBS + elástico dentro da classe ISO 2768.';
      measuredEvidence = `${layerComplianceReport.passCount}/${layerComplianceReport.totalLayers} camadas conformes (${layerComplianceReport.overallStatus}).`;
    } else if (std.code.startsWith('ASME Y14.5')) {
      verdict =
        layerComplianceReport.overallStatus !== 'nao-conforme' && scoobiiiProof.allPassed
          ? 'PASS'
          : 'FAIL';
      criterionText = 'Tolerâncias GD&T de perfil/posição e jacobiano NURBS válido.';
      measuredEvidence = `Camadas: ${layerComplianceReport.overallStatus} · SCOOBIII: ${scoobiiiProof.allPassed ? 'PASS' : 'FAIL'}.`;
    } else if (std.code.startsWith('ISO 10303-21')) {
      verdict = importedModel?.format === 'STEP' ? 'PASS' : 'UNVERIFIED';
      criterionText = 'Geometria originada de B-Rep STEP ISO-10303-21 verificado.';
      measuredEvidence = importedModel
        ? `Formato ativo ${importedModel.format} (${importedModel.triangleCount} tris) · ${cadSha256.slice(0, 14)}.`
        : 'Modelo paramétrico/conceitual; exportar/importar .STEP para lastro B-Rep neutro.';
    } else if (std.code.startsWith('ISO 9001')) {
      verdict = revisionCode.trim().length > 0 && partNumber.trim().length > 0 ? 'PASS' : 'FAIL';
      criterionText = 'Rastreabilidade BOM, revisão PLM e assinatura criptográfica VUC.';
      measuredEvidence = `Revisão ${revisionCode} (${lifecycleState}) · ${bom.length} itens BOM · ${cadSha256.slice(0, 14)}.`;
    } else if (std.code.startsWith('ISO 16739-1')) {
      verdict = meshData.bimElements.length > 0 && feaResult.status === 'seguro' ? 'PASS' : 'UNVERIFIED';
      criterionText = 'Classes IFC estruturais e deslocamento elástico sob limite normativo.';
      measuredEvidence = `${meshData.bimElements.length} elementos BIM · SF=${feaResult.safetyFactor}.`;
    } else if (std.code.startsWith('ISO 10218') || std.code.startsWith('ISO/ASTM 52900')) {
      if (camCertReport) {
        verdict = camCertReport.overallVerdict;
        measuredEvidence = `CAM ${camCertReport.releaseVerdict} · CMM/Piso=${camCertReport.checks.find((c) => c.id === 'shopfloor-cmm')?.verdict}.`;
      } else {
        verdict = 'UNVERIFIED';
        measuredEvidence = 'Certificação CAM / inspeção física de máquina ainda não executada.';
      }
    } else {
      // Physical test norms (ISO 2314, ISO 21789, AS9100, ISO 4210-6, ISO 26262, ISO 13485)
      // Must remain UNVERIFIED unless software checks fail (if software CAE fails, flag FAIL honestly!)
      const caeFailed =
        feaResult.status === 'critico' ||
        multiphysicsReport?.overallVerdict === 'FAIL' ||
        fatigueReport?.overallRegime === 'critico-imediato';
      verdict = caeFailed ? 'FAIL' : 'UNVERIFIED';
      measuredEvidence = caeFailed
        ? `Reprovado já na pré-análise CAE (SF=${feaResult.safetyFactor}, multifísica=${multiphysicsReport?.overallVerdict ?? 'n/a'}).`
        : `Pré-análise CAE nominal (SF=${feaResult.safetyFactor}, multifísica=${multiphysicsReport?.overallVerdict ?? 'pendente'}); aguarda ensaio físico normativo.`;
    }

    return {
      requirementId: reqId,
      standardCode: std.code,
      standardTitle: std.title,
      domain: std.domain,
      criterionText,
      measuredEvidence,
      verdict,
      requiresPhysicalTest: std.requiresPhysicalTest,
    };
  });

  const passCount = standardsEvaluated.filter((s) => s.verdict === 'PASS').length;
  const failCount = standardsEvaluated.filter((s) => s.verdict === 'FAIL').length;
  const unverifiedCount = standardsEvaluated.filter((s) => s.verdict === 'UNVERIFIED').length;
  const overallComplianceVerdict: VerificationVerdict =
    failCount > 0 ? 'FAIL' : unverifiedCount > 0 ? 'UNVERIFIED' : 'PASS';

  const generatedAt = new Date().toISOString();
  const vucHash = computeDeterministicVucHash('PLM_COMPLIANCE_DOSSIER', {
    partNumber,
    revisionCode,
    lifecycleState,
    cadSha256,
    passCount,
    failCount,
    unverifiedCount,
  });

  return {
    partNumber,
    revisionCode,
    lifecycleState,
    segment: partProfile.segment,
    cadSha256,
    bom,
    standardsEvaluated,
    summary: {
      passCount,
      failCount,
      unverifiedCount,
      totalStandards: standardsEvaluated.length,
      overallComplianceVerdict,
    },
    honestStatement:
      'Alinhamento digital a normas e verificação numérica não substituem certificação oficial acreditada nem ensaios físicos de laboratório.',
    vucHash,
    generatedAt,
  };
}

export function createPlmRevisionSnapshot(input: {
  dossier: PlmComplianceDossier;
  title: string;
  authorEmail: string;
  notes?: string;
  formalVucId?: string;
}): PlmRevisionRecord {
  const now = new Date().toISOString();
  return {
    id: `plm-rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    partNumber: input.dossier.partNumber,
    revisionCode: input.dossier.revisionCode,
    title: input.title.trim() || `${input.dossier.partNumber} ${input.dossier.revisionCode}`,
    segment: input.dossier.segment,
    lifecycleState: input.dossier.lifecycleState,
    authorEmail: input.authorEmail.trim().toLowerCase() || 'anonymous@parametrix.local',
    cadSha256: input.dossier.cadSha256,
    vucHash: input.dossier.vucHash,
    formalVucId: input.formalVucId,
    bomCount: input.dossier.bom.length,
    standardsPassCount: input.dossier.summary.passCount,
    standardsTotalCount: input.dossier.summary.totalStandards,
    notes: (input.notes ?? '').trim(),
    createdAt: now,
    updatedAt: now,
  };
}

export function createPlmChangeOrder(input: {
  ecoNumber?: string;
  title: string;
  reason: string;
  targetPartNumber: string;
  fromRevision: string;
  toRevision: string;
  authorEmail: string;
  affectedComponentIds: string[];
  beforeVucHash: string;
  afterVucHash: string;
}): PlmChangeOrder {
  const now = new Date().toISOString();
  const ecoNumber =
    input.ecoNumber?.trim() ||
    `ECO-${new Date().getUTCFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const vucHash = computeDeterministicVucHash('PLM_ECO', {
    ecoNumber,
    targetPartNumber: input.targetPartNumber,
    fromRevision: input.fromRevision,
    toRevision: input.toRevision,
    beforeVucHash: input.beforeVucHash,
    afterVucHash: input.afterVucHash,
  });

  return {
    id: `eco-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ecoNumber,
    title: input.title.trim() || 'Alteração de Engenharia',
    reason: input.reason.trim() || 'Atualização controlada PLM',
    targetPartNumber: input.targetPartNumber,
    fromRevision: input.fromRevision,
    toRevision: input.toRevision,
    status: 'ECR_OPEN',
    authorEmail: input.authorEmail.trim().toLowerCase() || 'anonymous@parametrix.local',
    affectedComponentIds: input.affectedComponentIds,
    beforeVucHash: input.beforeVucHash,
    afterVucHash: input.afterVucHash,
    vucHash,
    createdAt: now,
    updatedAt: now,
  };
}

export function transitionPlmEcoStatus(
  eco: PlmChangeOrder,
  nextStatus: PlmChangeOrder['status']
): PlmChangeOrder {
  const now = new Date().toISOString();
  const vucHash = computeDeterministicVucHash('PLM_ECO_TRANSITION', {
    ecoNumber: eco.ecoNumber,
    fromStatus: eco.status,
    nextStatus,
    afterVucHash: eco.afterVucHash,
  });
  return {
    ...eco,
    status: nextStatus,
    vucHash,
    updatedAt: now,
  };
}

export function formatPlmDossierMarkdown(dossier: PlmComplianceDossier): string {
  const lines: string[] = [
    `# Dossiê PLM & Conformidade Normativa — ${dossier.partNumber} (${dossier.revisionCode})`,
    ``,
    `- **Ciclo de Vida:** ${dossier.lifecycleState}`,
    `- **Segmento:** ${dossier.segment}`,
    `- **Fingerprint CAD (SHA/VUC):** \`${dossier.cadSha256}\``,
    `- **Veredito Global:** \`${dossier.summary.overallComplianceVerdict}\` (${dossier.summary.passCount} PASS · ${dossier.summary.unverifiedCount} UNVERIFIED · ${dossier.summary.failCount} FAIL)`,
    `- **VUC Hash:** \`${dossier.vucHash}\``,
    ``,
    `> ${dossier.honestStatement}`,
    ``,
    `## Lista de Materiais (BOM)`,
    ``,
    `| Item | Código | Componente | Material | Processo | Tolerância | Massa (kg) |`,
    `| --- | --- | --- | --- | --- | --- | --- |`,
  ];
  for (const b of dossier.bom) {
    lines.push(
      `| ${b.itemNo} | ${b.partNumber} | ${b.name} | ${b.material} | ${b.processLabel} | ${b.toleranceSpec} | ${b.estimatedMassKg.toFixed(3)} |`
    );
  }
  lines.push(
    ``,
    `## Matriz de Rastreabilidade & Normas`,
    ``,
    `| Req | Norma | Domínio | Veredito | Evidência Medida |`,
    `| --- | --- | --- | --- | --- |`
  );
  for (const row of dossier.standardsEvaluated) {
    lines.push(
      `| ${row.requirementId} | ${row.standardCode} | ${row.domain} | **${row.verdict}** | ${row.measuredEvidence} |`
    );
  }
  return lines.join('\n');
}
