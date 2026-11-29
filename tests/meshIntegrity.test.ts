import { describe, expect, it } from 'vitest';
import { analyzeTriangleMeshIntegrity } from '../src/kernel/meshIntegrity';

const tetrahedron: number[] = [
  // Four outward-facing triangles for a unit tetrahedron.
  0, 0, 0, 0, 1, 0, 1, 0, 0,
  0, 0, 0, 1, 0, 0, 0, 0, 1,
  0, 0, 0, 0, 0, 1, 0, 1, 0,
  1, 0, 0, 0, 1, 0, 0, 0, 1,
];

describe('meshIntegrity: auditoria adversarial de triangle soup', () => {
  it('retorna sem geometria para entrada vazia e entrada incompleta', () => {
    expect(analyzeTriangleMeshIntegrity([])).toMatchObject({ status: 'empty', validTriangleCount: 0 });
    expect(analyzeTriangleMeshIntegrity([1, 2, 3])).toMatchObject({
      status: 'invalid', incompleteCoordinateCount: 3, isClosedManifold: false,
    });
  });

  it('rejeita tolerâncias não finitas ou fora do domínio', () => {
    expect(() => analyzeTriangleMeshIntegrity(tetrahedron, 0)).toThrow(RangeError);
    expect(() => analyzeTriangleMeshIntegrity(tetrahedron, Number.NaN)).toThrow(RangeError);
    expect(() => analyzeTriangleMeshIntegrity(tetrahedron, 1e-5, -1)).toThrow(RangeError);
    expect(() => analyzeTriangleMeshIntegrity(tetrahedron, 1e-5, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it('detecta vértices não finitos e não os confunde com uma superfície aberta válida', () => {
    const broken = [...tetrahedron];
    broken[0] = Number.NaN;
    const result = analyzeTriangleMeshIntegrity(broken);
    expect(result.status).toBe('invalid');
    expect(result.nonFiniteVertexCount).toBe(1);
    expect(result.isClosedManifold).toBe(false);
  });

  it('classifica um triângulo isolado como superfície aberta, não como sólido', () => {
    const result = analyzeTriangleMeshIntegrity([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(result.status).toBe('open-surface');
    expect(result.boundaryEdgeCount).toBe(3);
    expect(result.isWatertight).toBe(false);
    expect(result.note).toContain('Superfície aberta');
  });

  it('aceita topologicamente tetraedro fechado, orientado e com volume positivo', () => {
    const result = analyzeTriangleMeshIntegrity(tetrahedron);
    expect(result.status).toBe('closed-manifold');
    expect(result.isClosedManifold).toBe(true);
    expect(result.isWatertight).toBe(true);
    expect(result.boundaryEdgeCount).toBe(0);
    expect(result.nonManifoldEdgeCount).toBe(0);
    expect(result.inconsistentWindingEdgeCount).toBe(0);
    expect(result.connectedComponentCount).toBe(1);
    expect(result.absoluteSignedVolumeCm3).toBeCloseTo(1 / 6000, 9);
    expect(result.note).toContain('não certifica B-Rep');
  });

  it('conta separadamente dois sólidos fechados desconectados sem reprovar a montagem', () => {
    const shifted = tetrahedron.map((value, index) => value + (index % 3 === 0 ? 10 : 0));
    const result = analyzeTriangleMeshIntegrity([...tetrahedron, ...shifted]);
    expect(result.status).toBe('closed-manifold');
    expect(result.connectedComponentCount).toBe(2);
    expect(result.absoluteSignedVolumeCm3).toBeCloseTo(2 / 6000, 9);
  });

  it('rejeita triângulos degenerados e duplicados', () => {
    const degenerate = analyzeTriangleMeshIntegrity([
      0, 0, 0, 1, 0, 0, 2, 0, 0,
    ]);
    expect(degenerate.status).toBe('invalid');
    expect(degenerate.degenerateTriangleCount).toBe(1);

    const duplicated = analyzeTriangleMeshIntegrity([...tetrahedron, ...tetrahedron.slice(0, 9)]);
    expect(duplicated.status).toBe('invalid');
    expect(duplicated.duplicateTriangleCount).toBe(1);
    expect(duplicated.nonManifoldEdgeCount).toBeGreaterThan(0);
  });

  it('detecta aresta não-manifold compartilhada por três faces', () => {
    const result = analyzeTriangleMeshIntegrity([
      0, 0, 0, 1, 0, 0, 0, 1, 0,
      1, 0, 0, 0, 0, 0, 0, -1, 0,
      0, 0, 0, 1, 0, 0, 0, 0, 1,
    ]);
    expect(result.status).toBe('invalid');
    expect(result.nonManifoldEdgeCount).toBe(1);
  });

  it('detecta winding inconsistente em faces adjacentes', () => {
    const reversedFaceTetra = [...tetrahedron];
    [reversedFaceTetra[3], reversedFaceTetra[6]] = [reversedFaceTetra[6], reversedFaceTetra[3]];
    [reversedFaceTetra[4], reversedFaceTetra[7]] = [reversedFaceTetra[7], reversedFaceTetra[4]];
    [reversedFaceTetra[5], reversedFaceTetra[8]] = [reversedFaceTetra[8], reversedFaceTetra[5]];
    const result = analyzeTriangleMeshIntegrity(reversedFaceTetra);
    expect(result.status).toBe('invalid');
    expect(result.inconsistentWindingEdgeCount).toBe(3);
    expect(result.isClosedManifold).toBe(false);
  });
});
