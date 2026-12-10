import type {
  ApplicationSegment,
  EvaluatedMesh,
  FeaResult,
  FeaSettings,
  FluidMedium,
  ImportedCadModel,
  MaterialFinish,
  MultiphysicsBoundaryInput,
  MultiphysicsCaeReport,
  PartEngineeringProfile,
  VerificationVerdict,
} from '../types/cad';
import { computeDeterministicVucHash } from './vucHash';

export interface MultiphysicsMaterialSpec {
  name: string;
  thermalConductivityWmK: number;
  thermalExpansionCoeffPerK: number;
  specificHeatJKgK: number;
  maxServiceTempC: number;
  emissivity: number;
}

export const MULTIPHYSICS_MATERIAL_SPECS: Record<MaterialFinish, MultiphysicsMaterialSpec> = {
  aluminum: {
    name: 'Alumínio 6061/7075-T6',
    thermalConductivityWmK: 167,
    thermalExpansionCoeffPerK: 23.6e-6,
    specificHeatJKgK: 896,
    maxServiceTempC: 175,
    emissivity: 0.22,
  },
  titanium: {
    name: 'Titânio Ti-6Al-4V Grau 5',
    thermalConductivityWmK: 6.7,
    thermalExpansionCoeffPerK: 8.6e-6,
    specificHeatJKgK: 526,
    maxServiceTempC: 420,
    emissivity: 0.35,
  },
  'carbon-fiber': {
    name: 'Compósito CFRP Epóxi',
    thermalConductivityWmK: 18,
    thermalExpansionCoeffPerK: 2.1e-6,
    specificHeatJKgK: 1050,
    maxServiceTempC: 180,
    emissivity: 0.85,
  },
  'matte-plastic': {
    name: 'Polímero ABS / PA12 Sinterizado',
    thermalConductivityWmK: 0.23,
    thermalExpansionCoeffPerK: 95e-6,
    specificHeatJKgK: 1650,
    maxServiceTempC: 95,
    emissivity: 0.92,
  },
  oak: {
    name: 'Madeira Estrutural LVL',
    thermalConductivityWmK: 0.14,
    thermalExpansionCoeffPerK: 4.5e-6,
    specificHeatJKgK: 1700,
    maxServiceTempC: 70,
    emissivity: 0.88,
  },
  glass: {
    name: 'Vidro Laminado Temperado',
    thermalConductivityWmK: 1.05,
    thermalExpansionCoeffPerK: 9.0e-6,
    specificHeatJKgK: 840,
    maxServiceTempC: 250,
    emissivity: 0.9,
  },
  clay: {
    name: 'Argila Industrial / Protótipo',
    thermalConductivityWmK: 0.85,
    thermalExpansionCoeffPerK: 7.5e-6,
    specificHeatJKgK: 920,
    maxServiceTempC: 110,
    emissivity: 0.9,
  },
};

const FLUID_PROPERTIES: Record<
  FluidMedium,
  { densityKgM3: number; dynamicViscosityPaS: number; convectionBoostPerVel: number; dragCoeff: number }
> = {
  air: {
    densityKgM3: 1.204,
    dynamicViscosityPaS: 1.825e-5,
    convectionBoostPerVel: 6.2,
    dragCoeff: 0.85,
  },
  'water-glycol': {
    densityKgM3: 1065,
    dynamicViscosityPaS: 2.8e-3,
    convectionBoostPerVel: 380,
    dragCoeff: 1.05,
  },
  'natural-gas-exhaust': {
    densityKgM3: 0.42,
    dynamicViscosityPaS: 3.4e-5,
    convectionBoostPerVel: 11.5,
    dragCoeff: 0.72,
  },
  vacuum: {
    densityKgM3: 0,
    dynamicViscosityPaS: 1,
    convectionBoostPerVel: 0,
    dragCoeff: 0,
  },
};

export const DEFAULT_MULTIPHYSICS_BOUNDARY_BY_SEGMENT: Record<
  ApplicationSegment,
  MultiphysicsBoundaryInput
> = {
  aeroespacial: {
    ambientTempC: 25,
    operatingTempC: 265,
    heatFluxWm2: 18500,
    convectionCoeffWm2K: 65,
    fluidMedium: 'natural-gas-exhaust',
    fluidVelocityMs: 95,
    vibrationRpm: 18000,
    thermalRestraintFactor: 0.38,
  },
  'ciclismo-mobilidade': {
    ambientTempC: 25,
    operatingTempC: 48,
    heatFluxWm2: 850,
    convectionCoeffWm2K: 28,
    fluidMedium: 'air',
    fluidVelocityMs: 14,
    vibrationRpm: 240,
    thermalRestraintFactor: 0.25,
  },
  automotivo: {
    ambientTempC: 30,
    operatingTempC: 115,
    heatFluxWm2: 6400,
    convectionCoeffWm2K: 42,
    fluidMedium: 'water-glycol',
    fluidVelocityMs: 4.5,
    vibrationRpm: 6500,
    thermalRestraintFactor: 0.35,
  },
  'arquitetura-bim': {
    ambientTempC: 22,
    operatingTempC: 45,
    heatFluxWm2: 950,
    convectionCoeffWm2K: 18,
    fluidMedium: 'air',
    fluidVelocityMs: 18,
    vibrationRpm: 120,
    thermalRestraintFactor: 0.3,
  },
  'industrial-cnc': {
    ambientTempC: 24,
    operatingTempC: 72,
    heatFluxWm2: 2400,
    convectionCoeffWm2K: 34,
    fluidMedium: 'water-glycol',
    fluidVelocityMs: 2.5,
    vibrationRpm: 4200,
    thermalRestraintFactor: 0.32,
  },
  robotica: {
    ambientTempC: 24,
    operatingTempC: 58,
    heatFluxWm2: 1400,
    convectionCoeffWm2K: 22,
    fluidMedium: 'air',
    fluidVelocityMs: 3.5,
    vibrationRpm: 1800,
    thermalRestraintFactor: 0.28,
  },
  medico: {
    ambientTempC: 37,
    operatingTempC: 42,
    heatFluxWm2: 120,
    convectionCoeffWm2K: 15,
    fluidMedium: 'water-glycol',
    fluidVelocityMs: 0.8,
    vibrationRpm: 72,
    thermalRestraintFactor: 0.15,
  },
};

export function getDefaultMultiphysicsBoundary(
  segment: ApplicationSegment
): MultiphysicsBoundaryInput {
  return { ...DEFAULT_MULTIPHYSICS_BOUNDARY_BY_SEGMENT[segment] };
}

export function evaluateMultiphysicsCae(input: {
  meshData: EvaluatedMesh;
  feaResult: FeaResult;
  feaSettings: FeaSettings;
  materialFinish: MaterialFinish;
  boundary: MultiphysicsBoundaryInput;
  partProfile?: PartEngineeringProfile;
  importedModel?: ImportedCadModel | null;
}): MultiphysicsCaeReport {
  const { meshData, feaResult, feaSettings, materialFinish, boundary, partProfile, importedModel } = input;
  const effectiveFinish = partProfile?.primaryMaterial ?? materialFinish;
  const spec = MULTIPHYSICS_MATERIAL_SPECS[effectiveFinish];

  const bbox = importedModel ? importedModel.boundingBox : meshData.boundingBox;
  const characteristicLengthMm = Math.max(8, Math.max(bbox.size[0], bbox.size[1], bbox.size[2]));
  const characteristicLengthM = characteristicLengthMm / 1000;
  const surfaceAreaCm2 = Math.max(12, meshData.surfaceAreaCm2);
  const surfaceAreaM2 = surfaceAreaCm2 / 10000;

  // 1. Thermal + Thermo-Elastic Coupling
  const fluidProps = FLUID_PROPERTIES[boundary.fluidMedium];
  const velocity = Math.max(0, boundary.fluidVelocityMs);
  const isVacuum = boundary.fluidMedium === 'vacuum';
  const effectiveConvectionWm2K = isVacuum
    ? 4.2 // linearized radiation equivalent around ambient/operating surface
    : Math.max(1, boundary.convectionCoeffWm2K + fluidProps.convectionBoostPerVel * Math.pow(velocity, 0.6));

  const biotNumber = Number(
    ((effectiveConvectionWm2K * characteristicLengthM) / spec.thermalConductivityWmK).toFixed(4)
  );
  const convTempRise = Math.max(0, boundary.heatFluxWm2) / Math.max(1, effectiveConvectionWm2K);
  const steadySurfaceTempC = Number(
    Math.max(boundary.operatingTempC, boundary.ambientTempC + convTempRise).toFixed(2)
  );
  const deltaTempC = Number(Math.abs(steadySurfaceTempC - boundary.ambientTempC).toFixed(2));
  const thermalSafetyMarginC = Number((spec.maxServiceTempC - steadySurfaceTempC).toFixed(2));

  const eMpa = feaResult.youngsModulusGpa * 1000;
  const thermalStrain = spec.thermalExpansionCoeffPerK * deltaTempC;
  const thermalStrainPpm = Number((thermalStrain * 1e6).toFixed(1));
  const restraint = Math.max(0, Math.min(1, boundary.thermalRestraintFactor));
  const thermalStressMpa = Number((eMpa * thermalStrain * restraint).toFixed(2));

  // Von Mises conservative combination of mechanical + thermally induced stress
  const sigMech = feaResult.maxStressMpa;
  const coupledVonMisesMpa = Number(
    Math.sqrt(sigMech * sigMech + thermalStressMpa * thermalStressMpa + sigMech * thermalStressMpa).toFixed(2)
  );
  const coupledSafetyFactor = Number(
    (feaResult.yieldStrengthMpa / Math.max(0.1, coupledVonMisesMpa)).toFixed(2)
  );

  const targetSf = partProfile?.safetyCriteria.minSafetyFactor ?? feaSettings.targetSafetyFactor;
  const thermalVerdict: VerificationVerdict =
    steadySurfaceTempC <= spec.maxServiceTempC && coupledSafetyFactor >= targetSf ? 'PASS' : 'FAIL';

  // 2. Fluid Boundary / Aerodynamic Pressure
  const reynoldsNumber = isVacuum
    ? 0
    : Math.round((fluidProps.densityKgM3 * velocity * characteristicLengthM) / fluidProps.dynamicViscosityPaS);
  const dynamicPressurePa = isVacuum
    ? 0
    : Number((0.5 * fluidProps.densityKgM3 * velocity * velocity).toFixed(2));
  const frontalAreaM2 = Math.max(0.0005, (bbox.size[1] * bbox.size[2]) / 1_000_000);
  const dragForceN = Number((dynamicPressurePa * frontalAreaM2 * fluidProps.dragCoeff).toFixed(2));
  const heatRemovalEstimateW = Number(
    (effectiveConvectionWm2K * surfaceAreaM2 * Math.max(1, deltaTempC)).toFixed(1)
  );
  const regime: MultiphysicsCaeReport['fluid']['regime'] = isVacuum
    ? 'vacuum-radiation'
    : reynoldsNumber >= 2300
      ? 'turbulent'
      : 'laminar';
  const fluidVerdict: VerificationVerdict =
    dragForceN <= Math.max(50, feaSettings.loadNewtons * 0.35) ? 'PASS' : 'FAIL';

  // 3. Modal Frequency & Resonance Check (Euler-Bernoulli equivalent beam/plate stiffness)
  const effectiveStiffnessNPerMm = Number(
    (Math.max(1, feaSettings.loadNewtons) / Math.max(0.005, feaResult.maxDeflectionMm)).toFixed(1)
  );
  const effectiveModalMassKg = Number(Math.max(0.01, feaResult.totalMassKg * 0.24).toFixed(3));
  const stiffnessNPerM = effectiveStiffnessNPerMm * 1000;
  const mode1Hz = Number(
    ((1 / (2 * Math.PI)) * Math.sqrt(stiffnessNPerM / effectiveModalMassKg)).toFixed(2)
  );
  const mode2Hz = Number((mode1Hz * 2.76).toFixed(2));
  const mode3Hz = Number((mode1Hz * 5.4).toFixed(2));
  const excitationHz = Number((Math.max(0, boundary.vibrationRpm) / 60).toFixed(2));
  const harmonic2xHz = Number((excitationHz * 2).toFixed(2));
  const nearestSeparation = Math.min(
    Math.abs(mode1Hz - excitationHz),
    Math.abs(mode1Hz - harmonic2xHz)
  );
  const resonanceMarginPct = Number(
    Math.min(100, (nearestSeparation / Math.max(0.1, mode1Hz)) * 100).toFixed(1)
  );
  const modalVerdict: VerificationVerdict = resonanceMarginPct >= 15 ? 'PASS' : 'FAIL';

  const overallVerdict: VerificationVerdict =
    thermalVerdict === 'PASS' && fluidVerdict === 'PASS' && modalVerdict === 'PASS'
      ? 'PASS'
      : 'FAIL';

  const generatedAt = new Date().toISOString();
  const vucHash = computeDeterministicVucHash('MULTIPHYSICS_CAE', {
    material: effectiveFinish,
    boundary,
    thermalVerdict,
    fluidVerdict,
    modalVerdict,
    coupledSafetyFactor,
    mode1Hz,
    reynoldsNumber,
  });

  return {
    analysisKind: 'coupled-multiphysics-analytical',
    solverClass: 'analytical-multiphysics-not-cfd-fem',
    productionReleaseStatus: 'not-established',
    materialName: spec.name,
    characteristicLengthMm: Number(characteristicLengthMm.toFixed(1)),
    surfaceAreaCm2: Number(surfaceAreaCm2.toFixed(1)),
    thermal: {
      ambientTempC: boundary.ambientTempC,
      operatingTempC: boundary.operatingTempC,
      deltaTempC,
      effectiveConvectionWm2K: Number(effectiveConvectionWm2K.toFixed(2)),
      biotNumber,
      steadySurfaceTempC,
      maxServiceTempC: spec.maxServiceTempC,
      thermalSafetyMarginC,
      thermalStressMpa,
      thermalStrainPpm,
      coupledVonMisesMpa,
      coupledSafetyFactor,
      verdict: thermalVerdict,
    },
    fluid: {
      medium: boundary.fluidMedium,
      velocityMs: velocity,
      reynoldsNumber,
      dynamicPressurePa,
      dragForceN,
      heatRemovalEstimateW,
      regime,
      verdict: fluidVerdict,
    },
    modal: {
      effectiveStiffnessNPerMm,
      effectiveModalMassKg,
      mode1Hz,
      mode2Hz,
      mode3Hz,
      excitationHz,
      harmonic2xHz,
      resonanceMarginPct,
      verdict: modalVerdict,
    },
    overallVerdict,
    honestCaveats: [
      'Acoplamento termo-estrutural, camada limite e frequências modais calculados por modelo analítico determinístico.',
      'Não substitui malha volumétrica FEM/CFD 3D (CalculiX / OpenFOAM / SU2) nem ensaio físico em bancada.',
      'Classificação PASS indica consistência numérica dentro dos limites configurados; liberação industrial permanece bloqueada sem ensaio experimental.',
    ],
    vucHash,
    generatedAt,
  };
}
