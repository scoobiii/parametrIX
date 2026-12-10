import type {
  CamCertificationCheck,
  CamCertificationReport,
  CamSettings,
  FixtureKeepoutBox,
  MachineEnvelopeSpec,
  MaterialFinish,
  ShopFloorVerificationEvidence,
  ToolpathResult,
  VerificationVerdict,
} from '../types/cad';
import { simulateCamSweptCollision } from './assemblyInterferenceAndSurfaces';
import { CAM_TOOLS } from './camRobotics';
import { computeDeterministicVucHash } from './vucHash';

export const DEFAULT_MACHINE_ENVELOPE: MachineEnvelopeSpec = {
  xMinMm: -400,
  xMaxMm: 400,
  yMinMm: -350,
  yMaxMm: 350,
  zMinMm: -220,
  zMaxMm: 420,
  maxSpindleRpm: 24000,
  maxSpindlePowerKw: 11.0,
  maxFeedMmMin: 12000,
  fixtureClearanceZMm: 5,
  targetRoughnessRaUm: 3.2,
};

const SPECIFIC_CUTTING_ENERGY_K_FACTOR: Record<MaterialFinish, number> = {
  aluminum: 750,
  titanium: 1950,
  'carbon-fiber': 680,
  'matte-plastic': 260,
  oak: 210,
  glass: 1450,
  clay: 120,
};

export function computePostCodeHash(postCode: string): string {
  return computeDeterministicVucHash('CAM_POST_PROGRAM', {
    bytes: postCode.length,
    postCode,
  });
}

export function evaluateCamCertification(input: {
  camSettings: CamSettings;
  toolpath: ToolpathResult;
  materialFinish: MaterialFinish;
  envelope?: Partial<MachineEnvelopeSpec>;
  shopFloor?: ShopFloorVerificationEvidence | null;
  fixtures?: FixtureKeepoutBox[];
}): CamCertificationReport {
  const env: MachineEnvelopeSpec = {
    ...DEFAULT_MACHINE_ENVELOPE,
    ...(input.envelope ?? {}),
  };
  const { camSettings, toolpath, materialFinish, shopFloor } = input;
  const tool = CAM_TOOLS.find((t) => t.id === camSettings.toolId) ?? CAM_TOOLS[0];
  const points = toolpath.points;

  // 1. Travel Envelope & Axis Limits Check
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let outOfBoundsPoints = 0;
  let rapidClearanceViolations = 0;

  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (pt.z < minZ) minZ = pt.z;
    if (pt.z > maxZ) maxZ = pt.z;

    if (
      pt.x < env.xMinMm ||
      pt.x > env.xMaxMm ||
      pt.y < env.yMinMm ||
      pt.y > env.yMaxMm ||
      pt.z < env.zMinMm ||
      pt.z > env.zMaxMm
    ) {
      outOfBoundsPoints++;
    }

    if (pt.rapid && pt.z < env.fixtureClearanceZMm) {
      rapidClearanceViolations++;
    }
  }

  if (points.length === 0) {
    minX = 0;
    maxX = 0;
    minY = 0;
    maxY = 0;
    minZ = 0;
    maxZ = 0;
  }

  const speedOk =
    toolpath.spindleRpm <= env.maxSpindleRpm && toolpath.feedRateMmMin <= env.maxFeedMmMin;
  const envelopeVerdict: VerificationVerdict =
    points.length > 1 && outOfBoundsPoints === 0 && speedOk ? 'PASS' : 'FAIL';

  // 2. Fixture & Rapid Clearance Check
  const clearanceVerdict: VerificationVerdict =
    points.length > 1 && rapidClearanceViolations === 0 ? 'PASS' : 'FAIL';

  // 3. Cutting Dynamics (Power, Torque, Ra) OR Additive VED Window
  const stepoverMm = (tool.diameterMm * camSettings.stepoverPct) / 100;
  const mrrCm3PerMin = Number(
    ((stepoverMm * camSettings.stepdownMm * toolpath.feedRateMmMin) / 1000).toFixed(2)
  );
  const kc = SPECIFIC_CUTTING_ENERGY_K_FACTOR[materialFinish];
  const estimatedPowerKw = toolpath.additiveSummary
    ? Number((camSettings.additiveConfig?.sinterLaserPowerW ? camSettings.additiveConfig.sinterLaserPowerW / 1000 : 0.4).toFixed(3))
    : Number(((kc * mrrCm3PerMin) / (60000 * 0.82)).toFixed(3));
  const estimatedTorqueNm =
    toolpath.spindleRpm > 0
      ? Number(((9550 * estimatedPowerKw) / toolpath.spindleRpm).toFixed(2))
      : 0;

  const toolRadiusMm = Math.max(0.5, tool.diameterMm * 0.5);
  const fzEff = tool.recommendedFz * camSettings.cutSpeedMultiplier;
  const estimatedRoughnessRaUm = toolpath.additiveSummary
    ? Number((toolpath.additiveSummary.layerThicknessUm * 0.18).toFixed(2))
    : Number(Math.max(0.2, ((fzEff * fzEff) / (32 * toolRadiusMm)) * 1000 + (stepoverMm * stepoverMm) / (8 * toolRadiusMm) * 4.5).toFixed(2));

  const additiveVed = toolpath.additiveSummary?.energyDensityJMm3;
  const additiveInWindow =
    additiveVed === undefined || (additiveVed >= 12 && additiveVed <= 180);
  const dynamicsOk =
    estimatedPowerKw <= env.maxSpindlePowerKw &&
    estimatedRoughnessRaUm <= env.targetRoughnessRaUm &&
    additiveInWindow;
  const dynamicsVerdict: VerificationVerdict = dynamicsOk ? 'PASS' : 'FAIL';

  // 4. Post-Processor Syntax & Program Checksum
  const post = toolpath.postCode.trim();
  const hasNaN = /\b(NaN|Infinity|-Infinity)\b/.test(post);
  const hasFooter =
    camSettings.postFormat === 'kuka-krl'
      ? /\bEND\b/.test(post)
      : camSettings.postFormat === 'abb-rapid'
        ? /\bENDMODULE\b/.test(post)
        : camSettings.postFormat === 'manual-sheet'
          ? /FOLHA DE PROCESSO/.test(post)
          : /\bM30\b/.test(post);
  const postIntegrityVerdict: VerificationVerdict =
    post.length > 40 && !hasNaN && hasFooter ? 'PASS' : 'FAIL';
  const postCodeSha256 = computePostCodeHash(post);

  // 5. Shop-Floor Physical & CMM Verification Gate
  let shopFloorVerdict: VerificationVerdict = 'UNVERIFIED';
  let shopFloorNotes = 'Aguardando evidência de dry-run na máquina e medição dimensional CMM.';
  if (shopFloor && shopFloor.inspectorName.trim().length >= 2) {
    const devOk = shopFloor.cmmMaxDeviationMm <= shopFloor.cmmAllowedToleranceMm;
    if (shopFloor.dryRunVerified && shopFloor.cmmInspectionPassed && devOk) {
      shopFloorVerdict = 'PASS';
      shopFloorNotes = `Aprovado em piso de fábrica por ${shopFloor.inspectorName} (série ${shopFloor.workpieceSerial}).`;
    } else {
      shopFloorVerdict = 'FAIL';
      shopFloorNotes = `Desvio CMM ${shopFloor.cmmMaxDeviationMm.toFixed(3)} mm ou dry-run/inspeção reprovada.`;
    }
  }

  const sweptCollision = simulateCamSweptCollision({
    toolpath,
    camSettings,
    fixtures: input.fixtures,
  });

  const checks: CamCertificationCheck[] = [
    {
      id: 'envelope-limits',
      title: 'Envelope Cinemático & Limites Eixos/RPM',
      verdict: envelopeVerdict,
      measuredText: `X[${minX.toFixed(1)},${maxX.toFixed(1)}] Y[${minY.toFixed(1)},${maxY.toFixed(1)}] Z[${minZ.toFixed(1)},${maxZ.toFixed(1)}] · ${toolpath.spindleRpm} RPM`,
      limitText: `X[${env.xMinMm},${env.xMaxMm}] Y[${env.yMinMm},${env.yMaxMm}] Z[${env.zMinMm},${env.zMaxMm}] · ≤${env.maxSpindleRpm} RPM`,
      notes: `${outOfBoundsPoints} ponto(s) fora do envelope.`,
    },
    {
      id: 'fixture-clearance',
      title: 'Altura Segura de Aproximação Rápida (G00 / Fixação G54)',
      verdict: clearanceVerdict,
      measuredText: `${rapidClearanceViolations} violação(ões) G00`,
      limitText: `G00 Z ≥ ${env.fixtureClearanceZMm} mm`,
      notes: 'Verifica se todos os movimentos rápidos limpam o plano de fixação.',
    },
    {
      id: 'swept-collision',
      title: 'Simulação 3D de Colisão Ferramenta/Porta-Pinça/Fixação',
      verdict: sweptCollision.verdict,
      measuredText: `Fresa=${sweptCollision.fixtureCollisions} · Cone=${sweptCollision.holderCollisions} · Folga min=${sweptCollision.minFixtureClearanceMm} mm`,
      limitText: '0 colisões com morsas G54 e cone; 0 mergulhos rápidos',
      notes:
        sweptCollision.collisionLog[0] ??
        `${sweptCollision.segmentsEvaluated} segmentos varridos · V_removido≈${sweptCollision.removedVolumeCm3Est} cm³.`,
    },
    {
      id: 'cutting-dynamics',
      title: toolpath.additiveSummary
        ? 'Densidade de Energia Aditiva (VED) & Camada'
        : 'Potência de Corte, Torque & Rugosidade Teórica (Ra)',
      verdict: dynamicsVerdict,
      measuredText: toolpath.additiveSummary
        ? `VED=${additiveVed} J/mm³ · Ra≈${estimatedRoughnessRaUm} µm`
        : `${estimatedPowerKw} kW · ${estimatedTorqueNm} Nm · Ra≈${estimatedRoughnessRaUm} µm`,
      limitText: toolpath.additiveSummary
        ? `VED [12..180] J/mm³ · Ra≤${env.targetRoughnessRaUm} µm`
        : `P≤${env.maxSpindlePowerKw} kW · Ra≤${env.targetRoughnessRaUm} µm`,
      notes: `MRR=${mrrCm3PerMin} cm³/min.`,
    },
    {
      id: 'post-integrity',
      title: 'Integridade Sintática & Hash SHA-256 do Pós-Processador',
      verdict: postIntegrityVerdict,
      measuredText: `${post.split('\n').length} blocos · ${postCodeSha256.slice(0, 14)}`,
      limitText: 'Sintaxe completa sem NaN/Infinity + terminador M30/END/ENDMODULE',
      notes: `Formato ${camSettings.postFormat}.`,
    },
    {
      id: 'shopfloor-cmm',
      title: 'Inspeção CMM & Dry-Run em Máquina Física',
      verdict: shopFloorVerdict,
      measuredText: shopFloor
        ? `δ_CMM=${shopFloor.cmmMaxDeviationMm.toFixed(3)} mm · inspetor=${shopFloor.inspectorName || 'n/a'}`
        : 'Sem registro de dry-run/CMM',
      limitText: shopFloor
        ? `δ ≤ ${shopFloor.cmmAllowedToleranceMm.toFixed(3)} mm + Dry-Run=true`
        : 'Dry-run + CMM obrigatórios para liberação',
      notes: shopFloorNotes,
    },
  ];

  const blockingReasons = checks
    .filter((c) => c.verdict !== 'PASS')
    .map((c) => `${c.id} [${c.verdict}]: ${c.notes}`);

  const hasAnyFail = checks.some((c) => c.verdict === 'FAIL');
  const allPass = checks.every((c) => c.verdict === 'PASS');

  const releaseVerdict: CamCertificationReport['releaseVerdict'] = hasAnyFail
    ? 'BLOCKED_FAIL'
    : allPass
      ? 'CERTIFIED_RELEASE'
      : 'PRE_VERIFIED_AWAITING_SHOPFLOOR';
  const overallVerdict: VerificationVerdict = hasAnyFail
    ? 'FAIL'
    : allPass
      ? 'PASS'
      : 'UNVERIFIED';
  const canExecuteOnMachine = releaseVerdict === 'CERTIFIED_RELEASE';

  const generatedAt = new Date().toISOString();
  const vucHash = computeDeterministicVucHash('CAM_CERTIFICATION', {
    machineType: camSettings.machineType,
    postFormat: camSettings.postFormat,
    postCodeSha256,
    releaseVerdict,
    envelopeStats: {
      outOfBoundsPoints,
      rapidClearanceViolations,
    },
    collisionVucHash: sweptCollision.vucHash,
    dynamicsStats: {
      estimatedPowerKw,
      estimatedRoughnessRaUm,
    },
  });

  return {
    certificateId: `CAM-CERT-${vucHash.slice(4, 16)}`,
    machineType: camSettings.machineType,
    postFormat: camSettings.postFormat,
    releaseVerdict,
    canExecuteOnMachine,
    overallVerdict,
    postCodeSha256,
    envelopeStats: {
      xSpanMm: [Number(minX.toFixed(2)), Number(maxX.toFixed(2))],
      ySpanMm: [Number(minY.toFixed(2)), Number(maxY.toFixed(2))],
      zSpanMm: [Number(minZ.toFixed(2)), Number(maxZ.toFixed(2))],
      outOfBoundsPoints,
      rapidClearanceViolations,
    },
    collisionStats: sweptCollision,
    dynamicsStats: {
      mrrCm3PerMin,
      estimatedPowerKw,
      estimatedTorqueNm,
      estimatedRoughnessRaUm,
      ...(additiveVed !== undefined ? { additiveEnergyDensityJMm3: additiveVed } : {}),
    },
    checks,
    blockingReasons,
    vucHash,
    generatedAt,
  };
}
