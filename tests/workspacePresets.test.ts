import { describe, expect, it, vi } from 'vitest';
import * as imageToCadMod from '../src/kernel/imageToCad';
import {
  ACCEPTED_CAD_EXTENSIONS,
  parseUploadedCadOrImageFile,
  WORKSPACE_PROJECT_PRESETS,
} from '../src/kernel/workspacePresets';
import { analyzeTriangleMeshIntegrity } from '../src/kernel/meshIntegrity';
import { LIBRARY_CATALOG_ITEMS } from '../src/kernel/libraryCatalog';
import { buildNurbsSurfaceFromParams, tessellateNurbsSurface } from '../src/kernel/nurbs';

function expandIndexedMesh(positions: Float32Array, indices: Uint32Array): Float32Array {
  if (indices.length === 0) return positions;
  const expanded = new Float32Array(indices.length * 3);
  for (let i = 0; i < indices.length; i++) {
    const sourceOffset = indices[i] * 3;
    expanded.set(positions.subarray(sourceOffset, sourceOffset + 3), i * 3);
  }
  return expanded;
}

describe('workspacePresets kernel', () => {
  it('validates all 13 workspace presets and their optional imported models', () => {
    expect(ACCEPTED_CAD_EXTENSIONS).toContain('.ipt');
    expect(WORKSPACE_PROJECT_PRESETS).toHaveLength(13);
    expect(WORKSPACE_PROJECT_PRESETS.some((p) => p.id === 'preset-iae-ugee1000br')).toBe(true);
    expect(WORKSPACE_PROJECT_PRESETS.some((p) => p.id === 'preset-brayton-gas-turbine')).toBe(true);
    expect(WORKSPACE_PROJECT_PRESETS.some((p) => p.id === 'preset-cd1-gpa-osasco')).toBe(true);
    for (const p of WORKSPACE_PROJECT_PRESETS) {
      if (p.buildImportedModel) {
        const model = p.buildImportedModel();
        expect(model.triangleCount).toBeGreaterThan(0);
      }
    }
  });

  it('audits actual geometry for every preset and never upgrades demo meshes to B-Rep evidence', () => {
    expect(LIBRARY_CATALOG_ITEMS).toHaveLength(WORKSPACE_PROJECT_PRESETS.length);
    const reports = new Map<string, ReturnType<typeof analyzeTriangleMeshIntegrity>>();
    for (const preset of WORKSPACE_PROJECT_PRESETS) {
      const imported = preset.buildImportedModel?.();
      const soup = imported
        ? imported.positions
        : (() => {
            const mesh = tessellateNurbsSurface(
              buildNurbsSurfaceFromParams(preset.designParams),
              preset.designParams.ribCountU,
              preset.designParams.ribCountV,
              preset.designParams.ribHeightMm
            );
            return expandIndexedMesh(mesh.positions, mesh.indices);
          })();
      const report = analyzeTriangleMeshIntegrity(soup);
      reports.set(preset.id, report);
      expect(report.inputTriangleCount, `${preset.id} input triangles`).toBeGreaterThan(0);
      expect(report.validTriangleCount, `${preset.id} valid triangle count`).toBeGreaterThan(0);
      const catalogItem = LIBRARY_CATALOG_ITEMS.find((item) => item.presetId === preset.id);
      expect(catalogItem?.geometryEvidence.maturity).toBe('conceptual-demo');
      expect(catalogItem?.geometryEvidence.claimsVerifiedSolid).toBe(false);
      if (catalogItem?.geometryEvidence.source === 'parametric-nurbs-surface') {
        // A watertight triangle soup is mesh evidence only; it is not B-Rep evidence.
        expect(report.status).toBe('closed-manifold');
      }
      if (report.status === 'invalid') expect(report.isClosedManifold).toBe(false);
    }

    // Regression probe: this generator currently emits non-manifold adjacency.
    // The test passes only if the analyzer continues to flag, rather than hide, it.
    const turbineReport = reports.get('preset-iae-ugee1000br');
    expect(turbineReport?.status).toBe('invalid');
    expect(turbineReport?.nonManifoldEdgeCount).toBeGreaterThan(0);

    // NURBS tessellations happen to be closed meshes, but remain conceptual and lack verified B-Rep.
    expect(reports.get('preset-aero-titanium')?.status).toBe('closed-manifold');
    expect(reports.get('preset-bim-dome')?.status).toBe('closed-manifold');
  });

  it('dispatches uploaded files across STL, OBJ, DXF, 3DM, STEP/STP/IFC, IPT, SVG, raster images, and rejects unsupported', async () => {
    const stlTxt = 'solid s\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 5 0 0\nvertex 0 5 0\nendloop\nendfacet\nendsolid s';
    expect((await parseUploadedCadOrImageFile(new File([stlTxt], 'part.stl'))).format).toBe('STL');

    const objTxt = 'v 0 0 0\nv 5 0 0\nv 0 5 0\nf 1 2 3';
    expect((await parseUploadedCadOrImageFile(new File([objTxt], 'part.obj'))).format).toBe('OBJ');

    const dxfTxt = '0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n8\nL\n10\n0\n20\n0\n30\n0\n40\n15\n0\nENDSEC\n0\nEOF';
    expect((await parseUploadedCadOrImageFile(new File([dxfTxt], 'part.dxf'))).format).toBe('DXF');

    const svgTxt = '<svg><rect x="0" y="0" width="20" height="20"/></svg>';
    expect((await parseUploadedCadOrImageFile(new File([svgTxt], 'part.svg'))).format).toBe('SVG');

    const stepTxt = 'ISO-10303-21;\nDATA;\n#1=CARTESIAN_POINT(\'\',(0.,0.,0.));\n#2=CARTESIAN_POINT(\'\',(10.,0.,0.));\n#3=CARTESIAN_POINT(\'\',(0.,10.,0.));\nENDSEC;';
    expect((await parseUploadedCadOrImageFile(new File([stepTxt], 'part.stp'))).format).toBe('STEP');
    expect((await parseUploadedCadOrImageFile(new File([stepTxt], 'part.step'))).format).toBe('STEP');

    const ifcTxt = "ISO-10303-21;\nDATA;\n#1=IFCCARTESIANPOINT((0.,0.,0.));\n#2=IFCCARTESIANPOINT((10.,0.,0.));\n#3=IFCCARTESIANPOINT((0.,10.,0.));\n#4=IFCPOLYLOOP((#1,#2,#3));\n#5=IFCFACEOUTERBOUND(#4,.T.);\n#6=IFCFACE((#5));\nENDSEC;";
    expect((await parseUploadedCadOrImageFile(new File([ifcTxt], 'beam.ifc'))).format).toBe('IFC');

    // 3DM & IPT invalid buffers reject cleanly as expected from parser dispatch
    await expect(
      parseUploadedCadOrImageFile(new File([new Uint8Array([1, 2, 3])], 'bad.3dm'))
    ).rejects.toThrow();
    await expect(
      parseUploadedCadOrImageFile(new File([new Uint8Array([1, 2, 3])], 'bad.ipt'))
    ).rejects.toThrow();

    // Raster image dispatch
    const spy = vi.spyOn(imageToCadMod, 'convertImageToCadModel').mockResolvedValueOnce({
      model: {
        id: 'imp-img-1',
        filename: 'foto.webp',
        format: 'IMAGE',
        positions: new Float32Array(9),
        normals: new Float32Array(9),
        triangleCount: 1,
        entityCount: 1,
        boundingBox: { min: [0, 0, 0], max: [10, 10, 10], size: [10, 10, 10] },
        layers: ['IMG'],
        notes: 'ok',
      },
      ragTextSummary: 'ok',
    });
    const imgRes = await parseUploadedCadOrImageFile(
      new File([new Uint8Array([1, 2])], 'foto.webp', { type: 'image/webp' })
    );
    expect(imgRes.format).toBe('IMAGE');
    spy.mockRestore();

    // Unsupported extension & extensionless filename
    await expect(parseUploadedCadOrImageFile(new File(['x'], 'doc.pdf'))).rejects.toThrow(
      'Extensão .pdf não suportada'
    );
    const noDot = { name: 'README', type: '' } as File;
    await expect(parseUploadedCadOrImageFile(noDot)).rejects.toThrow('não suportada');
  });
});
