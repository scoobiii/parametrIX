import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  evaluateAutomatedDrawingAudit,
  evaluateFastenerPreload,
  evaluateIso286Fit,
  evaluateStructuralProfile,
} from '../src/kernel/engineeringStandardsLibrary';
import {
  evaluateNurbsContinuityAndSurfaceQuality,
  simulateCamSweptCollision,
  solveAssemblyAndInterference,
} from '../src/kernel/assemblyInterferenceAndSurfaces';
import {
  authorizePlmAction,
  evaluateVirtualTwinTick,
  generateSolverDecks,
  resolveEffectivePlmRole,
  resolveVariantConfiguration,
} from '../src/kernel/plmGovernanceAndTwin';
import {
  executeExternalCalculixDeck,
  probeExternalEngineeringToolchain,
  readFrdMaxDisplacement,
} from '../src/server/externalSolverBridge';
import { evaluateCamCertification } from '../src/kernel/camCertification';
import { CAM_TOOLS, generateCamToolpath } from '../src/kernel/camRobotics';
import { buildNurbsSurfaceFromParams, tessellateNurbsSurface } from '../src/kernel/nurbs';
import { resolvePartEngineeringProfile } from '../src/kernel/componentClassifier';
import { evaluateStructuralFea } from '../src/kernel/structuralFea';
import { executeMcpToolCall, type McpRuntimeContext } from '../src/kernel/mcpServer';
import { computeScoobiiiVucProof } from '../src/kernel/scoobiiiVuc';
import { ParametrixSqliteStore } from '../src/server/sqliteStore';
import type { CamSettings, ParametricDesignParams, ToolpathResult } from '../src/types/cad';

const BASE_PARAMS: ParametricDesignParams = {
  preset: 'shell',
  spanX: 160,
  spanY: 120,
  archHeight: 32,
  waveAmplitude: 6,
  twistDeg: 0,
  thicknessMm: 4,
  uDivisions: 16,
  vDivisions: 16,
  ribCountU: 3,
  ribCountV: 3,
  ribHeightMm: 10,
  attractorStrength: 0,
};

const BASE_CAM: CamSettings = {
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

describe('Normas Prontas: Parafusos DIN/ISO, Perfis NBR/AISC, ISO 286 e Auditoria GD&T', () => {
  it('calcula pré-carga, torque e FS de parafusos métricos nos casos PASS, FAIL e fallback', () => {
    const passBolt = evaluateFastenerPreload({
      designation: 'M12',
      axialLoadN: 8000,
      shearLoadN: 3000,
    });
    expect(passBolt.verdict).toBe('PASS');
    expect(passBolt.tighteningTorqueNm).toBeGreaterThan(10);

    const zeroLoadFallback = evaluateFastenerPreload({
      designation: 'M999-UNKNOWN',
      propertyClass: '8.8',
      axialLoadN: 0,
      shearLoadN: 0,
      nutFactorK: 0.18,
    });
    expect(zeroLoadFallback.designation).toBe('M8');
    expect(zeroLoadFallback.axialSafetyFactor).toBe(99);
    expect(zeroLoadFallback.shearSafetyFactor).toBe(99);
    expect(zeroLoadFallback.verdict).toBe('PASS');

    const failBolt = evaluateFastenerPreload({
      designation: 'M4',
      axialLoadN: 50000,
      shearLoadN: 20000,
    });
    expect(failBolt.verdict).toBe('FAIL');
  });

  it('verifica perfis estruturais (W, U, RHS, L) com flambagem de Euler e flexão combinada', () => {
    const passBeam = evaluateStructuralProfile({
      designation: 'W250x32.7',
      spanMm: 2500,
      axialLoadN: 20000,
      bendingMomentNm: 6000,
      yieldStrengthMpa: 345,
      effectiveLengthFactorK: 1.0,
    });
    expect(passBeam.verdict).toBe('PASS');

    const failSlender = evaluateStructuralProfile({
      designation: 'UNKNOWN-PROFILE',
      spanMm: 9500,
      axialLoadN: 180000,
      bendingMomentNm: 45000,
    });
    expect(failSlender.designation).toBe('W150x13');
    expect(failSlender.verdict).toBe('FAIL');
  });

  it('avalia todos os ajustes ISO 286-2 (H7/g6, H7/h6, H7/k6, H7/p6, H8/f7) nas bandas de diâmetro', () => {
    const g6 = evaluateIso286Fit({ fitCode: 'H7/g6', nominalDiameterMm: 25 });
    expect(g6.fitKind).toBe('clearance');

    const h6 = evaluateIso286Fit({ fitCode: 'H7/h6', nominalDiameterMm: 5 });
    expect(h6.fitKind).toBe('clearance');
    expect(h6.minClearanceUm).toBe(0);

    const k6 = evaluateIso286Fit({ fitCode: 'H7/k6', nominalDiameterMm: 45 });
    expect(k6.fitKind).toBe('transition');

    const p6 = evaluateIso286Fit({ fitCode: 'H7/p6', nominalDiameterMm: 250 });
    expect(p6.nominalDiameterMm).toBe(180);
    expect(p6.fitKind).toBe('interference');

    const f7 = evaluateIso286Fit({ fitCode: 'H8/f7', nominalDiameterMm: 12 });
    expect(f7.fitKind).toBe('clearance');
  });

  it('audita desenho e tolerâncias GD&T para cenários PASS e FAIL', () => {
    const surf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const mesh = tessellateNurbsSurface(surf, 3, 3, 10);
    const profile = resolvePartEngineeringProfile({ segmentOverride: 'industrial-cnc', preset: 'shell' });

    const passAudit = evaluateAutomatedDrawingAudit({
      partName: 'Suporte CNC',
      designParams: BASE_PARAMS,
      meshData: mesh,
      camSettings: BASE_CAM,
      partProfile: profile,
    });
    expect(passAudit.overallVerdict).toBe('PASS');

    const failAudit = evaluateAutomatedDrawingAudit({
      partName: 'Parede Fina Inválida',
      designParams: { ...BASE_PARAMS, thicknessMm: 0.6, uDivisions: 4, vDivisions: 4 },
      meshData: {
        ...mesh,
        boundingBox: { ...mesh.boundingBox, size: [0, 100, 20] },
      },
      camSettings: { ...BASE_CAM, stepoverPct: 75 },
      partProfile: { ...profile, segment: '' as never },
    });
    expect(failAudit.overallVerdict).toBe('FAIL');
  });
});

describe('Montagens 3D, Interferência, Continuidade NURBS G2 & Colisão Varrida CAM', () => {
  it('resolve mates (distance, coincident, concentric, gear-ratio) e detecta folga, toque e colisão', () => {
    const clean = solveAssemblyAndInterference(
      [
        {
          partId: 'P1',
          name: 'Base',
          translationMm: [0, 0, 0],
          rotationDeg: [0, 0, 10],
          localBoundsMinMm: [-10, -10, -10],
          localBoundsMaxMm: [10, 10, 10],
        },
        {
          partId: 'P2',
          name: 'Pinhão',
          translationMm: [0, 0, 25],
          rotationDeg: [0, 0, -20],
          localBoundsMinMm: [-10, -10, -10],
          localBoundsMaxMm: [10, 10, 10],
        },
      ],
      [
        {
          id: 'M-DIST',
          type: 'distance',
          partAId: 'P1',
          partBId: 'P2',
          anchorAMm: [0, 0, 10],
          anchorBMm: [0, 0, -10],
        },
        {
          id: 'M-CONC',
          type: 'concentric',
          partAId: 'P1',
          partBId: 'P2',
          anchorAMm: [0, 0, 0],
          anchorBMm: [0, 0, 0],
        },
        {
          id: 'M-GEAR',
          type: 'gear-ratio',
          partAId: 'P1',
          partBId: 'P2',
          anchorAMm: [0, 0, 0],
          anchorBMm: [0, 0, 0],
          gearRatio: 2,
        },
        {
          id: 'M-GEAR-DEFAULT',
          type: 'gear-ratio',
          partAId: 'P1',
          partBId: 'P2',
          anchorAMm: [0, 0, 0],
          anchorBMm: [0, 0, 0],
        },
      ]
    );
    expect(clean.collisionCount).toBe(0);
    expect(clean.pairs[0].status).toBe('CLEAR');

    const touchingMate = solveAssemblyAndInterference(
      [
        {
          partId: 'A',
          name: 'Bloco A',
          translationMm: [0, 0, 0],
          rotationDeg: [0, 0, 0],
          localBoundsMinMm: [0, 0, 0],
          localBoundsMaxMm: [10, 10, 10.1],
        },
        {
          partId: 'B',
          name: 'Bloco B',
          translationMm: [0, 0, 10],
          rotationDeg: [0, 0, 0],
          localBoundsMinMm: [0, 0, 0],
          localBoundsMaxMm: [10, 10, 10],
        },
      ],
      [
        {
          id: 'M-COINC',
          type: 'coincident',
          partAId: 'A',
          partBId: 'B',
          anchorAMm: [5, 5, 10],
          anchorBMm: [5, 5, 0],
        },
        {
          id: 'M-MISSING',
          type: 'coincident',
          partAId: 'A',
          partBId: 'DOES_NOT_EXIST',
          anchorAMm: [0, 0, 0],
          anchorBMm: [0, 0, 0],
        },
      ]
    );
    expect(touchingMate.pairs[0].status).toBe('TOUCHING_MATE');
    expect(touchingMate.overallVerdict).toBe('FAIL');

    const collision = solveAssemblyAndInterference(
      [
        {
          partId: 'A',
          name: 'A',
          translationMm: [0, 0, 0],
          rotationDeg: [0, 0, 0],
          localBoundsMinMm: [-10, -10, -10],
          localBoundsMaxMm: [10, 10, 10],
        },
        {
          partId: 'B',
          name: 'B',
          translationMm: [5, 0, 0],
          rotationDeg: [0, 0, 0],
          localBoundsMinMm: [-10, -10, -10],
          localBoundsMaxMm: [10, 10, 10],
        },
      ],
      []
    );
    expect(collision.collisionCount).toBe(1);
    expect(collision.pairs[0].status).toBe('INTERFERENCE_COLLISION');
  });

  it('mede continuidade NURBS G2, G1, G0 e C0-DISCONTINUOUS', () => {
    const smoothSurf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const smoothReport = evaluateNurbsContinuityAndSurfaceQuality(smoothSurf);
    expect(['G2', 'G1']).toContain(smoothReport.continuityClass);
    expect(smoothReport.overallVerdict).toBe('PASS');

    const wavySurf = buildNurbsSurfaceFromParams({
      ...BASE_PARAMS,
      waveAmplitude: 80,
      twistDeg: 320,
      archHeight: 140,
    });
    const g1OrG0 = evaluateNurbsContinuityAndSurfaceQuality({ ...wavySurf, degreeU: 1, degreeV: 1 });
    expect(g1OrG0.sampleCount).toBeGreaterThan(0);

    // Extreme discontinuous control net to trigger G1/G0/C0 branches
    const jaggedPts = smoothSurf.controlPoints.map((row, ri) =>
      row.map((pt, ci) => ({
        ...pt,
        x: pt.x + (ci % 2 === 0 ? 40 : -40),
        y: pt.y + (ri % 2 === 0 ? 40 : -40),
        z: pt.z + ((ri + ci) % 2 === 0 ? 120 : -120),
      }))
    );
    const jaggedReport = evaluateNurbsContinuityAndSurfaceQuality({
      ...smoothSurf,
      degreeU: 1,
      degreeV: 1,
      controlPoints: jaggedPts,
    });
    expect(jaggedReport.g1MaxTangentJumpDeg).toBeGreaterThan(0);
    expect(['G1', 'G0', 'C0-DISCONTINUOUS']).toContain(jaggedReport.continuityClass);

    // Trigger high-jump C0 branch with massive Z jump across V microstep so microGap > 0.25
    const hugeJaggedPts = smoothSurf.controlPoints.map((row) =>
      row.map((pt, ci) => ({
        ...pt,
        z: pt.z + (ci % 2 === 0 ? 50000 : -50000),
      }))
    );
    const hugeReport = evaluateNurbsContinuityAndSurfaceQuality({
      ...smoothSurf,
      degreeU: 1,
      degreeV: 1,
      knotsU: [0, 0, ...Array.from({ length: smoothSurf.uCount - 2 }, (_, idx) => (idx + 1) / (smoothSurf.uCount - 1)), 1, 1],
      knotsV: [0, 0, ...Array.from({ length: smoothSurf.vCount - 2 }, (_, idx) => (idx + 1) / (smoothSurf.vCount - 1)), 1, 1],
      controlPoints: hugeJaggedPts,
    });
    expect(hugeReport.g0MaxGapMm).toBeGreaterThan(0.25);
    expect(hugeReport.continuityClass).toBe('C0-DISCONTINUOUS');
    expect(hugeReport.overallVerdict).toBe('FAIL');

    // Trigger G0 intermediate jump (tangent jump > 5 deg across U while V stays smooth -> g0MaxGapMm <= 0.1 -> G0)
    const uFlipPts = smoothSurf.controlPoints.map((row, ri) =>
      row.map((pt, ci) => ({
        ...pt,
        z: pt.z + (ri % 2 === 0 ? 1200 : -1200) + ci * 2,
      }))
    );
    const g0Report = evaluateNurbsContinuityAndSurfaceQuality({
      ...smoothSurf,
      degreeU: 1,
      degreeV: 1,
      knotsU: [0, 0, ...Array.from({ length: smoothSurf.uCount - 2 }, (_, idx) => (idx + 1) / (smoothSurf.uCount - 1)), 1, 1],
      knotsV: [0, 0, ...Array.from({ length: smoothSurf.vCount - 2 }, (_, idx) => (idx + 1) / (smoothSurf.vCount - 1)), 1, 1],
      controlPoints: uFlipPts,
    });
    expect(g0Report.g0MaxGapMm).toBe(0);
    expect(g0Report.g1MaxTangentJumpDeg).toBeGreaterThan(5);
    expect(g0Report.continuityClass).toBe('G0');

    // Also verify degreeU>=3 & degreeV=1 fallback to G1, and degreeU>=3 & degreeV>=3 with sharp curvature fallback to G1/G0
    const degV1Report = evaluateNurbsContinuityAndSurfaceQuality({ ...wavySurf, degreeU: 3, degreeV: 1 });
    expect(['G1', 'G0', 'C0-DISCONTINUOUS']).toContain(degV1Report.continuityClass);

    const highCurvatureCubicPts = smoothSurf.controlPoints.map((row, ri) =>
      row.map((pt, ci) => ({
        ...pt,
        z: pt.z + (ri === 1 ? 65 : 0) + ci * 0.5,
      }))
    );
    const cubicNonG2Report = evaluateNurbsContinuityAndSurfaceQuality({
      ...smoothSurf,
      controlPoints: highCurvatureCubicPts,
    });
    expect(['G2', 'G1', 'G0']).toContain(cubicNonG2Report.continuityClass);
  });

  it('simula varredura 3D de colisão CAM contra morsas G54, cone e mergulho rápido G00', () => {
    const emptyPath: ToolpathResult = {
      points: [],
      cuttingLengthMm: 0,
      rapidLengthMm: 0,
      estimatedMinutes: 0,
      spindleRpm: 12000,
      feedRateMmMin: 1800,
      removedVolumeCm3: 0,
      postCode: '',
      manualSteps: [],
      preflight: {
        releaseStatus: 'blocked',
        productionReleaseAllowed: false,
        checks: [],
        blockingReasons: [],
      },
    };
    const emptyCollision = simulateCamSweptCollision({
      toolpath: emptyPath,
      camSettings: { ...BASE_CAM, toolId: 'non-existent-tool' },
    });
    expect(emptyCollision.verdict).toBe('FAIL');
    expect(emptyCollision.minFixtureClearanceMm).toBe(0);

    const collidingPath: ToolpathResult = {
      ...emptyPath,
      points: [
        { x: -210, y: -210, z: 30, nx: 0, ny: 0, nz: 1, rapid: false, feedMmMin: 1800, lineNumber: 5 },
        { x: -210, y: -210, z: -45, nx: 0, ny: 0, nz: 1, rapid: true, feedMmMin: 6000, lineNumber: 10 }, // rapid plunge #1 when log < 5
        { x: -210, y: 210, z: 30, nx: 0, ny: 0, nz: 1, rapid: false, feedMmMin: 1800, lineNumber: 20 },
        { x: -210, y: 0, z: -2, nx: 0, ny: 0, nz: 1, rapid: false, feedMmMin: 1800, lineNumber: 30 },
        { x: -200, y: 10, z: -2, nx: 0, ny: 0, nz: 1, rapid: false, feedMmMin: 1800, lineNumber: 40 },
        { x: 210, y: 0, z: -2, nx: 0, ny: 0, nz: 1, rapid: false, feedMmMin: 1800, lineNumber: 50 },
        { x: 210, y: 5, z: 30, nx: 0, ny: 0, nz: 1, rapid: false, feedMmMin: 1800, lineNumber: 60 },
        { x: 210, y: 10, z: -2, nx: 0, ny: 0, nz: 1, rapid: true, feedMmMin: 6000, lineNumber: 70 }, // rapid plunge #2 AFTER >=5 collisionLog items
      ],
    };
    const collided = simulateCamSweptCollision({
      toolpath: collidingPath,
      camSettings: BASE_CAM,
      stockMaxZMm: 20,
    });
    expect(collided.verdict).toBe('FAIL');
    expect(collided.fixtureCollisions).toBeGreaterThan(0);
    expect(collided.holderCollisions).toBeGreaterThan(0);
    expect(collided.rapidPlungeViolations).toBe(2);
    expect(collided.collisionLog.length).toBeLessThanOrEqual(5);

    const certCollided = evaluateCamCertification({
      camSettings: BASE_CAM,
      toolpath: collidingPath,
      materialFinish: 'aluminum',
    });
    expect(certCollided.canExecuteOnMachine).toBe(false);
    expect(certCollided.collisionStats?.verdict).toBe('FAIL');

    const surf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const mesh = tessellateNurbsSurface(surf, 3, 3, 10);
    const tp = generateCamToolpath(surf, mesh, BASE_CAM);
    const cert = evaluateCamCertification({
      camSettings: BASE_CAM,
      toolpath: tp,
      materialFinish: 'aluminum',
    });
    expect(cert.collisionStats?.verdict).toBe('PASS');
    expect(cert.checks.some((c) => c.id === 'swept-collision')).toBe(true);
    expect(cert.canExecuteOnMachine).toBe(false);
  });
});

describe('PLM RBAC, Variantes, Gêmeo Virtual, Decks CalculiX/CAMotics & Toolchain Bridge', () => {
  it('enforça RBAC para ENGINEER, CAM_OPERATOR, QUALITY_AUDITOR e PLM_ADMIN', () => {
    expect(resolveEffectivePlmRole('')).toBe('ENGINEER');
    expect(resolveEffectivePlmRole('marcosdutradasilva9@gmail.com')).toBe('PLM_ADMIN');
    expect(resolveEffectivePlmRole('outro@empresa.com')).toBe('ENGINEER');
    expect(
      resolveEffectivePlmRole('auditor@empresa.com', [
        { email: 'auditor@empresa.com', role: 'QUALITY_AUDITOR', assignedBy: 'admin', updatedAt: '' },
      ])
    ).toBe('QUALITY_AUDITOR');

    expect(authorizePlmAction('ENGINEER', 'CREATE_ECO').allowed).toBe(true);
    expect(authorizePlmAction('ENGINEER', 'APPROVE_ECO').allowed).toBe(false);
    expect(authorizePlmAction('QUALITY_AUDITOR', 'RELEASE_REVISION').allowed).toBe(true);
    expect(authorizePlmAction('CAM_OPERATOR', 'CERTIFY_CAM_RELEASE').allowed).toBe(true);
    expect(authorizePlmAction('PLM_ADMIN', 'ASSIGN_ROLE').allowed).toBe(true);
  });

  it('configura variantes BOM e calcula deltas de massa e custo', () => {
    const res = resolveVariantConfiguration({
      partNumber: 'PMX-01',
      baseRevision: 'Rev-A',
      baseBom: [
        {
          itemNo: 1,
          componentId: 'C1',
          partNumber: 'PMX-01-1',
          name: 'Chassi',
          material: 'aluminum',
          processLabel: 'CNC',
          toleranceSpec: 'ISO 2768',
          estimatedMassKg: 2.0,
        },
      ],
      selectedOptionCodes: ['COOL-LIQUID', 'MAT-CFRP', 'UNKNOWN-OPT'],
    });
    expect(res.resolvedBomCount).toBe(3);
    expect(res.resolvedMassKg).toBeCloseTo(2.67, 2);

    const floorRes = resolveVariantConfiguration({
      partNumber: 'PMX-02',
      baseRevision: 'Rev-A',
      baseBom: [],
      selectedOptionCodes: ['MAT-CFRP'],
    });
    expect(floorRes.resolvedMassKg).toBe(0.05);
  });

  it('executa loop fechado do Gêmeo Virtual em NOMINAL, DERATE_WARNING e CRITICAL_STOP', () => {
    const nominal = evaluateVirtualTwinTick({
      sample: {
        sourceProtocol: 'MQTT',
        machineId: 'M1',
        spindleTempC: 60,
        ambientTempC: 24,
        vibrationRmsMmS: 2.0,
        motorCurrentA: 8,
        coolantFlowLpm: 8,
        loopPressureBar: 3.0,
        dutySeconds: 60,
      },
    });
    expect(nominal.healthStatus).toBe('NOMINAL');

    const warn = evaluateVirtualTwinTick({
      sample: {
        sourceProtocol: 'OPC-UA',
        machineId: 'M1',
        spindleTempC: 90,
        ambientTempC: 25,
        vibrationRmsMmS: 5.0,
        motorCurrentA: 15,
        coolantFlowLpm: 6,
        loopPressureBar: 2.8,
        dutySeconds: 120,
      },
      previousCumulativeDamage: 0.72,
    });
    expect(warn.healthStatus).toBe('DERATE_WARNING');
    expect(warn.thermalDeratePct).toBeGreaterThan(0);

    const crit = evaluateVirtualTwinTick({
      sample: {
        sourceProtocol: 'MQTT',
        machineId: 'M1',
        spindleTempC: 110,
        ambientTempC: 25,
        vibrationRmsMmS: 8.5,
        motorCurrentA: 24,
        coolantFlowLpm: 0.4,
        loopPressureBar: 0.2,
        dutySeconds: 600,
      },
      previousCumulativeDamage: 0.92,
    });
    expect(crit.healthStatus).toBe('CRITICAL_STOP');
  });

  it('gera decks CalculiX/FreeCAD/CAMotics e sonda/executa toolchain externa sem falhar sem binários', () => {
    const surf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const mesh = tessellateNurbsSurface(surf, 3, 3, 10);
    const tp = generateCamToolpath(surf, mesh, BASE_CAM);
    const decks = generateSolverDecks({
      partName: 'Rotor Audit',
      meshData: mesh,
      feaSettings: {
        loadNewtons: 1500,
        supportMode: 'edge-clamped',
        loadPattern: 'uniform-pressure',
        targetSafetyFactor: 2.0,
      },
      materialFinish: 'titanium',
      camSettings: BASE_CAM,
      toolpath: tp,
    });
    expect(decks.calculixInp).toContain('*HEADING');
    expect(decks.freecadMacroPy).toContain('PARAMETRIX_FREECAD_SCRIPT_READY');
    expect(decks.camoticsXml).toContain('<camotics>');

    const denseSurf = buildNurbsSurfaceFromParams({ ...BASE_PARAMS, uDivisions: 30, vDivisions: 30 });
    const denseMesh = tessellateNurbsSurface(denseSurf, 3, 3, 10);
    const denseDecks = generateSolverDecks({
      partName: 'Dense Deck',
      meshData: denseMesh,
      feaSettings: {
        loadNewtons: 1500,
        supportMode: 'edge-clamped',
        loadPattern: 'uniform-pressure',
        targetSafetyFactor: 2.0,
      },
      materialFinish: 'aluminum',
      camSettings: BASE_CAM,
      toolpath: tp,
    });
    const sparseDecks = generateSolverDecks({
      partName: 'Sparse Index Guard',
      meshData: {
        ...mesh,
        vertexCount: 3,
        positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]),
        indices: new Uint32Array([0, 1, 2, 0, 1, 99, 0, 99, 1, 99, 0, 1]),
      },
      feaSettings: {
        loadNewtons: 1500,
        supportMode: 'edge-clamped',
        loadPattern: 'uniform-pressure',
        targetSafetyFactor: 2.0,
      },
      materialFinish: 'aluminum',
      camSettings: BASE_CAM,
      toolpath: tp,
    });
    expect(sparseDecks.calculixInp).toContain('1, 1, 2, 3');

    const probe = probeExternalEngineeringToolchain();
    expect(probe.checkedAt.length).toBeGreaterThan(10);

    // Real missing-binary test in sanitized PATH
    const oldPath = process.env.PATH || '';
    const tmpBin = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-fakebin-'));
    const whichBin = oldPath.split(path.delimiter).map((d) => path.join(d, 'which')).find((c) => fs.existsSync(c)) ?? '/usr/bin/which';
    const sysBin = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-sysbin-'));
    fs.symlinkSync(whichBin, path.join(sysBin, 'which'));
    try {
      process.env.PATH = [tmpBin, sysBin].join(path.delimiter);
      const missingRes = executeExternalCalculixDeck(decks.calculixInp);
      expect(missingRes.status).toBe('EXTERNAL_BINARY_MISSING');
      expect(missingRes.binaryPath).toBeNull();

      // Stub 'which' returning 0 with empty stdout to cover empty resolution branch cleanly
      const whichStub = path.join(tmpBin, 'which');
      fs.writeFileSync(whichStub, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
      const emptyProbe = probeExternalEngineeringToolchain();
      expect(emptyProbe.binaries.calculixCcx.installed).toBe(false);

      const missingExec = executeExternalCalculixDeck(decks.calculixInp);

      expect(missingExec).toEqual({
        executed: false,
        status: 'EXTERNAL_BINARY_MISSING',
        binaryPath: null,
        stdout: '',
        stderr: 'Binário ccx (CalculiX) não instalado neste ambiente; deck .inp gerado pronto para Docker/worker.',
      });

      fs.rmSync(whichStub, { force: true });

      // Place a tiny POSIX stub 'ccx' exiting 0 then exiting 2 in tmpBin to test real sandbox spawn branches
      const ccxStub = path.join(tmpBin, 'ccx');
      const frdWriter = [
        '#!/bin/sh',
        'printf " -4  DISP        4    1\\n" > job.frd',
        'printf " -5  D1          1    2    1    0\\n" >> job.frd',
        'printf " -1%10d%12.5E%12.5E%12.5E\\n" 1 1.0E-03 0.0 0.0 >> job.frd',
        'printf " -1%10d%12.5E%12.5E%12.5E\\n" 2 0.0 -2.0E-03 0.0 >> job.frd',
        'printf " -3\\n" >> job.frd',
        'echo "CALCULIX_OK"',
        'exit 0',
        '',
      ].join('\n');
      fs.writeFileSync(ccxStub, frdWriter, { mode: 0o755 });
      const okProbe = probeExternalEngineeringToolchain();
      expect(okProbe.binaries.calculixCcx.installed).toBe(true);
      const okExec = executeExternalCalculixDeck(decks.calculixInp);
      expect(okExec.executed).toBe(true);
      expect(okExec.status).toBe('EXECUTED');
      expect(okExec.maxDisplacementMm).toBeCloseTo(2e-3, 6);

      // Exit 0 with an all-zero FRD is a degenerate run, not evidence
      fs.writeFileSync(
        ccxStub,
        [
          '#!/bin/sh',
          'printf " -4  DISP        4    1\\n" > job.frd',
          'printf " -1%10d%12.5E%12.5E%12.5E\\n" 1 0.0 0.0 0.0 >> job.frd',
          'printf " -3\\n" >> job.frd',
          'exit 0',
          '',
        ].join('\n'),
        { mode: 0o755 }
      );
      const zeroExec = executeExternalCalculixDeck(decks.calculixInp);
      expect(zeroExec.executed).toBe(false);
      expect(zeroExec.status).toBe('EXECUTION_FAILED');
      expect(zeroExec.maxDisplacementMm).toBe(0);
      expect(zeroExec.stderr).toContain('degenerado');

      // Exit 0 without any FRD must not be promoted to EXECUTED
      fs.writeFileSync(ccxStub, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
      const noFrdExec = executeExternalCalculixDeck(decks.calculixInp);
      expect(noFrdExec.executed).toBe(false);
      expect(noFrdExec.maxDisplacementMm).toBeNull();

      fs.writeFileSync(ccxStub, '#!/bin/sh\necho "ERR_CCX" >&2\nexit 2\n', { mode: 0o755 });
      const failExec = executeExternalCalculixDeck(decks.calculixInp);
      expect(failExec.executed).toBe(false);
      expect(failExec.status).toBe('EXECUTION_FAILED');
    } finally {
      process.env.PATH = oldPath;
      fs.rmSync(tmpBin, { recursive: true, force: true });
      fs.rmSync(sysBin, { recursive: true, force: true });
    }
  });

  it('executa novas ferramentas MCP e persiste RBAC, Gêmeo Virtual e Montagens no SQLite', () => {
    const surf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const mesh = tessellateNurbsSurface(surf, 3, 3, 10);
    const profile = resolvePartEngineeringProfile({ segmentOverride: 'industrial-cnc', preset: 'shell' });
    const feaSettings = {
      loadNewtons: 1500,
      supportMode: 'edge-clamped' as const,
      loadPattern: 'uniform-pressure' as const,
      targetSafetyFactor: 2.0,
    };
    const feaResult = evaluateStructuralFea(surf, mesh, BASE_PARAMS, 'aluminum', feaSettings, 'all', profile);
    const tp = generateCamToolpath(surf, mesh, BASE_CAM);
    const vuc = computeScoobiiiVucProof({
      surface: surf,
      meshData: mesh,
      designParams: BASE_PARAMS,
      materialFinish: 'aluminum',
      feaSettings,
      feaResult,
      partProfile: profile,
      featureOps: [],
    });

    const ctx: McpRuntimeContext = {
      designParams: BASE_PARAMS,
      surface: surf,
      meshData: mesh,
      camSettings: BASE_CAM,
      toolpath: tp,
      display: {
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
      },
      feaSettings,
      feaResult,
      feaComparison: null,
      activeSegment: 'industrial-cnc',
      partProfile: profile,
      components: [],
      featureOps: [],
      scoobiiiProof: vuc,
      sessionSeconds: 10,
      deliverables: [],
      onUpdateDesignParams: () => {},
      onUpdateDisplay: () => {},
      onUpdateCamSettings: () => {},
      onSetSegment: () => {},
      onUpdatePartProfile: () => {},
      onAddFeatureOp: (op) => ({ ...op, id: 'f1', createdAt: new Date().toISOString() }),
      onRunFea: () => feaResult,
      onGenerateOptimizedGeometry: () => {
        throw new Error('unused');
      },
      onExportFormat: () => '',
      onRegisterAndRunPlugin: () => {},
    };

    const r1 = executeMcpToolCall('standards_evaluate_hardware', {}, ctx);
    expect(r1.status).toBe('ok');
    const r1Custom = executeMcpToolCall(
      'standards_evaluate_hardware',
      { fitCode: 'H7/p6', fastenerDesignation: 'M12', profileDesignation: 'W250x32.7' },
      ctx
    );
    expect(r1Custom.status).toBe('ok');

    const r2 = executeMcpToolCall('assembly_solve_interference', { clearanceGapMm: 6 }, ctx);
    expect(r2.status).toBe('ok');
    const r2Def = executeMcpToolCall('assembly_solve_interference', {}, ctx);
    expect(r2Def.status).toBe('ok');

    const r3 = executeMcpToolCall('twin_evaluate_telemetry', { spindleTempC: 72 }, ctx);
    expect(r3.status).toBe('ok');
    const r3Def = executeMcpToolCall('twin_evaluate_telemetry', {}, ctx);
    expect(r3Def.status).toBe('ok');

    const r4 = executeMcpToolCall('cae_generate_solver_decks', {}, ctx);
    expect(r4.status).toBe('ok');

    // SQLite store persistence for new tables
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-sqlite-ind-'));
    const store = new ParametrixSqliteStore(path.join(tmpDir, 'test.sqlite'));
    try {
      store.savePlmRoleAssignment({
        email: 'auditor@empresa.com',
        role: 'QUALITY_AUDITOR',
        assignedBy: 'marcosdutradasilva9@gmail.com',
      });
      store.savePlmRoleAssignment({
        email: 'auditor@empresa.com',
        role: 'PLM_ADMIN',
        assignedBy: 'marcosdutradasilva9@gmail.com',
      });
      expect(store.listPlmRoleAssignments()[0].role).toBe('PLM_ADMIN');

      expect(store.getLatestVirtualTwinDamage('CNC-NONE')).toBe(0);
      const tick = evaluateVirtualTwinTick({
        sample: {
          sourceProtocol: 'MQTT',
          machineId: 'CNC-1',
          spindleTempC: 65,
          ambientTempC: 24,
          vibrationRmsMmS: 2.1,
          motorCurrentA: 9.0,
          coolantFlowLpm: 8,
          loopPressureBar: 3.1,
          dutySeconds: 60,
        },
      });
      store.saveVirtualTwinTick(tick);
      expect(store.getLatestVirtualTwinDamage('CNC-1')).toBeGreaterThan(0);
      expect(store.listVirtualTwinTicks('CNC-1', 5)).toHaveLength(1);
      expect(store.listVirtualTwinTicks(undefined, 5)).toHaveLength(1);

      const assy = solveAssemblyAndInterference([], []);
      store.saveAssemblyAnalysis(assy);
      expect(store.listAssemblyAnalyses(5)).toHaveLength(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Prova CAE real: carga conectada e leitura do FRD do CalculiX', () => {
  const feaSettings = {
    loadNewtons: 1500,
    supportMode: 'edge-clamped' as const,
    loadPattern: 'uniform-pressure' as const,
    targetSafetyFactor: 2.0,
  };

  it('ancora o nó de carga em um nó pertencente a elemento e apoia a borda de menor X', () => {
    const surf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const mesh = tessellateNurbsSurface(surf, 3, 3, 10);
    const decks = generateSolverDecks({
      partName: 'Load Path Audit',
      meshData: mesh,
      feaSettings,
      materialFinish: 'titanium',
      camSettings: BASE_CAM,
      toolpath: generateCamToolpath(surf, mesh, BASE_CAM),
    });
    const lines = decks.calculixInp.split('\n');
    const elementNodes = new Set<number>();
    let inElements = false;
    for (const line of lines) {
      if (line.startsWith('*ELEMENT')) {
        inElements = true;
        continue;
      }
      if (line.startsWith('*')) {
        inElements = false;
      }
      if (inElements) {
        for (const id of line.split(',').slice(1)) {
          elementNodes.add(Number.parseInt(id, 10));
        }
      }
    }
    const loadNode = Number.parseInt(lines[lines.indexOf('*CLOAD') + 1].split(',')[0], 10);
    expect(elementNodes.has(loadNode)).toBe(true);

    const boundaryLines: string[] = [];
    for (const line of lines.slice(lines.indexOf('*BOUNDARY') + 1)) {
      if (line.startsWith('*')) {
        break;
      }
      boundaryLines.push(line);
    }
    expect(boundaryLines.length).toBeGreaterThan(1);
    for (const line of boundaryLines) {
      expect(elementNodes.has(Number.parseInt(line.split(',')[0], 10))).toBe(true);
    }
  });

  it('mantém apoio padrão quando nenhum elemento é exportável', () => {
    const surf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const mesh = tessellateNurbsSurface(surf, 3, 3, 10);
    const decks = generateSolverDecks({
      partName: 'Empty Element Set',
      meshData: {
        ...mesh,
        vertexCount: 3,
        positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]),
        indices: new Uint32Array([0, 99, 98, 97, 96, 95]),
      },
      feaSettings,
      materialFinish: 'aluminum',
      camSettings: BASE_CAM,
      toolpath: generateCamToolpath(surf, mesh, BASE_CAM),
    });
    expect(decks.calculixInp).toContain('*BOUNDARY\n1, 1, 6');
  });

  it('lê o deslocamento máximo do FRD e devolve null quando não há bloco DISP', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-frd-'));
    try {
      expect(readFrdMaxDisplacement(path.join(tmpDir, 'missing.frd'))).toBeNull();

      const noBlock = path.join(tmpDir, 'noblock.frd');
      fs.writeFileSync(noBlock, ' -4  STRESS      6    1\n -3\n', 'utf8');
      expect(readFrdMaxDisplacement(noBlock)).toBeNull();

      const withBlock = path.join(tmpDir, 'disp.frd');
      fs.writeFileSync(
        withBlock,
        [
          ' -4  DISP        4    1',
          ' -5  D1          1    2    1    0',
          ' -1         1 1.00000E-03 0.00000E+00 0.00000E+00',
          ' -1         2 0.00000E+00-2.00000E-03 0.00000E+00',
          ' -1         3 0.00000E+00 0.00000E+00 0.00000E+00',
          '',
        ].join('\n'),
        'utf8'
      );
      expect(readFrdMaxDisplacement(withBlock)).toBeCloseTo(2e-3, 6);

      const malformed = path.join(tmpDir, 'malformed.frd');
      fs.writeFileSync(
        malformed,
        [' -4  DISP        4    1', ' -1         1 xxxxxxxxxxxx 0.00000E+00 0.00000E+00', ' -3'].join('\n'),
        'utf8'
      );
      expect(readFrdMaxDisplacement(malformed)).toBe(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('marca integridade do deck e recusa evidência de deck truncado', () => {
    const surf = buildNurbsSurfaceFromParams(BASE_PARAMS);
    const mesh = tessellateNurbsSurface(surf, 3, 3, 10);
    const decks = generateSolverDecks({
      partName: 'Integrity Audit',
      meshData: mesh,
      feaSettings,
      materialFinish: 'aluminum',
      camSettings: BASE_CAM,
      toolpath: generateCamToolpath(surf, mesh, BASE_CAM),
    });
    expect(decks.calculixInp).toContain('PARAMETRIX_DECK_INTEGRITY=FULL');

    const truncatedDecks = generateSolverDecks({
      partName: 'Integrity Truncated',
      meshData: { ...mesh, vertexCount: 90000 },
      feaSettings,
      materialFinish: 'aluminum',
      camSettings: BASE_CAM,
      toolpath: generateCamToolpath(surf, mesh, BASE_CAM),
    });
    expect(truncatedDecks.calculixInp).toContain('PARAMETRIX_DECK_INTEGRITY=TRUNCATED');

    const oldPath = process.env.PATH || '';
    const tmpBin = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-trunc-bin-'));
    const whichBin = oldPath.split(path.delimiter).map((d) => path.join(d, 'which')).find((c) => fs.existsSync(c)) ?? '/usr/bin/which';
    const sysBin = fs.mkdtempSync(path.join(os.tmpdir(), 'pmx-trunc-sys-'));
    fs.symlinkSync(whichBin, path.join(sysBin, 'which'));
    try {
      fs.writeFileSync(
        path.join(tmpBin, 'ccx'),
        [
          '#!/bin/sh',
          'printf " -4  DISP        4    1\\n" > job.frd',
          'printf " -1%10d%12.5E%12.5E%12.5E\\n" 1 1.0E-03 0.0 0.0 >> job.frd',
          'printf " -3\\n" >> job.frd',
          'exit 0',
          '',
        ].join('\n'),
        { mode: 0o755 }
      );
      process.env.PATH = [tmpBin, sysBin].join(path.delimiter);
      const truncatedRun = executeExternalCalculixDeck(truncatedDecks.calculixInp);
      expect(truncatedRun.executed).toBe(false);
      expect(truncatedRun.status).toBe('EXECUTION_FAILED');
      expect(truncatedRun.stderr).toContain('Deck truncado');
      expect(truncatedRun.maxDisplacementMm).toBeCloseTo(1e-3, 6);
    } finally {
      process.env.PATH = oldPath;
      fs.rmSync(tmpBin, { recursive: true, force: true });
      fs.rmSync(sysBin, { recursive: true, force: true });
    }
  });
});
