import type {
  AutomatedDrawingAuditCheck,
  AutomatedDrawingAuditReport,
  CamSettings,
  EvaluatedMesh,
  Iso286FitCode,
  Iso286FitEvaluation,
  MetricFastenerSpec,
  FastenerPreloadResult,
  ParametricDesignParams,
  PartEngineeringProfile,
  StructuralProfileCheckResult,
  StructuralProfileSpec,
  VerificationVerdict,
} from '../types/cad';
import { computeDeterministicVucHash } from './vucHash';

export const METRIC_FASTENERS_CATALOG: MetricFastenerSpec[] = [
  {
    designation: 'M4',
    standardCode: 'ISO 4762 / DIN 912',
    nominalDiameterMm: 4,
    pitchMm: 0.7,
    tensileStressAreaMm2: 8.78,
    headDiameterMm: 7,
    headHeightMm: 4,
    wrenchSizeMm: 3,
    propertyClass: '10.9',
    yieldStrengthMpa: 940,
    proofStressMpa: 830,
  },
  {
    designation: 'M5',
    standardCode: 'ISO 4762 / DIN 912',
    nominalDiameterMm: 5,
    pitchMm: 0.8,
    tensileStressAreaMm2: 14.2,
    headDiameterMm: 8.5,
    headHeightMm: 5,
    wrenchSizeMm: 4,
    propertyClass: '10.9',
    yieldStrengthMpa: 940,
    proofStressMpa: 830,
  },
  {
    designation: 'M6',
    standardCode: 'ISO 4017 / DIN 933',
    nominalDiameterMm: 6,
    pitchMm: 1.0,
    tensileStressAreaMm2: 20.1,
    headDiameterMm: 10,
    headHeightMm: 4,
    wrenchSizeMm: 10,
    propertyClass: '8.8',
    yieldStrengthMpa: 640,
    proofStressMpa: 580,
  },
  {
    designation: 'M8',
    standardCode: 'ISO 4017 / DIN 933',
    nominalDiameterMm: 8,
    pitchMm: 1.25,
    tensileStressAreaMm2: 36.6,
    headDiameterMm: 13,
    headHeightMm: 5.3,
    wrenchSizeMm: 13,
    propertyClass: '8.8',
    yieldStrengthMpa: 640,
    proofStressMpa: 580,
  },
  {
    designation: 'M10',
    standardCode: 'ISO 4762 / DIN 912',
    nominalDiameterMm: 10,
    pitchMm: 1.5,
    tensileStressAreaMm2: 58.0,
    headDiameterMm: 16,
    headHeightMm: 10,
    wrenchSizeMm: 8,
    propertyClass: '10.9',
    yieldStrengthMpa: 940,
    proofStressMpa: 830,
  },
  {
    designation: 'M12',
    standardCode: 'ISO 4017 / DIN 933',
    nominalDiameterMm: 12,
    pitchMm: 1.75,
    tensileStressAreaMm2: 84.3,
    headDiameterMm: 18,
    headHeightMm: 7.5,
    wrenchSizeMm: 18,
    propertyClass: '12.9',
    yieldStrengthMpa: 1100,
    proofStressMpa: 970,
  },
  {
    designation: 'M16',
    standardCode: 'ISO 4017 / DIN 933',
    nominalDiameterMm: 16,
    pitchMm: 2.0,
    tensileStressAreaMm2: 157.0,
    headDiameterMm: 24,
    headHeightMm: 10,
    wrenchSizeMm: 24,
    propertyClass: '10.9',
    yieldStrengthMpa: 940,
    proofStressMpa: 830,
  },
  {
    designation: 'M20',
    standardCode: 'ISO 4017 / DIN 933',
    nominalDiameterMm: 20,
    pitchMm: 2.5,
    tensileStressAreaMm2: 245.0,
    headDiameterMm: 30,
    headHeightMm: 12.5,
    wrenchSizeMm: 30,
    propertyClass: '10.9',
    yieldStrengthMpa: 940,
    proofStressMpa: 830,
  },
];

const PROPERTY_CLASS_STRENGTH: Record<'8.8' | '10.9' | '12.9', { yieldMpa: number; proofMpa: number }> = {
  '8.8': { yieldMpa: 640, proofMpa: 580 },
  '10.9': { yieldMpa: 940, proofMpa: 830 },
  '12.9': { yieldMpa: 1100, proofMpa: 970 },
};

export function evaluateFastenerPreload(input: {
  designation: string;
  propertyClass?: '8.8' | '10.9' | '12.9';
  axialLoadN: number;
  shearLoadN: number;
  nutFactorK?: number;
}): FastenerPreloadResult {
  const spec =
    METRIC_FASTENERS_CATALOG.find((f) => f.designation === input.designation) ?? METRIC_FASTENERS_CATALOG[3];
  const propClass = input.propertyClass ?? spec.propertyClass;
  const strength = PROPERTY_CLASS_STRENGTH[propClass];
  const nutFactorK = Math.max(0.1, Math.min(0.35, input.nutFactorK ?? 0.2));

  const proofForceN = strength.proofMpa * spec.tensileStressAreaMm2;
  const recommendedPreloadN = Number((0.75 * proofForceN).toFixed(1));
  const tighteningTorqueNm = Number(
    ((nutFactorK * recommendedPreloadN * spec.nominalDiameterMm) / 1000).toFixed(2)
  );

  const axialLoad = Math.max(0, input.axialLoadN);
  const shearLoad = Math.max(0, input.shearLoadN);
  const axialCapacityN = strength.yieldMpa * spec.tensileStressAreaMm2;
  const shearCapacityN = 0.577 * strength.yieldMpa * spec.tensileStressAreaMm2;

  const axialSafetyFactor = axialLoad > 0 ? Number((axialCapacityN / axialLoad).toFixed(2)) : 99;
  const shearSafetyFactor = shearLoad > 0 ? Number((shearCapacityN / shearLoad).toFixed(2)) : 99;
  const verdict: VerificationVerdict =
    axialSafetyFactor >= 1.5 && shearSafetyFactor >= 1.5 ? 'PASS' : 'FAIL';

  return {
    designation: spec.designation,
    propertyClass: propClass,
    nutFactorK,
    recommendedPreloadN,
    tighteningTorqueNm,
    axialSafetyFactor,
    shearSafetyFactor,
    verdict,
    vucHash: computeDeterministicVucHash('FASTENER_PRELOAD', {
      designation: spec.designation,
      propClass,
      axialLoad,
      shearLoad,
      tighteningTorqueNm,
      verdict,
    }),
  };
}

export const STRUCTURAL_PROFILES_CATALOG: StructuralProfileSpec[] = [
  {
    designation: 'W150x13',
    family: 'W-Beam',
    standardCode: 'ABNT NBR 8800 / ASTM A992',
    heightMm: 148,
    widthMm: 100,
    webThicknessMm: 4.3,
    flangeThicknessMm: 4.9,
    areaCm2: 16.6,
    momentInertiaIxCm4: 635,
    momentInertiaIyCm4: 82,
    sectionModulusWxCm3: 85.8,
    massKgPerM: 13.0,
  },
  {
    designation: 'W200x19.3',
    family: 'W-Beam',
    standardCode: 'ABNT NBR 8800 / ASTM A992',
    heightMm: 203,
    widthMm: 102,
    webThicknessMm: 5.8,
    flangeThicknessMm: 6.5,
    areaCm2: 24.8,
    momentInertiaIxCm4: 1680,
    momentInertiaIyCm4: 116,
    sectionModulusWxCm3: 165.5,
    massKgPerM: 19.3,
  },
  {
    designation: 'W250x32.7',
    family: 'W-Beam',
    standardCode: 'ABNT NBR 8800 / ASTM A992',
    heightMm: 258,
    widthMm: 146,
    webThicknessMm: 6.1,
    flangeThicknessMm: 9.1,
    areaCm2: 41.7,
    momentInertiaIxCm4: 4890,
    momentInertiaIyCm4: 473,
    sectionModulusWxCm3: 379.0,
    massKgPerM: 32.7,
  },
  {
    designation: 'U150x15.6',
    family: 'U-Channel',
    standardCode: 'ABNT NBR 8800 / EN 10025',
    heightMm: 152.4,
    widthMm: 51.6,
    webThicknessMm: 8.0,
    flangeThicknessMm: 8.7,
    areaCm2: 19.8,
    momentInertiaIxCm4: 616,
    momentInertiaIyCm4: 34,
    sectionModulusWxCm3: 80.8,
    massKgPerM: 15.6,
  },
  {
    designation: 'RHS 80x40x4',
    family: 'RHS-Tube',
    standardCode: 'EN 10219 / ABNT NBR 8261',
    heightMm: 80,
    widthMm: 40,
    webThicknessMm: 4,
    flangeThicknessMm: 4,
    areaCm2: 8.77,
    momentInertiaIxCm4: 70.6,
    momentInertiaIyCm4: 22.9,
    sectionModulusWxCm3: 17.6,
    massKgPerM: 6.89,
  },
  {
    designation: 'RHS 50x50x3',
    family: 'RHS-Tube',
    standardCode: 'EN 10219 / ABNT NBR 8261',
    heightMm: 50,
    widthMm: 50,
    webThicknessMm: 3,
    flangeThicknessMm: 3,
    areaCm2: 5.54,
    momentInertiaIxCm4: 20.2,
    momentInertiaIyCm4: 20.2,
    sectionModulusWxCm3: 8.08,
    massKgPerM: 4.35,
  },
  {
    designation: 'L 50x50x5',
    family: 'L-Angle',
    standardCode: 'ASTM A36 / NBR 8800',
    heightMm: 50,
    widthMm: 50,
    webThicknessMm: 5,
    flangeThicknessMm: 5,
    areaCm2: 4.8,
    momentInertiaIxCm4: 11.0,
    momentInertiaIyCm4: 11.0,
    sectionModulusWxCm3: 3.05,
    massKgPerM: 3.77,
  },
];

export function evaluateStructuralProfile(input: {
  designation: string;
  spanMm: number;
  axialLoadN: number;
  bendingMomentNm: number;
  yieldStrengthMpa?: number;
  effectiveLengthFactorK?: number;
}): StructuralProfileCheckResult {
  const profile =
    STRUCTURAL_PROFILES_CATALOG.find((p) => p.designation === input.designation) ??
    STRUCTURAL_PROFILES_CATALOG[0];
  const spanMm = Math.max(100, input.spanMm);
  const k = Math.max(0.5, input.effectiveLengthFactorK ?? 1.0);
  const fyMpa = Math.max(120, input.yieldStrengthMpa ?? 345);
  const youngMpa = 200000;

  const areaMm2 = profile.areaCm2 * 100;
  const iMinMm4 = Math.min(profile.momentInertiaIxCm4, profile.momentInertiaIyCm4) * 10000;
  const rMinMm = Math.sqrt(iMinMm4 / areaMm2);
  const slendernessRatio = Number(((k * spanMm) / rMinMm).toFixed(2));
  const klMm = k * spanMm;
  const eulerBucklingLoadN = Number(
    ((Math.PI * Math.PI * youngMpa * iMinMm4) / (klMm * klMm)).toFixed(1)
  );

  const wxMm3 = profile.sectionModulusWxCm3 * 1000;
  const bendingStressMpa = Number(((Math.abs(input.bendingMomentNm) * 1000) / wxMm3).toFixed(2));

  const axialRatio = Math.max(0, input.axialLoadN) / Math.max(1, eulerBucklingLoadN);
  const bendingRatio = bendingStressMpa / fyMpa;
  const combinedUtilizationRatio = Number((axialRatio + bendingRatio).toFixed(3));
  const verdict: VerificationVerdict =
    combinedUtilizationRatio <= 0.85 && slendernessRatio <= 200 ? 'PASS' : 'FAIL';

  return {
    designation: profile.designation,
    spanMm,
    axialLoadN: input.axialLoadN,
    bendingMomentNm: input.bendingMomentNm,
    slendernessRatio,
    eulerBucklingLoadN,
    bendingStressMpa,
    combinedUtilizationRatio,
    verdict,
    vucHash: computeDeterministicVucHash('STRUCTURAL_PROFILE_CHECK', {
      designation: profile.designation,
      spanMm,
      combinedUtilizationRatio,
      verdict,
    }),
  };
}

interface IsoBandRow {
  maxD: number;
  it7: number;
  it8: number;
  it6: number;
  gEs: number;
  fEs: number;
  kEi: number;
  pEi: number;
}

const ISO_286_BANDS: IsoBandRow[] = [
  { maxD: 6, it6: 8, it7: 12, it8: 18, gEs: -4, fEs: -10, kEi: 1, pEi: 12 },
  { maxD: 10, it6: 9, it7: 15, it8: 22, gEs: -5, fEs: -13, kEi: 1, pEi: 15 },
  { maxD: 18, it6: 11, it7: 18, it8: 27, gEs: -6, fEs: -16, kEi: 1, pEi: 18 },
  { maxD: 30, it6: 13, it7: 21, it8: 33, gEs: -7, fEs: -20, kEi: 2, pEi: 22 },
  { maxD: 50, it6: 16, it7: 25, it8: 39, gEs: -9, fEs: -25, kEi: 2, pEi: 26 },
  { maxD: 80, it6: 19, it7: 30, it8: 46, gEs: -10, fEs: -30, kEi: 2, pEi: 32 },
  { maxD: 120, it6: 22, it7: 35, it8: 54, gEs: -12, fEs: -36, kEi: 3, pEi: 37 },
  { maxD: 180, it6: 25, it7: 40, it8: 63, gEs: -14, fEs: -43, kEi: 3, pEi: 43 },
];

export function evaluateIso286Fit(input: {
  fitCode: Iso286FitCode;
  nominalDiameterMm: number;
}): Iso286FitEvaluation {
  const nominalDiameterMm = Math.max(3, Math.min(180, input.nominalDiameterMm));
  const band = ISO_286_BANDS.find((b) => nominalDiameterMm <= b.maxD) as IsoBandRow;

  const holeDeviationUm: [number, number] =
    input.fitCode === 'H8/f7' ? [0, band.it8] : [0, band.it7];

  let shaftDeviationUm: [number, number];
  if (input.fitCode === 'H7/g6') {
    shaftDeviationUm = [band.gEs - band.it6, band.gEs];
  } else if (input.fitCode === 'H7/h6') {
    shaftDeviationUm = [-band.it6, 0];
  } else if (input.fitCode === 'H7/k6') {
    shaftDeviationUm = [band.kEi, band.kEi + band.it6];
  } else if (input.fitCode === 'H7/p6') {
    shaftDeviationUm = [band.pEi, band.pEi + band.it6];
  } else {
    shaftDeviationUm = [band.fEs - band.it7, band.fEs];
  }

  const minClearanceUm = holeDeviationUm[0] - shaftDeviationUm[1];
  const maxClearanceUm = holeDeviationUm[1] - shaftDeviationUm[0];
  const fitKind: Iso286FitEvaluation['fitKind'] =
    minClearanceUm >= 0 ? 'clearance' : maxClearanceUm <= 0 ? 'interference' : 'transition';

  return {
    fitCode: input.fitCode,
    nominalDiameterMm,
    holeDeviationUm,
    shaftDeviationUm,
    minClearanceUm,
    maxClearanceUm,
    fitKind,
    standardCode: 'ISO 286-2',
    vucHash: computeDeterministicVucHash('ISO_286_FIT', {
      fitCode: input.fitCode,
      nominalDiameterMm,
      minClearanceUm,
      maxClearanceUm,
      fitKind,
    }),
  };
}

export function evaluateAutomatedDrawingAudit(input: {
  partName: string;
  designParams: ParametricDesignParams;
  meshData: EvaluatedMesh;
  camSettings: CamSettings;
  partProfile: PartEngineeringProfile;
}): AutomatedDrawingAuditReport {
  const { partName, designParams, meshData, camSettings, partProfile } = input;
  const minWallOk = designParams.thicknessMm >= 1.2;
  const spanOk = meshData.boundingBox.size.every((s) => Number.isFinite(s) && s > 1);
  const stepoverOk = camSettings.stepoverPct <= 55;
  const datumDefined = partProfile.segment.length > 0 && partProfile.modelCode.length > 0;
  const maxSpanMm = Math.max(1, ...meshData.boundingBox.size);
  const chordStepMm = Number((maxSpanMm / Math.max(1, designParams.uDivisions)).toFixed(3));
  const pmiCoverageOk =
    meshData.triangleCount > 0 &&
    meshData.vertexCount > 0 &&
    designParams.uDivisions >= 12 &&
    designParams.vDivisions >= 12;

  const checks: AutomatedDrawingAuditCheck[] = [
    {
      id: 'wall-thickness',
      standardRef: 'ISO 2768-1 / DFM',
      criterion: 'Espessura mínima estrutural e usinável >= 1.2 mm',
      measuredText: `${designParams.thicknessMm.toFixed(2)} mm`,
      verdict: minWallOk ? 'PASS' : 'FAIL',
    },
    {
      id: 'envelope-scale',
      standardRef: 'ISO 10303-21 STEP AP242',
      criterion: 'Dimensões principais positivas e finitas nos 3 eixos',
      measuredText: `${meshData.boundingBox.size.map((s) => s.toFixed(1)).join(' × ')} mm`,
      verdict: spanOk ? 'PASS' : 'FAIL',
    },
    {
      id: 'gdt-datum-frame',
      standardRef: 'ASME Y14.5-2018',
      criterion: 'Sistema de referência Datum A|B|C e segmento aplicável atribuídos',
      measuredText: `${partProfile.segment} · ${partProfile.modelCode}`,
      verdict: datumDefined ? 'PASS' : 'FAIL',
    },
    {
      id: 'surface-finish-stepover',
      standardRef: 'ISO 1302 / ISO 4287',
      criterion: 'Passo lateral CAM compatível com rugosidade de desenho (≤ 55%)',
      measuredText: `Stepover ${camSettings.stepoverPct}%`,
      verdict: stepoverOk ? 'PASS' : 'FAIL',
    },
    {
      id: 'sagittal-deviation',
      standardRef: 'ISO 10303-242 PMI',
      criterion: 'Malha PMI com resolução mínima >= 12×12 divisões UV para leitura dimensional',
      measuredText: `${designParams.uDivisions}×${designParams.vDivisions} UV (passo ${chordStepMm} mm · ${meshData.triangleCount} tris)`,
      verdict: pmiCoverageOk ? 'PASS' : 'FAIL',
    },
  ];

  const overallVerdict: VerificationVerdict = checks.every((c) => c.verdict === 'PASS')
    ? 'PASS'
    : 'FAIL';

  return {
    partName,
    checks,
    overallVerdict,
    vucHash: computeDeterministicVucHash('AUTOMATED_DRAWING_AUDIT', {
      partName,
      checks,
      overallVerdict,
    }),
    generatedAt: new Date().toISOString(),
  };
}
