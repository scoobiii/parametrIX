import { useEffect, useState } from 'react';
import { ExternalLink, Grid3X3, LayoutGrid, Ruler } from 'lucide-react';
import {
  ANT_GRID_LAYOUT_PRESETS,
  ATLASSIAN_SPACING_TOKENS,
  DESIGN_SYSTEM_REFERENCES,
  FLUENT2_SPACING_4PX,
  IBM_CARBON_SPACING,
  buildUnifiedDesignSnapshot,
  type SpacingScaleEntry,
} from '../kernel/designSystemFoundations';

type SpacingTabId = 'carbon' | 'fluent' | 'atlassian';

const SPACING_SCALES: Record<
  SpacingTabId,
  { label: string; source: string; entries: readonly SpacingScaleEntry[] }
> = {
  carbon: {
    label: 'IBM Carbon (2–64px)',
    source: 'carbondesignsystem.com',
    entries: IBM_CARBON_SPACING,
  },
  fluent: {
    label: 'Fluent 2 (4px)',
    source: 'fluent2.microsoft.design',
    entries: FLUENT2_SPACING_4PX,
  },
  atlassian: {
    label: 'Atlassian (space.*)',
    source: 'atlassian.design',
    entries: ATLASSIAN_SPACING_TOKENS,
  },
};

export function DesignSystemFoundationsSection() {
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [spacingTab, setSpacingTab] = useState<SpacingTabId>('carbon');
  const [gridPresetId, setGridPresetId] = useState<string>(ANT_GRID_LAYOUT_PRESETS[2].id);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const snapshot = buildUnifiedDesignSnapshot(viewportWidth);
  const activeScale = SPACING_SCALES[spacingTab];
  const activeGridPreset =
    ANT_GRID_LAYOUT_PRESETS.find((item) => item.id === gridPresetId) ??
    ANT_GRID_LAYOUT_PRESETS[0];

  return (
    <section aria-labelledby="design-system-foundations-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <LayoutGrid className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Padrões de interface</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{snapshot.activeStandardsCount} sistemas ativos</span>
          </div>
          <h2
            id="design-system-foundations-heading"
            className="font-display text-lg md:text-xl font-semibold text-slate-100"
          >
            Sistema Unificado de Layout, Espaçamento e Grade
          </h2>
          <p className="text-xs md:text-sm text-slate-400 max-w-3xl leading-relaxed">
            Tokens globais aplicados em CSS e TypeScript combinando Apple HIG, Material Design 3,
            Microsoft Fluent 2, IBM Carbon, Atlassian Design e grade responsiva de 24 colunas do
            Ant Design.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono-tabular">
          <span>
            Viewport <strong className="text-slate-100">{snapshot.viewportWidthPx}px</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            M3 <strong className="text-sky-300">{snapshot.material3.sizeClass}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            Ant <strong className="text-slate-100">{snapshot.antBreakpoint.key}</strong> (
            {snapshot.antColumns} col)
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>
            HIG <strong className="text-slate-100">&gt;= {snapshot.higMinTouchPx}px</strong>
          </span>
        </div>
      </div>

      {/* 6 Design System Reference Cards on Ant Design 24-column grid */}
      <div className="ant-grid-24">
        {DESIGN_SYSTEM_REFERENCES.map((ref) => (
          <article
            key={ref.id}
            className="ant-col-24 ant-col-md-12 ant-col-xl-8 ds-inset-card border border-white/10 bg-white/[0.03] flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="tabular-nums">
                  0{ref.order}. {ref.vendor}
                </span>
                <span className="font-mono-tabular text-sky-300 truncate">{ref.cssPrefix}</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">{ref.name}</h3>
              <p className="text-xs leading-relaxed text-slate-400">{ref.summary}</p>
            </div>
            <a
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hig-touch-target inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 hover:text-sky-200 transition-colors w-fit whitespace-nowrap shrink-0"
            >
              <span>Especificação oficial</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </article>
        ))}
      </div>

      {/* Live Ant Design 24-Column Responsive Grid Preview */}
      <div className="space-y-3 border-t border-white/10 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-100">
              Grade Responsiva Ant Design (24 Colunas)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900/80 p-1 border border-white/10">
            {ANT_GRID_LAYOUT_PRESETS.map((preset) => {
              const active = preset.id === activeGridPreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setGridPresetId(preset.id)}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                  }`}
                >
                  {preset.spans.join(' / ')}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Layout ativo: {activeGridPreset.label} · Calha M3{' '}
          <span className="font-mono-tabular text-slate-200">{snapshot.material3.gutterPx}px</span>{' '}
          · Margem M3{' '}
          <span className="font-mono-tabular text-slate-200">{snapshot.material3.marginPx}px</span>{' '}
          · Painéis recomendados:{' '}
          <span className="font-mono-tabular text-slate-200">
            {snapshot.material3.paneCount} ({snapshot.material3.recommendedPaneLayout})
          </span>
        </p>

        <div className="ant-grid-24" aria-label="Prévia ativa da grade de 24 colunas">
          {activeGridPreset.spans.map((span, idx) => (
            <div
              key={`${activeGridPreset.id}-${idx}`}
              className={`ant-col-${span} rounded-lg border border-sky-400/30 bg-sky-500/[0.08] px-3 py-3 text-center`}
            >
              <div className="font-mono-tabular text-xs font-semibold text-sky-200">
                span {span} / 24
              </div>
              <div className="font-mono-tabular text-[11px] text-slate-400 mt-0.5">
                {((span / 24) * 100).toFixed(1)}%
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Spacing Scale Ruler (IBM Carbon / Fluent 2 / Atlassian) */}
      <div className="space-y-3 border-t border-white/10 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-100">
              Escala de Espaçamento ({activeScale.source})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900/80 p-1 border border-white/10">
            {(Object.keys(SPACING_SCALES) as SpacingTabId[]).map((tabId) => {
              const active = spacingTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setSpacingTab(tabId)}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                  }`}
                >
                  {SPACING_SCALES[tabId].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto border border-white/10 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-slate-400">
                <th className="py-2.5 px-3 font-medium">Token</th>
                <th className="py-2.5 px-3 font-medium">Variável CSS</th>
                <th className="py-2.5 px-3 font-medium text-right">Valor</th>
                <th className="py-2.5 px-3 font-medium">Régua</th>
                <th className="py-2.5 px-3 font-medium hidden md:table-cell">Aplicação</th>
              </tr>
            </thead>
            <tbody>
              {activeScale.entries.map((entry) => (
                <tr
                  key={entry.token}
                  className="border-b border-white/5 last:border-b-0 hover:bg-white/[0.02]"
                >
                  <td className="py-2 px-3 font-mono-tabular text-slate-100 whitespace-nowrap">
                    {entry.token}
                  </td>
                  <td className="py-2 px-3 font-mono-tabular text-sky-300 whitespace-nowrap">
                    {entry.cssVar}
                  </td>
                  <td className="py-2 px-3 font-mono-tabular text-slate-200 text-right whitespace-nowrap">
                    {entry.px}px ({entry.rem})
                  </td>
                  <td className="py-2 px-3">
                    <div
                      aria-hidden="true"
                      className="h-2.5 rounded-sm bg-sky-400/75"
                      style={{ width: `var(${entry.cssVar})` }}
                    />
                  </td>
                  <td className="py-2 px-3 text-slate-400 hidden md:table-cell">{entry.usage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
