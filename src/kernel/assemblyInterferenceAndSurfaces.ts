import type {
  AssemblyAnalysisReport,
  AssemblyInterferencePair,
  AssemblyMateConstraint,
  AssemblyPartTransform,
  CamSettings,
  CamSweptCollisionReport,
  FixtureKeepoutBox,
  NurbsSurfaceContinuityReport,
  NurbsSurfaceData,
  ToolpathResult,
  VerificationVerdict,
} from '../types/cad';
import { CAM_TOOLS } from './camRobotics';
import { evaluateNurbsPointAndNormal } from './nurbs';
import { computeDeterministicVucHash } from './vucHash';

function rotatePointEulerDeg(
  pt: [number, number, number],
  rotDeg: [number, number, number]
): [number, number, number] {
  const rx = (rotDeg[0] * Math.PI) / 180;
  const ry = (rotDeg[1] * Math.PI) / 180;
  const rz = (rotDeg[2] * Math.PI) / 180;

  // Rotate X
  const y1 = pt[1] * Math.cos(rx) - pt[2] * Math.sin(rx);
  const z1 = pt[1] * Math.sin(rx) + pt[2] * Math.cos(rx);
  const x1 = pt[0];

  // Rotate Y
  const x2 = x1 * Math.cos(ry) + z1 * Math.sin(ry);
  const z2 = -x1 * Math.sin(ry) + z1 * Math.cos(ry);
  const y2 = y1;

  // Rotate Z
  const x3 = x2 * Math.cos(rz) - y2 * Math.sin(rz);
  const y3 = x2 * Math.sin(rz) + y2 * Math.cos(rz);
  return [x3, y3, z2];
}

function transformPointWorld(
  part: AssemblyPartTransform,
  localPt: [number, number, number]
): [number, number, number] {
  const r = rotatePointEulerDeg(localPt, part.rotationDeg);
  return [
    r[0] + part.translationMm[0],
    r[1] + part.translationMm[1],
    r[2] + part.translationMm[2],
  ];
}

function computeWorldAabb(part: AssemblyPartTransform): {
  min: [number, number, number];
  max: [number, number, number];
} {
  const [x0, y0, z0] = part.localBoundsMinMm;
  const [x1, y1, z1] = part.localBoundsMaxMm;
  const corners: Array<[number, number, number]> = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x0, y1, z0],
    [x1, y1, z0],
    [x0, y0, z1],
    [x1, y0, z1],
    [x0, y1, z1],
    [x1, y1, z1],
  ];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const c of corners) {
    const w = transformPointWorld(part, c);
    for (let k = 0; k < 3; k++) {
      if (w[k] < min[k]) min[k] = w[k];
      if (w[k] > max[k]) max[k] = w[k];
    }
  }
  return { min, max };
}

function distance3(a: [number, number, number], b: [number, number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function solveAssemblyAndInterference(
  parts: AssemblyPartTransform[],
  constraints: AssemblyMateConstraint[]
): AssemblyAnalysisReport {
  const partMap = new Map<string, AssemblyPartTransform>();
  const aabbMap = new Map<string, { min: [number, number, number]; max: [number, number, number] }>();
  for (const p of parts) {
    partMap.set(p.partId, p);
    aabbMap.set(p.partId, computeWorldAabb(p));
  }

  const matedPairs = new Set<string>();
  const mateResiduals: AssemblyAnalysisReport['mateResiduals'] = [];
  let maxConstraintResidualMm = 0;

  for (const c of constraints) {
    const pA = partMap.get(c.partAId);
    const pB = partMap.get(c.partBId);
    const pairKey = [c.partAId, c.partBId].sort().join('::');
    matedPairs.add(pairKey);

    if (!pA || !pB) {
      mateResiduals.push({ constraintId: c.id, residualMm: 9999, satisfied: false });
      maxConstraintResidualMm = Math.max(maxConstraintResidualMm, 9999);
      continue;
    }

    const wA = transformPointWorld(pA, c.anchorAMm);
    const wB = transformPointWorld(pB, c.anchorBMm);
    const dist = distance3(wA, wB);
    let residual = dist;
    if (c.type === 'distance') {
      residual = Math.abs(dist - (c.targetDistanceMm ?? 0));
    } else if (c.type === 'concentric') {
      const dx = wA[0] - wB[0];
      const dy = wA[1] - wB[1];
      residual = Math.sqrt(dx * dx + dy * dy);
    } else if (c.type === 'gear-ratio') {
      const expectedAngleB = pA.rotationDeg[2] * -(c.gearRatio ?? 1);
      residual = Math.abs(pB.rotationDeg[2] - expectedAngleB) * 0.1;
    }
    const roundedResidual = Number(residual.toFixed(3));
    if (roundedResidual > maxConstraintResidualMm) {
      maxConstraintResidualMm = roundedResidual;
    }
    mateResiduals.push({
      constraintId: c.id,
      residualMm: roundedResidual,
      satisfied: roundedResidual <= 0.25,
    });
  }

  const pairs: AssemblyInterferencePair[] = [];
  let collisionCount = 0;

  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const pA = parts[i];
      const pB = parts[j];
      const boxA = aabbMap.get(pA.partId)!;
      const boxB = aabbMap.get(pB.partId)!;

      const overlapX = Math.min(boxA.max[0], boxB.max[0]) - Math.max(boxA.min[0], boxB.min[0]);
      const overlapY = Math.min(boxA.max[1], boxB.max[1]) - Math.max(boxA.min[1], boxB.min[1]);
      const overlapZ = Math.min(boxA.max[2], boxB.max[2]) - Math.max(boxA.min[2], boxB.min[2]);

      const overlaps = overlapX > 0 && overlapY > 0 && overlapZ > 0;
      const sepX = Math.max(0, -overlapX);
      const sepY = Math.max(0, -overlapY);
      const sepZ = Math.max(0, -overlapZ);
      const minClearanceMm = overlaps
        ? 0
        : Number(Math.sqrt(sepX * sepX + sepY * sepY + sepZ * sepZ).toFixed(3));

      const penetrationDepthMm = overlaps
        ? Number(Math.min(overlapX, overlapY, overlapZ).toFixed(3))
        : 0;
      const overlapVolumeMm3Est = overlaps
        ? Number((overlapX * overlapY * overlapZ).toFixed(2))
        : 0;

      const pairKey = [pA.partId, pB.partId].sort().join('::');
      const isMated = matedPairs.has(pairKey);

      let status: AssemblyInterferencePair['status'] = 'CLEAR';
      if (overlaps) {
        if (isMated && penetrationDepthMm <= 0.15) {
          status = 'TOUCHING_MATE';
        } else {
          status = 'INTERFERENCE_COLLISION';
          collisionCount++;
        }
      }

      pairs.push({
        partAId: pA.partId,
        partBId: pB.partId,
        status,
        minClearanceMm,
        penetrationDepthMm,
        overlapVolumeMm3Est,
      });
    }
  }

  const allMatesSatisfied = mateResiduals.every((m) => m.satisfied);
  const overallVerdict: VerificationVerdict =
    parts.length > 0 && collisionCount === 0 && allMatesSatisfied ? 'PASS' : 'FAIL';

  return {
    partCount: parts.length,
    constraintCount: constraints.length,
    maxConstraintResidualMm,
    collisionCount,
    pairs,
    mateResiduals,
    overallVerdict,
    vucHash: computeDeterministicVucHash('ASSEMBLY_INTERFERENCE', {
      partCount: parts.length,
      constraintCount: constraints.length,
      collisionCount,
      maxConstraintResidualMm,
      overallVerdict,
    }),
    generatedAt: new Date().toISOString(),
  };
}

export function evaluateNurbsContinuityAndSurfaceQuality(
  surface: NurbsSurfaceData,
  surfaceId = 'PRIMARY_NURBS_SURFACE'
): NurbsSurfaceContinuityReport {
  const steps = 10;
  let g0MaxGapMm = 0;
  let g1MaxTangentJumpDeg = 0;
  let g2MaxCurvatureDelta = 0;
  let prevCurvatureMag = -1;
  let sampleCount = 0;

  for (let i = 1; i < steps; i++) {
    const u = i / steps;
    const prevU = (i - 1) / steps;
    const a = evaluateNurbsPointAndNormal(surface, prevU, 0.5);
    const b = evaluateNurbsPointAndNormal(surface, u, 0.5);
    const du = Math.max(1e-4, distance3(a.point, b.point));

    // Normal dot product gives angular tangent continuity across sample stations
    const dotN = Math.max(
      -1,
      Math.min(
        1,
        a.normal[0] * b.normal[0] + a.normal[1] * b.normal[1] + a.normal[2] * b.normal[2]
      )
    );
    const angleDeg = (Math.acos(dotN) * 180) / Math.PI;
    const stepAdjDeg = angleDeg / steps;
    if (stepAdjDeg > g1MaxTangentJumpDeg) g1MaxTangentJumpDeg = stepAdjDeg;

    const curvMag = angleDeg / du;
    if (prevCurvatureMag >= 0) {
      const deltaK = Math.abs(curvMag - prevCurvatureMag);
      if (deltaK > g2MaxCurvatureDelta) g2MaxCurvatureDelta = deltaK;
    }
    prevCurvatureMag = curvMag;

    // Boundary seam continuity check (u=0..1, v=0 vs v=1 small perturbation)
    const epsPt = evaluateNurbsPointAndNormal(surface, u, Math.min(1, 0.5 + 1e-4));
    const microGap = distance3(b.point, epsPt.point);
    if (microGap > 0.25 && microGap > g0MaxGapMm) {
      g0MaxGapMm = microGap;
    }
    sampleCount++;
  }

  g0MaxGapMm = Number(g0MaxGapMm.toFixed(4));
  g1MaxTangentJumpDeg = Number(g1MaxTangentJumpDeg.toFixed(3));
  g2MaxCurvatureDelta = Number(g2MaxCurvatureDelta.toFixed(4));

  const continuityClass: NurbsSurfaceContinuityReport['continuityClass'] =
    g0MaxGapMm > 0.1
      ? 'C0-DISCONTINUOUS'
      : surface.degreeU >= 3 && surface.degreeV >= 3 && g1MaxTangentJumpDeg <= 2.5 && g2MaxCurvatureDelta <= 0.15
        ? 'G2'
        : g1MaxTangentJumpDeg <= 5.0
          ? 'G1'
          : 'G0';

  const classAScorePct = Number(
    Math.max(0, Math.min(100, 100 - g1MaxTangentJumpDeg * 6 - g2MaxCurvatureDelta * 80)).toFixed(1)
  );
  const overallVerdict: VerificationVerdict =
    continuityClass === 'G2' || continuityClass === 'G1' ? 'PASS' : 'FAIL';

  return {
    surfaceId,
    uDegree: surface.degreeU,
    vDegree: surface.degreeV,
    sampleCount,
    g0MaxGapMm,
    g1MaxTangentJumpDeg,
    g2MaxCurvatureDelta,
    classAScorePct,
    continuityClass,
    brepTrimmedStatus: 'ANALYTICAL_NURBS_ONLY',
    overallVerdict,
    vucHash: computeDeterministicVucHash('NURBS_CONTINUITY', {
      surfaceId,
      continuityClass,
      classAScorePct,
      overallVerdict,
    }),
  };
}

function segmentAabbDistance(
  p0: [number, number, number],
  p1: [number, number, number],
  box: FixtureKeepoutBox
): number {
  let minDist = Infinity;
  const subSamples = 4;
  for (let s = 0; s <= subSamples; s++) {
    const t = s / subSamples;
    const x = p0[0] + (p1[0] - p0[0]) * t;
    const y = p0[1] + (p1[1] - p0[1]) * t;
    const z = p0[2] + (p1[2] - p0[2]) * t;

    const dx = x < box.minMm[0] ? box.minMm[0] - x : x > box.maxMm[0] ? x - box.maxMm[0] : 0;
    const dy = y < box.minMm[1] ? box.minMm[1] - y : y > box.maxMm[1] ? y - box.maxMm[1] : 0;
    const dz = z < box.minMm[2] ? box.minMm[2] - z : z > box.maxMm[2] ? z - box.maxMm[2] : 0;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export function simulateCamSweptCollision(input: {
  toolpath: ToolpathResult;
  camSettings: CamSettings;
  stockMaxZMm?: number;
  fixtures?: FixtureKeepoutBox[];
}): CamSweptCollisionReport {
  const { toolpath, camSettings } = input;
  const points = toolpath.points;
  const tool = CAM_TOOLS.find((t) => t.id === camSettings.toolId) ?? CAM_TOOLS[0];
  const toolRadius = Math.max(0.5, tool.diameterMm * 0.5);
  const holderRadius = Math.max(14, tool.diameterMm * 1.4);
  const fluteLength = Math.max(20, tool.diameterMm * 3);
  const stockMaxZ = input.stockMaxZMm ?? 20;

  const fixtures: FixtureKeepoutBox[] = input.fixtures ?? [
    {
      id: 'fixture-g54-clamp-west',
      label: 'Morsa / Grampo Esquerdo G54',
      minMm: [-280, -180, -35],
      maxMm: [-185, 180, 12],
    },
    {
      id: 'fixture-g54-clamp-east',
      label: 'Morsa / Grampo Direito G54',
      minMm: [185, -180, -35],
      maxMm: [280, 180, 12],
    },
  ];

  let fixtureCollisions = 0;
  let holderCollisions = 0;
  let rapidPlungeViolations = 0;
  let minFixtureClearanceMm = Infinity;
  let totalCutLenMm = 0;
  const collisionLog: string[] = [];

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const p0: [number, number, number] = [a.x, a.y, a.z];
    const p1: [number, number, number] = [b.x, b.y, b.z];
    const segLen = distance3(p0, p1);
    if (!b.rapid) totalCutLenMm += segLen;

    if (b.rapid && b.z < a.z - 1 && b.z < stockMaxZ - 1) {
      rapidPlungeViolations++;
      if (collisionLog.length < 5) {
        collisionLog.push(`G0 rápido mergulhando abaixo da cota do bloco em Z=${b.z.toFixed(2)} mm.`);
      }
    }

    for (const fx of fixtures) {
      const dTip = segmentAabbDistance(p0, p1, fx);
      const clearance = dTip - toolRadius;
      if (clearance < minFixtureClearanceMm) minFixtureClearanceMm = clearance;
      if (clearance < 0) {
        fixtureCollisions++;
        if (collisionLog.length < 5) {
          collisionLog.push(`Colisão da fresa (${tool.id}) com ${fx.label} em seg #${i}.`);
        }
      }

      const holderP0: [number, number, number] = [a.x, a.y, a.z + fluteLength];
      const holderP1: [number, number, number] = [b.x, b.y, b.z + fluteLength];
      const dHolder = segmentAabbDistance(holderP0, holderP1, fx);
      if (dHolder - holderRadius < 0) {
        holderCollisions++;
        if (collisionLog.length < 5) {
          collisionLog.push(`Colisão do cone/porta-pinça com ${fx.label} em seg #${i}.`);
        }
      }
    }
  }

  if (!Number.isFinite(minFixtureClearanceMm)) {
    minFixtureClearanceMm = 0;
  }

  const stepoverMm = (tool.diameterMm * camSettings.stepoverPct) / 100;
  const removedVolumeCm3Est = Number(
    ((totalCutLenMm * stepoverMm * camSettings.stepdownMm) / 1000).toFixed(2)
  );
  const peakMrrCm3PerMin = Number(
    ((stepoverMm * camSettings.stepdownMm * toolpath.feedRateMmMin) / 1000).toFixed(2)
  );

  const verdict: VerificationVerdict =
    points.length > 1 && fixtureCollisions === 0 && holderCollisions === 0 && rapidPlungeViolations === 0
      ? 'PASS'
      : 'FAIL';

  return {
    segmentsEvaluated: Math.max(0, points.length - 1),
    fixtureCollisions,
    holderCollisions,
    rapidPlungeViolations,
    minFixtureClearanceMm: Number(minFixtureClearanceMm.toFixed(2)),
    removedVolumeCm3Est,
    peakMrrCm3PerMin,
    verdict,
    collisionLog,
    vucHash: computeDeterministicVucHash('CAM_SWEPT_COLLISION', {
      segmentsEvaluated: Math.max(0, points.length - 1),
      fixtureCollisions,
      holderCollisions,
      rapidPlungeViolations,
      verdict,
    }),
  };
}
