import { describe, it, expect } from 'vitest';
import { buildCd1OsmQuery, fetchCd1OsmInfra, osmToGeoJson } from '../src/kernel/cd1OsmInfra';

const g = [{ lat: 0, lon: 0 }, { lat: 0, lon: 1 }, { lat: 1, lon: 1 }, { lat: 0, lon: 0 }];
const fake = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe('cd1OsmInfra', () => {
  it('limita o raio', () => {
    expect(buildCd1OsmQuery()).toContain('around:800,');
    expect(buildCd1OsmQuery(NaN)).toContain('around:800,');
    expect(buildCd1OsmQuery(1)).toContain('around:100,');
    expect(buildCd1OsmQuery(9999)).toContain('around:2000,');
  });
  it('converte nós, ways e relations', () => {
    const fc = osmToGeoJson([
      { type: 'way', id: 1, tags: { building: 'yes' }, geometry: g },
      { type: 'way', id: 2, tags: { power: 'line' }, geometry: g },
      { type: 'node', id: 3, lat: 0, lon: 0, tags: { power: 'tower' } },
      { type: 'relation', id: 4, tags: { building: 'yes' }, members: [{ type: 'way', geometry: g }, { type: 'way', role: 'inner' }, { type: 'node' }] },
      { type: 'relation', id: 5, tags: { landuse: 'industrial' } },
      { type: 'way', id: 6, tags: { highway: 'service' }, geometry: [null, g[0]] },
      { type: 'node', id: 7 },
    ]);
    expect(fc.features.map((f) => (f.geometry as { type: string }).type)).toEqual(['Polygon', 'LineString', 'Point', 'Polygon']);
    expect(fc.contagem).toEqual({ predio: 2, energia: 2 });
  });
  it('busca e trata erros', async () => {
    expect((await fetchCd1OsmInfra(500, fake({ elements: [] }))).features).toEqual([]);
    await expect(fetchCd1OsmInfra(500, fake({}, 429))).rejects.toThrow('429');
    await expect(fetchCd1OsmInfra(500, fake({ elements: [], remark: 'timeout' }))).rejects.toThrow('incompleto');
  });
});
