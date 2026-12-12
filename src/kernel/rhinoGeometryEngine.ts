import type { MagicPenOperationKind } from '../types/cad';

export interface RhinoCommandCatalogEntry {
  kind: Extract<MagicPenOperationKind, `rhino-${string}`>;
  command: string;
  category: 'Sólidos & Extrusão' | 'Superfícies NURBS' | 'Booleanos & Casca' | 'Matriz & Deformação';
  description: string;
  syntaxExample: string;
  defaultParams: {
    widthMm: number;
    lengthMm: number;
    diameterMm: number;
    depthMm: number;
    radiusMm?: number;
    wallThicknessMm?: number;
    angleDeg?: number;
    count?: number;
    axis?: 'x' | 'y' | 'z';
  };
}

export const RHINO_COMMAND_CATALOG: RhinoCommandCatalogEntry[] = [
  {
    kind: 'rhino-extrude-crv',
    command: 'ExtrudeCrv',
    category: 'Sólidos & Extrusão',
    description: 'Extruda um perfil fechado/aberto ao longo da normal com altura paramétrica em mm.',
    syntaxExample: 'ExtrudeCrv 18mm',
    defaultParams: { widthMm: 22, lengthMm: 28, diameterMm: 22, depthMm: 18, axis: 'y' },
  },
  {
    kind: 'rhino-revolve',
    command: 'Revolve',
    category: 'Sólidos & Extrusão',
    description: 'Revoluciona perfil geratriz em torno do eixo selecionado (até 360°).',
    syntaxExample: 'Revolve 360 r=16',
    defaultParams: { widthMm: 32, lengthMm: 32, diameterMm: 32, depthMm: 24, radiusMm: 16, angleDeg: 360, axis: 'y' },
  },
  {
    kind: 'rhino-loft',
    command: 'Loft',
    category: 'Superfícies NURBS',
    description: 'Cria transição suave multi-seção NURBS entre curvas de perfil.',
    syntaxExample: 'Loft h=26 w=24',
    defaultParams: { widthMm: 24, lengthMm: 36, diameterMm: 24, depthMm: 26 },
  },
  {
    kind: 'rhino-sweep1',
    command: 'Sweep1',
    category: 'Superfícies NURBS',
    description: 'Varre seção transversal ao longo de 1 trilho spline contínuo.',
    syntaxExample: 'Sweep1 l=42 w=14',
    defaultParams: { widthMm: 14, lengthMm: 42, diameterMm: 14, depthMm: 14 },
  },
  {
    kind: 'rhino-sweep2',
    command: 'Sweep2',
    category: 'Superfícies NURBS',
    description: 'Varre seção controlada por 2 trilhos de contorno com continuidade G2.',
    syntaxExample: 'Sweep2 l=48 w=18',
    defaultParams: { widthMm: 18, lengthMm: 48, diameterMm: 18, depthMm: 16 },
  },
  {
    kind: 'rhino-pipe',
    command: 'Pipe',
    category: 'Sólidos & Extrusão',
    description: 'Gera duto/tubo cilíndrico ao longo de curva ou eixo com raio controlado.',
    syntaxExample: 'Pipe r=6 l=40',
    defaultParams: { widthMm: 12, lengthMm: 40, diameterMm: 12, depthMm: 12, radiusMm: 6 },
  },
  {
    kind: 'rhino-fillet-edge',
    command: 'FilletEdge',
    category: 'Sólidos & Extrusão',
    description: 'Arredonda arestas com raio constante tangente para alívio de tensão.',
    syntaxExample: 'FilletEdge 3.5mm',
    defaultParams: { widthMm: 7, lengthMm: 26, diameterMm: 7, depthMm: 7, radiusMm: 3.5 },
  },
  {
    kind: 'rhino-chamfer-edge',
    command: 'ChamferEdge',
    category: 'Sólidos & Extrusão',
    description: 'Aplica chanfro angular usinado (45°) nas arestas selecionadas.',
    syntaxExample: 'ChamferEdge 2.5mm',
    defaultParams: { widthMm: 5, lengthMm: 26, diameterMm: 5, depthMm: 2.5, radiusMm: 2.5 },
  },
  {
    kind: 'rhino-boolean-union',
    command: 'BooleanUnion',
    category: 'Booleanos & Casca',
    description: 'Funde dois sólidos fechados em um único B-Rep contínuo.',
    syntaxExample: 'BooleanUnion 24mm',
    defaultParams: { widthMm: 24, lengthMm: 24, diameterMm: 24, depthMm: 16 },
  },
  {
    kind: 'rhino-boolean-diff',
    command: 'BooleanDifference',
    category: 'Booleanos & Casca',
    description: 'Subtrai volume cortante (alívio, bolso CNC ou rasgo) do sólido alvo.',
    syntaxExample: 'BooleanDifference 16mm',
    defaultParams: { widthMm: 16, lengthMm: 28, diameterMm: 16, depthMm: 12 },
  },
  {
    kind: 'rhino-boolean-intersect',
    command: 'BooleanIntersection',
    category: 'Booleanos & Casca',
    description: 'Mantém exclusivamente a interseção volumétrica entre os dois sólidos.',
    syntaxExample: 'BooleanIntersection 20mm',
    defaultParams: { widthMm: 20, lengthMm: 20, diameterMm: 20, depthMm: 18 },
  },
  {
    kind: 'rhino-shell',
    command: 'Shell',
    category: 'Booleanos & Casca',
    description: 'Escava sólido fechado mantendo parede estrutural de espessura constante.',
    syntaxExample: 'Shell t=2.5mm',
    defaultParams: { widthMm: 26, lengthMm: 26, diameterMm: 26, depthMm: 18, wallThicknessMm: 2.5 },
  },
  {
    kind: 'rhino-offset-srf',
    command: 'OffsetSrf',
    category: 'Superfícies NURBS',
    description: 'Desloca superfície normal formando sólido paralelo com espessura uniforme.',
    syntaxExample: 'OffsetSrf 3mm',
    defaultParams: { widthMm: 24, lengthMm: 24, diameterMm: 24, depthMm: 6, wallThicknessMm: 3 },
  },
  {
    kind: 'rhino-mirror',
    command: 'Mirror',
    category: 'Matriz & Deformação',
    description: 'Espelha geometria ou subconjunto em torno do plano ortogonal (X, Y ou Z).',
    syntaxExample: 'Mirror X',
    defaultParams: { widthMm: 20, lengthMm: 24, diameterMm: 20, depthMm: 16, axis: 'x' },
  },
  {
    kind: 'rhino-array-polar',
    command: 'ArrayPolar',
    category: 'Matriz & Deformação',
    description: 'Replica elementos em matriz circular uniforme (N cópias em até 360°).',
    syntaxExample: 'ArrayPolar 6 r=18',
    defaultParams: { widthMm: 10, lengthMm: 10, diameterMm: 36, depthMm: 12, radiusMm: 18, count: 6, angleDeg: 360 },
  },
  {
    kind: 'rhino-array-linear',
    command: 'ArrayLinear',
    category: 'Matriz & Deformação',
    description: 'Replica elementos em passo linear uniforme ao longo do eixo ativo.',
    syntaxExample: 'ArrayLinear 4',
    defaultParams: { widthMm: 10, lengthMm: 44, diameterMm: 10, depthMm: 12, count: 4, axis: 'x' },
  },
  {
    kind: 'rhino-bend',
    command: 'Bend',
    category: 'Matriz & Deformação',
    description: 'Curva o sólido ao longo de arco cilíndrico mantendo seção transversal.',
    syntaxExample: 'Bend 35deg',
    defaultParams: { widthMm: 18, lengthMm: 34, diameterMm: 18, depthMm: 14, angleDeg: 35 },
  },
  {
    kind: 'rhino-twist',
    command: 'Twist',
    category: 'Matriz & Deformação',
    description: 'Torce o sólido progressivamente em torno do eixo longitudinal.',
    syntaxExample: 'Twist 45deg',
    defaultParams: { widthMm: 18, lengthMm: 32, diameterMm: 18, depthMm: 22, angleDeg: 45, axis: 'y' },
  },
  {
    kind: 'rhino-taper',
    command: 'Taper',
    category: 'Matriz & Deformação',
    description: 'Afunila progressivamente a seção transversal ao longo da extrusão.',
    syntaxExample: 'Taper 15deg',
    defaultParams: { widthMm: 22, lengthMm: 22, diameterMm: 22, depthMm: 24, angleDeg: 15 },
  },
  {
    kind: 'rhino-flow-along-srf',
    command: 'FlowAlongSrf',
    category: 'Matriz & Deformação',
    description: 'Conforma nervuras ou detalhes sólidos diretamente sobre a superfície NURBS alvo.',
    syntaxExample: 'FlowAlongSrf 28mm',
    defaultParams: { widthMm: 28, lengthMm: 28, diameterMm: 20, depthMm: 10 },
  },
];

export interface ParsedRhinoPromptResult {
  matched: boolean;
  kind?: Extract<MagicPenOperationKind, `rhino-${string}`>;
  rhinoCommand?: string;
  label?: string;
  widthMm?: number;
  lengthMm?: number;
  diameterMm?: number;
  depthMm?: number;
  radiusMm?: number;
  wallThicknessMm?: number;
  angleDeg?: number;
  count?: number;
  axis?: 'x' | 'y' | 'z';
}

function extractLabeledOrFirstNumber(q: string, regex: RegExp, fallback: number, min: number, max: number): number {
  const m = regex.exec(q);
  if (m) {
    const val = parseFloat(m[1]);
    if (Number.isFinite(val)) return Math.max(min, Math.min(max, val));
  }
  return fallback;
}

export function parseRhinoCommandPrompt(rawPrompt: string): ParsedRhinoPromptResult {
  const trimmed = rawPrompt.trim();
  if (!trimmed) return { matched: false };

  const q = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const commandMatchers: Array<{ kind: RhinoCommandCatalogEntry['kind']; rx: RegExp }> = [
    { kind: 'rhino-extrude-crv', rx: /\b(extrudecrv|extrudar|extrude|extrusao)\b/ },
    { kind: 'rhino-revolve', rx: /\b(revolve|revolucao|revolucionar|tornear)\b/ },
    { kind: 'rhino-loft', rx: /\b(loft|transicao entre curvas)\b/ },
    { kind: 'rhino-sweep2', rx: /\b(sweep2|sweep ?2|varredura dupla)\b/ },
    { kind: 'rhino-sweep1', rx: /\b(sweep1|sweep ?1|sweep|varredura)\b/ },
    { kind: 'rhino-pipe', rx: /\b(pipe|tubo|tubular|duto)\b/ },
    { kind: 'rhino-fillet-edge', rx: /\b(filletedge|fillet|arredondar aresta|raio de aresta)\b/ },
    { kind: 'rhino-chamfer-edge', rx: /\b(chamferedge|chanfrar aresta|bisel)\b/ },
    { kind: 'rhino-boolean-union', rx: /\b(booleanunion|uniao booleana|fundir solidos)\b/ },
    { kind: 'rhino-boolean-diff', rx: /\b(booleandifference|booleandiff|diferenca booleana|subtrair solido)\b/ },
    { kind: 'rhino-boolean-intersect', rx: /\b(booleanintersection|booleanintersect|intersecao booleana)\b/ },
    { kind: 'rhino-shell', rx: /\b(shell|casca oca|esvaziar solido|espessura de parede)\b/ },
    { kind: 'rhino-offset-srf', rx: /\b(offsetsrf|offset|deslocamento de superficie)\b/ },
    { kind: 'rhino-mirror', rx: /\b(mirror|espelhar|espelho)\b/ },
    { kind: 'rhino-array-polar', rx: /\b(arraypolar|matriz polar|array circular)\b/ },
    { kind: 'rhino-array-linear', rx: /\b(arraylinear|matriz linear|copia linear)\b/ },
    { kind: 'rhino-bend', rx: /\b(bend|dobrar|curvar solido)\b/ },
    { kind: 'rhino-twist', rx: /\b(twist|torcer|torcao)\b/ },
    { kind: 'rhino-taper', rx: /\b(taper|afunilar|conicidade)\b/ },
    { kind: 'rhino-flow-along-srf', rx: /\b(flowalongsrf|flow|conformar superficie)\b/ },
  ];

  const hit = commandMatchers.find((m) => m.rx.test(q));
  if (!hit) return { matched: false };

  const spec = RHINO_COMMAND_CATALOG.find((c) => c.kind === hit.kind)!;
  const firstNumMatch = /(\d+(?:[.,]\d+)?)/.exec(q.replace(/sweep[12]/g, ''));
  const standaloneNum = firstNumMatch ? parseFloat(firstNumMatch[1].replace(',', '.')) : undefined;

  const axisMatch = /\beixo\s*([xyz])\b|\baxis\s*[:=]?\s*([xyz])\b|\b([xyz])\s*$/i.exec(q);
  const axis = (axisMatch?.[1] || axisMatch?.[2] || axisMatch?.[3] || spec.defaultParams.axis || 'y') as
    | 'x'
    | 'y'
    | 'z';

  const radiusDefault =
    standaloneNum !== undefined &&
    (hit.kind === 'rhino-pipe' ||
      hit.kind === 'rhino-fillet-edge' ||
      hit.kind === 'rhino-chamfer-edge' ||
      hit.kind === 'rhino-revolve')
      ? Math.max(1, Math.min(60, standaloneNum))
      : (spec.defaultParams.radiusMm ?? 6);
  const radiusMm = extractLabeledOrFirstNumber(
    q,
    /\b(?:r|raio|radius)\s*[:=]?\s*(\d+(?:\.\d+)?)/,
    radiusDefault,
    0.5,
    80
  );

  const wallDefault =
    standaloneNum !== undefined && (hit.kind === 'rhino-shell' || hit.kind === 'rhino-offset-srf')
      ? Math.max(0.8, Math.min(20, standaloneNum))
      : (spec.defaultParams.wallThicknessMm ?? 2.5);
  const wallThicknessMm = extractLabeledOrFirstNumber(
    q,
    /\b(?:t|espessura|wall|parede)\s*[:=]?\s*(\d+(?:\.\d+)?)/,
    wallDefault,
    0.5,
    30
  );

  const angleDefault =
    standaloneNum !== undefined &&
    (hit.kind === 'rhino-bend' ||
      hit.kind === 'rhino-twist' ||
      hit.kind === 'rhino-taper' ||
      hit.kind === 'rhino-revolve')
      ? Math.max(5, Math.min(360, standaloneNum))
      : (spec.defaultParams.angleDeg ?? 45);
  const angleDeg = extractLabeledOrFirstNumber(
    q,
    /(\d+(?:\.\d+)?)\s*(?:deg|graus|°)/,
    angleDefault,
    1,
    360
  );
  const count = Math.round(
    extractLabeledOrFirstNumber(
      q,
      /\b(?:n|copias|copies|qtd|count)\s*[:=]?\s*(\d+)/,
      standaloneNum !== undefined && (hit.kind === 'rhino-array-polar' || hit.kind === 'rhino-array-linear')
        ? Math.max(2, Math.min(24, Math.round(standaloneNum)))
        : (spec.defaultParams.count ?? 4),
      2,
      24
    )
  );

  const depthMm = extractLabeledOrFirstNumber(
    q,
    /\b(?:h|altura|depth|profundidade)\s*[:=]?\s*(\d+(?:\.\d+)?)/,
    standaloneNum !== undefined && (hit.kind === 'rhino-extrude-crv' || hit.kind === 'rhino-loft')
      ? Math.max(2, Math.min(120, standaloneNum))
      : spec.defaultParams.depthMm,
    1,
    160
  );
  const widthMm = extractLabeledOrFirstNumber(
    q,
    /\b(?:w|largura|width)\s*[:=]?\s*(\d+(?:\.\d+)?)/,
    hit.kind === 'rhino-fillet-edge' || hit.kind === 'rhino-chamfer-edge'
      ? Math.max(2, radiusMm * 2)
      : spec.defaultParams.widthMm,
    2,
    160
  );
  const lengthMm = extractLabeledOrFirstNumber(
    q,
    /\b(?:l|comprimento|length)\s*[:=]?\s*(\d+(?:\.\d+)?)/,
    spec.defaultParams.lengthMm,
    4,
    220
  );
  const diameterMm = Math.max(4, radiusMm * 2);

  const label = `Rhino ${spec.command} (${
    hit.kind === 'rhino-array-polar' || hit.kind === 'rhino-array-linear'
      ? `${count}×`
      : hit.kind === 'rhino-bend' || hit.kind === 'rhino-twist' || hit.kind === 'rhino-taper' || hit.kind === 'rhino-revolve'
        ? `${angleDeg}°`
        : hit.kind === 'rhino-shell' || hit.kind === 'rhino-offset-srf'
          ? `t=${wallThicknessMm}mm`
          : hit.kind === 'rhino-fillet-edge' || hit.kind === 'rhino-chamfer-edge' || hit.kind === 'rhino-pipe'
            ? `r=${radiusMm}mm`
            : hit.kind === 'rhino-mirror'
              ? `Eixo ${axis.toUpperCase()}`
              : `${depthMm}mm`
  })`;

  return {
    matched: true,
    kind: hit.kind,
    rhinoCommand: spec.command,
    label,
    widthMm,
    lengthMm,
    diameterMm,
    depthMm,
    radiusMm,
    wallThicknessMm,
    angleDeg,
    count,
    axis,
  };
}

export class ObjMeshBuilder {
  private verts: [number, number, number][] = [];
  private lines: string[] = [];

  beginObject(name: string): void {
    this.lines.push(`o ${name}`);
  }

  private addVertex(x: number, y: number, z: number): number {
    this.verts.push([x, y, z]);
    this.lines.push(`v ${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`);
    return this.verts.length;
  }

  addLatheSegment(
    axis: 'y' | 'x',
    cx: number,
    cy: number,
    cz: number,
    profile: Array<[number, number]>,
    radialSegs = 24
  ): void {
    const ringCount = profile.length;
    const baseIdx = this.verts.length + 1;

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (const [posAlong, rad] of profile) {
        if (axis === 'y') {
          this.addVertex(cx + ca * rad, cy + posAlong, cz + sa * rad);
        } else {
          this.addVertex(cx + posAlong, cy + ca * rad, cz + sa * rad);
        }
      }
    }

    for (let s = 0; s < radialSegs; s++) {
      const nextS = (s + 1) % radialSegs;
      for (let r = 0; r < ringCount - 1; r++) {
        const i00 = baseIdx + s * ringCount + r;
        const i01 = baseIdx + s * ringCount + r + 1;
        const i10 = baseIdx + nextS * ringCount + r;
        const i11 = baseIdx + nextS * ringCount + r + 1;
        if (axis === 'y') {
          this.lines.push(`f ${i00} ${i01} ${i11} ${i10}`);
        } else {
          this.lines.push(`f ${i00} ${i10} ${i11} ${i01}`);
        }
      }
    }

    const botCapIdx = this.addVertex(
      axis === 'y' ? cx : cx + profile[0][0],
      axis === 'y' ? cy + profile[0][0] : cy,
      cz
    );
    const topCapIdx = this.addVertex(
      axis === 'y' ? cx : cx + profile[ringCount - 1][0],
      axis === 'y' ? cy + profile[ringCount - 1][0] : cy,
      cz
    );

    for (let s = 0; s < radialSegs; s++) {
      const nextS = (s + 1) % radialSegs;
      const b0 = baseIdx + s * ringCount;
      const b1 = baseIdx + nextS * ringCount;
      const t0 = baseIdx + s * ringCount + ringCount - 1;
      const t1 = baseIdx + nextS * ringCount + ringCount - 1;
      if (axis === 'y') {
        this.lines.push(`f ${botCapIdx} ${b0} ${b1}`);
        this.lines.push(`f ${topCapIdx} ${t1} ${t0}`);
      } else {
        this.lines.push(`f ${botCapIdx} ${b1} ${b0}`);
        this.lines.push(`f ${topCapIdx} ${t0} ${t1}`);
      }
    }
  }

  addChamferedPlate(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    bevelMm = 2.4
  ): void {
    const hx = Math.max(2, sx / 2);
    const hy = Math.max(1.5, sy / 2);
    const hz = Math.max(2, sz / 2);
    const b = Math.min(bevelMm, hx * 0.25, hy * 0.35, hz * 0.25);

    const ringBot: [number, number][] = [
      [-hx + b, -hz],
      [hx - b, -hz],
      [hx, -hz + b],
      [hx, hz - b],
      [hx - b, hz],
      [-hx + b, hz],
      [-hx, hz - b],
      [-hx, -hz + b],
    ];
    const ringMidBot = ringBot;
    const ringMidTop = ringBot;
    const ringTop: [number, number][] = ringBot.map(([x, z]) => [x * 0.96, z * 0.96]);

    const rings: Array<{ y: number; pts: [number, number][] }> = [
      { y: cy - hy, pts: ringTop },
      { y: cy - hy + b * 0.7, pts: ringMidBot },
      { y: cy + hy - b * 0.7, pts: ringMidTop },
      { y: cy + hy, pts: ringTop },
    ];

    const n = ringBot.length;
    const baseIdx = this.verts.length + 1;
    for (const rg of rings) {
      for (const [px, pz] of rg.pts) {
        this.addVertex(cx + px, rg.y, cz + pz);
      }
    }

    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < n; i++) {
        const ni = (i + 1) % n;
        const a = baseIdx + r * n + i;
        const bIdx = baseIdx + r * n + ni;
        const c = baseIdx + (r + 1) * n + ni;
        const d = baseIdx + (r + 1) * n + i;
        this.lines.push(`f ${a} ${bIdx} ${c} ${d}`);
      }
    }

    const botCenter = this.addVertex(cx, cy - hy, cz);
    const topCenter = this.addVertex(cx, cy + hy, cz);
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      this.lines.push(`f ${botCenter} ${baseIdx + ni} ${baseIdx + i}`);
      const tOff = baseIdx + (rings.length - 1) * n;
      this.lines.push(`f ${topCenter} ${tOff + i} ${tOff + ni}`);
    }
  }

  addHollowAnnulusX(
    cx: number,
    cy: number,
    cz: number,
    outerProfile: Array<[number, number]>,
    innerProfile: Array<[number, number]>,
    radialSegs = 28
  ): void {
    const combined: Array<[number, number]> = [
      ...outerProfile,
      ...[...innerProfile].reverse(),
      outerProfile[0],
    ];
    const ringCount = combined.length;
    const baseIdx = this.verts.length + 1;

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (const [posAlong, rad] of combined) {
        this.addVertex(cx + posAlong, cy + ca * rad, cz + sa * rad);
      }
    }

    for (let s = 0; s < radialSegs; s++) {
      const nextS = (s + 1) % radialSegs;
      for (let r = 0; r < ringCount - 1; r++) {
        const i00 = baseIdx + s * ringCount + r;
        const i01 = baseIdx + s * ringCount + r + 1;
        const i10 = baseIdx + nextS * ringCount + r;
        const i11 = baseIdx + nextS * ringCount + r + 1;
        this.lines.push(`f ${i00} ${i10} ${i11} ${i01}`);
      }
    }
  }

  addAirfoilBladeRingX(
    cx: number,
    rHub: number,
    rTip: number,
    chordMm: number,
    thicknessMm: number,
    bladeCount: number,
    rootTwistRad: number,
    tipTwistRad: number,
    leanXMm: number
  ): void {
    const stations = 7;
    const foilPts: Array<[number, number]> = [
      [-0.5, 0.0],
      [-0.38, 0.34],
      [-0.14, 0.50],
      [0.14, 0.44],
      [0.36, 0.24],
      [0.5, 0.04],
      [0.5, -0.04],
      [0.24, -0.18],
      [-0.10, -0.26],
      [-0.36, -0.22],
    ];
    const pCount = foilPts.length;

    for (let b = 0; b < bladeCount; b++) {
      const theta = (b / bladeCount) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const baseIdx = this.verts.length + 1;
      let rootSumX = 0;
      let rootSumY = 0;
      let rootSumZ = 0;
      let tipSumX = 0;
      let tipSumY = 0;
      let tipSumZ = 0;

      for (let st = 0; st < stations; st++) {
        const t = st / (stations - 1);
        const r = rHub + (rTip - rHub) * t;
        const twist = rootTwistRad + (tipTwistRad - rootTwistRad) * t;
        const c = chordMm * (1 - 0.16 * t);
        const th = thicknessMm * (1 - 0.35 * t);
        const cosW = Math.cos(twist);
        const sinW = Math.sin(twist);
        const xShift = cx + leanXMm * t;

        for (const [u, v] of foilPts) {
          const lx = u * c;
          const lTang = v * th;
          const ax = xShift + lx * cosW - lTang * sinW;
          const tang = lx * sinW + lTang * cosW;
          const py = cosT * r - sinT * tang;
          const pz = sinT * r + cosT * tang;
          this.addVertex(ax, py, pz);
          if (st === 0) {
            rootSumX += ax;
            rootSumY += py;
            rootSumZ += pz;
          } else if (st === stations - 1) {
            tipSumX += ax;
            tipSumY += py;
            tipSumZ += pz;
          }
        }
      }

      for (let st = 0; st < stations - 1; st++) {
        for (let p = 0; p < pCount; p++) {
          const np = (p + 1) % pCount;
          const a = baseIdx + st * pCount + p;
          const bIdx = baseIdx + st * pCount + np;
          const c = baseIdx + (st + 1) * pCount + np;
          const d = baseIdx + (st + 1) * pCount + p;
          this.lines.push(`f ${a} ${bIdx} ${c} ${d}`);
        }
      }

      const rootCenter = this.addVertex(rootSumX / pCount, rootSumY / pCount, rootSumZ / pCount);
      const tipCenter = this.addVertex(tipSumX / pCount, tipSumY / pCount, tipSumZ / pCount);
      const tipOff = baseIdx + (stations - 1) * pCount;
      for (let p = 0; p < pCount; p++) {
        const np = (p + 1) % pCount;
        this.lines.push(`f ${rootCenter} ${baseIdx + np} ${baseIdx + p}`);
        this.lines.push(`f ${tipCenter} ${tipOff + p} ${tipOff + np}`);
      }
    }
  }

  addRadialBoltsX(
    cx: number,
    boltCircleR: number,
    boltCount: number,
    boltR: number,
    boltLen: number
  ): void {
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      const cy = Math.cos(a) * boltCircleR;
      const cz = Math.sin(a) * boltCircleR;
      this.addLatheSegment(
        'x',
        cx,
        cy,
        cz,
        [
          [0, boltR],
          [boltLen, boltR * 0.92],
        ],
        6
      );
    }
  }

  addCurvedTubeXY(
    points: Array<[number, number]>,
    cz: number,
    radius: number,
    radialSegs = 12
  ): void {
    const ringCount = points.length;
    const baseIdx = this.verts.length + 1;

    for (let i = 0; i < ringCount; i++) {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(ringCount - 1, i + 1)];
      const tx = next[0] - prev[0];
      const ty = next[1] - prev[1];
      const len = Math.hypot(tx, ty);
      const nx = len > 1e-6 ? -ty / len : 0;
      const ny = len > 1e-6 ? tx / len : 1;
      const [px, py] = points[i];

      for (let s = 0; s < radialSegs; s++) {
        const a = (s / radialSegs) * Math.PI * 2;
        const ca = Math.cos(a) * radius;
        const sa = Math.sin(a) * radius;
        this.addVertex(px + nx * ca, py + ny * ca, cz + sa);
      }
    }

    for (let i = 0; i < ringCount - 1; i++) {
      for (let s = 0; s < radialSegs; s++) {
        const ns = (s + 1) % radialSegs;
        const a = baseIdx + i * radialSegs + s;
        const bIdx = baseIdx + i * radialSegs + ns;
        const c = baseIdx + (i + 1) * radialSegs + ns;
        const d = baseIdx + (i + 1) * radialSegs + s;
        this.lines.push(`f ${a} ${bIdx} ${c} ${d}`);
      }
    }
  }

  toObjString(): string {
    return this.lines.join('\n');
  }
}

/**
 * Generates high-precision Rhinoceros-grade B-Rep tessellated OBJ for the RockShox BoXXer DH Dual-Crown Fork.
 * Uses curved parabolic forged brake arch, post-mount brake bosses, wiper seal collars, and sculpted dual CNC crowns.
 */
export function buildRhinoRockShoxForkObj(): string {
  const b = new ObjMeshBuilder();

  // Left Lower Leg + curved brake arch + post-mount caliper bosses
  b.beginObject('Canela_Esquerda_Lower_Leg_L');
  b.addLatheSegment('y', -55, 0, 0, [
    [0, 13.5],
    [7, 17.5],
    [16, 18.8],
    [82, 20.6],
    [110, 22.0],
    [120, 24.2],
    [125, 22.4],
  ], 24);
  b.addChamferedPlate(-55, 48, -22, 10, 22, 11, 1.8);
  b.addCurvedTubeXY(
    [
      [-52, 112],
      [-36, 121],
      [-18, 127],
      [0, 129],
      [18, 127],
      [36, 121],
      [52, 112],
    ],
    -4,
    6.8,
    12
  );

  // Right Lower Leg + wiper collar
  b.beginObject('Canela_Direita_Lower_Leg_R');
  b.addLatheSegment('y', 55, 0, 0, [
    [0, 13.5],
    [7, 17.5],
    [16, 18.8],
    [82, 20.6],
    [110, 22.0],
    [120, 24.2],
    [125, 22.4],
  ], 24);
  b.addLatheSegment('y', 55, 124, 0, [
    [0, 22.5],
    [5, 21.0],
  ], 24);
  b.addLatheSegment('y', -55, 124, 0, [
    [0, 22.5],
    [5, 21.0],
  ], 24);

  // Forged CNC Lower Crown + pinch clamp rings + tapered steerer
  b.beginObject('Coroa_Inferior_CNC');
  b.addCurvedTubeXY(
    [
      [-55, 134],
      [-28, 132],
      [0, 131],
      [28, 132],
      [55, 134],
    ],
    -4,
    9.2,
    14
  );
  b.addChamferedPlate(0, 134, -8, 42, 14, 24, 3.0);
  b.addLatheSegment('y', -55, 126, 0, [
    [0, 20.5],
    [16, 20.5],
  ], 24);
  b.addLatheSegment('y', 55, 126, 0, [
    [0, 20.5],
    [16, 20.5],
  ], 24);
  b.addLatheSegment('y', 0, 126, -15, [
    [0, 14.3],
    [89, 14.3],
  ], 24);

  // Left Stanchion Tube + Top Air-Spring Cap
  b.beginObject('Bengala_Superior_L');
  b.addLatheSegment('y', -55, 142.5, 0, [
    [0, 17.5],
    [72, 17.5],
    [86, 17.5],
    [92, 15.8],
    [96, 14.2],
  ], 28);

  // Right Stanchion Tube + Compression Damper Dial
  b.beginObject('Bengala_Superior_R');
  b.addLatheSegment('y', 55, 142.5, 0, [
    [0, 17.5],
    [72, 17.5],
    [86, 17.5],
    [92, 15.8],
    [96, 14.2],
  ], 28);

  // Sculpted Upper Crown + Direct-Mount Stem Bosses + Pinch Bolts
  b.beginObject('Coroa_Superior_Forged');
  b.addCurvedTubeXY(
    [
      [-55, 222],
      [-28, 220],
      [0, 219],
      [28, 220],
      [55, 222],
    ],
    -4,
    8.4,
    14
  );
  b.addChamferedPlate(0, 222, -8, 44, 12, 22, 2.8);
  b.addLatheSegment('y', -55, 215.5, 0, [
    [0, 20.0],
    [13, 20.0],
  ], 24);
  b.addLatheSegment('y', 55, 215.5, 0, [
    [0, 20.0],
    [13, 20.0],
  ], 24);
  b.addLatheSegment('y', 0, 228.5, -15, [
    [0, 14.3],
    [22, 14.3],
  ], 24);

  // Maxle Stealth 20x110 Thru-Axle with stepped collars & cam lever
  b.beginObject('Eixo_Passante_Maxle_20x110');
  b.addLatheSegment('x', -78, 15, 0, [
    [0, 13.0],
    [8, 13.0],
    [9, 10.0],
    [147, 10.0],
    [148, 12.2],
    [156, 12.2],
  ], 24);
  b.addCurvedTubeXY(
    [
      [-76, 15],
      [-83, 24],
      [-86, 36],
    ],
    4,
    3.5,
    10
  );

  return b.toObjString();
}

/**
 * Generates high-precision Rhinoceros-grade B-Rep tessellated OBJ for the Frostbite 1MW 800VDC vs Nvidia Rack.
 * Includes blade chassis sled bays, copper busbar standoffs, liquid-cooling manifolds, and finned HVAC radiator.
 */
export function buildRhinoFrostbiteRackObj(): string {
  const b = new ObjMeshBuilder();

  // 800VDC Laminated Copper Busbar Base + Dual Busbar Rails + Insulator Standoffs
  b.beginObject('Barramento_Principal_800VDC_Busbar');
  b.addChamferedPlate(0, 6, 0, 178, 12, 112, 3.0);
  b.addLatheSegment('x', -82, 15, -38, [
    [0, 4.8],
    [164, 4.8],
  ], 18);
  b.addLatheSegment('x', -82, 15, 38, [
    [0, 4.8],
    [164, 4.8],
  ], 18);
  b.addRadialBoltsX(-84, 42, 6, 3.2, 6);

  // Baseline GPU Rack with recessed blade server sled fronts & vertical power manifold
  b.beginObject('Rack_Nvidia_1MW_Baseline');
  b.addChamferedPlate(-47, 83, 0, 68, 136, 90, 3.5);
  for (let bay = 0; bay < 6; bay++) {
    const by = 28 + bay * 22;
    b.addChamferedPlate(-47, by, 44, 58, 14, 6, 1.4);
  }
  b.addLatheSegment('y', -74, 16, 44, [
    [0, 5.2],
    [134, 5.2],
  ], 16);

  // FrostbiteEngine 7nm CMOS Rack with 8 high-density cold-plate blades + twin coolant risers
  b.beginObject('Rack_FrostbiteEngine_7nm_CMOS_Tiles');
  b.addChamferedPlate(47, 83, 0, 68, 136, 90, 3.5);
  for (let bay = 0; bay < 8; bay++) {
    const by = 24 + bay * 16.5;
    b.addChamferedPlate(47, by, 44, 58, 10, 7, 1.2);
  }
  b.addLatheSegment('y', 20, 16, 44, [
    [0, 5.8],
    [134, 5.8],
  ], 18);
  b.addLatheSegment('y', 74, 16, 44, [
    [0, 5.8],
    [134, 5.8],
  ], 18);

  // Top Finned Liquid-Cooling HVAC Heat Exchanger & Return Header Loops
  b.beginObject('Trocador_Calor_HVAC_800VDC_Coolant');
  b.addChamferedPlate(0, 162, 0, 140, 18, 80, 3.0);
  for (let f = -56; f <= 56; f += 14) {
    b.addChamferedPlate(f, 178, 0, 4.5, 16, 68, 0.8);
  }
  b.addCurvedTubeXY(
    [
      [-55, 152],
      [-55, 188],
      [0, 194],
      [55, 188],
      [55, 152],
    ],
    22,
    5.2,
    12
  );

  return b.toObjString();
}

/**
 * Generates high-precision Rhinoceros-grade B-Rep tessellated OBJ for the
 * IAE UGEE1000BR Turbina Nacional a Etanol (7 modular propulsion assemblies).
 * Real hollow intake bellmouth, curved radial impeller blades, twisted axial airfoil stages,
 * bolted annular ethanol combustor with fuel injectors, NGV stator vanes, and convergent exhaust nozzle.
 */
export function buildRhinoIaeUgee1000brTurbineObj(): string {
  const b = new ObjMeshBuilder();

  // 01: Hollow Aerodynamic Bellmouth Intake + Spinner Nose Cone
  b.beginObject('01_Bocal_Admissao_Bellmouth');
  b.addHollowAnnulusX(
    -148,
    0,
    0,
    [
      [0, 62],
      [14, 56],
      [32, 48],
      [48, 46],
    ],
    [
      [0, 54],
      [14, 46],
      [32, 39],
      [48, 38],
    ],
    48
  );
  b.addLatheSegment('x', -144, 0, 0, [
    [0, 3],
    [16, 13],
    [36, 20],
    [48, 22],
  ], 32);

  // 02: Centrifugal Titanium Impeller Hub + 12 Main Curved Blades + 12 Splitter Blades
  b.beginObject('02_Impeller_Centrifugo_Ti6Al4V');
  b.addLatheSegment('x', -100, 0, 0, [
    [0, 22],
    [16, 28],
    [30, 38],
    [40, 44],
  ], 48);
  b.addAirfoilBladeRingX(-82, 22, 50, 22, 3.6, 12, 0.35, 0.95, 14);
  b.addAirfoilBladeRingX(-72, 30, 50, 14, 2.8, 12, 0.55, 0.95, 8);

  // 03: Axial Compressor Rotor Disks + 18 Twisted Airfoil Blades + Central Shaft
  b.beginObject('03_Compressor_Axial_Estagios');
  b.addLatheSegment('x', -60, 0, 0, [
    [0, 28],
    [14, 30],
    [28, 30],
    [42, 28],
  ], 40);
  b.addAirfoilBladeRingX(-48, 27, 48, 14, 2.8, 18, 0.42, 0.88, 2);
  b.addAirfoilBladeRingX(-28, 27, 46, 13, 2.6, 18, -0.35, -0.78, -2);

  // 04: Annular Ethanol Combustor Casing + Bolted Flanges + 8 Fuel Injector Swirl Bosses
  b.beginObject('04_Camara_Combustao_Anular_Etanol');
  b.addHollowAnnulusX(
    -18,
    0,
    0,
    [
      [0, 48],
      [6, 54],
      [18, 57],
      [42, 57],
      [54, 54],
      [60, 48],
    ],
    [
      [0, 40],
      [18, 44],
      [42, 44],
      [60, 40],
    ],
    48
  );
  b.addRadialBoltsX(-18, 51, 12, 2.4, 4);
  b.addRadialBoltsX(38, 51, 12, 2.4, 4);
  b.addRadialBoltsX(6, 56, 8, 4.2, 10);

  // 05: Inconel Nozzle Guide Vane (NGV) Shroud + 18 Aerodynamic Stator Vanes
  b.beginObject('05_Estator_Guia_NGV_Inconel');
  b.addHollowAnnulusX(
    42,
    0,
    0,
    [
      [0, 48],
      [24, 46],
    ],
    [
      [0, 41],
      [24, 40],
    ],
    48
  );
  b.addLatheSegment('x', 42, 0, 0, [
    [0, 24],
    [24, 24],
  ], 32);
  b.addAirfoilBladeRingX(54, 24, 42, 15, 3.0, 18, -0.45, -0.82, 0);

  // 06: Power Turbine Rotor Disk + 20 Twisted High-Expansion Airfoil Blades
  b.beginObject('06_Rotor_Turbina_Potencia');
  b.addLatheSegment('x', 66, 0, 0, [
    [0, 25],
    [15, 29],
    [30, 26],
  ], 40);
  b.addAirfoilBladeRingX(81, 26, 50, 16, 3.2, 20, 0.48, 0.92, 0);

  // 07: Hollow Convergent Thermal Exhaust Diffuser + Inner Exhaust Tailcone Plug
  b.beginObject('07_Difusor_Exaustao_Termico');
  b.addHollowAnnulusX(
    96,
    0,
    0,
    [
      [0, 50],
      [26, 44],
      [52, 37],
    ],
    [
      [0, 43],
      [26, 37],
      [52, 31],
    ],
    48
  );
  b.addLatheSegment('x', 96, 0, 0, [
    [0, 23],
    [22, 17],
    [46, 7],
    [54, 2],
  ], 32);

  return b.toObjString();
}

/**
 * Generates Rhinoceros-grade B-Rep tessellated OBJ for the 6-Axis KUKA CFRP Parallel Gripper Effector.
 */
export function buildRhinoRoboticGripperObj(): string {
  const b = new ObjMeshBuilder();

  b.beginObject('Flange_ISO_9409_KUKA');
  b.addLatheSegment('y', 0, 0, 0, [
    [0, 42],
    [14, 42],
    [18, 34],
  ], 28);

  b.beginObject('Corpo_Atuador_Servo_CFRP');
  b.addChamferedPlate(0, 34, 0, 118, 32, 54, 4.0);
  b.addLatheSegment('x', -52, 34, 0, [
    [0, 8],
    [104, 8],
  ], 16);

  b.beginObject('Dedo_Paralelo_CFRP_Esquerdo');
  b.addCurvedTubeXY(
    [
      [-36, 50],
      [-44, 82],
      [-38, 114],
      [-22, 138],
    ],
    0,
    9.5,
    12
  );
  b.addChamferedPlate(-22, 138, 0, 14, 22, 28, 2.0);

  b.beginObject('Dedo_Paralelo_CFRP_Direito');
  b.addCurvedTubeXY(
    [
      [36, 50],
      [44, 82],
      [38, 114],
      [22, 138],
    ],
    0,
    9.5,
    12
  );
  b.addChamferedPlate(22, 138, 0, 14, 22, 28, 2.0);

  return b.toObjString();
}

/**
 * Generates Rhinoceros-grade B-Rep tessellated OBJ for the LPBF Ti-6Al-4V Topology-Optimized Bracket.
 */
export function buildRhinoLpbfBracketObj(): string {
  const b = new ObjMeshBuilder();

  b.beginObject('Base_Fixacao_LPBF_Ti6Al4V');
  b.addChamferedPlate(0, 7, 0, 136, 14, 76, 3.0);
  b.addLatheSegment('y', -48, 14, 0, [
    [0, 12],
    [8, 12],
  ], 18);
  b.addLatheSegment('y', 48, 14, 0, [
    [0, 12],
    [8, 12],
  ], 18);

  b.beginObject('Trelixa_Estrutural_Topologica');
  b.addCurvedTubeXY(
    [
      [-48, 14],
      [-26, 48],
      [-10, 78],
      [0, 92],
      [10, 78],
      [26, 48],
      [48, 14],
    ],
    -18,
    7.5,
    12
  );
  b.addCurvedTubeXY(
    [
      [-48, 14],
      [-26, 48],
      [-10, 78],
      [0, 92],
      [10, 78],
      [26, 48],
      [48, 14],
    ],
    18,
    7.5,
    12
  );

  b.beginObject('Olhal_Clevis_Aeroespacial');
  b.addLatheSegment('x', -22, 92, 0, [
    [0, 19],
    [44, 19],
  ], 24);
  b.addRadialBoltsX(-24, 0, 1, 8, 48);

  return b.toObjString();
}

/**
 * Generates Rhinoceros-grade B-Rep tessellated OBJ for the SLA UV 405nm Microfluidic Optical Mold.
 */
export function buildRhinoSlaMicrofluidicMoldObj(): string {
  const b = new ObjMeshBuilder();

  b.beginObject('Bloco_Optico_Resina_SLA');
  b.addChamferedPlate(0, 11, 0, 140, 22, 96, 3.2);

  b.beginObject('Canais_Serpentina_Microfluidicos');
  b.addCurvedTubeXY(
    [
      [-52, 23],
      [-36, 23],
      [-28, 30],
      [-12, 23],
      [4, 30],
      [20, 23],
      [36, 30],
      [52, 23],
    ],
    0,
    3.6,
    12
  );
  b.addLatheSegment('y', -52, 22, 0, [
    [0, 7.5],
    [14, 6.2],
  ], 18);
  b.addLatheSegment('y', 52, 22, 0, [
    [0, 7.5],
    [14, 6.2],
  ], 18);

  b.beginObject('Pinos_Alinhamento_Luer');
  for (const [px, pz] of [
    [-56, -34],
    [56, -34],
    [-56, 34],
    [56, 34],
  ]) {
    b.addLatheSegment('y', px, 22, pz, [
      [0, 5.2],
      [11, 4.4],
    ], 16);
  }

  return b.toObjString();
}

/**
 * Generates Rhinoceros-grade B-Rep tessellated OBJ for the 7nm CMOS SoC + CPO Optical Interposer.
 */
export function buildRhinoSocInterposerObj(): string {
  const b = new ObjMeshBuilder();

  b.beginObject('Substrato_Interposer_Silicio_7nm');
  b.addChamferedPlate(0, 6, 0, 150, 12, 150, 2.8);

  b.beginObject('Chiplets_CMOS_HBM_Matriz');
  b.addChamferedPlate(-24, 17, 0, 42, 10, 56, 1.8);
  b.addChamferedPlate(24, 17, 0, 42, 10, 56, 1.8);
  b.addChamferedPlate(-24, 17, -48, 34, 8, 24, 1.2);
  b.addChamferedPlate(24, 17, -48, 34, 8, 24, 1.2);

  b.beginObject('Dissipador_Cobre_IHS_CPO');
  b.addChamferedPlate(0, 25, 0, 112, 6, 92, 2.2);
  for (let fx = -44; fx <= 44; fx += 11) {
    b.addChamferedPlate(fx, 33, 0, 4, 10, 82, 0.7);
  }
  for (const fz of [-24, 0, 24]) {
    b.addLatheSegment('x', 48, 17, fz, [
      [0, 5.2],
      [28, 4.6],
    ], 16);
  }

  return b.toObjString();
}


