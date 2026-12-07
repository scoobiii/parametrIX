import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CAM_TOOLS,
  generateCamToolpath,
  getDefaultAdditiveSettings,
} from '../src/kernel/camRobotics';
import {
  DEFAULT_MACHINE_ENVELOPE,
  computePostCodeHash,
  evaluateCamCertification,
} from '../src/kernel/camCertification';
import {
  buildParametricComponentParts,
  resolvePartEngineeringProfile,
} from '../src/kernel/componentClassifier';
import { evaluateComponentFatigueCycles } from '../src/kernel/fatigueAnalysis';
import {
  evaluateLayerToleranceCompliance,
  inferDefaultLayerSpecs,
} from '../src/kernel/layerTolerances';
import {
  MCP_TOOLS_CATALOG,
  type McpRuntimeContext,
  executeMcpToolCall,
} from '../src/kernel/mcpServer';
import {
  DEFAULT_MULTIPHYSICS_BOUNDARY_BY_SEGMENT,
  MULTIPHYSICS_MATERIAL_SPECS,
  evaluateMultiphysicsCae,
  getDefaultMultiphysicsBoundary,
} from '../src/kernel/multiphysicsCae';
import { buildNurbsSurfaceFromParams, tessellateNurbsSurface } from '../src/kernel/nurbs';
import {
  ENGINEERING_STANDARDS_REGISTRY,
  buildPlmBomItems,
  computeCadGeometrySha256,
  createPlmChangeOrder,
  createPlmRevisionSnapshot,
  evaluatePlmComplianceDossier,
  formatPlmDossierMarkdown,
  transitionPlmEcoStatus,
} from '../src/kernel/plmStandards';
import { computeScoobiiiVucProof } from '../src/kernel/scoobiiiVuc';
import { evaluateStructuralFea } from '../src/kernel/structuralFea';
import { ParametrixSqliteStore } from '../src/server/sqliteStore';
import type {
  ApplicationSegment,
  CamSettings,
  EvaluatedMesh,
  FeaResult,
  FeaSettings,
  ImportedCadModel,
  ParametricDesignParams,
  ToolpathResult,
  ViewportDisplayState,
} from '../src/types/cad';

function makeBaseContext(
  segment: ApplicationSegment = 'industrial-cnc',
  materialFinish: ViewportDisplayState['materialFinish'] = 'aluminum'
) {
  const designParams: ParametricDesignParams = {
    preset: 'shell',
    spanX: 160,
    spanY: 110,
    archHeight: 28,
    waveAmplitude: 6,
    twistDeg: 8,
    thicknessMm: 8,
    uDivisions: 24,
    vDivisions: 24,
    ribCountU: 4,
    ribCountV: 3,
    ribHeightMm: 12,
    attractorStrength: 0,
  };
  const surface = buildNurbsSurfaceFromParams(designParams);
  const meshData = tessellateNurbsSurface(
    surface,
    designParams.ribCountU,
    designParams.ribCountV,
    designParams.ribHeightMm
  );
  const partProfile = resolvePartEngineeringProfile({
    segmentOverride: segment,
    preset: designParams.preset,
  });
  const feaSettings: FeaSettings = {
    loadNewtons: 1800,
    supportMode: 'edge-clamped',
    loadPattern: 'uniform-pressure',
    targetSafetyFactor: 1.5,
  };
  const feaResult = evaluateStructuralFea(
    surface,
    meshData,
    designParams,
    materialFinish,
    feaSettings,
    'all',
    partProfile
  );
  const camSettings: CamSettings = {
    machineType: 'cnc-5axis',
    strategy: 'isoparm',
    toolId: 'tool-ball-8',
    stepoverPct: 24,
    stepdownMm: 2,
    stockMarginMm: 0.15,
    safeZMm: 25,
    cutSpeedMultiplier: 1,
    postFormat: 'fanuc-nc',
  };
  const toolpath = generateCamToolpath(surface, meshData, camSettings);
  const components = buildParametricComponentParts(surface, meshData, partProfile);
  const specs = inferDefaultLayerSpecs({ importedModel: null, components, partProfile });
  const layerComplianceReport = evaluateLayerToleranceCompliance({
    surface,
    specs,
    feaResult,
    partProfile,
  });
  const scoobiiiProof = computeScoobiiiVucProof({
    surface,
    meshData,
    designParams,
    materialFinish,
    feaSettings,
    feaResult,
    partProfile,
    featureOps: [],
  });
  return {
    designParams,
    surface,
    meshData,
    partProfile,
    feaSettings,
    feaResult,
    camSettings,
    toolpath,
    components,
    layerComplianceReport,
    scoobiiiProof,
    materialFinish,
  };
}

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Multiphysics CAE Kernel (100% branch coverage)', () => {
  it('retorna condições de contorno padrão para todos os 7 segmentos', () => {
    const segments: ApplicationSegment[] = [
      'aeroespacial',
      'ciclismo-mobilidade',
      'automotivo',
      'arquitetura-bim',
      'industrial-cnc',
      'robotica',
      'medico',
    ];
    for (const seg of segments) {
      const b = getDefaultMultiphysicsBoundary(seg);
      expect(b).toEqual(DEFAULT_MULTIPHYSICS_BOUNDARY_BY_SEGMENT[seg]);
      expect(b.fluidMedium).toBeTruthy();
    }
    expect(MULTIPHYSICS_MATERIAL_SPECS.titanium.maxServiceTempC).toBe(420);
  });

  it('avalia caso PASS em ar/água com modelo paramétrico sem importedModel e partProfile opcional', () => {
    const ctx = makeBaseContext('industrial-cnc', 'titanium');
    // Force high margin & non-resonant RPM
    const strongFea: FeaResult = {
      ...ctx.feaResult,
      maxStressMpa: 25,
      yieldStrengthMpa: 880,
      safetyFactor: 12,
      maxDeflectionMm: 0.08,
      totalMassKg: 0.9,
    };
    const report = evaluateMultiphysicsCae({
      meshData: ctx.meshData,
      feaResult: strongFea,
      feaSettings: { ...ctx.feaSettings, loadNewtons: 2000, targetSafetyFactor: 1.5 },
      materialFinish: 'titanium',
      boundary: {
        ambientTempC: 24,
        operatingTempC: 55,
        heatFluxWm2: 500,
        convectionCoeffWm2K: 40,
        fluidMedium: 'water-glycol',
        fluidVelocityMs: 1.5,
        vibrationRpm: 300, // 5 Hz excitation vs high mode1Hz
        thermalRestraintFactor: 0.2,
      },
    });
    expect(report.solverClass).toBe('analytical-multiphysics-not-cfd-fem');
    expect(report.productionReleaseStatus).toBe('not-established');
    expect(report.thermal.verdict).toBe('PASS');
    expect(report.fluid.verdict).toBe('PASS');
    expect(report.fluid.regime).toBe('turbulent');
    expect(report.modal.verdict).toBe('PASS');
    expect(report.overallVerdict).toBe('PASS');
    expect(report.vucHash).toMatch(/^VUC-/);
  });

  it('cobre regime laminar, vácuo, boundingBox de importedModel, clamps e falhas térmica/fluida/modal', () => {
    const ctx = makeBaseContext('aeroespacial', 'matte-plastic');
    const imported: ImportedCadModel = {
      id: 'imp-1',
      filename: 'impeller.step',
      format: 'STEP',
      positions: new Float32Array([0, 0, 0, 50, 0, 0, 0, 50, 50]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      triangleCount: 1,
      entityCount: 1,
      layers: ['DEFAULT'],
      boundingBox: {
        min: [0, 0, 0],
        max: [200, 180, 120],
        size: [200, 180, 120],
      },
      notes: 'Impeller test',
    };

    // Vacuum + laminar + restraint clamp (>1 and <0)
    const vacuumReport = evaluateMultiphysicsCae({
      meshData: ctx.meshData,
      feaResult: ctx.feaResult,
      feaSettings: ctx.feaSettings,
      materialFinish: 'aluminum',
      partProfile: ctx.partProfile,
      importedModel: imported,
      boundary: {
        ambientTempC: 20,
        operatingTempC: 120,
        heatFluxWm2: 1200,
        convectionCoeffWm2K: 10,
        fluidMedium: 'vacuum',
        fluidVelocityMs: 0,
        vibrationRpm: 120,
        thermalRestraintFactor: 2.5,
      },
    });
    expect(vacuumReport.fluid.regime).toBe('vacuum-radiation');
    expect(vacuumReport.fluid.reynoldsNumber).toBe(0);
    expect(vacuumReport.fluid.dynamicPressurePa).toBe(0);

    // Laminar air (low velocity & restraint < 0)
    const laminarReport = evaluateMultiphysicsCae({
      meshData: { ...ctx.meshData, boundingBox: { min: [0, 0, 0], max: [10, 10, 10], size: [10, 10, 10] } },
      feaResult: ctx.feaResult,
      feaSettings: ctx.feaSettings,
      materialFinish: 'aluminum',
      boundary: {
        ambientTempC: 20,
        operatingTempC: 30,
        heatFluxWm2: 100,
        convectionCoeffWm2K: 15,
        fluidMedium: 'air',
        fluidVelocityMs: 0.2,
        vibrationRpm: 120,
        thermalRestraintFactor: -0.5,
      },
    });
    expect(laminarReport.fluid.regime).toBe('laminar');
    expect(laminarReport.thermal.thermalStressMpa).toBe(0);

    // Failing thermal, fluid drag AND modal resonance
    const modalForceFea: FeaResult = {
      ...ctx.feaResult,
      maxStressMpa: 500,
      yieldStrengthMpa: 250,
      maxDeflectionMm: 5,
      totalMassKg: 4,
    };
    // First find mode1Hz to match excitation
    const probe = evaluateMultiphysicsCae({
      meshData: ctx.meshData,
      feaResult: modalForceFea,
      feaSettings: { ...ctx.feaSettings, loadNewtons: 100 },
      materialFinish: 'matte-plastic',
      boundary: {
        ambientTempC: 25,
        operatingTempC: 350, // exceeds polymer limit (95 C)
        heatFluxWm2: 9000,
        convectionCoeffWm2K: 5,
        fluidMedium: 'water-glycol',
        fluidVelocityMs: 30, // huge drag
        vibrationRpm: 600,
        thermalRestraintFactor: 0.8,
      },
    });
    const matchedRpm = Math.round(probe.modal.mode1Hz * 60);
    const failAll = evaluateMultiphysicsCae({
      meshData: ctx.meshData,
      feaResult: modalForceFea,
      feaSettings: { ...ctx.feaSettings, loadNewtons: 100 },
      materialFinish: 'matte-plastic',
      importedModel: imported,
      boundary: {
        ambientTempC: 25,
        operatingTempC: 350,
        heatFluxWm2: 9000,
        convectionCoeffWm2K: 5,
        fluidMedium: 'water-glycol',
        fluidVelocityMs: 30,
        vibrationRpm: matchedRpm,
        thermalRestraintFactor: 0.8,
      },
    });
    expect(failAll.thermal.verdict).toBe('FAIL');
    expect(failAll.fluid.verdict).toBe('FAIL');
    expect(failAll.modal.verdict).toBe('FAIL');
    expect(failAll.overallVerdict).toBe('FAIL');
  });
});

describe('Certified CAM Kernel (100% branch coverage)', () => {
  it('valida PRE_VERIFIED_AWAITING_SHOPFLOOR, CERTIFIED_RELEASE e BLOCKED_FAIL em CNC e formatos KRL/ABB/Manual', () => {
    const ctx = makeBaseContext('industrial-cnc', 'aluminum');
    expect(computePostCodeHash(ctx.toolpath.postCode)).toMatch(/^VUC-/);
    expect(DEFAULT_MACHINE_ENVELOPE.xMaxMm).toBe(400);

    // 1. Default without shopFloor -> PRE_VERIFIED_AWAITING_SHOPFLOOR
    const preVerified = evaluateCamCertification({
      camSettings: ctx.camSettings,
      toolpath: ctx.toolpath,
      materialFinish: 'aluminum',
    });
    expect(preVerified.releaseVerdict).toBe('PRE_VERIFIED_AWAITING_SHOPFLOOR');
    expect(preVerified.canExecuteOnMachine).toBe(false);
    expect(preVerified.overallVerdict).toBe('UNVERIFIED');

    // 2. With valid shopFloor -> CERTIFIED_RELEASE
    const certified = evaluateCamCertification({
      camSettings: ctx.camSettings,
      toolpath: ctx.toolpath,
      materialFinish: 'aluminum',
      shopFloor: {
        dryRunVerified: true,
        cmmInspectionPassed: true,
        inspectorName: 'Marcos Silva',
        cmmMaxDeviationMm: 0.015,
        cmmAllowedToleranceMm: 0.05,
        workpieceSerial: 'SN-101',
      },
    });
    expect(certified.releaseVerdict).toBe('CERTIFIED_RELEASE');
    expect(certified.canExecuteOnMachine).toBe(true);
    expect(certified.overallVerdict).toBe('PASS');

    // 3. ShopFloor failed CMM tolerance
    const failedCmm = evaluateCamCertification({
      camSettings: ctx.camSettings,
      toolpath: ctx.toolpath,
      materialFinish: 'aluminum',
      shopFloor: {
        dryRunVerified: true,
        cmmInspectionPassed: true,
        inspectorName: 'Marcos Silva',
        cmmMaxDeviationMm: 0.12,
        cmmAllowedToleranceMm: 0.05,
        workpieceSerial: 'SN-102',
      },
    });
    expect(failedCmm.releaseVerdict).toBe('BLOCKED_FAIL');
    expect(failedCmm.overallVerdict).toBe('FAIL');

    // 4. Test KRL, ABB RAPID, and Manual post formats + 0 spindleRpm edge
    const krlSettings: CamSettings = {
      ...ctx.camSettings,
      machineType: 'robot-6axis',
      postFormat: 'kuka-krl',
    };
    const krlToolpath = generateCamToolpath(ctx.surface, ctx.meshData, krlSettings);
    expect(
      evaluateCamCertification({
        camSettings: krlSettings,
        toolpath: krlToolpath,
        materialFinish: 'titanium',
      }).checks.find((c) => c.id === 'post-integrity')?.verdict
    ).toBe('PASS');

    const abbSettings: CamSettings = {
      ...ctx.camSettings,
      machineType: 'robot-6axis',
      postFormat: 'abb-rapid',
    };
    const abbToolpath = generateCamToolpath(ctx.surface, ctx.meshData, abbSettings);
    expect(
      evaluateCamCertification({
        camSettings: abbSettings,
        toolpath: abbToolpath,
        materialFinish: 'titanium',
      }).checks.find((c) => c.id === 'post-integrity')?.verdict
    ).toBe('PASS');

    const manualSettings: CamSettings = {
      ...ctx.camSettings,
      machineType: 'manual',
      postFormat: 'manual-sheet',
    };
    const manualToolpath: ToolpathResult = {
      ...generateCamToolpath(ctx.surface, ctx.meshData, manualSettings),
      spindleRpm: 0,
    };
    const manualCert = evaluateCamCertification({
      camSettings: manualSettings,
      toolpath: manualToolpath,
      materialFinish: 'aluminum',
    });
    expect(manualCert.dynamicsStats.estimatedTorqueNm).toBe(0);
    expect(manualCert.checks.find((c) => c.id === 'post-integrity')?.verdict).toBe('PASS');
  });

  it('cobre pontos vazios, fora de envelope, colisão G00 e manufatura aditiva LPBF/SLA com/sem potência de laser', () => {
    const ctx = makeBaseContext('industrial-cnc', 'titanium');

    // Empty points + NaN in post + custom tight envelope
    const brokenToolpath: ToolpathResult = {
      ...ctx.toolpath,
      points: [],
      spindleRpm: 30000,
      feedRateMmMin: 18000,
      postCode: 'G01 XNaN\nM30',
    };
    const emptyRes = evaluateCamCertification({
      camSettings: ctx.camSettings,
      toolpath: brokenToolpath,
      materialFinish: 'titanium',
      envelope: { maxSpindleRpm: 12000, maxFeedMmMin: 8000 },
    });
    expect(emptyRes.envelopeStats.xSpanMm).toEqual([0, 0]);
    expect(emptyRes.checks.find((c) => c.id === 'envelope-limits')?.verdict).toBe('FAIL');
    expect(emptyRes.checks.find((c) => c.id === 'fixture-clearance')?.verdict).toBe('FAIL');
    expect(emptyRes.checks.find((c) => c.id === 'post-integrity')?.verdict).toBe('FAIL');

    // Unknown toolId fallback + shopFloor with empty inspectorName ('n/a' display branch)
    const fallbackToolRes = evaluateCamCertification({
      camSettings: { ...ctx.camSettings, toolId: 'nonexistent-tool-id' },
      toolpath: ctx.toolpath,
      materialFinish: 'aluminum',
      shopFloor: {
        dryRunVerified: false,
        cmmInspectionPassed: false,
        inspectorName: '',
        cmmMaxDeviationMm: 0.02,
        cmmAllowedToleranceMm: 0.05,
        workpieceSerial: 'SN-EMPTY',
      },
    });
    expect(fallbackToolRes.checks.find((c) => c.id === 'shopfloor-cmm')?.measuredText).toContain('n/a');
    expect(fallbackToolRes.checks.find((c) => c.id === 'shopfloor-cmm')?.verdict).toBe('UNVERIFIED');

    // Out-of-bounds XYZ points + rapid clearance violation
    const outOfBoundsTp: ToolpathResult = {
      ...ctx.toolpath,
      points: [
        { x: -600, y: -500, z: -300, nx: 0, ny: 0, nz: 1, rapid: true, feedMmMin: 3000, lineNumber: 1 },
        { x: 600, y: 500, z: 600, nx: 0, ny: 0, nz: 1, rapid: false, feedMmMin: 1200, lineNumber: 2 },
      ],
    };
    const oobRes = evaluateCamCertification({
      camSettings: ctx.camSettings,
      toolpath: outOfBoundsTp,
      materialFinish: 'aluminum',
      envelope: { fixtureClearanceZMm: 10 },
    });
    expect(oobRes.envelopeStats.outOfBoundsPoints).toBe(2);
    expect(oobRes.envelopeStats.rapidClearanceViolations).toBe(1);

    // Additive LPBF in window + missing additiveConfig laser power fallback (0.4 kW) & out-of-window VED
    const lpbfCfg = getDefaultAdditiveSettings('powder-metal');
    const lpbfSettings: CamSettings = {
      ...ctx.camSettings,
      machineType: 'powder-metal',
      postFormat: 'slm-powder',
      additiveConfig: lpbfCfg,
    };
    const lpbfTp = generateCamToolpath(ctx.surface, ctx.meshData, lpbfSettings);
    const lpbfCert = evaluateCamCertification({
      camSettings: lpbfSettings,
      toolpath: lpbfTp,
      materialFinish: 'titanium',
      envelope: { targetRoughnessRaUm: 20 },
    });
    expect(lpbfCert.dynamicsStats.additiveEnergyDensityJMm3).toBeDefined();

    // Without additiveConfig -> fallback 0.4 kW + out-of-window VED fail
    const slaCert = evaluateCamCertification({
      camSettings: { ...lpbfSettings, additiveConfig: undefined },
      toolpath: {
        ...lpbfTp,
        additiveSummary: {
          ...lpbfTp.additiveSummary!,
          energyDensityJMm3: 240,
        },
      },
      materialFinish: 'matte-plastic',
    });
    expect(slaCert.dynamicsStats.estimatedPowerKw).toBe(0.4);
    expect(slaCert.checks.find((c) => c.id === 'cutting-dynamics')?.verdict).toBe('FAIL');
  });
});

describe('PLM & Engineering Standards Kernel (100% branch coverage)', () => {
  it('cobre catálogo, BOM com e sem componentes, SHA CAD, matriz normativa multi-segmento, revisões e ECOs', () => {
    expect(ENGINEERING_STANDARDS_REGISTRY.length).toBeGreaterThanOrEqual(13);

    // 1. Empty components & empty modelCode fallback
    const aeroCtx = makeBaseContext('aeroespacial', 'titanium');
    const bomEmpty = buildPlmBomItems({
      components: [],
      partProfile: { ...aeroCtx.partProfile, modelCode: '---' },
      materialFinish: 'titanium',
      totalMassKg: 2.345,
    });
    expect(bomEmpty).toHaveLength(1);
    expect(bomEmpty[0].partNumber).toBe('PN-PMX01');

    // Non-empty components including one without manufacturingProcess
    const compsModified = aeroCtx.components.map((c, idx) =>
      idx === 0 ? { ...c, manufacturingProcess: undefined } : c
    );
    const bomMulti = buildPlmBomItems({
      components: compsModified,
      partProfile: aeroCtx.partProfile,
      materialFinish: 'titanium',
      totalMassKg: 3.2,
    });
    expect(bomMulti[0].processLabel).toBe('Usinagem CNC');

    // 2. computeCadGeometrySha256 with and without importedModel
    const importedStep: ImportedCadModel = {
      id: 'imp-step-1',
      filename: 'turbine_rotor.step',
      format: 'STEP',
      positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 10]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      triangleCount: 1,
      entityCount: 1,
      layers: ['ROTOR'],
      boundingBox: { min: [0, 0, 0], max: [10, 10, 10], size: [10, 10, 10] },
      notes: 'STEP rotor',
    };
    const shaParam = computeCadGeometrySha256({
      meshData: aeroCtx.meshData,
      partProfile: aeroCtx.partProfile,
    });
    const shaStep = computeCadGeometrySha256({
      meshData: aeroCtx.meshData,
      importedModel: importedStep,
      partProfile: aeroCtx.partProfile,
    });
    expect(shaParam).not.toBe(shaStep);

    // 3. Evaluate aeroespacial with STEP + multiphysics FAIL -> CAE fail branch triggers FAIL on physical norms
    const failMp = evaluateMultiphysicsCae({
      meshData: aeroCtx.meshData,
      feaResult: aeroCtx.feaResult,
      feaSettings: aeroCtx.feaSettings,
      materialFinish: 'matte-plastic',
      boundary: {
        ...getDefaultMultiphysicsBoundary('aeroespacial'),
        operatingTempC: 500,
      },
    });
    const aeroFailDossier = evaluatePlmComplianceDossier({
      partNumber: 'PMX-TURB-99',
      revisionCode: 'Rev-B',
      lifecycleState: 'IN_REVIEW',
      partProfile: aeroCtx.partProfile,
      meshData: aeroCtx.meshData,
      components: aeroCtx.components,
      materialFinish: 'titanium',
      feaResult: { ...aeroCtx.feaResult, status: 'critico' },
      layerComplianceReport: { ...aeroCtx.layerComplianceReport, overallStatus: 'nao-conforme' },
      scoobiiiProof: { ...aeroCtx.scoobiiiProof, allPassed: false },
      multiphysicsReport: failMp,
      importedModel: importedStep,
    });
    expect(aeroFailDossier.summary.failCount).toBeGreaterThan(0);
    expect(aeroFailDossier.summary.overallComplianceVerdict).toBe('FAIL');

    // 4. Evaluate industrial-cnc with camCertReport present vs absent & bimElements present vs empty
    const cncCtx = makeBaseContext('industrial-cnc', 'aluminum');
    const camCert = evaluateCamCertification({
      camSettings: cncCtx.camSettings,
      toolpath: cncCtx.toolpath,
      materialFinish: 'aluminum',
      shopFloor: {
        dryRunVerified: true,
        cmmInspectionPassed: true,
        inspectorName: 'Ana QA',
        cmmMaxDeviationMm: 0.01,
        cmmAllowedToleranceMm: 0.05,
        workpieceSerial: 'SN-200',
      },
    });
    const cncDossierWithCam = evaluatePlmComplianceDossier({
      partNumber: 'PMX-CNC-01',
      revisionCode: 'Rev-A',
      lifecycleState: 'RELEASED',
      partProfile: cncCtx.partProfile,
      meshData: cncCtx.meshData,
      components: cncCtx.components,
      materialFinish: 'aluminum',
      feaResult: cncCtx.feaResult,
      layerComplianceReport: cncCtx.layerComplianceReport,
      scoobiiiProof: cncCtx.scoobiiiProof,
      camCertReport: camCert,
      importedModel: { ...importedStep, format: 'STL' },
    });
    expect(
      cncDossierWithCam.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 10218'))
        ?.verdict
    ).toBe('PASS');

    const cncDossierNoCam = evaluatePlmComplianceDossier({
      partNumber: 'PMX-CNC-02',
      revisionCode: 'Rev-A',
      lifecycleState: 'IN_WORK',
      partProfile: cncCtx.partProfile,
      meshData: cncCtx.meshData,
      components: [],
      materialFinish: 'aluminum',
      feaResult: cncCtx.feaResult,
      layerComplianceReport: { ...cncCtx.layerComplianceReport, overallStatus: 'conforme' },
      scoobiiiProof: { ...cncCtx.scoobiiiProof, allPassed: true },
    });
    expect(
      cncDossierNoCam.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 10218'))
        ?.verdict
    ).toBe('UNVERIFIED');

    // Check BOM=[] fallback branch for ISO 9001 fail case by testing BIM segment with 0 bimElements vs >0
    const bimCtx = makeBaseContext('arquitetura-bim', 'aluminum');
    const bimPass = evaluatePlmComplianceDossier({
      partNumber: 'PMX-BIM-01',
      revisionCode: 'Rev-A',
      lifecycleState: 'IN_WORK',
      partProfile: bimCtx.partProfile,
      meshData: bimCtx.meshData,
      components: bimCtx.components,
      materialFinish: 'aluminum',
      feaResult: { ...bimCtx.feaResult, status: 'seguro' },
      layerComplianceReport: { ...bimCtx.layerComplianceReport, overallStatus: 'conforme' },
      scoobiiiProof: bimCtx.scoobiiiProof,
    });
    expect(
      bimPass.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 16739-1'))?.verdict
    ).toBe('PASS');

    const emptyMesh: EvaluatedMesh = { ...bimCtx.meshData, bimElements: [] };
    const bimUnverified = evaluatePlmComplianceDossier({
      partNumber: 'PMX-BIM-02',
      revisionCode: 'Rev-A',
      lifecycleState: 'IN_WORK',
      partProfile: bimCtx.partProfile,
      meshData: emptyMesh,
      components: bimCtx.components,
      materialFinish: 'aluminum',
      feaResult: bimCtx.feaResult,
      layerComplianceReport: { ...bimCtx.layerComplianceReport, overallStatus: 'conforme' },
      scoobiiiProof: bimCtx.scoobiiiProof,
    });
    expect(
      bimUnverified.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 16739-1'))
        ?.verdict
    ).toBe('UNVERIFIED');

    // Fatigue critical-imediato branch WITHOUT multiphysicsReport (covers 'n/a' branch) + ISO 9001 FAIL (blank partNumber) + UNVERIFIED WITH multiphysicsReport PASS
    const fatigueCrit = evaluateComponentFatigueCycles({
      feaResult: { ...aeroCtx.feaResult, maxStressMpa: 1200, yieldStrengthMpa: 500 },
      feaSettings: aeroCtx.feaSettings,
      materialFinish: 'aluminum',
      partProfile: aeroCtx.partProfile,
      loadRatio: -1,
      dynamicLoadFactor: 1.5,
      mqttTelemetryFeed: [],
      camServiceJobs: [],
      vucLedger: [],
      mcpEyeEvents: [],
    });
    const bikeDossier = evaluatePlmComplianceDossier({
      partNumber: ' ',
      revisionCode: ' ',
      lifecycleState: 'IN_WORK',
      partProfile: resolvePartEngineeringProfile({
        segmentOverride: 'ciclismo-mobilidade',
        preset: 'shell',
      }),
      meshData: aeroCtx.meshData,
      components: [],
      materialFinish: 'aluminum',
      feaResult: { ...aeroCtx.feaResult, status: 'seguro' },
      layerComplianceReport: aeroCtx.layerComplianceReport,
      scoobiiiProof: aeroCtx.scoobiiiProof,
      fatigueReport: { ...fatigueCrit, overallRegime: 'critico-imediato' },
    });
    expect(
      bikeDossier.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 4210-6'))?.verdict
    ).toBe('FAIL');
    expect(
      bikeDossier.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 9001'))?.verdict
    ).toBe('FAIL');

    // UNVERIFIED physical norm WITH multiphysicsReport PASS
    const aeroPassMp = evaluateMultiphysicsCae({
      meshData: aeroCtx.meshData,
      feaResult: {
        ...aeroCtx.feaResult,
        maxStressMpa: 20,
        yieldStrengthMpa: 880,
        safetyFactor: 15,
        maxDeflectionMm: 0.05,
        totalMassKg: 1,
      },
      feaSettings: { ...aeroCtx.feaSettings, loadNewtons: 1000, targetSafetyFactor: 1.5 },
      materialFinish: 'titanium',
      boundary: {
        ...getDefaultMultiphysicsBoundary('aeroespacial'),
        operatingTempC: 120,
        heatFluxWm2: 500,
        vibrationRpm: 300,
      },
      partProfile: aeroCtx.partProfile,
    });
    const aeroNominalDossier = evaluatePlmComplianceDossier({
      partNumber: 'PMX-TURB-PASS',
      revisionCode: 'Rev-A',
      lifecycleState: 'IN_WORK',
      partProfile: aeroCtx.partProfile,
      meshData: aeroCtx.meshData,
      components: [],
      materialFinish: 'titanium',
      feaResult: { ...aeroCtx.feaResult, status: 'seguro', safetyFactor: 5.0 },
      layerComplianceReport: { ...aeroCtx.layerComplianceReport, overallStatus: 'conforme' },
      scoobiiiProof: { ...aeroCtx.scoobiiiProof, allPassed: true },
      multiphysicsReport: aeroPassMp,
    });
    expect(
      aeroNominalDossier.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 2314'))
        ?.verdict
    ).toBe('UNVERIFIED');

    const aeroPendingMpDossier = evaluatePlmComplianceDossier({
      partNumber: 'PMX-TURB-PEND',
      revisionCode: 'Rev-A',
      lifecycleState: 'IN_WORK',
      partProfile: aeroCtx.partProfile,
      meshData: aeroCtx.meshData,
      components: [],
      materialFinish: 'titanium',
      feaResult: { ...aeroCtx.feaResult, status: 'seguro', safetyFactor: 5.0 },
      layerComplianceReport: { ...aeroCtx.layerComplianceReport, overallStatus: 'conforme' },
      scoobiiiProof: { ...aeroCtx.scoobiiiProof, allPassed: true },
    });
    expect(
      aeroPendingMpDossier.standardsEvaluated.find((s) => s.standardCode.startsWith('ISO 2314'))
        ?.measuredEvidence
    ).toContain('pendente');

    const allPassBim = evaluatePlmComplianceDossier({
      partNumber: 'PMX-BIM-PASS',
      revisionCode: 'Rev-C',
      lifecycleState: 'RELEASED',
      partProfile: bimCtx.partProfile,
      meshData: bimCtx.meshData,
      components: bimCtx.components,
      materialFinish: 'aluminum',
      feaResult: { ...bimCtx.feaResult, status: 'seguro' },
      layerComplianceReport: { ...bimCtx.layerComplianceReport, overallStatus: 'conforme' },
      scoobiiiProof: bimCtx.scoobiiiProof,
      importedModel: importedStep,
    });
    expect(allPassBim.summary.overallComplianceVerdict).toBe('PASS');

    // 5. Revisions, ECOs & Markdown formatting (cover empty/fallback defaults too)
    const rev1 = createPlmRevisionSnapshot({
      dossier: allPassBim,
      title: '   ',
      authorEmail: '   ',
      formalVucId: 'VUC-ED-01',
    });
    expect(rev1.title).toContain('PMX-BIM-PASS');
    expect(rev1.authorEmail).toBe('anonymous@parametrix.local');

    const rev2 = createPlmRevisionSnapshot({
      dossier: aeroFailDossier,
      title: 'Turbine Rev B',
      authorEmail: 'QA@Parametrix.IO',
      notes: '  reviewed  ',
    });
    expect(rev2.authorEmail).toBe('qa@parametrix.io');
    expect(rev2.notes).toBe('reviewed');

    const ecoAuto = createPlmChangeOrder({
      title: '  ',
      reason: '  ',
      targetPartNumber: 'PMX-BIM-PASS',
      fromRevision: 'Rev-B',
      toRevision: 'Rev-C',
      authorEmail: '   ',
      affectedComponentIds: ['ROOT-PART'],
      beforeVucHash: 'VUC-1',
      afterVucHash: 'VUC-2',
    });
    expect(ecoAuto.ecoNumber).toMatch(/^ECO-/);
    expect(ecoAuto.authorEmail).toBe('anonymous@parametrix.local');

    const ecoNamed = createPlmChangeOrder({
      ecoNumber: 'ECO-2026-0042',
      title: 'Reforço flange',
      reason: 'Fator de segurança',
      targetPartNumber: 'PMX-TURB-99',
      fromRevision: 'Rev-A',
      toRevision: 'Rev-B',
      authorEmail: 'eng@parametrix.io',
      affectedComponentIds: ['C1'],
      beforeVucHash: 'VUC-A',
      afterVucHash: 'VUC-B',
    });
    const approved = transitionPlmEcoStatus(ecoNamed, 'APPROVED');
    expect(approved.status).toBe('APPROVED');
    expect(approved.vucHash).not.toBe(ecoNamed.vucHash);

    const md = formatPlmDossierMarkdown(allPassBim);
    expect(md).toContain('# Dossiê PLM & Conformidade Normativa');
    expect(md).toContain('Lista de Materiais (BOM)');
    expect(md).toContain('Matriz de Rastreabilidade & Normas');
  });
});

describe('SQLitePersistence & MCP Tools for CAE / CAM Cert / PLM', () => {
  it('persiste e consulta execuções multiphysics, cam certifications, revisões PLM e ECOs no SQLite', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-plm-sqlite-'));
    tempDirs.push(tmpDir);
    const dbPath = path.join(tmpDir, 'test.sqlite');
    const store = new ParametrixSqliteStore(dbPath);

    const ctx = makeBaseContext('industrial-cnc', 'aluminum');
    const mpReport = evaluateMultiphysicsCae({
      meshData: ctx.meshData,
      feaResult: ctx.feaResult,
      feaSettings: ctx.feaSettings,
      materialFinish: 'aluminum',
      boundary: getDefaultMultiphysicsBoundary('industrial-cnc'),
      partProfile: ctx.partProfile,
    });
    const savedRun = store.saveMultiphysicsRun({
      partName: 'Suporte CNC',
      segment: 'industrial-cnc',
      material: 'aluminum',
      report: mpReport,
      formalVucId: 'VUC-MP-1',
    });
    expect(savedRun.formalVucId).toBe('VUC-MP-1');
    const runs = store.listMultiphysicsRuns();
    expect(runs).toHaveLength(1);
    expect(runs[0].partName).toBe('Suporte CNC');

    const camCert = evaluateCamCertification({
      camSettings: ctx.camSettings,
      toolpath: ctx.toolpath,
      materialFinish: 'aluminum',
    });
    const camCertPass = evaluateCamCertification({
      camSettings: ctx.camSettings,
      toolpath: ctx.toolpath,
      materialFinish: 'aluminum',
      shopFloor: {
        dryRunVerified: true,
        cmmInspectionPassed: true,
        inspectorName: 'QA Insp',
        cmmMaxDeviationMm: 0.01,
        cmmAllowedToleranceMm: 0.05,
        workpieceSerial: 'SN-1',
      },
    });
    store.saveCamCertification({ report: camCert, formalVucId: 'VUC-CAM-1' });
    store.saveCamCertification({ report: camCertPass, formalVucId: 'VUC-CAM-2' });
    const camList = store.listCamCertifications();
    expect(camList).toHaveLength(2);
    expect(camList.some((c: { report: { canExecuteOnMachine: boolean } }) => c.report.canExecuteOnMachine)).toBe(true);

    const dossier = evaluatePlmComplianceDossier({
      partNumber: 'PMX-TEST-01',
      revisionCode: 'Rev-A',
      lifecycleState: 'IN_WORK',
      partProfile: ctx.partProfile,
      meshData: ctx.meshData,
      components: ctx.components,
      materialFinish: 'aluminum',
      feaResult: ctx.feaResult,
      layerComplianceReport: ctx.layerComplianceReport,
      scoobiiiProof: ctx.scoobiiiProof,
    });
    const revNoFormal = createPlmRevisionSnapshot({
      dossier,
      title: 'Revisão 1',
      authorEmail: 'op@parametrix.local',
    });
    store.savePlmRevision(revNoFormal);
    expect(store.listPlmRevisions()[0].formalVucId).toBe('');
    // Conflict update branch
    store.savePlmRevision({ ...revNoFormal, lifecycleState: 'RELEASED', formalVucId: 'VUC-REV-1' });
    const revs = store.listPlmRevisions();
    expect(revs[0].lifecycleState).toBe('RELEASED');

    const eco = createPlmChangeOrder({
      ecoNumber: 'ECO-TEST-1',
      title: 'ECO Test',
      reason: 'Traceability',
      targetPartNumber: 'PMX-TEST-01',
      fromRevision: 'Rev-A',
      toRevision: 'Rev-B',
      authorEmail: 'op@parametrix.local',
      affectedComponentIds: ['ROOT'],
      beforeVucHash: 'V1',
      afterVucHash: 'V2',
    });
    store.savePlmEco(eco);
    expect(store.listPlmEcos()).toHaveLength(1);
    const updatedEco = store.updatePlmEcoStatus(eco.id, 'CCB_REVIEW', 'VUC-ECO-2');
    expect(updatedEco?.status).toBe('CCB_REVIEW');
    expect(store.updatePlmEcoStatus('nonexistent-eco-id', 'APPROVED', 'VUC-X')).toBeNull();
  });

  it('executa as ferramentas MCP cae_run_multiphysics, cam_certify_release e plm_audit_standards', async () => {
    const base = makeBaseContext('industrial-cnc', 'aluminum');
    const display: ViewportDisplayState = {
      mode: 'solid',
      materialFinish: 'aluminum',
      showIsocurves: true,
      showControlCage: false,
      showBimRibs: true,
      showToolpath: true,
      showMachine: true,
      showImportedOverlay: true,
      cameraPreset: 'isometric',
      cameraTrigger: 0,
      fitViewTrigger: 0,
      isolationTarget: 'all',
      stressComparisonView: 'current',
      explodeFactor: 0,
      autoRotate: false,
      sectionEnabled: false,
      sectionAxis: 'y',
      sectionFlipped: false,
      sectionRatio: 0.5,
      selectedComponentId: null,
      hiddenComponentIds: [],
      componentMaterials: {},
      componentRotations: {},
      assemblyRotationDeg: [0, 0, 0],
      perComponentPbr: true,
      transformMode: 'none',
    };
    const runtimeCtx: McpRuntimeContext = {
      designParams: base.designParams,
      surface: base.surface,
      meshData: base.meshData,
      camSettings: base.camSettings,
      toolpath: base.toolpath,
      display,
      feaSettings: base.feaSettings,
      feaResult: base.feaResult,
      feaComparison: null,
      activeSegment: 'industrial-cnc',
      partProfile: base.partProfile,
      components: base.components,
      featureOps: [],
      scoobiiiProof: base.scoobiiiProof,
      sessionSeconds: 42,
      deliverables: [],
      onUpdateDesignParams: vi.fn(),
      onUpdateDisplay: vi.fn(),
      onUpdateCamSettings: vi.fn(),
      onSetSegment: vi.fn(),
      onUpdatePartProfile: vi.fn(),
      onAddFeatureOp: vi.fn() as McpRuntimeContext['onAddFeatureOp'],
      onRunFea: vi.fn(() => base.feaResult),
      onGenerateOptimizedGeometry: vi.fn() as McpRuntimeContext['onGenerateOptimizedGeometry'],
      onExportFormat: vi.fn(() => 'out.stl'),
      onRegisterAndRunPlugin: vi.fn(),
    };

    expect(MCP_TOOLS_CATALOG.some((t) => t.name === 'cae_run_multiphysics')).toBe(true);
    expect(MCP_TOOLS_CATALOG.some((t) => t.name === 'cam_certify_release')).toBe(true);
    expect(MCP_TOOLS_CATALOG.some((t) => t.name === 'plm_audit_standards')).toBe(true);

    // 1. cae_run_multiphysics with & without optional args
    const mpWithArgs = executeMcpToolCall(
      'cae_run_multiphysics',
      { operatingTempC: 110, fluidMedium: 'air', fluidVelocityMs: 12, vibrationRpm: 1500 },
      runtimeCtx
    );
    expect(mpWithArgs.status).toBe('ok');
    const mpNoArgs = executeMcpToolCall('cae_run_multiphysics', {}, runtimeCtx);
    expect(mpNoArgs.status).toBe('ok');

    // 2. cam_certify_release with & without optional args
    const camWithArgs = executeMcpToolCall(
      'cam_certify_release',
      {
        inspectorName: 'Carlos Insp',
        workpieceSerial: 'SN-88',
        dryRunVerified: true,
        cmmInspectionPassed: true,
        cmmMaxDeviationMm: 0.01,
        cmmAllowedToleranceMm: 0.05,
        maxSpindleRpm: 24000,
        targetRoughnessRaUm: 3.2,
      },
      runtimeCtx
    );
    expect(camWithArgs.status).toBe('ok');
    const camMinArgs = executeMcpToolCall(
      'cam_certify_release',
      { inspectorName: 'Inspector Min' },
      runtimeCtx
    );
    expect(camMinArgs.status).toBe('ok');
    const camNoArgs = executeMcpToolCall('cam_certify_release', {}, runtimeCtx);
    expect(camNoArgs.status).toBe('ok');

    // 3. plm_audit_standards with & without optional args
    const plmWithArgs = executeMcpToolCall(
      'plm_audit_standards',
      { partNumber: 'PMX-99', revisionCode: 'Rev-B', lifecycleState: 'RELEASED' },
      runtimeCtx
    );
    expect(plmWithArgs.status).toBe('ok');
    const plmNoArgs = executeMcpToolCall('plm_audit_standards', {}, runtimeCtx);
    expect(plmNoArgs.status).toBe('ok');
  });
});
