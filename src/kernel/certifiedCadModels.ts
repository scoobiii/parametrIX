import type { ApplicationSegment, ImportedCadModel } from '../types/cad';
import { parseSTEPAsync } from './cadFormats';

export interface CertifiedCadModelSpec {
  id: string;
  filename: string;
  publicPath: string;
  title: string;
  origin: string;
  license: string;
  segment: ApplicationSegment;
  standards: readonly string[];
  byteSize: number;
  sha256: string;
  solidsCount: number;
  triangleCount: number;
  bboxMm: [number, number, number];
  signedVolumeCm3: number;
}

export const CERTIFIED_CAD_MODELS: readonly CertifiedCadModelSpec[] = [
  {
    id: 'cax-as1-oc-214',
    filename: 'as1-oc-214.stp',
    publicPath: '/samples/certified-cad/as1-oc-214.stp',
    title: 'CAx-IF AS1 Assembly (Bracket + Rod + Nut)',
    origin: 'CAx-IF Recommended Practices (AP214)',
    license: 'CAx-IF Open Test Case',
    segment: 'industrial-cnc',
    standards: ['ISO 10303-21 AP214', 'ASME Y14.5', 'ISO 2768-fH'],
    byteSize: 433606,
    sha256: 'BC7964773FA00C1DDEDC80B58930AE531F91CFC5F1F42D693F903B4DC88C21CA',
    solidsCount: 18,
    triangleCount: 5972,
    bboxMm: [200.0, 84.0, 150.0],
    signedVolumeCm3: 764.456,
  },
  {
    id: 'cax-dm1-oc-214',
    filename: 'dm1-oc-214.stp',
    publicPath: '/samples/certified-cad/dm1-oc-214.stp',
    title: 'CAx-IF DM1 Nut-Bolt + L-Bracket Assembly',
    origin: 'CAx-IF Recommended Practices (AP214)',
    license: 'CAx-IF Open Test Case',
    segment: 'industrial-cnc',
    standards: ['ISO 10303-21 AP214', 'ISO 965-1', 'ISO 2768-mK'],
    byteSize: 221913,
    sha256: 'AE08C9BAFCF8939875AA5E09D02C7CC40E6F70C26A06ACA7B9E3135EEC24E2B5',
    solidsCount: 7,
    triangleCount: 2176,
    bboxMm: [52.5, 84.0, 100.0],
    signedVolumeCm3: 108.431,
  },
  {
    id: 'cax-io1-cm-214',
    filename: 'io1-cm-214.stp',
    publicPath: '/samples/certified-cad/io1-cm-214.stp',
    title: 'CAx-IF IO1 B-Rep Benchmark Solid',
    origin: 'CAx-IF Recommended Practices (AP214)',
    license: 'CAx-IF Open Test Case',
    segment: 'aeroespacial',
    standards: ['ISO 10303-21 AP214', 'AS9100 Rev D'],
    byteSize: 41720,
    sha256: 'EB234E26BCA411A6DA39C311E74D5A47B5E7A1248AE589A3A86CD2DEE1F91F9B',
    solidsCount: 1,
    triangleCount: 2476,
    bboxMm: [31.0, 88.0, 88.0],
    signedVolumeCm3: 78.065,
  },
  {
    id: 'occt-screw-step',
    filename: 'screw.step',
    publicPath: '/samples/certified-cad/screw.step',
    title: 'OpenCASCADE Official Helical Screw B-Rep',
    origin: 'OpenCASCADE Technology Official Samples',
    license: 'LGPL-2.1 (OpenCASCADE Sample)',
    segment: 'industrial-cnc',
    standards: ['ISO 10303-21 STEP', 'ISO 68-1', 'ISO 2768-f'],
    byteSize: 88552,
    sha256: '4B3649A4F5C4F05C7A06A402A91FE2FD7E3CBA1615520FBD8C62A62610AD3E69',
    solidsCount: 1,
    triangleCount: 804,
    bboxMm: [19.84, 42.3, 19.95],
    signedVolumeCm3: 3.758,
  },
];

/**
 * Computes exact signed closed-mesh volume in cm³ using the divergence theorem
 * anchored at the first vertex to maximize floating-point precision.
 */
export function computeClosedMeshSignedVolumeCm3(positions: Float32Array): number {
  if (positions.length < 9) return 0;
  const ox = positions[0];
  const oy = positions[1];
  const oz = positions[2];
  let signedMm3 = 0;
  for (let t = 0; t + 8 < positions.length; t += 9) {
    const ax = positions[t] - ox;
    const ay = positions[t + 1] - oy;
    const az = positions[t + 2] - oz;
    const bx = positions[t + 3] - ox;
    const by = positions[t + 4] - oy;
    const bz = positions[t + 5] - oz;
    const cx = positions[t + 6] - ox;
    const cy = positions[t + 7] - oy;
    const cz = positions[t + 8] - oz;
    const crossX = by * cz - bz * cy;
    const crossY = bz * cx - bx * cz;
    const crossZ = bx * cy - by * cx;
    signedMm3 += (ax * crossX + ay * crossY + az * crossZ) / 6;
  }
  return Math.abs(signedMm3) / 1000;
}

export function computeImportedModelRealVolumeCm3(model: ImportedCadModel): number {
  let volCm3 = 0;
  if (model.components && model.components.length > 0) {
    for (const comp of model.components) {
      if (comp.positions && comp.positions.length >= 9) {
        volCm3 += computeClosedMeshSignedVolumeCm3(comp.positions);
      }
    }
  }
  if (volCm3 <= 0.001 && model.positions.length >= 9) {
    volCm3 = computeClosedMeshSignedVolumeCm3(model.positions);
  }
  return Number(volCm3.toFixed(3));
}

export function findCertifiedCadModel(idOrFilename: string): CertifiedCadModelSpec | undefined {
  const clean = idOrFilename.trim().toLowerCase();
  return CERTIFIED_CAD_MODELS.find(
    (m) => m.id.toLowerCase() === clean || m.filename.toLowerCase() === clean
  );
}

export async function loadCertifiedCadModel(
  idOrFilename: string,
  fetcher: typeof fetch = fetch
): Promise<{ spec: CertifiedCadModelSpec; model: ImportedCadModel }> {
  const spec = findCertifiedCadModel(idOrFilename);
  if (!spec) {
    throw new Error(`Modelo STEP certificado não encontrado: ${idOrFilename}`);
  }
  const resp = await fetcher(spec.publicPath);
  if (!resp.ok) {
    throw new Error(`Falha ao carregar ${spec.filename} (${resp.status})`);
  }
  const buf = await resp.arrayBuffer();
  const model = await parseSTEPAsync(buf, spec.filename, 'STEP');
  return { spec, model };
}
