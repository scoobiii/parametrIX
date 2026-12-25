// src/kernel/cd1OsmInfra.ts — OSM (mapa + infraestrutura) do CD1 em GeoJSON.
// Dados (c) OpenStreetMap contributors, ODbL. O OpenInfraMap é uma visualização desses dados.
const CENTRO = { lat: -23.4859, lon: -46.7702 };
const CAMADAS = [
  ['energia', 'power'], ['telecom', 'telecom'], ['duto', 'pipeline'], ['estrutura', 'man_made'],
  ['predio', 'building'], ['via', 'highway'], ['agua', 'waterway'], ['barreira', 'barrier'], ['uso_solo', 'landuse'],
] as const;

type Ponto = { lat: number; lon: number } | null;
export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: Ponto[];
  members?: { type: string; role?: string; geometry?: Ponto[] }[];
}

export function buildCd1OsmQuery(raio = 800): string {
  const r = Number.isFinite(raio) ? Math.min(2000, Math.max(100, Math.round(raio))) : 800;
  const filtros = CAMADAS.map(([, k]) => `nwr["${k}"](around:${r},${CENTRO.lat},${CENTRO.lon});`).join('');
  return `[out:json][timeout:60];(${filtros});out geom;`;
}

function geometria(tags: Record<string, string>, pontos: Ponto[] = []) {
  const c = pontos.flatMap((p) => (p ? [[p.lon, p.lat]] : []));
  if (c.length < 2) return null;
  const linear = tags.highway || tags.barrier || ['line', 'minor_line', 'cable'].includes(tags.power);
  const fechado = c.length >= 4 && String(c[0]) === String(c[c.length - 1]);
  return fechado && !linear ? { type: 'Polygon', coordinates: [c] } : { type: 'LineString', coordinates: c };
}

export function osmToGeoJson(elements: OsmElement[]) {
  const features: { type: 'Feature'; properties: Record<string, string>; geometry: object }[] = [];
  const contagem: Record<string, number> = {};
  for (const e of elements) {
    const tags = e.tags ?? {};
    const camada = CAMADAS.find(([, k]) => k in tags)?.[0];
    if (!camada) continue;
    const geoms =
      e.type === 'node'
        ? [{ papel: '', geometry: { type: 'Point', coordinates: [e.lon, e.lat] } }]
        : e.type === 'way'
          ? [{ papel: '', geometry: geometria(tags, e.geometry) }]
          : (e.members ?? [])
              .filter((m) => m.type === 'way')
              .map((m) => ({ papel: m.role ?? '', geometry: geometria(tags, m.geometry) }));
    for (const { papel, geometry } of geoms) {
      if (!geometry) continue;
      features.push({ type: 'Feature', properties: { ...tags, camada, papel, osm: `${e.type}/${e.id}` }, geometry });
      contagem[camada] = (contagem[camada] ?? 0) + 1;
    }
  }
  return { type: 'FeatureCollection', attribution: '(c) OpenStreetMap contributors, ODbL', features, contagem };
}

export async function fetchCd1OsmInfra(raio?: number, fetcher: typeof fetch = fetch) {
  const res = await fetcher('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'parametrIX/1.0 (+https://github.com/scoobiii/parametrIX)' },
    body: new URLSearchParams({ data: buildCd1OsmQuery(raio) }),
    signal: AbortSignal.timeout(75000),
  });
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
  const dados = (await res.json()) as { elements: OsmElement[]; remark?: string };
  if (dados.remark) throw new Error(`Overpass incompleto: ${dados.remark}`);
  return osmToGeoJson(dados.elements);
}
