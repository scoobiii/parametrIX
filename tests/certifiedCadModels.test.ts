import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  CERTIFIED_CAD_MODELS,
  computeClosedMeshSignedVolumeCm3,
  computeImportedModelRealVolumeCm3,
  findCertifiedCadModel,
  loadCertifiedCadModel,
} from '../src/kernel/certifiedCadModels';
import { parseStepWithOcct } from '../serverCadParser';
import type { ImportedCadModel } from '../src/types/cad';

describe('certifiedCadModels kernel (CAx-IF & OpenCASCADE B-Rep)', () => {
  it('exposes 4 certified STEP models with valid SHA-256 digests and real OCCT B-Rep signed volumes', async () => {
    expect(CERTIFIED_CAD_MODELS).toHaveLength(4);
    expect(findCertifiedCadModel('cax-as1-oc-214')?.filename).toBe('as1-oc-214.stp');
    expect(findCertifiedCadModel('  SCREW.STEP ')?.id).toBe('occt-screw-step');
    expect(findCertifiedCadModel('nonexistent-model')).toBeUndefined();

    for (const spec of CERTIFIED_CAD_MODELS) {
      const abs = path.resolve(process.cwd(), 'public', spec.publicPath.replace(/^\/+/, ''));
      const buf = await fs.readFile(abs);
      const actualSha = crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
      expect(actualSha).toBe(spec.sha256);
      expect(buf.byteLength).toBe(spec.byteSize);

      const occtRes = await parseStepWithOcct(buf, spec.filename);
      expect(occtRes.meshes).toHaveLength(spec.solidsCount);
      let triCount = 0;
      let vol = 0;
      for (const m of occtRes.meshes) {
        const pos = new Float32Array(m.positions);
        triCount += Math.floor(pos.length / 9);
        vol += computeClosedMeshSignedVolumeCm3(pos);
      }
      expect(triCount).toBe(spec.triangleCount);
      expect(vol).toBeGreaterThan(0.5);
      expect(Math.abs(vol - spec.signedVolumeCm3)).toBeLessThan(Math.max(0.5, spec.signedVolumeCm3 * 0.02));
    }
  }, 30000);

  it('computes exact closed-mesh volume and loads certified models via custom fetcher + OCCT endpoint', async () => {
    expect(computeClosedMeshSignedVolumeCm3(new Float32Array([0, 0, 0]))).toBe(0);

    // Closed unit-10mm cube (1 cm³ = 1000 mm³) split into 12 triangles
    const s = 10;
    const cubePos = new Float32Array([
      0, 0, 0, s, s, 0, s, 0, 0, 0, 0, 0, 0, s, 0, s, s, 0,
      0, 0, s, s, 0, s, s, s, s, 0, 0, s, s, s, s, 0, s, s,
      0, 0, 0, s, 0, 0, s, 0, s, 0, 0, 0, s, 0, s, 0, 0, s,
      0, s, 0, s, s, s, s, s, 0, 0, s, 0, 0, s, s, s, s, s,
      0, 0, 0, 0, 0, s, 0, s, s, 0, 0, 0, 0, s, s, 0, s, 0,
      s, 0, 0, s, s, s, s, 0, s, s, 0, 0, s, s, 0, s, s, s,
    ]);
    expect(computeClosedMeshSignedVolumeCm3(cubePos)).toBeCloseTo(1.0, 4);

    // Root positions fallback (no components)
    const rootModel: ImportedCadModel = {
      id: 'root-cube',
      filename: 'cube.stp',
      format: 'STEP',
      positions: cubePos,
      normals: new Float32Array(cubePos.length),
      triangleCount: 12,
      entityCount: 1,
      layers: [],
      boundingBox: { min: [0, 0, 0], max: [10, 10, 10], size: [10, 10, 10] },
      notes: '',
    };
    expect(computeImportedModelRealVolumeCm3(rootModel)).toBeCloseTo(1.0, 3);

    // Empty model returns 0
    const emptyModel: ImportedCadModel = {
      ...rootModel,
      positions: new Float32Array(0),
      components: [
        {
          id: 'c-empty',
          name: 'Empty',
          family: 'Estrutura',
          subFamily: 'Empty',
          maskColorHex: '#fff',
          inferredMaterial: 'aluminum',
          center: [0, 0, 0],
          size: [1, 1, 1],
          triangleCount: 0,
          sourceLayer: '',
        },
      ],
    };
    expect(computeImportedModelRealVolumeCm3(emptyModel)).toBe(0);

    await expect(loadCertifiedCadModel('unknown-id')).rejects.toThrow(
      'Modelo STEP certificado não encontrado'
    );

    await expect(
      loadCertifiedCadModel('screw.step', (async () =>
        new Response('not found', { status: 404 })) as typeof fetch)
    ).rejects.toThrow('Falha ao carregar screw.step (404)');

    const screwPath = path.resolve(process.cwd(), 'public/samples/certified-cad/screw.step');
    const screwBuf = await fs.readFile(screwPath);
    const localFetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/samples/certified-cad/screw.step') {
        const ab = screwBuf.buffer.slice(screwBuf.byteOffset, screwBuf.byteOffset + screwBuf.byteLength);
        return new Response(ab, { status: 200 });
      }
      if (url === '/api/cad/parse-step' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { filename: string; base64Data: string };
        const occtRes = await parseStepWithOcct(Buffer.from(body.base64Data, 'base64'), body.filename);
        return new Response(JSON.stringify(occtRes), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('unexpected', { status: 500 });
    }) as typeof fetch;

    vi.stubGlobal('fetch', localFetcher);
    try {
      const loaded = await loadCertifiedCadModel('occt-screw-step', localFetcher);
      expect(loaded.spec.id).toBe('occt-screw-step');
      expect(loaded.model.triangleCount).toBe(loaded.spec.triangleCount);
      expect(computeImportedModelRealVolumeCm3(loaded.model)).toBeCloseTo(
        loaded.spec.signedVolumeCm3,
        1
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('sanitizes degenerate/NaN/inverted meshes, preserves STEP inner holes/circles/solids, and builds watertight image relief', async () => {
    const {
      sanitizeTriangleMesh,
      parseSTEPorIFC,
      buildCadModelFromVisionAndPixels,
    } = await import('../src/kernel/cadFormats');
    const { analyzeTriangleMeshIntegrity } = await import('../src/kernel/meshIntegrity');

    // 1. sanitizeTriangleMesh filters NaN + zero-area triangles and flips inverted normals
    const dirtyPos = new Float32Array([
      0, 0, 0, 10, 0, 0, 0, 10, 0,
      0, 0, 0, 1, 0, 0, 2, 0, 0,
      Number.NaN, 0, 0, 1, 0, 0, 0, 1, 0,
    ]);
    const invertedNorm = new Float32Array([
      0, 0, -1, 0, 0, -1, 0, 0, -1,
      0, 0, 1, 0, 0, 1, 0, 0, 1,
      0, 0, 1, 0, 0, 1, 0, 0, 1,
    ]);
    const clean = sanitizeTriangleMesh(dirtyPos, invertedNorm);
    expect(clean.positions.length).toBe(9);
    expect(clean.normals[2]).toBeGreaterThan(0.9);

    // 2. STEP parser with MANIFOLD_SOLID_BREP + concave L outer loop + inner circular FACE_BOUND hole + .F. sense
    const stepWithHole = `ISO-10303-21;
HEADER;
FILE_NAME('plate_hole.stp','2026-12-01T00:00:00',('eng'),('org'),'','','');
ENDSEC;
DATA;
#1=DIRECTION('',(0.,0.,1.));
#2=DIRECTION('',(1.,0.,0.));
#3=CARTESIAN_POINT('',(10.,10.,0.));
#4=AXIS2_PLACEMENT_3D('',#3,#1,#2);
#5=CIRCLE('',#4,3.);
#10=CARTESIAN_POINT('',(13.,10.,0.));
#20=CARTESIAN_POINT('',(0.,0.,0.));
#21=CARTESIAN_POINT('',(30.,0.,0.));
#22=CARTESIAN_POINT('',(30.,10.,0.));
#23=CARTESIAN_POINT('',(18.,10.,0.));
#24=CARTESIAN_POINT('',(18.,25.,0.));
#25=CARTESIAN_POINT('',(0.,25.,0.));
#30=VERTEX_POINT('',#20);
#31=VERTEX_POINT('',#21);
#32=VERTEX_POINT('',#22);
#33=VERTEX_POINT('',#23);
#34=VERTEX_POINT('',#24);
#35=VERTEX_POINT('',#25);
#36=VERTEX_POINT('',#10);
#40=EDGE_CURVE('',#30,#31,#100,.T.);
#41=EDGE_CURVE('',#31,#32,#100,.T.);
#42=EDGE_CURVE('',#32,#33,#100,.T.);
#43=EDGE_CURVE('',#33,#34,#100,.T.);
#44=EDGE_CURVE('',#34,#35,#100,.T.);
#45=EDGE_CURVE('',#35,#30,#100,.T.);
#46=EDGE_CURVE('',#36,#36,#5,.T.);
#50=ORIENTED_EDGE('',*,*,#40,.T.);
#51=ORIENTED_EDGE('',*,*,#41,.T.);
#52=ORIENTED_EDGE('',*,*,#42,.T.);
#53=ORIENTED_EDGE('',*,*,#43,.T.);
#54=ORIENTED_EDGE('',*,*,#44,.T.);
#55=ORIENTED_EDGE('',*,*,#45,.T.);
#56=ORIENTED_EDGE('',*,*,#46,.T.);
#60=EDGE_LOOP('',(#50,#51,#52,#53,#54,#55));
#61=EDGE_LOOP('',(#56));
#70=FACE_OUTER_BOUND('',#60,.T.);
#71=FACE_BOUND('',#61,.T.);
#80=ADVANCED_FACE('',(#70,#71),#90,.F.);
#91=CLOSED_SHELL('',(#80));
#92=MANIFOLD_SOLID_BREP('Placa_Usinada_Com_Furo',#91);
#93=ADVANCED_FACE('',(#70),#90,.T.);
#94=CLOSED_SHELL('',(#93));
#95=MANIFOLD_SOLID_BREP('Segunda_Placa',#94);
ENDSEC;
END-ISO-10303-21;`;
    const parsedStep = parseSTEPorIFC(stepWithHole, 'plate_hole.stp', 'STEP');
    expect(parsedStep.components?.length).toBe(2);
    expect(parsedStep.components?.[0].name).toBe('Placa_Usinada_Com_Furo');
    expect(parsedStep.components?.[0].triangleCount).toBeGreaterThan(10);

    // 3. Watertight smooth heightfield from image pixels (empty blueprint.components -> uses heightmap only)
    const w = 16;
    const h = 16;
    const mask = new Uint8Array(w * h);
    const depth = new Float32Array(w * h);
    for (let r = 3; r <= 12; r++) {
      for (let c = 4; c <= 11; c++) {
        const idx = r * w + c;
        mask[idx] = 1;
        depth[idx] = 0.5 + 0.4 * Math.sin((c / w) * Math.PI);
      }
    }
    const imgModel = buildCadModelFromVisionAndPixels({
      filename: 'engrenagem.png',
      blueprint: {
        partName: 'Engrenagem Limpa',
        manufacturer: 'Parametrix',
        modelCode: 'ENG-01',
        segment: 'industrial-cnc',
        primaryMaterial: 'aluminum',
        intendedUse: 'Transmissão',
        specifications: [],
        certifications: [],
        recommendedLoadN: 1000,
        minSafetyFactor: 2,
        maxDeflectionMm: 1,
        criticalInspectionNote: 'OK',
        constructionMode: 'extruded-relief',
        overallDimensionsMm: { width: 100, height: 100, depth: 20 },
        components: [],
      },
      reliefGrid: {
        cols: w,
        rows: h,
        aspectRatio: 1,
        foregroundMask: mask,
        depths: depth,
        coveragePct: 35,
      },
    });
    expect(imgModel.triangleCount).toBeGreaterThan(100);
    const integrity = analyzeTriangleMeshIntegrity(imgModel.positions);
    expect(integrity.nonFiniteVertexCount).toBe(0);
    expect(integrity.degenerateTriangleCount).toBe(0);
    expect(integrity.isClosedManifold).toBe(true);
  });
});
