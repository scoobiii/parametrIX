/**
 * Unified Design System Foundations for ParametrIX
 *
 * Synthesizes six authoritative interface and layout specifications:
 * 1. Apple Human Interface Guidelines (touch targets, safe areas, clarity, focus, motion)
 * 2. Google Material Design 3 (adaptive window-size classes & canonical pane layouts)
 * 3. Microsoft Fluent 2 (strict 4px spatial rhythm)
 * 4. IBM Carbon Design System (2px–64px component spacing scale)
 * 5. Atlassian Design System (semantic project-wide space.* tokens)
 * 6. Ant Design (responsive 24-column grid system)
 */

export type DesignSystemId =
  | 'apple-hig'
  | 'material-3'
  | 'fluent-2'
  | 'ibm-carbon'
  | 'atlassian-design'
  | 'ant-design';

export interface DesignSystemReference {
  id: DesignSystemId;
  order: number;
  vendor: string;
  name: string;
  summary: string;
  url: string;
  cssPrefix: string;
}

export const DESIGN_SYSTEM_REFERENCES: readonly DesignSystemReference[] = [
  {
    id: 'apple-hig',
    order: 1,
    vendor: 'Apple',
    name: 'Human Interface Guidelines',
    summary: 'Alvos táteis >= 44px mobile / 40px desktop, áreas seguras, clareza tipográfica e respeito a prefers-reduced-motion.',
    url: 'https://developer.apple.com/design/human-interface-guidelines',
    cssPrefix: '--hig-*',
  },
  {
    id: 'material-3',
    order: 2,
    vendor: 'Google',
    name: 'Material Design 3 Layout',
    summary: 'Classes de janela adaptáveis (compact a extra-large) com margens, calhas e layouts canônicos multi-painel.',
    url: 'https://m3.material.io/foundations/layout/understanding-layout/overview',
    cssPrefix: '--m3-*',
  },
  {
    id: 'fluent-2',
    order: 3,
    vendor: 'Microsoft',
    name: 'Fluent 2 Spacing (4px)',
    summary: 'Grade espacial estrita baseada em múltiplos de 4px (4px–64px) para ritmo consistente de controles e painéis.',
    url: 'https://fluent2.microsoft.design/layout',
    cssPrefix: '--fluent-*',
  },
  {
    id: 'ibm-carbon',
    order: 4,
    vendor: 'IBM',
    name: 'Carbon Spacing (2px–64px)',
    summary: 'Escala modular spacing-01 (2px) até spacing-10 (64px) para espaçamento interno e entre componentes.',
    url: 'https://carbondesignsystem.com/elements/spacing/overview/',
    cssPrefix: '--carbon-spacing-*',
  },
  {
    id: 'atlassian-design',
    order: 5,
    vendor: 'Atlassian',
    name: 'Atlassian Spacing Tokens',
    summary: 'Tokens semânticos space.0–space.800 para padronizar inset, stack, inline e seções em todo o projeto.',
    url: 'https://atlassian.design/foundations/spacing',
    cssPrefix: '--ds-space-*',
  },
  {
    id: 'ant-design',
    order: 6,
    vendor: 'Ant Group',
    name: 'Ant Design 24-Column Grid',
    summary: 'Sistema de grade responsiva de 24 colunas com spans, offsets e breakpoints xs–xxl para painéis densos CAD/CAM.',
    url: 'https://ant.design/docs/spec/layout',
    cssPrefix: '.ant-grid-24 / .ant-col-*',
  },
];

/* 1. Apple Human Interface Guidelines */
export const APPLE_HIG_GUIDELINES = {
  minTouchTargetMobilePx: 44,
  minTouchTargetDesktopPx: 40,
  minContainerPaddingPx: 16,
  recommendedLineHeightBody: 1.5,
  routineTransitionMs: 180,
  easingCurve: 'cubic-bezier(0.16, 1, 0.3, 1)',
  radiusScalePx: {
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
  },
  contrastMinBody: 4.5,
  contrastMinLarge: 3.0,
} as const;

export function isAppleHigTouchTargetCompliant(
  sizePx: number,
  platform: 'mobile' | 'desktop' = 'mobile'
): boolean {
  const minimum =
    platform === 'mobile'
      ? APPLE_HIG_GUIDELINES.minTouchTargetMobilePx
      : APPLE_HIG_GUIDELINES.minTouchTargetDesktopPx;
  return Number.isFinite(sizePx) && sizePx >= minimum;
}

/* 2. Google Material Design 3 Adaptive Window Size Classes */
export type Material3WindowSizeClass =
  | 'compact'
  | 'medium'
  | 'expanded'
  | 'large'
  | 'extra-large';

export type Material3CanonicalPaneLayout =
  | 'single-pane-feed'
  | 'list-detail'
  | 'supporting-pane';

export interface Material3LayoutSpec {
  sizeClass: Material3WindowSizeClass;
  label: string;
  minWidthPx: number;
  maxWidthPx: number | null;
  columns: number;
  marginPx: number;
  gutterPx: number;
  paneCount: 1 | 2 | 3;
  recommendedPaneLayout: Material3CanonicalPaneLayout;
}

export const MATERIAL3_WINDOW_CLASSES: readonly Material3LayoutSpec[] = [
  {
    sizeClass: 'compact',
    label: 'Compact (< 600px)',
    minWidthPx: 0,
    maxWidthPx: 599,
    columns: 4,
    marginPx: 16,
    gutterPx: 16,
    paneCount: 1,
    recommendedPaneLayout: 'single-pane-feed',
  },
  {
    sizeClass: 'medium',
    label: 'Medium (600–839px)',
    minWidthPx: 600,
    maxWidthPx: 839,
    columns: 8,
    marginPx: 24,
    gutterPx: 16,
    paneCount: 2,
    recommendedPaneLayout: 'list-detail',
  },
  {
    sizeClass: 'expanded',
    label: 'Expanded (840–1199px)',
    minWidthPx: 840,
    maxWidthPx: 1199,
    columns: 12,
    marginPx: 24,
    gutterPx: 24,
    paneCount: 2,
    recommendedPaneLayout: 'list-detail',
  },
  {
    sizeClass: 'large',
    label: 'Large (1200–1599px)',
    minWidthPx: 1200,
    maxWidthPx: 1599,
    columns: 12,
    marginPx: 24,
    gutterPx: 24,
    paneCount: 3,
    recommendedPaneLayout: 'supporting-pane',
  },
  {
    sizeClass: 'extra-large',
    label: 'Extra Large (>= 1600px)',
    minWidthPx: 1600,
    maxWidthPx: null,
    columns: 12,
    marginPx: 32,
    gutterPx: 24,
    paneCount: 3,
    recommendedPaneLayout: 'supporting-pane',
  },
];

export function resolveMaterial3WindowClass(viewportWidthPx: number): Material3LayoutSpec {
  const safeWidth = Number.isFinite(viewportWidthPx) && viewportWidthPx > 0 ? viewportWidthPx : 0;
  for (let i = MATERIAL3_WINDOW_CLASSES.length - 1; i >= 1; i -= 1) {
    const spec = MATERIAL3_WINDOW_CLASSES[i];
    if (safeWidth >= spec.minWidthPx) {
      return spec;
    }
  }
  return MATERIAL3_WINDOW_CLASSES[0];
}

/* 3. Microsoft Fluent 2 — 4px Spacing System */
export interface SpacingScaleEntry {
  token: string;
  cssVar: string;
  px: number;
  rem: string;
  usage: string;
}

export const FLUENT2_SPACING_4PX: readonly SpacingScaleEntry[] = [
  { token: 'none', cssVar: '--fluent-space-none', px: 0, rem: '0rem', usage: 'Sem espaçamento' },
  { token: 'xxs', cssVar: '--fluent-space-xxs', px: 4, rem: '0.25rem', usage: 'Micro-ajuste ícone/texto' },
  { token: 'xs', cssVar: '--fluent-space-xs', px: 8, rem: '0.5rem', usage: 'Gap compacto entre controles' },
  { token: 's', cssVar: '--fluent-space-s', px: 12, rem: '0.75rem', usage: 'Padding interno compacto' },
  { token: 'm', cssVar: '--fluent-space-m', px: 16, rem: '1rem', usage: 'Padding padrão de painéis' },
  { token: 'l', cssVar: '--fluent-space-l', px: 20, rem: '1.25rem', usage: 'Separação entre blocos' },
  { token: 'xl', cssVar: '--fluent-space-xl', px: 24, rem: '1.5rem', usage: 'Calha de grade desktop' },
  { token: 'xxl', cssVar: '--fluent-space-xxl', px: 32, rem: '2rem', usage: 'Separação de seções' },
  { token: 'xxxl', cssVar: '--fluent-space-xxxl', px: 48, rem: '3rem', usage: 'Respiro estrutural amplo' },
  { token: 'hero', cssVar: '--fluent-space-hero', px: 64, rem: '4rem', usage: 'Ritmo vertical de topo' },
];

export function isFluent4pxAligned(px: number): boolean {
  return Number.isFinite(px) && px >= 0 && px % 4 === 0;
}

/* 4. IBM Carbon — Component Spacing Scale (2px to 64px) */
export const IBM_CARBON_SPACING: readonly SpacingScaleEntry[] = [
  { token: 'spacing-01', cssVar: '--carbon-spacing-01', px: 2, rem: '0.125rem', usage: 'Sub-passo óptico de ícones e bordas' },
  { token: 'spacing-02', cssVar: '--carbon-spacing-02', px: 4, rem: '0.25rem', usage: 'Unidade base entre micro-itens' },
  { token: 'spacing-03', cssVar: '--carbon-spacing-03', px: 8, rem: '0.5rem', usage: 'Separação entre controles relacionados' },
  { token: 'spacing-04', cssVar: '--carbon-spacing-04', px: 12, rem: '0.75rem', usage: 'Gap de campos e listas compactas' },
  { token: 'spacing-05', cssVar: '--carbon-spacing-05', px: 16, rem: '1rem', usage: 'Padding padrão de cards e células' },
  { token: 'spacing-06', cssVar: '--carbon-spacing-06', px: 24, rem: '1.5rem', usage: 'Espaçamento entre grupos de dados' },
  { token: 'spacing-07', cssVar: '--carbon-spacing-07', px: 32, rem: '2rem', usage: 'Margem de seção em painéis' },
  { token: 'spacing-08', cssVar: '--carbon-spacing-08', px: 40, rem: '2.5rem', usage: 'Separação entre áreas funcionais' },
  { token: 'spacing-09', cssVar: '--carbon-spacing-09', px: 48, rem: '3rem', usage: 'Divisão de blocos principais' },
  { token: 'spacing-10', cssVar: '--carbon-spacing-10', px: 64, rem: '4rem', usage: 'Teto estrutural de ritmo de página' },
];

/* 5. Atlassian Design System — Project-Wide Semantic Spacing Tokens */
export const ATLASSIAN_SPACING_TOKENS: readonly SpacingScaleEntry[] = [
  { token: 'space.0', cssVar: '--ds-space-0', px: 0, rem: '0rem', usage: 'Zero reset explícito' },
  { token: 'space.025', cssVar: '--ds-space-025', px: 2, rem: '0.125rem', usage: 'Alinhamento óptico fino' },
  { token: 'space.050', cssVar: '--ds-space-050', px: 4, rem: '0.25rem', usage: 'Inline mínimo entre rótulos' },
  { token: 'space.075', cssVar: '--ds-space-075', px: 6, rem: '0.375rem', usage: 'Inline compacto de badges/ações' },
  { token: 'space.100', cssVar: '--ds-space-100', px: 8, rem: '0.5rem', usage: 'Stack e inline padrão' },
  { token: 'space.150', cssVar: '--ds-space-150', px: 12, rem: '0.75rem', usage: 'Inset compacto de cards/inputs' },
  { token: 'space.200', cssVar: '--ds-space-200', px: 16, rem: '1rem', usage: 'Inset base de contêineres' },
  { token: 'space.250', cssVar: '--ds-space-250', px: 20, rem: '1.25rem', usage: 'Inset expandido de painéis' },
  { token: 'space.300', cssVar: '--ds-space-300', px: 24, rem: '1.5rem', usage: 'Separação de grupos e seções' },
  { token: 'space.400', cssVar: '--ds-space-400', px: 32, rem: '2rem', usage: 'Ritmo de layout entre blocos' },
  { token: 'space.500', cssVar: '--ds-space-500', px: 40, rem: '2.5rem', usage: 'Separação ampla de fluxos' },
  { token: 'space.600', cssVar: '--ds-space-600', px: 48, rem: '3rem', usage: 'Seções de topo/rodapé' },
  { token: 'space.800', cssVar: '--ds-space-800', px: 64, rem: '4rem', usage: 'Separação máxima do shell' },
];

/* 6. Ant Design — 24-Column Responsive Grid System */
export type AntGridBreakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

export interface AntGridBreakpointSpec {
  key: AntGridBreakpoint;
  minWidthPx: number;
  gutterPx: number;
}

export const ANT_GRID_COLUMNS = 24;

export const ANT_GRID_BREAKPOINTS: readonly AntGridBreakpointSpec[] = [
  { key: 'xs', minWidthPx: 0, gutterPx: 12 },
  { key: 'sm', minWidthPx: 576, gutterPx: 12 },
  { key: 'md', minWidthPx: 768, gutterPx: 16 },
  { key: 'lg', minWidthPx: 992, gutterPx: 16 },
  { key: 'xl', minWidthPx: 1200, gutterPx: 24 },
  { key: 'xxl', minWidthPx: 1600, gutterPx: 24 },
];

export const ANT_GRID_LAYOUT_PRESETS = [
  { id: '12-12', label: '12 / 12 (Divisão equilibrada)', spans: [12, 12] },
  { id: '8-8-8', label: '8 / 8 / 8 (3 colunas iguais)', spans: [8, 8, 8] },
  { id: '6-12-6', label: '6 / 12 / 6 (Foco central CAD)', spans: [6, 12, 6] },
  { id: '16-8', label: '16 / 8 (Viewport + Inspetor)', spans: [16, 8] },
  { id: '4-20', label: '4 / 20 (Navegação + Área útil)', spans: [4, 20] },
] as const;

export function resolveAntGridBreakpoint(viewportWidthPx: number): AntGridBreakpointSpec {
  const safeWidth = Number.isFinite(viewportWidthPx) && viewportWidthPx > 0 ? viewportWidthPx : 0;
  for (let i = ANT_GRID_BREAKPOINTS.length - 1; i >= 1; i -= 1) {
    const bp = ANT_GRID_BREAKPOINTS[i];
    if (safeWidth >= bp.minWidthPx) {
      return bp;
    }
  }
  return ANT_GRID_BREAKPOINTS[0];
}

export function clampAntGridSpan(span: number): number {
  if (!Number.isFinite(span)) return ANT_GRID_COLUMNS;
  return Math.max(1, Math.min(ANT_GRID_COLUMNS, Math.round(span)));
}

export function clampAntGridOffset(offset: number): number {
  if (!Number.isFinite(offset)) return 0;
  return Math.max(0, Math.min(ANT_GRID_COLUMNS - 1, Math.round(offset)));
}

export function resolveAntGridSpanPercent(span: number): number {
  const clamped = clampAntGridSpan(span);
  return Number(((clamped / ANT_GRID_COLUMNS) * 100).toFixed(4));
}

export interface UnifiedDesignSnapshot {
  viewportWidthPx: number;
  material3: Material3LayoutSpec;
  antBreakpoint: AntGridBreakpointSpec;
  antColumns: number;
  higMinTouchPx: number;
  fluentBaseUnitPx: 4;
  carbonMinPx: 2;
  carbonMaxPx: 64;
  atlassianTokenCount: number;
  activeStandardsCount: number;
}

export function buildUnifiedDesignSnapshot(viewportWidthPx: number): UnifiedDesignSnapshot {
  const safeWidth = Number.isFinite(viewportWidthPx) && viewportWidthPx >= 0 ? viewportWidthPx : 0;
  const material3 = resolveMaterial3WindowClass(safeWidth);
  const antBreakpoint = resolveAntGridBreakpoint(safeWidth);
  const higMinTouchPx =
    material3.sizeClass === 'compact'
      ? APPLE_HIG_GUIDELINES.minTouchTargetMobilePx
      : APPLE_HIG_GUIDELINES.minTouchTargetDesktopPx;

  return {
    viewportWidthPx: safeWidth,
    material3,
    antBreakpoint,
    antColumns: ANT_GRID_COLUMNS,
    higMinTouchPx,
    fluentBaseUnitPx: 4,
    carbonMinPx: 2,
    carbonMaxPx: 64,
    atlassianTokenCount: ATLASSIAN_SPACING_TOKENS.length,
    activeStandardsCount: DESIGN_SYSTEM_REFERENCES.length,
  };
}
