import type { ApplicationSegment, EngineeringArea, MachineType, MaterialFinish } from '../types/cad';
import { WORKSPACE_PROJECT_PRESETS, type FullWorkspacePreset } from './workspacePresets';

export type LibraryCategoryId =
  | 'ciclismo-mobilidade'
  | 'aeroespacial'
  | 'industrial-cnc'
  | 'arquitetura-bim'
  | 'robotica'
  | 'aditiva'
  | 'datacenter-cmos';

export interface LibraryCategoryMeta {
  id: LibraryCategoryId;
  label: string;
  description: string;
  defaultCatalogQuery: string;
  industrySector: string;
  processStages: readonly ('cad' | 'cae' | 'cam' | 'erp' | 'crm' | 'bi')[];
}

export interface GrabCadReference {
  id: string;
  industry: string;
  title: string;
  url: string;
  source: 'GrabCAD Community Library';
  usage: 'link-only-metadata';
  licenseStatus: 'verify-per-item';
  attributionRequired: true;
  downloaded: false;
}

export type LibraryGeometrySource = 'procedural-mesh' | 'parametric-nurbs-surface' | 'synthetic-dxf-fixture';

export interface LibraryGeometryEvidence {
  source: LibraryGeometrySource;
  sourceLabel: string;
  maturity: 'conceptual-demo';
  maturityLabel: string;
  evidenceNote: string;
  claimsVerifiedSolid: false;
}

export const GRABCAD_INDUSTRY_REFERENCES: readonly GrabCadReference[] = [
  { id: 'gc-automotive-category', industry: 'automotivo-mobilidade', title: 'Automotive - Recent models', url: 'https://grabcad.com/library/category/automotive', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-automotive-ev', industry: 'automotivo-mobilidade', title: 'electric car - 3D CAD Model Collection', url: 'https://grabcad.com/library/tag/electric%20car', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-aero-compressor', industry: 'aeroespacial-turbomaquinas', title: 'Centrifugal Compressor – Aerospace Grade', url: 'https://grabcad.com/library/centrifugal-compressor-aerospace-grade-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-aero-turbofan', industry: 'aeroespacial-turbomaquinas', title: 'High-Bypass Turbofan Engine Cutaway', url: 'https://grabcad.com/library/high-bypass-turbofan-engine-cutaway-fan-compressor-combustor-turbine-step-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-robot-arm', industry: 'robotica-automacao', title: 'Industrial Multi-Axis Robotic Arm with End-Effector Gripper', url: 'https://grabcad.com/library/industrial-multi-axis-robotic-arm-with-end-effector-gripper-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-robot-conveyor', industry: 'robotica-automacao', title: 'Industrial Robot Manipulator with Conveyor Belt', url: 'https://grabcad.com/library/industrial-robot-manipulator-with-conveyor-belt-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-medical-implant', industry: 'dispositivos-medicos', title: 'Subperiosteal implant', url: 'https://grabcad.com/library/subperiosteal-implant-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-medical-dental', industry: 'dispositivos-medicos', title: 'Bicon dental implant CAD', url: 'https://grabcad.com/library/bicon-dental-implant-cad-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-bim-house', industry: 'arquitetura-bim', title: 'Exploded View of a Two-Story Residential House', url: 'https://grabcad.com/library/exploded-view-of-a-two-story-residential-house-structural-architectural-assembly-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
  { id: 'gc-bim-freecad', industry: 'arquitetura-bim', title: 'Treehouse Guest House – Parametric FreeCAD / BIM Replica', url: 'https://grabcad.com/library/treehouse-guest-house-parametric-freecad-bim-replica-1', source: 'GrabCAD Community Library', usage: 'link-only-metadata', licenseStatus: 'verify-per-item', attributionRequired: true, downloaded: false },
];

export interface LibraryCatalogItem {
  id: string;
  presetId: string;
  categoryId: LibraryCategoryId;
  categoryLabel: string;
  isCategoryBest: boolean;
  isDeterministicGanReference: boolean;
  ganReferenceCode?: string;
  title: string;
  standardBadge: string;
  summary: string;
  segment: ApplicationSegment;
  recommendedArea: EngineeringArea;
  machineType: MachineType;
  materialFinish: MaterialFinish;
  defaultBatchQty: number;
  catalogSearchTags: string;
  keySpecs: string[];
  geometryEvidence: LibraryGeometryEvidence;
  exportTargets: readonly ('cad' | 'cae' | 'cam' | 'projects' | 'erp')[];
}

const GEOMETRY_EVIDENCE_BY_PRESET: Record<string, LibraryGeometryEvidence> = {
  'preset-dh-fork': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para fabricação',
    evidenceNote: 'Malha procedural de visualização; não é modelo RockShox autenticado nem B-Rep validado.',
    claimsVerifiedSolid: false,
  },
  'preset-aero-titanium': {
    source: 'parametric-nurbs-surface', sourceLabel: 'Superfície NURBS paramétrica', maturity: 'conceptual-demo',
    maturityLabel: 'Superfície/malha conceitual · B-Rep não verificado',
    evidenceNote: 'Geometria analítica/tesselação paramétrica; não equivale a peça certificada de turbomáquina.',
    claimsVerifiedSolid: false,
  },
  'preset-cnc-flange': {
    source: 'synthetic-dxf-fixture', sourceLabel: 'Fixture DXF sintético', maturity: 'conceptual-demo',
    maturityLabel: 'Fixture conceitual · não verificado para fabricação',
    evidenceNote: 'Entidades DXF geradas no código para teste; a malha extrudada não valida tolerâncias ou desenho de produção.',
    claimsVerifiedSolid: false,
  },
  'preset-gear-m2-z24': {
    source: 'procedural-mesh', sourceLabel: 'Malha de engrenagem gerada pelo kernel', maturity: 'conceptual-demo',
    maturityLabel: 'Demo de malha · não é B-Rep certificado',
    evidenceNote: 'Malha triangulada local; a geometria STEP FreeCAD separada não é a fonte deste preset.',
    claimsVerifiedSolid: false,
  },
  'preset-bim-dome': {
    source: 'parametric-nurbs-surface', sourceLabel: 'Superfície NURBS paramétrica', maturity: 'conceptual-demo',
    maturityLabel: 'Superfície/malha conceitual · B-Rep não verificado',
    evidenceNote: 'Superfície e elementos BIM gerados parametricamente; sem validação estrutural de norma ou documentação de projeto.',
    claimsVerifiedSolid: false,
  },
  'preset-robot-6axis': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para fabricação',
    evidenceNote: 'Malha gerada para visualização; não inclui prova de colisão, envelope de célula ou validação de robô real.',
    claimsVerifiedSolid: false,
  },
  'preset-frostbite-rack': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para fabricação',
    evidenceNote: 'Malha gerada para visualização; não comprova desempenho de datacenter ou semicondutor.',
    claimsVerifiedSolid: false,
  },
  'preset-soc-hybrid': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para fabricação',
    evidenceNote: 'Malha de demonstração; não representa processo de fabricação CMOS/óptico validado.',
    claimsVerifiedSolid: false,
  },
  'preset-metal-powder': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para fabricação',
    evidenceNote: 'Malha procedural; não há simulação LPBF validada, suportes aprovados ou parâmetros qualificados de máquina.',
    claimsVerifiedSolid: false,
  },
  'preset-resin-sla': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para fabricação',
    evidenceNote: 'Malha procedural; não há validação de orientação, suportes, contração ou parâmetros de impressora SLA.',
    claimsVerifiedSolid: false,
  },
  'preset-iae-ugee1000br': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para fabricação',
    evidenceNote: 'Montagem OBJ gerada localmente; não é motor IAE autêntico, B-Rep validado ou projeto aeronáutico certificável.',
    claimsVerifiedSolid: false,
  },
  'preset-brayton-gas-turbine': {
    source: 'procedural-mesh', sourceLabel: 'OBJ procedural Brayton gerado localmente', maturity: 'conceptual-demo',
    maturityLabel: 'Demo conceitual · não verificado para certificação industrial',
    evidenceNote: 'Montagem conceitual de referência (ISO 2314 / ASME PTC 22); provas experimentais e certificação industrial permanecem UNVERIFIED.',
    claimsVerifiedSolid: false,
  },
};

export const LIBRARY_CATEGORIES: LibraryCategoryMeta[] = [
  {
    id: 'ciclismo-mobilidade',
    label: 'Ciclismo & Mobilidade',
    description: 'Conjuntos multi-peça com canelas, coroas CNC, eixos passantes e testes ISO 4210.',
    defaultCatalogQuery: 'RockShox BoXXer Ultimate 27.5 garfo dupla coroa STEP',
    industrySector: 'ciclismo-mobilidade', processStages: ['cad', 'cae', 'cam', 'erp', 'crm', 'bi'],
  },
  {
    id: 'aeroespacial',
    label: 'Aeroespacial & Turbomáquinas',
    description: 'Pás helicoidais em Ti-6Al-4V com torção NURBS contínua e certificação AS9100.',
    defaultCatalogQuery: 'titanium turbine blade impeller 5-axis STEP',
    industrySector: 'aeroespacial-turbomaquinas', processStages: ['cad', 'cae', 'cam', 'erp', 'bi'],
  },
  {
    id: 'industrial-cnc',
    label: 'CNC & Transmissão Mecânica',
    description: 'Engrenagens evolventes ISO 53, flanges ASME Y14.5 e componentes de transmissão.',
    defaultCatalogQuery: 'spur gear involute M2 Z24 flange STEP DXF',
    industrySector: 'industrial-cnc', processStages: ['cad', 'cae', 'cam', 'erp', 'bi'],
  },
  {
    id: 'arquitetura-bim',
    label: 'Arquitetura & Estruturas BIM',
    description: 'Cascas NURBS dupla curvatura, grelhas waffle IfcBeam/IfcMember e norma NBR 8800.',
    defaultCatalogQuery: 'parametric waffle pavilion shell IFC BIM Rhino',
    industrySector: 'arquitetura-bim', processStages: ['cad', 'cae', 'cam', 'erp', 'crm', 'bi'],
  },
  {
    id: 'robotica',
    label: 'Robótica & Efetuadores 6-Eixos',
    description: 'Moldes e efetuadores em CFRP para cinemática inversa KUKA 6-eixos e pós KRL.',
    defaultCatalogQuery: 'robotic end effector gripper KUKA 6 axis STEP',
    industrySector: 'robotica-automacao', processStages: ['cad', 'cae', 'cam', 'erp', 'crm', 'bi'],
  },
  {
    id: 'aditiva',
    label: 'Manufatura Aditiva LPBF & SLA',
    description: 'Suportes metálicos Ti-6Al-4V sinterizados (LPBF) e moldes ópticos em resina UV 405nm.',
    defaultCatalogQuery: 'topology optimized bracket LPBF titanium SLA resin mold',
    industrySector: 'manufatura-aditiva', processStages: ['cad', 'cae', 'cam', 'erp', 'bi'],
  },
  {
    id: 'datacenter-cmos',
    label: 'Datacenter 800VDC & Pré-Silício CMOS',
    description: 'Infraestrutura 1MW Liquid Cooling HVAC e arquitetura FrostbiteEngine CMOS 7nm 500MHz.',
    defaultCatalogQuery: 'server rack cold plate liquid cooling manifold STEP',
    industrySector: 'datacenter-cmos', processStages: ['cad', 'cae', 'cam', 'erp', 'bi'],
  },
];

const CATEGORY_CONFIG_BY_PRESET: Record<
  string,
  {
    categoryId: LibraryCategoryId;
    isCategoryBest: boolean;
    isDeterministicGanReference?: boolean;
    ganReferenceCode?: string;
    recommendedArea: EngineeringArea;
    defaultBatchQty: number;
    catalogSearchTags: string;
    keySpecs: string[];
  }
> = {
  'preset-dh-fork': {
    categoryId: 'ciclismo-mobilidade',
    isCategoryBest: true,
    isDeterministicGanReference: true,
    ganReferenceCode: 'GAN-REF-BOXXER-275',
    recommendedArea: 'cad',
    defaultBatchQty: 12,
    catalogSearchTags: 'RockShox BoXXer Ultimate 27.5 double crown downhill suspension fork STEP',
    keySpecs: ['Ref. GAN Controlada', 'ISO 4210 · Carga 5400 N', '7/7 Layers GD&T · CAM 5-Eixos'],
  },
  'preset-aero-titanium': {
    categoryId: 'aeroespacial',
    isCategoryBest: true,
    recommendedArea: 'cae',
    defaultBatchQty: 6,
    catalogSearchTags: 'helical compressor blade titanium ti-6al-4v STEP',
    keySpecs: ['AS9100 · Carga 6800 N', 'Titânio Ti-6Al-4V', 'Torção 42° · SF 2.2'],
  },
  'preset-gear-m2-z24': {
    categoryId: 'industrial-cnc',
    isCategoryBest: true,
    recommendedArea: 'cad',
    defaultBatchQty: 40,
    catalogSearchTags: 'spur gear M2 24 teeth involute ISO 53 STEP',
    keySpecs: ['ISO 53 · Ø52 mm · 24 dentes', 'Alumínio 7075-T6', 'Furo Ø12 H7'],
  },
  'preset-cnc-flange': {
    categoryId: 'industrial-cnc',
    isCategoryBest: false,
    recommendedArea: 'cam',
    defaultBatchQty: 25,
    catalogSearchTags: 'industrial bolt flange M8 keyway DXF STEP',
    keySpecs: ['ASME Y14.5 · ISO 2768', '4× Furos M8 + Chaveta', 'CNC 3-Eixos'],
  },
  'preset-bim-dome': {
    categoryId: 'arquitetura-bim',
    isCategoryBest: true,
    recommendedArea: 'cad',
    defaultBatchQty: 4,
    catalogSearchTags: 'parametric grid shell waffle timber roof IFC',
    keySpecs: ['ABNT NBR 8800', 'Grelha IfcBeam / IfcMember', 'Carga 9500 N'],
  },
  'preset-robot-6axis': {
    categoryId: 'robotica',
    isCategoryBest: true,
    recommendedArea: 'cam',
    defaultBatchQty: 8,
    catalogSearchTags: 'carbon fiber robot gripper tooling KUKA KRL STEP',
    keySpecs: ['ISO 10218 · Pós KRL', 'Fibra de Carbono CFRP', 'Cinemática 6-Eixos'],
  },
  'preset-metal-powder': {
    categoryId: 'aditiva',
    isCategoryBest: true,
    recommendedArea: 'cam',
    defaultBatchQty: 10,
    catalogSearchTags: 'LPBF aerospace bracket Ti6Al4V lattice support STL',
    keySpecs: ['SLM/LPBF Feixe 400W', 'Camada 30 µm · Argônio', 'Titânio Ti-6Al-4V'],
  },
  'preset-resin-sla': {
    categoryId: 'aditiva',
    isCategoryBest: false,
    recommendedArea: 'cam',
    defaultBatchQty: 20,
    catalogSearchTags: 'microfluidic optical resin mold SLA 405nm STEP',
    keySpecs: ['SLA UV 405 nm', 'Resina Engenharia', 'Alta Resolução Superficial'],
  },
  'preset-frostbite-rack': {
    categoryId: 'datacenter-cmos',
    isCategoryBest: true,
    recommendedArea: 'cam',
    defaultBatchQty: 2,
    catalogSearchTags: '800VDC liquid cooling cold plate server rack 42U STEP',
    keySpecs: ['7nm CMOS · 500 MHz', 'Liquid Cooling 800VDC', 'Uso Interno Pré-Silício'],
  },
  'preset-soc-hybrid': {
    categoryId: 'datacenter-cmos',
    isCategoryBest: false,
    recommendedArea: 'cae',
    defaultBatchQty: 5,
    catalogSearchTags: 'silicon interposer chiplet heat spreader laser STEP',
    keySpecs: ['7nm Pré-Silício CMOS', 'Laser Fibra Sub-Micrométrico', 'Uso Interno'],
  },
  'preset-iae-ugee1000br': {
    categoryId: 'aeroespacial',
    isCategoryBest: false,
    recommendedArea: 'cad',
    defaultBatchQty: 4,
    catalogSearchTags: 'turbina nacional IAE UGEE1000BR etanol turbogas gas turbine 7 modules STEP',
    keySpecs: ['AS9100 · Etanol Industrial', '7 Módulos B-Rep/OBJ', 'Ti-6Al-4V / Inconel · 5-Eixos'],
  },
  'preset-brayton-gas-turbine': {
    categoryId: 'aeroespacial',
    isCategoryBest: false,
    recommendedArea: 'cae',
    defaultBatchQty: 2,
    catalogSearchTags: 'turbina gas natural ciclo brayton pycycle pyturbo-aero turbo-design openorion T-MATS ISO 2314 ASME PTC 22 STEP',
    keySpecs: ['ISO 2314 · ASME PTC 22', 'NASA pyTurbo + pyCycle', 'Matriz 9 Provas VUC (UNVERIFIED)'],
  },
};

export const LIBRARY_CATALOG_ITEMS: LibraryCatalogItem[] = WORKSPACE_PROJECT_PRESETS.map((preset) => {
  const cfg = CATEGORY_CONFIG_BY_PRESET[preset.id];
  const categoryMeta = LIBRARY_CATEGORIES.find((c) => c.id === cfg.categoryId) as LibraryCategoryMeta;

  return {
    id: `lib-${preset.id}`,
    presetId: preset.id,
    categoryId: cfg.categoryId,
    categoryLabel: categoryMeta.label,
    isCategoryBest: cfg.isCategoryBest,
    isDeterministicGanReference: Boolean(cfg.isDeterministicGanReference),
    ...(cfg.ganReferenceCode ? { ganReferenceCode: cfg.ganReferenceCode } : {}),
    title: preset.title,
    standardBadge: preset.badge,
    summary: preset.subtitle,
    segment: preset.segment,
    recommendedArea: cfg.recommendedArea,
    machineType: preset.camSettings.machineType,
    materialFinish: preset.materialFinish,
    defaultBatchQty: cfg.defaultBatchQty,
    catalogSearchTags: cfg.catalogSearchTags,
    keySpecs: cfg.keySpecs,
    geometryEvidence: GEOMETRY_EVIDENCE_BY_PRESET[preset.id],
    exportTargets: ['cad', 'cae', 'cam', 'projects', 'erp'] as const,
  };
});

export interface LibraryCategoryGroup {
  category: LibraryCategoryMeta;
  bestItem: LibraryCatalogItem;
  items: LibraryCatalogItem[];
}

export function listLibraryCategoriesWithBest(): LibraryCategoryGroup[] {
  return LIBRARY_CATEGORIES.map((category) => {
    const items = LIBRARY_CATALOG_ITEMS.filter((item) => item.categoryId === category.id).sort(
      (a, b) => Number(b.isCategoryBest) - Number(a.isCategoryBest)
    );
    const bestItem = items[0];
    return {
      category,
      bestItem,
      items,
    };
  });
}

export function filterLibraryItems(
  categoryId: LibraryCategoryId | 'all',
  query: string
): LibraryCatalogItem[] {
  const cleanQuery = query.trim().toLowerCase();
  return LIBRARY_CATALOG_ITEMS.filter((item) => {
    if (categoryId !== 'all' && item.categoryId !== categoryId) {
      return false;
    }
    if (!cleanQuery) return true;
    const haystack = [
      item.title,
      item.standardBadge,
      item.summary,
      item.categoryLabel,
      item.segment,
      item.machineType,
      item.materialFinish,
      item.catalogSearchTags,
      item.ganReferenceCode ?? '',
      ...item.keySpecs,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(cleanQuery);
  }).sort((a, b) => Number(b.isCategoryBest) - Number(a.isCategoryBest));
}

export function listGrabCadReferences(industry?: string): GrabCadReference[] {
  return GRABCAD_INDUSTRY_REFERENCES.filter((reference) => !industry || reference.industry === industry).map((reference) => ({ ...reference }));
}

export function resolveLibraryPreset(itemOrPresetId: string): FullWorkspacePreset | undefined {
  const catalogMatch = LIBRARY_CATALOG_ITEMS.find(
    (item) => item.id === itemOrPresetId || item.presetId === itemOrPresetId
  );
  const targetPresetId = catalogMatch ? catalogMatch.presetId : itemOrPresetId;
  return WORKSPACE_PROJECT_PRESETS.find((p) => p.id === targetPresetId);
}
