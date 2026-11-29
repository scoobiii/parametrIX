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
});
