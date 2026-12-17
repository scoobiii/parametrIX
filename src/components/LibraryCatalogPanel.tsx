import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Box,
  Briefcase,
  Check,
  ChevronDown,
  Cloud,
  Cpu,
  FolderOpen,
  Globe,
  Link2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  LIBRARY_CATEGORIES,
  filterLibraryItems,
  resolveLibraryPreset,
  type LibraryCatalogItem,
  type LibraryCategoryId,
} from '../kernel/libraryCatalog';
import { ASTRA_FABLE_DESIGN_BRIEF } from '../kernel/astraFableDoctrine';
import {
  CERTIFIED_CAD_MODELS,
  loadCertifiedCadModel,
  type CertifiedCadModelSpec,
} from '../kernel/certifiedCadModels';
import {
  GAS_TURBINE_HIX_PIPELINE,
  GAS_TURBINE_PROOF_MATRIX,
  GAS_TURBINE_STANDARDS,
  TURBOMACHINERY_OPEN_SOURCE_REFS,
} from '../kernel/turbomachineryCatalog';
import { parseUploadedCadOrImageFile, type FullWorkspacePreset } from '../kernel/workspacePresets';
import {
  downloadDriveFileContent,
  listDriveCadFiles,
} from '../services/googleDriveProjects';
import type {
  EngineeringArea,
  GoogleDriveFolderFile,
  ImportedCadModel,
} from '../types/cad';
import type { SavedCadProject } from '../services/userWorkspaceStore';

interface UnifiedLibraryRemoteSnapshot {
  libraryName: string;
  totalEntries: number;
  presetsCount: number;
  savedProjectsCount: number;
  hasCd1Library: boolean;
  cd1Summary?: {
    surveyStatus: string;
    visionStatus: string;
    sectorsCount: number;
    photosCount: number;
    visionObjectsCount: number;
    qfieldBatchesCount: number;
    vucHash: string;
    updatedAt: string;
  } | null;
  entries?: {
    id: string;
    origin: string;
    presetId: string;
    title: string;
    categoryLabel: string;
    standardBadge: string;
    storage: string;
    verificationStatus: string;
    vucHash: string | null;
    updatedAt: string | null;
  }[];
  certificate?: { vuc_id?: string };
}

interface CatalogSearchHit {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

interface LibraryCatalogPanelProps {
  activePresetId?: string;
  googleUserEmail: string | null;
  googleAccessToken: string | null;
  sessionToken: string | null;
  onConnectGoogleDrive: () => Promise<string | null | void>;
  onExportPresetToArea: (
    preset: FullWorkspacePreset,
    target: EngineeringArea | 'erp'
  ) => void;
  onSavePresetToProjects: (preset: FullWorkspacePreset) => Promise<void>;
  onLoadImportedCad: (model: ImportedCadModel, target?: EngineeringArea | 'erp') => void;
  onSimulateGanPreset?: (preset: FullWorkspacePreset) => void;
  onOpenCd1Survey?: () => void;
  savedProjects?: SavedCadProject[];
  activeProjectId?: string | null;
  onLoadSavedProject?: (project: SavedCadProject) => void;
}

type SortMode = 'curated' | 'all' | 'gan';
type SoftwareFilterId =
  | 'all'
  | 'nurbs'
  | 'step'
  | 'inventor'
  | 'rhino'
  | 'ifc'
  | 'dxf'
  | 'stl';

const SOFTWARE_FILTER_OPTIONS: {
  id: SoftwareFilterId;
  label: string;
  tokens: string[];
}[] = [
  { id: 'all', label: 'Todos os formatos', tokens: [] },
  { id: 'nurbs', label: 'ParametrIX NURBS', tokens: ['nurbs', 'parametric', 'paramétrico'] },
  { id: 'step', label: 'STEP AP214 / AP203', tokens: ['step'] },
  { id: 'inventor', label: 'Autodesk Inventor (.IPT)', tokens: ['inventor', 'ipt', 'boxxer', 'fork'] },
  { id: 'rhino', label: 'Rhino (.3DM)', tokens: ['rhino', '3dm', 'shell', 'waffle'] },
  { id: 'ifc', label: 'IFC BIM', tokens: ['ifc', 'bim'] },
  { id: 'dxf', label: 'DXF / CNC', tokens: ['dxf', 'cnc', 'flange', 'gear'] },
  { id: 'stl', label: 'STL / LPBF & SLA', tokens: ['stl', 'lpbf', 'sla'] },
];

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: 'curated', label: 'Destaques' },
  { id: 'all', label: 'Catálogo completo' },
  { id: 'gan', label: 'Ref. GAN controlada' },
];

function formatLibraryCadLine(item: LibraryCatalogItem): string {
  switch (item.categoryId) {
    case 'ciclismo-mobilidade':
      return 'ParametrIX NURBS, STEP AP214, Inventor (.IPT)';
    case 'aeroespacial':
      return 'ParametrIX NURBS, STEP AP214, malhas trianguladas (sem B-Rep implícito)';
    case 'industrial-cnc':
      return 'ParametrIX NURBS, STEP, DXF 2D/3D';
    case 'arquitetura-bim':
      return 'ParametrIX NURBS, Rhino (.3DM), IFC BIM';
    case 'robotica':
      return 'ParametrIX NURBS, STEP, KUKA KRL';
    case 'aditiva':
      return 'ParametrIX NURBS, STL Binário, LPBF / SLA';
    case 'datacenter-cmos':
      return 'ParametrIX NURBS, STEP AP214, Térmico CMOS';
  }
}

function formatMaterialLabel(finish: LibraryCatalogItem['materialFinish']): string {
  switch (finish) {
    case 'titanium':
      return 'Titânio Ti-6Al-4V';
    case 'aluminum':
      return 'Alumínio 7075-T6';
    case 'oak':
      return 'Madeira Lamelada / BIM';
    case 'clay':
      return 'Modelo Argila Industrial';
    case 'carbon-fiber':
      return 'Fibra de Carbono CFRP';
    case 'glass':
      return 'Resina / Vidro Óptico';
    case 'matte-plastic':
      return 'Polímero Técnico Fosco';
    default:
      return finish;
  }
}

const ProductStudioPreview: React.FC<{
  item: LibraryCatalogItem;
  size?: 'card' | 'detail';
}> = ({ item, size = 'card' }) => {
  const strokeAccent =
    item.isDeterministicGanReference
      ? '#34d399'
      : item.categoryId === 'aeroespacial'
        ? '#38bdf8'
        : item.categoryId === 'aditiva'
          ? '#f59e0b'
          : '#60a5fa';

  const gradAlloy = `alloy-${item.id}-${size}`;
  const gradDark = `dark-${item.id}-${size}`;
  const gradGlow = `glow-${item.id}-${size}`;
  const gradCopper = `copper-${item.id}-${size}`;

  const renderSchematic = () => {
    switch (item.presetId) {
      case 'preset-dh-fork':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Tapered forged steerer + upper & lower CNC crowns */}
            <path d="M150 18 L170 18 L173 78 L147 78 Z" fill={`url(#${gradAlloy})`} stroke="#cbd5e1" strokeWidth="1.2" />
            <path d="M94 32 Q160 25 226 32 L226 42 Q160 36 94 42 Z" fill={`url(#${gradDark})`} stroke="#94a3b8" strokeWidth="1.3" />
            <path d="M94 68 Q160 61 226 68 L226 80 Q160 73 94 80 Z" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.4" />
            {/* Fast Black Stanchions with specular highlight */}
            <rect x="106" y="34" width="14" height="92" rx="3" fill={`url(#${gradDark})`} stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="200" y="34" width="14" height="92" rx="3" fill={`url(#${gradDark})`} stroke="#94a3b8" strokeWidth="1.2" />
            <line x1="110" y1="38" x2="110" y2="120" stroke="rgba(248,250,252,0.35)" strokeWidth="1.4" />
            <line x1="204" y1="38" x2="204" y2="120" stroke="rgba(248,250,252,0.35)" strokeWidth="1.4" />
            {/* Dust wiper seals */}
            <rect x="103" y="121" width="20" height="6" rx="2" fill={strokeAccent} opacity="0.85" />
            <rect x="197" y="121" width="20" height="6" rx="2" fill={strokeAccent} opacity="0.85" />
            {/* Cast magnesium lowers + parabolic forged brake arch */}
            <path d="M101 127 L125 127 L122 190 L103 190 Z" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.5" />
            <path d="M195 127 L219 127 L217 190 L198 190 Z" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.5" />
            <path d="M121 136 Q160 112 199 136 L197 148 Q160 125 123 148 Z" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.4" />
            {/* 200mm slotted disc brake rotor hint */}
            <circle cx="96" cy="176" r="24" fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="2.4" strokeDasharray="6 3" />
            {/* Maxle Stealth 20x110 Thru-Axle */}
            <rect x="92" y="182" width="136" height="9" rx="3.5" fill={`url(#${gradAlloy})`} stroke="#f8fafc" strokeWidth="1.3" />
            <path d="M92 186 L82 174" stroke={strokeAccent} strokeWidth="3" />
          </g>
        );
      case 'preset-iae-ugee1000br':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Cutaway aerodynamic outer nacelle + bellmouth */}
            <path d="M40 58 C58 66, 76 74, 98 74 L214 66 L278 86 L278 134 L214 154 L98 146 C76 146, 58 154, 40 162 C47 136, 47 84, 40 58 Z" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.5" />
            {/* Inner aerodynamic intake bellmouth & nose spinner cone */}
            <path d="M44 64 C62 74, 78 80, 96 80 L96 140 C78 140, 62 146, 44 156 Z" fill={`url(#${gradAlloy})`} opacity="0.5" stroke="#94a3b8" strokeWidth="1.1" />
            <path d="M52 110 L86 92 L86 128 Z" fill={`url(#${gradAlloy})`} stroke="#e2e8f0" strokeWidth="1.3" />
            {/* Stage 2: Centrifugal Titanium Impeller swept vanes */}
            <ellipse cx="102" cy="110" rx="11" ry="34" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.5" />
            {[-24, -14, -4, 6, 16, 26].map((dy) => (
              <path key={dy} d={`M92 ${110 + dy * 0.65} Q104 ${110 + dy * 0.9} 112 ${110 + dy}`} fill="none" stroke={strokeAccent} strokeWidth="1.5" />
            ))}
            {/* Stage 3: Axial Compressor 2-stage airfoils */}
            {[124, 140].map((cx) => (
              <g key={cx}>
                <ellipse cx={cx} cy="110" rx="6" ry="30" fill={`url(#${gradDark})`} stroke={strokeAccent} strokeWidth="1.3" />
                {[-20, -10, 0, 10, 20].map((dy) => (
                  <line key={dy} x1={cx - 4} y1={110 + dy - 3} x2={cx + 4} y2={110 + dy + 3} stroke="#e2e8f0" strokeWidth="1.3" />
                ))}
              </g>
            ))}
            {/* Stage 4: Annular Ethanol Combustor + Flame Core + Fuel Injectors */}
            <path d="M154 74 L198 74 L204 82 L204 138 L198 146 L154 146 L148 138 L148 82 Z" fill={`url(#${gradCopper})`} stroke="#f59e0b" strokeWidth="1.6" />
            <ellipse cx="176" cy="110" rx="18" ry="18" fill={`url(#${gradGlow})`} opacity="0.45" />
            <rect x="166" y="64" width="6" height="10" rx="1.5" fill="#cbd5e1" />
            <rect x="180" y="64" width="6" height="10" rx="1.5" fill="#cbd5e1" />
            {/* Stage 5 & 6: Inconel NGV Stator + Power Turbine Rotor */}
            <ellipse cx="216" cy="110" rx="7" ry="30" fill={`url(#${gradDark})`} stroke="#a78bfa" strokeWidth="1.4" />
            <ellipse cx="232" cy="110" rx="8" ry="32" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.5" />
            {/* Stage 7: Convergent Exhaust Diffuser + Tailcone */}
            <path d="M242 82 L280 94 L280 126 L242 138 Z" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.4" />
            <path d="M246 98 L272 110 L246 122 Z" fill={`url(#${gradAlloy})`} stroke="#94a3b8" strokeWidth="1.1" />
          </g>
        );
      case 'preset-brayton-gas-turbine':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Outer industrial casing & bellmouth */}
            <path d="M36 60 L82 72 L212 68 L282 88 L282 132 L212 152 L82 148 L36 160 Z" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.5" />
            {/* Rotor central drive shaft */}
            <rect x="46" y="103" width="218" height="14" rx="3" fill={`url(#${gradAlloy})`} stroke="#e2e8f0" strokeWidth="1.2" />
            {/* Axial compressor 4-stage airfoil discs */}
            {[76, 92, 108, 124].map((cx, idx) => {
              const r = 34 - idx * 3;
              return (
                <g key={cx}>
                  <ellipse cx={cx} cy="110" rx="5.5" ry={r} fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.3" />
                  <line x1={cx - 3} y1={110 - r + 5} x2={cx + 3} y2={110 - r + 11} stroke="#f8fafc" strokeWidth="1.1" />
                  <line x1={cx - 3} y1={110 + r - 11} x2={cx + 3} y2={110 + r - 5} stroke="#f8fafc" strokeWidth="1.1" />
                </g>
              );
            })}
            {/* Annular Natural Gas Combustor */}
            <path d="M138 74 L190 74 L196 82 L196 138 L190 146 L138 146 L132 138 L132 82 Z" fill={`url(#${gradCopper})`} stroke="#f59e0b" strokeWidth="1.5" />
            <ellipse cx="164" cy="110" rx="18" ry="15" fill={`url(#${gradGlow})`} opacity="0.55" />
            {/* Dual gas fuel manifold nozzles */}
            <rect x="148" y="64" width="6" height="10" rx="1.5" fill="#fbbf24" />
            <rect x="172" y="64" width="6" height="10" rx="1.5" fill="#fbbf24" />
            {/* 2-Stage Axial Power Turbine */}
            {[206, 224].map((tx, idx) => (
              <ellipse key={tx} cx={tx} cy="110" rx="6.5" ry={30 + idx * 4} fill={`url(#${gradAlloy})`} stroke="#a78bfa" strokeWidth="1.4" />
            ))}
            {/* Exhaust Diffuser */}
            <path d="M236 84 L282 96 L282 124 L236 136 Z" fill={`url(#${gradDark})`} stroke={strokeAccent} strokeWidth="1.3" />
          </g>
        );
      case 'preset-aero-titanium':
        return (
          <g transform="translate(160,110)" strokeLinecap="round" strokeLinejoin="round">
            <circle r="72" fill={`url(#${gradDark})`} stroke="#334155" strokeWidth="1.4" />
            {Array.from({ length: 14 }).map((_, i) => {
              const angle = i * (360 / 14);
              return (
                <path
                  key={angle}
                  d="M0,-16 C16,-32 42,-46 64,-58 C52,-32 32,-16 14,-8 Z"
                  transform={`rotate(${angle})`}
                  fill={`url(#${gradAlloy})`}
                  stroke={strokeAccent}
                  strokeWidth="1.3"
                />
              );
            })}
            <circle r="24" fill={`url(#${gradDark})`} stroke="#e2e8f0" strokeWidth="1.8" />
            <circle r="10" fill="#020617" stroke={strokeAccent} strokeWidth="1.5" />
          </g>
        );
      case 'preset-gear-m2-z24':
        return (
          <g transform="translate(160,110)" strokeLinecap="round" strokeLinejoin="round">
            <circle r="72" fill="none" stroke={strokeAccent} strokeWidth="0.9" strokeDasharray="4 4" opacity="0.7" />
            {Array.from({ length: 24 }).map((_, i) => (
              <path
                key={i}
                d="M-3.4,-56 L-2.4,-70 L2.4,-70 L3.4,-56 Z"
                transform={`rotate(${i * 15})`}
                fill={`url(#${gradAlloy})`}
                stroke="#cbd5e1"
                strokeWidth="1"
              />
            ))}
            <circle r="56" fill={`url(#${gradAlloy})`} stroke="#e2e8f0" strokeWidth="1.6" />
            <circle r="41" fill={`url(#${gradDark})`} stroke="#475569" strokeWidth="1.3" />
            {[0, 90, 180, 270].map((deg) => (
              <circle
                key={deg}
                cx="0"
                cy="-29"
                r="7.5"
                transform={`rotate(${deg})`}
                fill="#020617"
                stroke="#64748b"
                strokeWidth="1.2"
              />
            ))}
            <circle r="15" fill={`url(#${gradDark})`} stroke={strokeAccent} strokeWidth="1.8" />
            <circle r="11" fill="#020617" />
            <rect x="-3.5" y="-17" width="7" height="6" fill="#020617" stroke={strokeAccent} strokeWidth="1.1" />
          </g>
        );
      case 'preset-cnc-flange':
        return (
          <g transform="translate(160,110)" strokeLinecap="round" strokeLinejoin="round">
            <circle r="68" fill={`url(#${gradAlloy})`} stroke="#e2e8f0" strokeWidth="1.7" />
            <circle r="58" fill={`url(#${gradDark})`} stroke="#475569" strokeWidth="1.1" />
            <circle r="46" fill="none" stroke={strokeAccent} strokeWidth="1.1" strokeDasharray="5 4" />
            <circle r="31" fill={`url(#${gradAlloy})`} stroke="#cbd5e1" strokeWidth="1.3" />
            <circle r="20" fill="#020617" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="-4" y="-26" width="8" height="7" fill="#020617" stroke={strokeAccent} strokeWidth="1.2" />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <circle cx="0" cy="-46" r="7.5" fill="#020617" stroke={strokeAccent} strokeWidth="1.4" />
                <circle cx="0" cy="-46" r="4" fill="#334155" />
              </g>
            ))}
          </g>
        );
      case 'preset-bim-dome':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M46 164 Q160 28 274 164 Z" fill={`url(#${gradDark})`} stroke={strokeAccent} strokeWidth="1.8" />
            <path d="M68 164 Q160 50 252 164" fill="none" stroke="#cbd5e1" strokeWidth="1.3" />
            <path d="M94 164 Q160 74 226 164" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
            <path d="M122 164 Q160 100 198 164" fill="none" stroke="#64748b" strokeWidth="1.1" />
            <line x1="160" y1="96" x2="160" y2="164" stroke={strokeAccent} strokeWidth="1.4" />
            <line x1="80" y1="132" x2="240" y2="132" stroke={strokeAccent} strokeWidth="1.2" opacity="0.8" />
            <line x1="106" y1="104" x2="214" y2="104" stroke="#94a3b8" strokeWidth="1.1" />
          </g>
        );
      case 'preset-robot-6axis':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="160" cy="40" rx="34" ry="11" fill={`url(#${gradAlloy})`} stroke="#e2e8f0" strokeWidth="1.4" />
            <rect x="132" y="40" width="56" height="24" rx="4" fill={`url(#${gradDark})`} stroke="#94a3b8" strokeWidth="1.3" />
            <rect x="102" y="66" width="116" height="24" rx="5" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.6" />
            <path d="M114 90 C102 118, 102 142, 120 176 L136 172 C122 142, 122 118, 132 90 Z" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.5" />
            <path d="M206 90 C218 118, 218 142, 200 176 L184 172 C198 142, 198 118, 188 90 Z" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.5" />
            <circle cx="160" cy="78" r="6" fill={strokeAccent} />
          </g>
        );
      case 'preset-metal-powder':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M62 168 L62 56 L118 56 L250 132 L250 168 Z" fill={`url(#${gradAlloy})`} stroke="#e2e8f0" strokeWidth="1.6" />
            <path d="M88 150 L88 80 L156 150 Z" fill="#020617" stroke={strokeAccent} strokeWidth="1.5" />
            <path d="M174 150 L132 108 L206 150 Z" fill="#020617" stroke={strokeAccent} strokeWidth="1.5" />
            <circle cx="88" cy="70" r="8" fill="#020617" stroke="#e2e8f0" strokeWidth="1.5" />
            <circle cx="226" cy="150" r="8" fill="#020617" stroke="#e2e8f0" strokeWidth="1.5" />
          </g>
        );
      case 'preset-resin-sla':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="62" y="56" width="196" height="108" rx="12" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.6" />
            <path d="M88 104 H122 Q132 76 146 76 H174 Q188 76 198 104 H232" fill="none" stroke={strokeAccent} strokeWidth="4.5" />
            <path d="M88 104 H122 Q132 76 146 76 H174 Q188 76 198 104 H232" fill="none" stroke="#f8fafc" strokeWidth="1.2" opacity="0.7" />
            <circle cx="88" cy="104" r="9" fill="#020617" stroke={strokeAccent} strokeWidth="1.6" />
            <circle cx="232" cy="104" r="9" fill="#020617" stroke={strokeAccent} strokeWidth="1.6" />
            {[82, 238].map((x) =>
              [74, 146].map((y) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r="5.5" fill={`url(#${gradAlloy})`} stroke="#94a3b8" strokeWidth="1.2" />
              ))
            )}
          </g>
        );
      case 'preset-frostbite-rack':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Copper 800VDC busbar + twin liquid cooled racks + finned HVAC header */}
            <rect x="70" y="176" width="180" height="12" rx="3" fill={`url(#${gradCopper})`} stroke="#f59e0b" strokeWidth="1.3" />
            <rect x="78" y="48" width="76" height="126" rx="4" fill={`url(#${gradDark})`} stroke="#94a3b8" strokeWidth="1.4" />
            <rect x="166" y="48" width="76" height="126" rx="4" fill={`url(#${gradDark})`} stroke={strokeAccent} strokeWidth="1.5" />
            {[60, 82, 104, 126, 148].map((y) => (
              <g key={y}>
                <rect x="86" y={y} width="60" height="14" rx="2" fill={`url(#${gradAlloy})`} opacity="0.75" />
                <rect x="174" y={y} width="60" height="14" rx="2" fill={`url(#${gradAlloy})`} />
                <line x1="178" y1={y + 7} x2="220" y2={y + 7} stroke={strokeAccent} strokeWidth="1.6" />
              </g>
            ))}
            <path d="M104 48 Q160 22 216 48" fill="none" stroke="#38bdf8" strokeWidth="4" />
          </g>
        );
      case 'preset-cd1-gpa-osasco':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* SP-330 Via Anhanguera reference corridor */}
            <line x1="28" y1="184" x2="292" y2="184" stroke="#64748b" strokeWidth="2.4" strokeDasharray="6 4" />
            {/* Bloco A (L00 + L01) */}
            <rect x="44" y="54" width="118" height="110" rx="4" fill={`url(#${gradDark})`} stroke="#38bdf8" strokeWidth="1.6" />
            <rect x="52" y="64" width="102" height="44" rx="3" fill={`url(#${gradAlloy})`} stroke="#0ea5e9" strokeWidth="1.2" opacity="0.85" />
            <text x="103" y="90" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="monospace">BLOCO A</text>
            <text x="103" y="138" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">L00 · L01</text>
            {/* Bloco B */}
            <rect x="172" y="54" width="66" height="52" rx="4" fill={`url(#${gradDark})`} stroke="#22c55e" strokeWidth="1.5" />
            <text x="205" y="84" textAnchor="middle" fill="#bbf7d0" fontSize="9" fontFamily="monospace">BLOCO B</text>
            {/* Bloco C */}
            <rect x="172" y="114" width="66" height="50" rx="4" fill={`url(#${gradDark})`} stroke="#f59e0b" strokeWidth="1.5" />
            <text x="205" y="143" textAnchor="middle" fill="#fde68a" fontSize="9" fontFamily="monospace">BLOCO C</text>
            {/* Apoio */}
            <rect x="246" y="72" width="40" height="74" rx="4" fill={`url(#${gradAlloy})`} stroke="#94a3b8" strokeWidth="1.3" />
            <text x="266" y="112" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontFamily="monospace">APOIO</text>
            {/* CD1-LOCAL-001 origin crosshair */}
            <circle cx="44" cy="164" r="4.5" fill="none" stroke={strokeAccent} strokeWidth="1.6" />
            <circle cx="44" cy="164" r="1.5" fill={strokeAccent} />
          </g>
        );
      default:
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="72" y="54" width="176" height="114" rx="9" fill={`url(#${gradDark})`} stroke="#cbd5e1" strokeWidth="1.6" />
            <rect x="96" y="76" width="48" height="68" rx="4" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.5" />
            <rect x="176" y="76" width="48" height="68" rx="4" fill={`url(#${gradAlloy})`} stroke={strokeAccent} strokeWidth="1.5" />
            {[86, 98, 110, 122, 134].map((y) => (
              <line key={y} x1="146" y1={y} x2="174" y2={y} stroke="#f59e0b" strokeWidth="1.8" />
            ))}
            <circle cx="236" cy="110" r="6" fill={strokeAccent} />
          </g>
        );
    }
  };

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-b from-[#1a2230] via-[#131924] to-[#0e131c] border-b border-white/8 ${
        size === 'detail' ? 'aspect-[4/3] rounded-xl border' : 'aspect-[4/3]'
      }`}
    >
      <svg
        viewBox="0 0 320 220"
        className="w-full h-full select-none"
        role="img"
        aria-label={`Prévia CAD de ${item.title}`}
      >
        <defs>
          <pattern id={`grid-${item.id}-${size}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="0.8" />
          </pattern>
          <linearGradient id={gradAlloy} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="45%" stopColor="#475569" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
          <linearGradient id={gradDark} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="55%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <linearGradient id={gradCopper} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.65" />
            <stop offset="60%" stopColor="#92400e" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#451a03" stopOpacity="0.85" />
          </linearGradient>
          <radialGradient id={gradGlow} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="220" fill={`url(#grid-${item.id}-${size})`} />
        {renderSchematic()}
        {/* Clean CAD axis triad bottom-left */}
        <g transform="translate(22, 194)" strokeWidth="1.6" strokeLinecap="round">
          <line x1="0" y1="0" x2="15" y2="0" stroke="#f87171" />
          <line x1="0" y1="0" x2="0" y2="-15" stroke="#4ade80" />
          <line x1="0" y1="0" x2="-9" y2="7" stroke="#60a5fa" />
        </g>
      </svg>
    </div>
  );
};

export const LibraryCatalogPanel: React.FC<LibraryCatalogPanelProps> = ({
  activePresetId,
  googleUserEmail,
  googleAccessToken,
  sessionToken,
  onConnectGoogleDrive,
  onExportPresetToArea,
  onSavePresetToProjects,
  onLoadImportedCad,
  onSimulateGanPreset,
  onOpenCd1Survey,
  savedProjects = [],
  activeProjectId = null,
  onLoadSavedProject,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<LibraryCategoryId | 'all'>('all');
  const [softwareFilter, setSoftwareFilter] = useState<SoftwareFilterId>('all');
  const [sortMode, setSortMode] = useState<SortMode>('curated');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<'sort' | 'category' | 'software' | null>(null);
  const [showImportDrawer, setShowImportDrawer] = useState(false);

  const [cadUrlInput, setCadUrlInput] = useState('');
  const [catalogHits, setCatalogHits] = useState<CatalogSearchHit[]>([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<GoogleDriveFolderFile[]>([]);
  const [driveBusy, setDriveBusy] = useState(false);
  const [selectedDriveId, setSelectedDriveId] = useState<string | null>(null);
  const [showCertifiedStep, setShowCertifiedStep] = useState(false);
  const [selectedCertifiedId, setSelectedCertifiedId] = useState<string | null>(null);
  const [showTurboStack, setShowTurboStack] = useState(false);
  const [turboLibsDiag, setTurboLibsDiag] = useState<{
    binaries?: Record<string, { available: boolean; version?: string }>;
    pythonModules?: Record<string, { available: boolean; version?: string; packageName?: string }>;
    honestLimits?: string[];
  } | null>(null);
  const [unifiedLibrary, setUnifiedLibrary] = useState<UnifiedLibraryRemoteSnapshot | null>(null);
  const [mcpLibraryBusy, setMcpLibraryBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filterBarRef = useRef<HTMLDivElement | null>(null);

  const loadUnifiedLibrary = useCallback(async () => {
    try {
      const r = await fetch('/api/library/unified');
      if (r.ok) {
        const data = (await r.json()) as UnifiedLibraryRemoteSnapshot;
        setUnifiedLibrary(data);
      }
    } catch {
      // Offline mode keeps local presets + savedProjects functional
    }
  }, []);

  const handleTestMcpLibraryList = useCallback(async () => {
    setMcpLibraryBusy(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: { name: 'parametrix_library_list', arguments: { origin: 'all' } },
        }),
      });
      const json = (await resp.json()) as {
        result?: { structuredContent?: UnifiedLibraryRemoteSnapshot };
        error?: { message?: string };
      };
      if (json.error) {
        throw new Error(json.error.message || 'Falha na chamada MCP parametrix_library_list.');
      }
      const sc = json.result?.structuredContent;
      if (sc) {
        setUnifiedLibrary(sc);
        setStatusMsg(
          `MCP parametrix_library_list OK · ${sc.totalEntries} itens (${sc.presetsCount} presets incl. CD1 + ${sc.savedProjectsCount} projetos SQLite) · VUC ${sc.certificate?.vuc_id ?? 'PASS'}`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao consultar Biblioteca via MCP.');
    } finally {
      setMcpLibraryBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadUnifiedLibrary();
    void fetch('/api/diagnostics/turbomachinery-libs')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setTurboLibsDiag(d);
      })
      .catch(() => {});
  }, [loadUnifiedLibrary]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filteredItems = useMemo(() => {
    const base = filterLibraryItems(selectedCategory, searchQuery);
    const activeSoftware = SOFTWARE_FILTER_OPTIONS.find((opt) => opt.id === softwareFilter);

    const bySoftware =
      !activeSoftware || activeSoftware.id === 'all'
        ? base
        : base.filter((item) => {
            const haystack = [
              item.title,
              item.standardBadge,
              item.summary,
              item.catalogSearchTags,
              formatLibraryCadLine(item),
              ...item.keySpecs,
            ]
              .join(' ')
              .toLowerCase();
            return activeSoftware.tokens.some((tk) => haystack.includes(tk));
          });

    if (sortMode === 'gan') {
      return bySoftware.filter((item) => item.isDeterministicGanReference);
    }
    if (sortMode === 'curated' && selectedCategory === 'all' && !searchQuery.trim() && softwareFilter === 'all') {
      return [...bySoftware].sort(
        (a, b) =>
          Number(b.isDeterministicGanReference) - Number(a.isDeterministicGanReference) ||
          Number(b.isCategoryBest) - Number(a.isCategoryBest)
      );
    }
    return bySoftware;
  }, [selectedCategory, searchQuery, softwareFilter, sortMode]);

  const selectedItem = useMemo(
    () => (selectedItemId ? filteredItems.find((it) => it.id === selectedItemId) ?? filterLibraryItems('all', '').find((it) => it.id === selectedItemId) ?? null : null),
    [filteredItems, selectedItemId]
  );

  const selectedPreset = useMemo(
    () => (selectedItem ? resolveLibraryPreset(selectedItem.presetId) ?? null : null),
    [selectedItem]
  );

  const relatedItems = useMemo(() => {
    if (!selectedItem) return [];
    return filterLibraryItems(selectedItem.categoryId, '').filter((it) => it.id !== selectedItem.id);
  }, [selectedItem]);

  const activeCategoryMeta =
    selectedCategory === 'all'
      ? LIBRARY_CATEGORIES[0]
      : (LIBRARY_CATEGORIES.find((c) => c.id === selectedCategory) ?? LIBRARY_CATEGORIES[0]);

  const activeCategoryLabel =
    selectedCategory === 'all' ? 'Categoria' : activeCategoryMeta.label;
  const activeSoftwareLabel =
    softwareFilter === 'all'
      ? 'Software'
      : (SOFTWARE_FILTER_OPTIONS.find((s) => s.id === softwareFilter)?.label ?? 'Software');
  const activeSortLabel =
    SORT_OPTIONS.find((s) => s.id === sortMode)?.label ?? 'Destaques';

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    softwareFilter !== 'all' ||
    sortMode !== 'curated' ||
    searchQuery.trim().length > 0;

  const refreshDriveLibrary = useCallback(async () => {
    if (!googleAccessToken) {
      setDriveFiles([]);
      return;
    }
    setDriveBusy(true);
    try {
      const files = await listDriveCadFiles(googleAccessToken, searchQuery.trim() || undefined);
      setDriveFiles(files.slice(0, 12));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Falha ao listar modelos CAD do Google Drive.'
      );
    } finally {
      setDriveBusy(false);
    }
  }, [googleAccessToken, searchQuery]);

  useEffect(() => {
    if (googleAccessToken) {
      void refreshDriveLibrary();
    }
  }, [googleAccessToken, refreshDriveLibrary]);

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSoftwareFilter('all');
    setSortMode('curated');
    setSearchQuery('');
    setCatalogHits([]);
    setStatusMsg(null);
    setErrorMsg(null);
    setOpenMenu(null);
  };

  const handleCatalogSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim() || activeCategoryMeta.defaultCatalogQuery;
    setSearchBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
      const resp = await fetch('/api/hermes/search', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          query: q,
          includeWeb: true,
          maxResults: 6,
          googleUserEmail: googleUserEmail || undefined,
          googleDriveActive: Boolean(googleAccessToken),
        }),
      });
      const data = (await resp.json()) as {
        webHits?: CatalogSearchHit[];
        ragHits?: { docTitle?: string; text?: string }[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Falha ao consultar busca Super-RAG & Drive.');
      }
      const hits: CatalogSearchHit[] = [
        ...(data.webHits ?? []),
        ...(data.ragHits ?? []).slice(0, 2).map((r) => ({
          title: r.docTitle || 'Documento RAG Local',
          url: '',
          snippet: (r.text || '').slice(0, 160),
          source: 'RAG Local',
        })),
      ];
      setCatalogHits(hits);
      setShowImportDrawer(true);
      setStatusMsg(
        hits.length > 0
          ? `${hits.length} referência(s) encontradas para "${q}".`
          : 'Nenhuma prévia externa retornada; utilize os modelos nativos abaixo ou importe via URL/Drive.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha na busca do catálogo.');
    } finally {
      setSearchBusy(false);
    }
  };

  const handleImportPublicCadUrl = async (target: EngineeringArea | 'erp' = 'cad') => {
    const rawUrl = cadUrlInput.trim();
    if (!rawUrl) {
      setErrorMsg('Cole uma URL pública direta .STEP/.STL/.DXF/.OBJ/.SVG ou link do Google Drive.');
      return;
    }
    setImportBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
      const resp = await fetch('/api/cad/import-url', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          url: rawUrl,
          googleUserEmail: googleUserEmail || undefined,
        }),
      });
      const data = (await resp.json()) as {
        diagnosticNote?: string;
        title?: string;
        textFile?: { filename: string; mimeType: string; content: string };
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Não foi possível inspecionar a URL CAD.');
      }
      if (data.textFile?.content) {
        const file = new File([data.textFile.content], data.textFile.filename, {
          type: data.textFile.mimeType || 'text/plain',
        });
        const model = await parseUploadedCadOrImageFile(file);
        onLoadImportedCad(model, target);
        setStatusMsg(
          `Modelo "${data.textFile.filename}" importado (${model.triangleCount.toLocaleString('pt-BR')} triângulos) para ${target.toUpperCase()}.`
        );
      } else {
        setStatusMsg(
          `${data.title || 'URL CAD'}: ${data.diagnosticNote || 'Página inspecionada. Baixe o .STEP/.STL e importe na aba Arquivos CAD.'}`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao importar URL CAD.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleImportDriveItem = async (
    driveFile: GoogleDriveFolderFile,
    target: EngineeringArea | 'erp'
  ) => {
    if (!googleAccessToken) return;
    setImportBusy(true);
    setErrorMsg(null);
    try {
      const { arrayBuffer, mimeType } = await downloadDriveFileContent(
        googleAccessToken,
        driveFile.id,
        driveFile.name
      );
      const file = new File([arrayBuffer], driveFile.name, { type: mimeType });
      const model = await parseUploadedCadOrImageFile(file);
      onLoadImportedCad(model, target);
      setStatusMsg(
        `Drive "${driveFile.name}" carregado e enviado para ${target.toUpperCase()}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível importar este arquivo do Google Drive.'
      );
    } finally {
      setImportBusy(false);
    }
  };

  const handleLoadCertifiedStep = async (
    spec: CertifiedCadModelSpec,
    target: EngineeringArea | 'erp' = 'cad'
  ) => {
    setImportBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { model } = await loadCertifiedCadModel(spec.id);
      onLoadImportedCad(model, target);
      setStatusMsg(
        `STEP certificado "${spec.filename}" (${model.triangleCount.toLocaleString('pt-BR')} tri · SHA-256 ${spec.sha256.slice(0, 12)}) aberto em ${target.toUpperCase()}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar o modelo STEP certificado.'
      );
    } finally {
      setImportBusy(false);
    }
  };

  // ===========================================================================
  // LAYER 2: PRODUCT TOOL EDITOR (Shown ONLY after selecting a product)
  // ===========================================================================
  if (selectedItem && selectedPreset) {
    const isSaving = savingItemId === selectedItem.id;
    const isActive = activePresetId === selectedItem.presetId;

    return (
      <div className="w-full h-full overflow-y-auto bg-[#0b0e14] text-slate-100 p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Breadcrumb / Back Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <button
              type="button"
              onClick={() => {
                setSelectedItemId(null);
                setStatusMsg(null);
                setErrorMsg(null);
              }}
              className="min-h-[42px] px-3.5 py-2 text-xs font-medium bg-[#111620] border border-white/12 hover:border-white/30 text-slate-200 rounded-lg inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para Biblioteca
            </button>

            <div className="text-xs text-slate-400 flex items-center gap-2 truncate">
              <span>{selectedItem.categoryLabel}</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-200 font-medium truncate">{selectedItem.title}</span>
            </div>
          </div>

          {/* Product Overview + Tool Editor Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Clean Studio Preview & Constructive Specifications */}
            <div className="lg:col-span-5 space-y-4">
              <ProductStudioPreview item={selectedItem} size="detail" />

              <div className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
                <h2 className="text-xs font-semibold text-slate-300">
                  Especificações Técnicas do Produto
                </h2>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-slate-500">Material</dt>
                    <dd className="text-slate-200 font-medium mt-0.5">
                      {formatMaterialLabel(selectedItem.materialFinish)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Processo CAM</dt>
                    <dd className="text-slate-200 font-medium mt-0.5 tabular-nums">
                      {selectedItem.machineType}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Norma / Padrão</dt>
                    <dd className="text-slate-200 font-medium mt-0.5">
                      {selectedItem.standardBadge}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Lote de Produção</dt>
                    <dd className="text-slate-200 font-medium mt-0.5 tabular-nums">
                      {selectedItem.defaultBatchQty} unidades
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Dimensões Base (mm)</dt>
                    <dd className="text-slate-200 font-mono-tabular mt-0.5 tabular-nums">
                      {selectedPreset.designParams.spanX} × {selectedPreset.designParams.spanY} × {selectedPreset.designParams.archHeight}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Carga &amp; Segurança</dt>
                    <dd className="text-slate-200 font-mono-tabular mt-0.5 tabular-nums">
                      {selectedPreset.feaSettings.loadNewtons} N · SF {selectedPreset.feaSettings.targetSafetyFactor}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Right Column: Engineering Tool Editor */}
            <div className="lg:col-span-7 bg-[#111620] border border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="space-y-2 border-b border-white/10 pb-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>{selectedItem.categoryLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>por ParametrIX Studio</span>
                  {selectedItem.isDeterministicGanReference && selectedItem.ganReferenceCode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-400 font-medium">
                        Ref. GAN Controlada ({selectedItem.ganReferenceCode})
                      </span>
                    </>
                  )}
                  {isActive && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-400 font-medium">Ativo no Editor</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-100 leading-tight">
                  {selectedItem.title}
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">{selectedItem.summary}</p>
                <p className="text-xs text-slate-400 tabular-nums">
                  {selectedItem.keySpecs.join(' · ')}
                </p>
                <div className="rounded-lg border border-amber-400/25 bg-amber-500/5 px-3 py-2 space-y-1" role="note" aria-label="Origem e evidência geométrica">
                  <p className="text-xs font-medium text-amber-200">
                    {selectedItem.geometryEvidence.sourceLabel} · {selectedItem.geometryEvidence.maturityLabel}
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {selectedItem.geometryEvidence.evidenceNote}
                  </p>
                </div>
                <p className="text-xs text-slate-500">
                  Formatos suportados: {formatLibraryCadLine(selectedItem)}
                </p>
              </div>

              {/* Tool Editor Actions */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <Wrench className="w-4 h-4 text-sky-400" />
                  <span>Tool Editor — Camada de Engenharia e Produção</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onExportPresetToArea(selectedPreset, 'cad')}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 rounded-lg flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Box className="w-4 h-4" />
                      Abrir no Editor CAD 3D
                    </span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onExportPresetToArea(selectedPreset, 'cae')}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-medium bg-[#151c28] border border-white/15 hover:border-emerald-400/60 text-slate-100 rounded-lg flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-400" />
                      Simular CAE / Fadiga &amp; LCA
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onExportPresetToArea(selectedPreset, 'cam')}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-medium bg-[#151c28] border border-white/15 hover:border-amber-400/60 text-slate-100 rounded-lg flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-amber-400" />
                      Gerar Percurso CAM
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onExportPresetToArea(selectedPreset, 'erp')}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-medium bg-[#151c28] border border-white/15 hover:border-sky-400/60 text-slate-100 rounded-lg flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-sky-400" />
                      Cotar no ERP &amp; BI/CRM
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400" />
                  </button>

                  {selectedItem.isDeterministicGanReference && onSimulateGanPreset && (
                    <button
                      type="button"
                      onClick={() => onSimulateGanPreset(selectedPreset)}
                      className="min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/25 rounded-lg flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-300" />
                        Simular GAN (0/7 → 7/7)
                      </span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={async () => {
                      setSavingItemId(selectedItem.id);
                      setErrorMsg(null);
                      try {
                        await onSavePresetToProjects(selectedPreset);
                        setStatusMsg(`Projeto "${selectedPreset.title}" salvo na base de Projetos.`);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error ? err.message : 'Falha ao salvar projeto na nuvem/local.'
                        );
                      } finally {
                        setSavingItemId(null);
                      }
                    }}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-medium bg-[#151c28] border border-white/15 hover:border-white/35 text-slate-200 rounded-lg flex items-center justify-between disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Save className="w-4 h-4 text-slate-400" />
                      {isSaving ? 'Salvando...' : 'Salvar em Meus Projetos'}
                    </span>
                  </button>
                </div>
              </div>

              {statusMsg && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-400/40 rounded-lg text-xs text-emerald-200">
                  {statusMsg}
                </div>
              )}
              {errorMsg && (
                <div className="p-3 bg-rose-500/10 border border-rose-400/40 rounded-lg text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}
            </div>
          </div>

          {selectedItem.presetId === 'preset-cd1-gpa-osasco' && (
            <section className="p-5 bg-[#111620] border border-sky-500/25 rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    CD1 — GPA Osasco · Biblioteca ParametrIX (CAD/HVAC + Vision + QField + MCP)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    SP-330 km 17,8 · 127.435,70 m² documentais históricos ({unifiedLibrary?.cd1Summary?.surveyStatus ?? 'UNVERIFIED'}) · SIRGAS 2000/UTM 23S ·
                    Setores: {unifiedLibrary?.cd1Summary?.sectorsCount ?? 5} · Fotos Vision: {unifiedLibrary?.cd1Summary?.photosCount ?? 0} · Objetos: {unifiedLibrary?.cd1Summary?.visionObjectsCount ?? 0} · Lotes QField: {unifiedLibrary?.cd1Summary?.qfieldBatchesCount ?? 0}.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={mcpLibraryBusy}
                    onClick={() => void handleTestMcpLibraryList()}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#182030] border border-white/15 hover:border-sky-400/50 text-slate-200 text-xs font-medium whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {mcpLibraryBusy ? 'Consultando MCP...' : 'Consultar via MCP'}
                  </button>
                  {onOpenCd1Survey && (
                    <button
                      type="button"
                      onClick={onOpenCd1Survey}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0091ff] hover:bg-[#0284c7] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Abrir Painel CD1 · GPA HVAC &amp; Vision
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {selectedItem.presetId === 'preset-brayton-gas-turbine' && (
            <section className="p-5 bg-[#111620] border border-sky-500/25 rounded-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Ecossistema Open Source de Turbomáquinas · Ciclo Brayton a Gás Natural
                  </h2>
                  <p className="text-[11px] text-amber-300 mt-0.5">
                    Código aberto, validação científica e certificação industrial são etapas distintas — matriz inicia em UNVERIFIED até ensaio medido.
                  </p>
                </div>
                <span className="text-[10px] font-mono-tabular px-2 py-1 rounded bg-[#0c1017] border border-white/10 text-sky-300">
                  HIX → CAD/CAE/CAM/TESTES → VUC
                </span>
              </div>

              {turboLibsDiag && (
                <div className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-2 text-[11px]">
                  <div className="font-semibold text-slate-200">
                    Binários e Bibliotecas Instaladas neste Servidor
                  </div>
                  <div className="flex flex-wrap gap-2 font-mono-tabular text-[10px]">
                    {Object.entries(turboLibsDiag.pythonModules ?? {}).map(([mod, st]) => (
                      <span
                        key={mod}
                        className={`px-2 py-0.5 rounded border ${
                          st.available
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                            : 'bg-slate-800 border-white/10 text-slate-400'
                        }`}
                      >
                        {st.packageName || mod}: {st.available ? `OK (${st.version || 'inst'})` : 'AUSENTE'}
                      </span>
                    ))}
                    {Object.entries(turboLibsDiag.binaries ?? {}).map(([bin, st]) => (
                      <span
                        key={bin}
                        className={`px-2 py-0.5 rounded border ${
                          st.available
                            ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                            : 'bg-slate-800 border-white/10 text-slate-400'
                        }`}
                      >
                        {bin}: {st.available ? 'OK' : 'AUSENTE'}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {TURBOMACHINERY_OPEN_SOURCE_REFS.map((ref) => (
                  <div
                    key={ref.id}
                    className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">{ref.name}</span>
                      <span className="text-[10px] text-sky-300 font-mono-tabular">{ref.badge}</span>
                    </div>
                    <div className="text-[11px] text-slate-300">{ref.domain}</div>
                    <p className="text-[10px] text-amber-300/90 leading-snug">{ref.scopeCaveat}</p>
                    <div className="flex flex-wrap gap-2 pt-1 text-[10px]">
                      <a
                        href={ref.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-400 hover:underline"
                      >
                        GitHub
                      </a>
                      {ref.docsUrl && (
                        <a
                          href={ref.docsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-400 hover:underline"
                        >
                          Docs
                        </a>
                      )}
                      {ref.paperDoiUrl && (
                        <a
                          href={ref.paperDoiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-400 hover:underline"
                        >
                          DOI Científico
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-2 text-xs">
                  <div className="font-semibold text-slate-200">Normas e Ensaios Obrigatórios</div>
                  <div className="space-y-1.5">
                    {GAS_TURBINE_STANDARDS.map((std) => (
                      <div key={std.code} className="flex items-start justify-between gap-2 text-[11px]">
                        <span className="font-mono-tabular text-sky-300 shrink-0">{std.code}</span>
                        <span className="text-slate-300 flex-1">{std.application}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-2 text-xs">
                  <div className="font-semibold text-slate-200">Fluxo HIX · CAD/CAE/CAM/TESTES · VUC</div>
                  <div className="space-y-1">
                    {GAS_TURBINE_HIX_PIPELINE.map((st) => (
                      <div key={st.stage} className="text-[11px] flex items-start gap-2">
                        <span className="font-mono-tabular text-emerald-300 w-14 shrink-0">{st.stage}</span>
                        <span className="text-slate-300">{st.toolchain}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-2 text-xs">
                <div className="font-semibold text-slate-200">
                  Matriz de Provas Obrigatórias (9 Subconjuntos · Ed25519 + Rastreabilidade)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {GAS_TURBINE_PROOF_MATRIX.map((row) => (
                    <div key={row.component} className="p-2 bg-[#111620] border border-white/8 rounded text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100">{row.component}</span>
                        <span className="font-mono-tabular text-[10px] text-amber-300">{row.status}</span>
                      </div>
                      <div className="text-slate-400 text-[10px] mt-0.5">{row.requiredProof}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Related Products in Category */}
          {relatedItems.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-white/10">
              <h2 className="text-sm font-semibold text-slate-200">
                Outros produtos em {selectedItem.categoryLabel}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {relatedItems.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => {
                      setSelectedItemId(rel.id);
                      setStatusMsg(null);
                      setErrorMsg(null);
                    }}
                    className="text-left bg-[#111620] border border-white/10 hover:border-white/25 rounded-xl overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <ProductStudioPreview item={rel} />
                    <div className="p-3.5 space-y-1">
                      <div className="text-sm font-semibold text-slate-100 truncate">{rel.title}</div>
                      <div className="text-xs text-slate-400 truncate">
                        {rel.standardBadge} · {formatLibraryCadLine(rel)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // LAYER 1: CLEAN PRESENTATION GALLERY (No button spam on cards)
  // ===========================================================================
  return (
    <div className="w-full h-full overflow-y-auto bg-[#0b0e14] text-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Clean Header + Compact Search & Filter Bar */}
        <header className="space-y-4 pb-5 border-b border-white/10" ref={filterBarRef}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-100 tracking-tight">
                Biblioteca ParametrIX
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Selecione um produto para abrir o Tool Editor de engenharia CAD, CAE, CAM e ERP.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowImportDrawer((prev) => !prev)}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  showImportDrawer
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-white/12 bg-[#111620] text-slate-200 hover:border-white/30'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                Importar URL / Super-RAG
              </button>

              {!googleAccessToken ? (
                <button
                  type="button"
                  onClick={() => void onConnectGoogleDrive()}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  Google Drive
                </button>
              ) : (
                <button
                  type="button"
                  disabled={driveBusy}
                  onClick={() => void refreshDriveLibrary()}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-medium bg-[#111620] border border-emerald-400/40 text-emerald-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${driveBusy ? 'animate-spin' : ''}`} />
                  Drive ({driveFiles.length})
                </button>
              )}
            </div>
          </div>

          {/* Search Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCatalogSearch();
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar produto, norma, material ou formato (ex: turbina, engrenagem, garfo, LPBF)..."
                className="w-full min-h-[42px] pl-10 pr-4 py-2 text-sm bg-[#111620] border border-white/12 rounded-lg text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-400"
              />
            </div>
            <button
              type="submit"
              disabled={searchBusy}
              aria-label="Pesquisar na biblioteca e Super-RAG"
              className="min-h-[42px] px-4 py-2 text-xs font-semibold bg-[#182030] border border-white/15 hover:border-sky-400/60 text-slate-100 rounded-lg inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
            >
              {searchBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span className="hidden sm:inline">Buscar</span>
            </button>
          </form>

          {/* Clean Dropdown Filter Strip (Recent/Sort · Category · Software · Reset) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2 relative">
              {/* Sort / Curation Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'sort' ? null : 'sort')}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    sortMode !== 'curated'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-400/40'
                      : 'bg-[#111620] text-slate-200 border border-white/10 hover:border-white/25'
                  }`}
                >
                  <span>{activeSortLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {openMenu === 'sort' && (
                  <div className="absolute left-0 top-full mt-1.5 w-52 bg-[#141b27] border border-white/15 rounded-xl shadow-2xl py-1.5 z-40">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSortMode(opt.id);
                          setOpenMenu(null);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-white/6 flex items-center justify-between cursor-pointer"
                      >
                        <span>{opt.label}</span>
                        {sortMode === opt.id && <Check className="w-3.5 h-3.5 text-sky-400" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Category Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'category' ? null : 'category')}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    selectedCategory !== 'all'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-400/40'
                      : 'bg-[#111620] text-slate-200 border border-white/10 hover:border-white/25'
                  }`}
                >
                  <span>{activeCategoryLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {openMenu === 'category' && (
                  <div className="absolute left-0 top-full mt-1.5 w-72 max-h-80 overflow-y-auto bg-[#141b27] border border-white/15 rounded-xl shadow-2xl py-1.5 z-40">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setOpenMenu(null);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-white/6 flex items-center justify-between cursor-pointer"
                    >
                      <span>Todas as Categorias ({LIBRARY_CATEGORIES.length})</span>
                      {selectedCategory === 'all' && <Check className="w-3.5 h-3.5 text-sky-400" />}
                    </button>
                    {LIBRARY_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.id);
                          setOpenMenu(null);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-white/6 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{cat.label}</span>
                        {selectedCategory === cat.id && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Software / Format Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'software' ? null : 'software')}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    softwareFilter !== 'all'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-400/40'
                      : 'bg-[#111620] text-slate-200 border border-white/10 hover:border-white/25'
                  }`}
                >
                  <span>{activeSoftwareLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {openMenu === 'software' && (
                  <div className="absolute left-0 top-full mt-1.5 w-60 max-h-80 overflow-y-auto bg-[#141b27] border border-white/15 rounded-xl shadow-2xl py-1.5 z-40">
                    {SOFTWARE_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSoftwareFilter(opt.id);
                          setOpenMenu(null);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-white/6 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{opt.label}</span>
                        {softwareFilter === opt.id && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Limpar
                </button>
              )}
            </div>

            <span className="text-xs text-slate-400 tabular-nums">
              {filteredItems.length} {filteredItems.length === 1 ? 'produto' : 'produtos'}
            </span>
          </div>

          {/* Collapsible URL Importer & Super-RAG Results Drawer */}
          {showImportDrawer && (
            <div className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={cadUrlInput}
                  onChange={(e) => setCadUrlInput(e.target.value)}
                  placeholder="Cole URL pública direta .STEP/.STL/.OBJ/.DXF/.SVG ou Google Drive..."
                  className="flex-1 min-h-[40px] px-3 py-2 text-xs bg-[#0c1017] border border-white/12 rounded-lg text-slate-100 outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={importBusy}
                  onClick={() => void handleImportPublicCadUrl('cad')}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 rounded-lg shrink-0 cursor-pointer"
                >
                  {importBusy ? 'Importando...' : 'Importar p/ CAD'}
                </button>
                <button
                  type="button"
                  disabled={importBusy}
                  onClick={() => void handleImportPublicCadUrl('erp')}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#141a24] border border-white/15 text-slate-200 hover:border-sky-400/50 rounded-lg shrink-0 cursor-pointer"
                >
                  + ERP
                </button>
              </div>

              {catalogHits.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-white/8">
                  {catalogHits.map((hit, idx) => (
                    <div
                      key={`${hit.url || hit.title}-${idx}`}
                      className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-1 text-xs"
                    >
                      <div className="font-medium text-slate-100 truncate">{hit.title}</div>
                      <p className="text-[11px] text-slate-400 line-clamp-2">{hit.snippet}</p>
                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                        <span className="text-slate-500 inline-flex items-center gap-1">
                          <Globe className="w-3 h-3" />
                          {hit.source}
                        </span>
                        {hit.url && (
                          <button
                            type="button"
                            onClick={() => setCadUrlInput(hit.url)}
                            className="text-sky-400 hover:underline cursor-pointer"
                          >
                            Usar URL
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {statusMsg && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-400/40 rounded-lg text-xs text-emerald-200">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-400/40 rounded-lg text-xs text-rose-200">
              {errorMsg}
            </div>
          )}
        </header>

        <section className="rounded-xl border border-violet-400/35 bg-gradient-to-br from-violet-500/10 via-[#111620] to-sky-500/10 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-violet-300">Novo playbook de projeto</div>
              <h2 className="font-display text-lg font-bold text-slate-100 mt-1">{ASTRA_FABLE_DESIGN_BRIEF.name}</h2>
              <p className="text-xs text-slate-300 mt-1 max-w-3xl">{ASTRA_FABLE_DESIGN_BRIEF.objective}</p>
            </div>
            <span className="shrink-0 rounded-full border border-amber-300/35 bg-amber-400/10 px-2.5 py-1 text-[10px] text-amber-200">Não é runtime proprietário</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-slate-300">
            <div className="rounded-lg bg-black/20 border border-white/8 p-3"><strong className="text-violet-200">Explorar</strong><br />gera alternativas e trade-offs em vez de repetir o preset.</div>
            <div className="rounded-lg bg-black/20 border border-white/8 p-3"><strong className="text-sky-200">Criticar</strong><br />procura colisões, tolerâncias, normas, custo e evidências ausentes.</div>
            <div className="rounded-lg bg-black/20 border border-white/8 p-3"><strong className="text-emerald-200">Provar</strong><br />executa métricas e MCP reais; VUC mantém PASS, BLOCKED e UNVERIFIED honestos.</div>
          </div>
        </section>

        {/* Clean Product Showcase Grid (Tool Editor opens only upon selection) */}
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center bg-[#111620] border border-white/10 rounded-xl space-y-3">
            <p className="text-sm text-slate-300">
              Nenhum produto corresponde aos filtros atuais.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[40px] px-4 py-2 text-xs font-medium bg-sky-500 text-slate-950 rounded-lg cursor-pointer"
            >
              Limpar Filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredItems.map((item) => {
              const isActive = activePresetId === item.presetId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedItemId(item.id);
                    setStatusMsg(null);
                    setErrorMsg(null);
                  }}
                  className={`group text-left bg-[#111620] rounded-xl border overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer flex flex-col ${
                    isActive
                      ? 'border-sky-400/70'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <ProductStudioPreview item={item} />

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-slate-400 truncate">
                        {item.categoryLabel}
                        {item.isDeterministicGanReference && ' · Ref. GAN Controlada'}
                        {isActive && ' · Em uso'}
                      </div>
                      <h2 className="font-display text-base font-semibold text-slate-100 leading-snug group-hover:text-sky-300 transition-colors">
                        {item.title}
                      </h2>
                      <p className="text-xs text-slate-400">
                        por ParametrIX Studio · {item.standardBadge}
                      </p>
                      <p className="text-[10px] leading-snug text-amber-200/90" title={item.geometryEvidence.evidenceNote}>
                        {item.geometryEvidence.sourceLabel} · {item.geometryEvidence.maturityLabel}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-white/8 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate">{formatLibraryCadLine(item)}</span>
                      <span className="text-sky-400 font-medium shrink-0 inline-flex items-center gap-0.5">
                        Abrir
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Unified Saved Projects & CD1 Field Library Section (Every Project + CD1 = Biblioteca ParametrIX) */}
        <section className="pt-4 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <span className="font-semibold text-slate-100 inline-flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-sky-400" />
                Projetos Salvos &amp; CD1 na Biblioteca ParametrIX ({savedProjects.length + (unifiedLibrary?.savedProjectsCount ?? 0)} salvos · CD1 integrado)
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Todo projeto salvo (Firestore/SQLite) e o CD1 — GPA Osasco (CAD/HVAC + Vision + QField) compõem a Biblioteca ParametrIX e respondem via MCP (`parametrix_library_list`).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={mcpLibraryBusy}
                onClick={() => void handleTestMcpLibraryList()}
                className="min-h-[36px] px-3 py-1.5 text-[11px] font-medium bg-[#111620] border border-sky-400/40 hover:border-sky-400 text-sky-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${mcpLibraryBusy ? 'animate-spin' : ''}`} />
                Sincronizar MCP Library
              </button>
              {onOpenCd1Survey && (
                <button
                  type="button"
                  onClick={onOpenCd1Survey}
                  className="min-h-[36px] px-3 py-1.5 text-[11px] font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Abrir CD1 · GPA HVAC + QField
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Live CD1 Field Library Entry */}
            <div className="p-3.5 bg-[#111620] border border-sky-500/35 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-100 truncate">CD1 — GPA Osasco (Biblioteca de Campo)</span>
                <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200 shrink-0">
                  {unifiedLibrary?.cd1Summary?.surveyStatus ?? 'UNVERIFIED'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Setores: {unifiedLibrary?.cd1Summary?.sectorsCount ?? 5} · Fotos Vision: {unifiedLibrary?.cd1Summary?.photosCount ?? 0} · Objetos: {unifiedLibrary?.cd1Summary?.visionObjectsCount ?? 0} · Lotes QField: {unifiedLibrary?.cd1Summary?.qfieldBatchesCount ?? 0}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="font-mono-tabular text-slate-500 truncate">
                  EPSG:31983 · CD1-LOCAL-001
                </span>
                {onOpenCd1Survey && (
                  <button
                    type="button"
                    onClick={onOpenCd1Survey}
                    className="text-sky-400 hover:underline font-medium shrink-0 cursor-pointer"
                  >
                    Abrir CD1
                  </button>
                )}
              </div>
            </div>

            {/* Cloud / Local Saved Projects */}
            {savedProjects.map((proj) => {
              const isCurrent = activeProjectId === proj.id;
              return (
                <div
                  key={proj.id}
                  className={`p-3.5 bg-[#111620] border rounded-xl space-y-2 text-xs ${
                    isCurrent ? 'border-emerald-400/60' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100 truncate">{proj.name}</span>
                    <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-400/30 text-emerald-200 shrink-0">
                      Projeto Salvo
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {formatMaterialLabel(proj.materialFinish)} · {proj.preset} · {proj.designParams.thicknessMm} mm · {proj.camSettings.machineType}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="font-mono-tabular text-slate-500 truncate">
                      {proj.updatedAtMs ? new Date(proj.updatedAtMs).toLocaleDateString('pt-BR') : 'Biblioteca'}
                    </span>
                    {onLoadSavedProject && (
                      <button
                        type="button"
                        onClick={() => onLoadSavedProject(proj)}
                        className="text-sky-400 hover:underline font-medium shrink-0 cursor-pointer"
                      >
                        Abrir no CAD 3D
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* SQLite Saved Projects from /api/library/unified */}
            {(unifiedLibrary?.entries ?? [])
              .filter((e) => e.origin === 'saved-project')
              .map((entry) => {
                const basePreset = resolveLibraryPreset(entry.presetId);
                return (
                  <div
                    key={entry.id}
                    className="p-3.5 bg-[#111620] border border-white/10 rounded-xl space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100 truncate">{entry.title}</span>
                      <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-slate-300 shrink-0">
                        SQLite
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {entry.categoryLabel} · {entry.presetId}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                      <span className="font-mono-tabular text-slate-500 truncate">
                        {entry.vucHash ? `VUC ${entry.vucHash.slice(0, 12)}` : entry.verificationStatus}
                      </span>
                      {basePreset && (
                        <button
                          type="button"
                          onClick={() => onExportPresetToArea(basePreset, 'cad')}
                          className="text-sky-400 hover:underline font-medium shrink-0 cursor-pointer"
                        >
                          Carregar Base
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>

        {/* Certified Open-Source CAx-IF & OpenCASCADE STEP Models (Layer 1 clean collapsible) */}
        <section className="pt-4 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-semibold text-slate-200 inline-flex items-center gap-2">
                <Box className="w-4 h-4 text-sky-400" />
                Modelos STEP B-Rep Certificados (CAx-IF &amp; OpenCASCADE · {CERTIFIED_CAD_MODELS.length})
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Montagens AP214 e sólidos B-Rep reais verificados por OpenCASCADE WASM com SHA-256 e volume exato.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCertifiedStep((prev) => !prev)}
              className="min-h-[34px] px-3 py-1.5 text-[11px] font-medium bg-[#111620] border border-white/12 hover:border-sky-400/50 text-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{showCertifiedStep ? 'Ocultar STEP Certificados' : 'Explorar STEP Certificados'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showCertifiedStep ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {showCertifiedStep && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {CERTIFIED_CAD_MODELS.map((spec) => {
                const isCertOpen = selectedCertifiedId === spec.id;
                return (
                  <div
                    key={spec.id}
                    className="p-3.5 bg-[#111620] border border-white/10 rounded-xl space-y-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCertifiedId(isCertOpen ? null : spec.id)}
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="text-[10px] font-mono-tabular text-sky-300 truncate">
                        {spec.filename} · {spec.solidsCount} sólido(s)
                      </div>
                      <div className="font-medium text-slate-100 leading-snug">{spec.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {spec.origin} · {spec.signedVolumeCm3.toFixed(1)} cm³
                      </div>
                    </button>

                    {isCertOpen && (
                      <div className="space-y-2 pt-2 border-t border-white/8">
                        <div className="text-[10px] font-mono-tabular text-slate-400 space-y-0.5">
                          <div>
                            BBox: {spec.bboxMm[0]}×{spec.bboxMm[1]}×{spec.bboxMm[2]} mm · {spec.triangleCount.toLocaleString('pt-BR')} tri
                          </div>
                          <div>SHA-256: {spec.sha256.slice(0, 16)}…</div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={importBusy}
                            onClick={() => void handleLoadCertifiedStep(spec, 'cad')}
                            className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium bg-sky-500 text-slate-950 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            Abrir no Editor 3D
                          </button>
                          <button
                            type="button"
                            disabled={importBusy}
                            onClick={() => void handleLoadCertifiedStep(spec, 'cam')}
                            className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium bg-[#182030] border border-white/15 text-slate-200 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            CAM
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Natural Gas Turbine Open-Source Ecosystem & Host Libraries Diagnostics */}
        <section className="pt-4 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-semibold text-slate-200 inline-flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-400" />
                Ecossistema Turbomáquinas &amp; Bibliotecas Instaladas (NASA pyTurbo + pyCycle + ISO/ASME)
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Referências open source integradas, normas ISO 2314 / ASME PTC 22 e telemetria real dos módulos instalados no container.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTurboStack((prev) => !prev)}
              className="min-h-[34px] px-3 py-1.5 text-[11px] font-medium bg-[#111620] border border-white/12 hover:border-emerald-400/50 text-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{showTurboStack ? 'Ocultar Stack Turbomáquinas' : 'Ver Stack & Diagnóstico Real'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showTurboStack ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {showTurboStack && (
            <div className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3 text-xs">
              {turboLibsDiag && (
                <div className="flex flex-wrap gap-2 font-mono-tabular text-[10px]">
                  {Object.entries(turboLibsDiag.pythonModules ?? {}).map(([mod, st]) => (
                    <span
                      key={mod}
                      className={`px-2 py-0.5 rounded border ${
                        st.available
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          : 'bg-slate-800 border-white/10 text-slate-400'
                      }`}
                    >
                      {st.packageName || mod}: {st.available ? `OK (${st.version || 'inst'})` : 'AUSENTE'}
                    </span>
                  ))}
                  {Object.entries(turboLibsDiag.binaries ?? {}).map(([bin, st]) => (
                    <span
                      key={bin}
                      className={`px-2 py-0.5 rounded border ${
                        st.available
                          ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                          : 'bg-slate-800 border-white/10 text-slate-400'
                      }`}
                    >
                      {bin}: {st.available ? 'OK' : 'AUSENTE'}
                    </span>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {TURBOMACHINERY_OPEN_SOURCE_REFS.map((ref) => (
                  <div key={ref.id} className="p-2.5 bg-[#0c1017] border border-white/8 rounded-lg space-y-1">
                    <div className="font-semibold text-slate-100">{ref.name}</div>
                    <div className="text-[11px] text-slate-400">{ref.domain}</div>
                    <div className="text-[10px] text-amber-300/90">{ref.scopeCaveat}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Active Google Drive CAD Files (Compact cards, actions expand on select) */}
        {googleAccessToken && driveFiles.length > 0 && (
          <section className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200 inline-flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-emerald-400" />
                Modelos CAD no Google Drive ({driveFiles.length})
              </span>
              <span className="text-slate-400">{googleUserEmail}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {driveFiles.map((df) => {
                const isDriveOpen = selectedDriveId === df.id;
                return (
                  <div
                    key={df.id}
                    className="p-3.5 bg-[#111620] border border-white/10 rounded-xl space-y-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDriveId(isDriveOpen ? null : df.id)}
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="font-medium text-slate-100 truncate">{df.name}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {df.size ? `${Math.max(1, Math.round(Number(df.size) / 1024))} KB` : 'Drive CAD'} · {df.mimeType}
                      </div>
                    </button>

                    {isDriveOpen && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/8">
                        <button
                          type="button"
                          disabled={importBusy}
                          onClick={() => void handleImportDriveItem(df, 'cad')}
                          className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium bg-sky-500 text-slate-950 rounded-md cursor-pointer"
                        >
                          CAD 3D
                        </button>
                        <button
                          type="button"
                          disabled={importBusy}
                          onClick={() => void handleImportDriveItem(df, 'cam')}
                          className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium bg-[#182030] border border-white/15 text-slate-200 rounded-md cursor-pointer"
                        >
                          CAM
                        </button>
                        <button
                          type="button"
                          disabled={importBusy}
                          onClick={() => void handleImportDriveItem(df, 'erp')}
                          className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium bg-[#182030] border border-white/15 text-slate-200 rounded-md cursor-pointer"
                        >
                          ERP
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
