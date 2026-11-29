export type MeshIntegrityStatus = 'empty' | 'invalid' | 'open-surface' | 'closed-manifold';

export interface MeshIntegrityReport {
  status: MeshIntegrityStatus;
  inputTriangleCount: number;
  validTriangleCount: number;
  nonFiniteVertexCount: number;
  incompleteCoordinateCount: number;
  degenerateTriangleCount: number;
  duplicateTriangleCount: number;
  boundaryEdgeCount: number;
  nonManifoldEdgeCount: number;
  inconsistentWindingEdgeCount: number;
  connectedComponentCount: number;
  absoluteSignedVolumeCm3: number;
  isWatertight: boolean;
  isClosedManifold: boolean;
  note: string;
}

interface EdgeUse {
  count: number;
  orientationSum: number;
  firstTriangle: number;
}

interface TriangleRecord {
  points: [[number, number, number], [number, number, number], [number, number, number]];
}

const DEFAULT_WELD_TOLERANCE_MM = 1e-5;
const DEFAULT_DEGENERATE_AREA_MM2 = 1e-12;
const MIN_SOLID_VOLUME_CM3 = 1e-12;

/**
 * Audits a triangle-soup mesh. Vertices are welded only for topology counting;
 * the input geometry is never modified. This is a mesh-integrity check, not a
 * B-Rep, design-intent, tolerance, material, or manufacturing certification.
 */
export function analyzeTriangleMeshIntegrity(
  positions: ArrayLike<number>,
  weldToleranceMm = DEFAULT_WELD_TOLERANCE_MM,
  degenerateAreaMm2 = DEFAULT_DEGENERATE_AREA_MM2
): MeshIntegrityReport {
  const coordinateCount = positions.length;
  const inputTriangleCount = Math.floor(coordinateCount / 9);
  const incompleteCoordinateCount = coordinateCount % 9;
  if (coordinateCount === 0) {
    return createEmptyReport(inputTriangleCount, incompleteCoordinateCount);
  }
  if (!Number.isFinite(weldToleranceMm) || weldToleranceMm <= 0 ||
      !Number.isFinite(degenerateAreaMm2) || degenerateAreaMm2 < 0) {
    throw new RangeError('Tolerâncias de auditoria devem ser finitas; weldToleranceMm > 0 e degenerateAreaMm2 >= 0.');
  }

  const edges = new Map<string, EdgeUse>();
  const seenFaces = new Set<string>();
  const triangles: TriangleRecord[] = [];
  const triangleParent: number[] = [];
  const triangleRank: number[] = [];
  let nonFiniteVertexCount = 0;
  let degenerateTriangleCount = 0;
  let duplicateTriangleCount = 0;

  const vertexKey = (point: [number, number, number]): string =>
    point.map((value) => String(Math.round(value / weldToleranceMm))).join(',');
  const find = (id: number): number => {
    let root = id;
    while (triangleParent[root] !== root) root = triangleParent[root];
    let current = id;
    while (triangleParent[current] !== current) {
      const next = triangleParent[current];
      triangleParent[current] = root;
      current = next;
    }
    return root;
  };
  const union = (a: number, b: number): void => {
    let ra = find(a);
    let rb = find(b);
    if (ra === rb) return;
    if (triangleRank[ra] < triangleRank[rb]) [ra, rb] = [rb, ra];
    triangleParent[rb] = ra;
    if (triangleRank[ra] === triangleRank[rb]) triangleRank[ra] += 1;
  };
  const addEdge = (a: string, b: string, triangle: number): void => {
    const ascending = a < b;
    const key = ascending ? `${a}|${b}` : `${b}|${a}`;
    const orientation = ascending ? 1 : -1;
    const existing = edges.get(key);
    if (existing) {
      existing.count += 1;
      existing.orientationSum += orientation;
      union(triangle, existing.firstTriangle);
    } else {
      edges.set(key, { count: 1, orientationSum: orientation, firstTriangle: triangle });
    }
  };

  let reference: [number, number, number] | null = null;
  for (let offset = 0; offset + 8 < coordinateCount; offset += 9) {
    const a: [number, number, number] = [Number(positions[offset]), Number(positions[offset + 1]), Number(positions[offset + 2])];
    const b: [number, number, number] = [Number(positions[offset + 3]), Number(positions[offset + 4]), Number(positions[offset + 5])];
    const c: [number, number, number] = [Number(positions[offset + 6]), Number(positions[offset + 7]), Number(positions[offset + 8])];
    const finiteFlags = [a, b, c].map((point) => point.every(Number.isFinite));
    if (!finiteFlags.every(Boolean)) {
      nonFiniteVertexCount += finiteFlags.filter((isFinite) => !isFinite).length;
      continue;
    }
    if (!reference) reference = a;

    const ab: [number, number, number] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac: [number, number, number] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cross: [number, number, number] = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ];
    if (Math.hypot(...cross) * 0.5 <= degenerateAreaMm2) {
      degenerateTriangleCount += 1;
      continue;
    }

    const keys = [vertexKey(a), vertexKey(b), vertexKey(c)];
    if (new Set(keys).size !== 3) {
      degenerateTriangleCount += 1;
      continue;
    }
    const faceKey = [...keys].sort().join('|');
    if (seenFaces.has(faceKey)) duplicateTriangleCount += 1;
    seenFaces.add(faceKey);

    const triangleId = triangles.length;
    triangleParent.push(triangleId);
    triangleRank.push(0);
    triangles.push({ points: [a, b, c] });
    addEdge(keys[0], keys[1], triangleId);
    addEdge(keys[1], keys[2], triangleId);
    addEdge(keys[2], keys[0], triangleId);
  }

  let boundaryEdgeCount = 0;
  let nonManifoldEdgeCount = 0;
  let inconsistentWindingEdgeCount = 0;
  for (const edge of edges.values()) {
    if (edge.count === 1) boundaryEdgeCount += 1;
    else if (edge.count > 2) nonManifoldEdgeCount += 1;
    else if (edge.orientationSum !== 0) inconsistentWindingEdgeCount += 1;
  }

  const componentVolumes = new Map<number, number>();
  if (reference) {
    for (let i = 0; i < triangles.length; i++) {
      const [a, b, c] = triangles[i].points;
      const ax = a[0] - reference[0];
      const ay = a[1] - reference[1];
      const az = a[2] - reference[2];
      const bx = b[0] - reference[0];
      const by = b[1] - reference[1];
      const bz = b[2] - reference[2];
      const cx = c[0] - reference[0];
      const cy = c[1] - reference[1];
      const cz = c[2] - reference[2];
      const signedMm3 = (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
      const root = find(i);
      componentVolumes.set(root, (componentVolumes.get(root) ?? 0) + signedMm3);
    }
  }
  const connectedComponentCount = new Set(triangles.map((_, index) => find(index))).size;
  const absoluteSignedVolumeCm3 = [...componentVolumes.values()].reduce((sum, volume) => sum + Math.abs(volume), 0) / 1000;
  const validTriangleCount = triangles.length;
  const isWatertight = validTriangleCount > 0 && boundaryEdgeCount === 0 && nonManifoldEdgeCount === 0;
  const isClosedManifold = isWatertight && nonFiniteVertexCount === 0 && incompleteCoordinateCount === 0 &&
    degenerateTriangleCount === 0 && duplicateTriangleCount === 0 && inconsistentWindingEdgeCount === 0 &&
    absoluteSignedVolumeCm3 > MIN_SOLID_VOLUME_CM3;
  const hasClosedTopology = validTriangleCount > 0 && boundaryEdgeCount === 0 && nonManifoldEdgeCount === 0;
  const invalid = nonFiniteVertexCount > 0 || incompleteCoordinateCount > 0 || degenerateTriangleCount > 0 ||
    duplicateTriangleCount > 0 || nonManifoldEdgeCount > 0 || inconsistentWindingEdgeCount > 0 ||
    (hasClosedTopology && absoluteSignedVolumeCm3 <= MIN_SOLID_VOLUME_CM3);
  const status: MeshIntegrityStatus = validTriangleCount === 0
    ? (coordinateCount < 9 && incompleteCoordinateCount === 0 ? 'empty' : 'invalid')
    : invalid
      ? 'invalid'
      : boundaryEdgeCount > 0
        ? 'open-surface'
        : isClosedManifold
          ? 'closed-manifold'
          : 'invalid';

  return {
    status,
    inputTriangleCount,
    validTriangleCount,
    nonFiniteVertexCount,
    incompleteCoordinateCount,
    degenerateTriangleCount,
    duplicateTriangleCount,
    boundaryEdgeCount,
    nonManifoldEdgeCount,
    inconsistentWindingEdgeCount,
    connectedComponentCount,
    absoluteSignedVolumeCm3: Number(absoluteSignedVolumeCm3.toFixed(9)),
    isWatertight,
    isClosedManifold,
    note: status === 'closed-manifold'
      ? 'Malha fechada orientada e manifold; isso não certifica B-Rep, intenção de projeto, tolerâncias, material ou fabricação.'
      : status === 'open-surface'
        ? 'Superfície aberta: válida como casca/visualização, não comprovada como sólido fechado.'
        : status === 'empty'
          ? 'Malha vazia; não há evidência geométrica para CAD/CAE/CAM.'
          : 'Malha inválida ou inconsistente; revisar coordenadas, triângulos, duplicatas, orientação e topologia.',
  };
}

function createEmptyReport(inputTriangleCount: number, incompleteCoordinateCount: number): MeshIntegrityReport {
  const status: MeshIntegrityStatus = incompleteCoordinateCount === 0 ? 'empty' : 'invalid';
  return {
    status,
    inputTriangleCount,
    validTriangleCount: 0,
    nonFiniteVertexCount: 0,
    incompleteCoordinateCount,
    degenerateTriangleCount: 0,
    duplicateTriangleCount: 0,
    boundaryEdgeCount: 0,
    nonManifoldEdgeCount: 0,
    inconsistentWindingEdgeCount: 0,
    connectedComponentCount: 0,
    absoluteSignedVolumeCm3: 0,
    isWatertight: false,
    isClosedManifold: false,
    note: status === 'empty'
      ? 'Malha vazia; não há evidência geométrica para CAD/CAE/CAM.'
      : 'A entrada não contém ao menos um triângulo completo.',
  };
}
