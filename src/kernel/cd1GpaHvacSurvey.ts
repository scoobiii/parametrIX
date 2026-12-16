/**
 * GOS3
 * file: cd1GpaHvacSurvey.ts
 * responsibility: deterministic CAD/HVAC survey, SIRGAS 2000/UTM 23S geo-implantation, VUC evidence governance, and DXF/IFC/3D provisional exporters for CD1 GPA Osasco
 * owner: turbix-platform / parametrIX-integration
 * version: 0.1.0
 * date: 2026-12-16
 * directory: src/kernel
 * status: active
 * tests: unit, contract, vuc
 * gates: gos3-header, typecheck, coverage-100-lines-branches, vuc
 * consumers: Cd1GpaHvacPanel, server.ts, sqliteStore.ts, App.tsx
 */

import { computeBounds, computeTriangleNormals } from './cadFormats';
import { buildVucExecutionProof, computeDeterministicVucHash } from './vucHash';
import type {
  CadComponentPart,
  ImportedCadModel,
  VucExecutionProof,
} from '../types/cad';

export type Cd1VucStatus = 'UNVERIFIED' | 'PASS' | 'FAIL';

export type Cd1EvidenceOrigin =
  | 'public-prospectus'
  | 'aerial-image'
  | 'photo-interpretation'
  | 'as-built-cad'
  | 'field-measurement'
  | 'survey-instrument';

export type Cd1VerticalDatumSource =
  | 'google-earth'
  | 'srtm'
  | 'photo-estimate'
  | 'topographic-leveling'
  | 'gnss-rtk-geoid';

export type Cd1VerticalDatumCode =
  | 'UNVALIDATED'
  | 'SIRGAS2000-IMBITUBA'
  | 'RN-IBGE'
  | 'LOCAL-BENCHMARK-LEVELING';

export type Cd1GeoNodeId =
  | 'CD1-GEO'
  | 'SITE_BOUNDARY'
  | 'BUILDING_A'
  | 'LEVEL_00'
  | 'LEVEL_01'
  | 'BUILDING_B'
  | 'BUILDING_C'
  | 'SUPPORT_AREAS'
  | 'ACCESS_ROADS'
  | 'LOADING_DOCKS'
  | 'SURVEY_CONTROL_POINTS';

export type Cd1SectorId =
  | 'BUILDING_A_LEVEL_00'
  | 'BUILDING_A_LEVEL_01'
  | 'BUILDING_B'
  | 'BUILDING_C'
  | 'SUPPORT_AREAS';

export type Cd1HvacFrontId =
  | 'HVAC-01'
  | 'HVAC-02'
  | 'HVAC-03'
  | 'HVAC-04'
  | 'HVAC-05';

export type Cd1HvacArchitecture =
  | 'comfort-cooling'
  | 'ventilation'
  | 'exhaust'
  | 'process-refrigeration'
  | 'unclassified';

export type Cd1FieldProtocolCode =
  | 'HVAC-EQP'
  | 'HVAC-POS'
  | 'HVAC-CON'
  | 'HVAC-PIP'
  | 'HVAC-AIR'
  | 'HVAC-CTL'
  | 'HVAC-TEST';

export type Cd1IngestionSlotId =
  | 'arch-struct-plans'
  | 'hvac-plans-diagrams'
  | 'site-photos'
  | 'equipment-nameplate-photos'
  | 'equipment-inventory'
  | 'topography-columns'
  | 'automation-panels';

export type Cd1ImportCapability =
  | 'direct-3d-import'
  | 'tabular-direct-import'
  | 'reference-photo-evidence'
  | 'document-reference-needs-conversion'
  | 'unsupported-needs-triage';

export interface Cd1PublishedSectorSpec {
  id: Cd1SectorId;
  geoNodeId: Cd1GeoNodeId;
  label: string;
  publishedAreaM2: number;
  floorLevel: 0 | 1;
  isFieldMeasured: false;
  vucStatus: 'UNVERIFIED';
  sourceNote: string;
}

export interface Cd1Wgs84Coord {
  latDeg: number;
  lonDeg: number;
  source: Cd1EvidenceOrigin;
  vucStatus: Cd1VucStatus;
}

export interface Cd1SirgasUtm23SCoord {
  epsg: 'EPSG:31983';
  datum: 'SIRGAS 2000';
  zone: '23S';
  eastingM: number;
  northingM: number;
}

export interface Cd1LocalOriginSpec {
  originId: 'CD1-LOCAL-001';
  referenceUtm: Cd1SirgasUtm23SCoord;
  azimuthDeg: number;
  physicalMonumentId: string;
  verticalDatum: Cd1VerticalDatumCode;
  elevationM: number | null;
  vucStatus: Cd1VucStatus;
}

export interface Cd1LocalCoord {
  originId: 'CD1-LOCAL-001';
  xM: number;
  yM: number;
  zM: number | null;
  floorLabel: string;
}

export interface Cd1VerticalDatumValidation {
  allowedForEngineering: boolean;
  vucStatus: Cd1VucStatus;
  reason: string;
}

export interface Cd1GeoTreeNode {
  id: Cd1GeoNodeId;
  parentId: Cd1GeoNodeId | null;
  label: string;
  vucStatus: Cd1VucStatus;
  geometrySource: 'provisional-reference' | 'topographic-survey' | 'gnss-rtk' | 'as-built-cad';
  sourceDetail: string;
  verifiedAt?: string;
}

export interface Cd1SurveyControlPoint {
  id: string;
  label: string;
  sectorId: Cd1SectorId;
  wgs84?: { latDeg: number; lonDeg: number };
  utm23s: Cd1SirgasUtm23SCoord;
  local: Cd1LocalCoord;
  verticalDatum: Cd1VerticalDatumCode;
  verticalSource: Cd1VerticalDatumSource;
  instrument: string;
  method: string;
  accuracySpec: string;
  evidenceOrigin: Cd1EvidenceOrigin;
  vucStatus: Cd1VucStatus;
  vucReason: string;
}

export interface Cd1FieldPhotoRecord {
  photoId: string;
  kind: 'nameplate' | 'context' | 'duct' | 'circuit' | 'panel';
  capturedAt: string;
  location: string;
  orientationDeg: number;
  cadObjectId: string;
  filename?: string;
}

export interface Cd1MeasurementMetadata {
  instrument: string;
  method: string;
  accuracySpec: string;
  evidenceOrigin: Cd1EvidenceOrigin;
  recordedAt: string;
}

export interface Cd1HvacSurveyItem {
  id: string;
  tag: string;
  frontId: Cd1HvacFrontId;
  architecture: Cd1HvacArchitecture;
  sectorId: Cd1SectorId;
  cadObjectId: string;
  brand: string;
  model: string;
  capacityLabel: string;
  assetCode: string;
  powerSupply: string;
  operationalState: string;
  positionLocal: Cd1LocalCoord;
  connectionsSummary: string;
  pipingSummary: string;
  airDistributionSummary: string;
  automationSummary: string;
  performanceSummary: string;
  platePhoto?: Cd1FieldPhotoRecord;
  contextPhoto?: Cd1FieldPhotoRecord;
  measurement?: Cd1MeasurementMetadata;
  evidenceOrigin: Cd1EvidenceOrigin;
}

export interface Cd1FieldProtocolCheck {
  code: Cd1FieldProtocolCode;
  requirement: string;
  status: Cd1VucStatus;
  detail: string;
}

export interface Cd1HvacItemVucEvaluation {
  itemId: string;
  tag: string;
  overallStatus: Cd1VucStatus;
  blockedByPhotoOrAerialRule: boolean;
  checks: Cd1FieldProtocolCheck[];
  pendingItems: string[];
}

export interface Cd1IngestedFileRecord {
  id: string;
  slotId: Cd1IngestionSlotId;
  filename: string;
  extension: string;
  sizeBytes: number;
  capability: Cd1ImportCapability;
  canPromoteToPass: boolean;
  importedInto3D: boolean;
  diagnosticNote: string;
  vucHash: string;
  ingestedAt: string;
}

export interface Cd1DeliverableStatus {
  id: string;
  title: string;
  status: 'UNVERIFIED' | 'PROVISIONAL_READY' | 'PASS';
  blockerSummary: string;
}

export interface Cd1GpaSurveyState {
  projectId: 'CD1-GPA-OSASCO';
  projectName: string;
  referenceAddress: string;
  corporateRegistry: string;
  documentarySourceNote: string;
  publishedTotalAreaM2: number;
  provisionalWgs84: Cd1Wgs84Coord;
  localOrigin: Cd1LocalOriginSpec;
  geoTree: Cd1GeoTreeNode[];
  controlPoints: Cd1SurveyControlPoint[];
  hvacItems: Cd1HvacSurveyItem[];
  ingestedFiles: Cd1IngestedFileRecord[];
  updatedAt: string;
}

export interface Cd1SurveyVucAudit {
  overallStatus: Cd1VucStatus;
  ingestionCompletedSlots: number;
  ingestionTotalSlots: 7;
  verifiedGeoNodes: number;
  totalGeoNodes: number;
  verifiedControlPoints: number;
  totalControlPoints: number;
  verifiedHvacItems: number;
  totalHvacItems: number;
  itemEvaluations: Cd1HvacItemVucEvaluation[];
  deliverables: Cd1DeliverableStatus[];
  blockers: string[];
  proof: VucExecutionProof;
}

export const CD1_GPA_SITE_IDENTITY = {
  projectId: 'CD1-GPA-OSASCO' as const,
  projectName: 'CD1 — GPA Osasco',
  referenceAddress: 'SP-330, km 17,8, Vila Romana / Industrial Anhanguera, Osasco–SP',
  corporateRegistry: 'Via Anhanguera, km 17.800, Bloco C, CEP 06278-000',
  documentarySourceNote:
    'Referência pública documental histórica (sistemas.cvm.gov.br / prospecto imobiliário). Não constitui levantamento topográfico nem medição de campo.',
  publishedTotalAreaM2: 127435.7,
  /** Coordenada aproximada de referência pública (Via Anhanguera km 17,8, Osasco-SP) mantida explicitamente como UNVERIFIED. */
  provisionalReferenceLatDeg: -23.4958,
  provisionalReferenceLonDeg: -46.7824,
} as const;

export const CD1_GPA_PUBLISHED_SECTORS: readonly Cd1PublishedSectorSpec[] = [
  {
    id: 'BUILDING_A_LEVEL_00',
    geoNodeId: 'LEVEL_00',
    label: 'Bloco A — pavimento inferior',
    publishedAreaM2: 33297.0,
    floorLevel: 0,
    isFieldMeasured: false,
    vucStatus: 'UNVERIFIED',
    sourceNote: 'Prospecto imobiliário público (sistemas.cvm.gov.br) — não verificado em campo.',
  },
  {
    id: 'BUILDING_A_LEVEL_01',
    geoNodeId: 'LEVEL_01',
    label: 'Bloco A — pavimento superior',
    publishedAreaM2: 58968.0,
    floorLevel: 1,
    isFieldMeasured: false,
    vucStatus: 'UNVERIFIED',
    sourceNote: 'Prospecto imobiliário público (sistemas.cvm.gov.br) — não verificado em campo.',
  },
  {
    id: 'BUILDING_B',
    geoNodeId: 'BUILDING_B',
    label: 'Bloco B',
    publishedAreaM2: 17086.41,
    floorLevel: 0,
    isFieldMeasured: false,
    vucStatus: 'UNVERIFIED',
    sourceNote: 'Prospecto imobiliário público (sistemas.cvm.gov.br) — não verificado em campo.',
  },
  {
    id: 'BUILDING_C',
    geoNodeId: 'BUILDING_C',
    label: 'Bloco C',
    publishedAreaM2: 11106.8,
    floorLevel: 0,
    isFieldMeasured: false,
    vucStatus: 'UNVERIFIED',
    sourceNote: 'Prospecto imobiliário público (sistemas.cvm.gov.br) — não verificado em campo.',
  },
  {
    id: 'SUPPORT_AREAS',
    geoNodeId: 'SUPPORT_AREAS',
    label: 'Apoio',
    publishedAreaM2: 6977.49,
    floorLevel: 0,
    isFieldMeasured: false,
    vucStatus: 'UNVERIFIED',
    sourceNote: 'Prospecto imobiliário público (sistemas.cvm.gov.br) — não verificado em campo.',
  },
] as const;

export const CD1_HVAC_FRONTS: readonly {
  id: Cd1HvacFrontId;
  title: string;
  scope: string;
}[] = [
  {
    id: 'HVAC-01',
    title: 'Equipamentos',
    scope: 'Marca, modelo, capacidade, localização, patrimônio, alimentação e estado operacional.',
  },
  {
    id: 'HVAC-02',
    title: 'Distribuição de ar',
    scope: 'Dutos, seções, difusores, grelhas, retornos, vazões e zonas atendidas.',
  },
  {
    id: 'HVAC-03',
    title: 'Circuitos',
    scope: 'Tubulações, isolamento, drenos, bombas, válvulas e conexões.',
  },
  {
    id: 'HVAC-04',
    title: 'Automação',
    scope: 'Sensores, NTCs, controladores, quadros, Modbus/BACnet e pontos de supervisão.',
  },
  {
    id: 'HVAC-05',
    title: 'Desempenho',
    scope: 'Temperatura, umidade, pressão, vazão, consumo, alarmes e condições operacionais.',
  },
] as const;

export const CD1_HVAC_ARCHITECTURES: readonly {
  id: Cd1HvacArchitecture;
  label: string;
}[] = [
  { id: 'comfort-cooling', label: 'Climatização de conforto' },
  { id: 'ventilation', label: 'Ventilação' },
  { id: 'exhaust', label: 'Exaustão' },
  { id: 'process-refrigeration', label: 'Refrigeração de processo' },
  { id: 'unclassified', label: 'Não classificado (aguarda campo)' },
] as const;

export const CD1_FIELD_PROTOCOL_SPECS: readonly {
  code: Cd1FieldProtocolCode;
  requirement: string;
}[] = [
  { code: 'HVAC-EQP', requirement: 'Foto da placa e foto contextual (ID, data, local, orientação e vínculo CAD)' },
  { code: 'HVAC-POS', requirement: 'X, Y, Z e pavimento com instrumento, método e precisão' },
  { code: 'HVAC-CON', requirement: 'Ligações e interfaces (elétrica, hidráulica, automação, estrutural)' },
  { code: 'HVAC-PIP', requirement: 'Traçado, diâmetro e isolamento' },
  { code: 'HVAC-AIR', requirement: 'Dutos, seção e terminais' },
  { code: 'HVAC-CTL', requirement: 'Controlador, sensores e protocolo (Modbus/BACnet)' },
  { code: 'HVAC-TEST', requirement: 'Medição e teste funcional com instrumento, método e precisão' },
] as const;

export const CD1_INITIAL_INGESTION_SLOTS: readonly {
  id: Cd1IngestionSlotId;
  label: string;
  acceptedHint: string;
}[] = [
  {
    id: 'arch-struct-plans',
    label: 'Plantas arquitetônicas e estruturais (DWG/DXF/PDF)',
    acceptedHint: '.dxf, .dwg, .ifc, .pdf, .step',
  },
  {
    id: 'hvac-plans-diagrams',
    label: 'Plantas HVAC e diagramas existentes',
    acceptedHint: '.dxf, .dwg, .ifc, .pdf, .svg',
  },
  {
    id: 'site-photos',
    label: 'Fotos próprias das áreas internas e externas',
    acceptedHint: '.jpg, .jpeg, .png, .webp',
  },
  {
    id: 'equipment-nameplate-photos',
    label: 'Fotos das placas dos equipamentos',
    acceptedHint: '.jpg, .jpeg, .png, .webp',
  },
  {
    id: 'equipment-inventory',
    label: 'Inventário de equipamentos e capacidades',
    acceptedHint: '.csv, .json, .xlsx, .pdf',
  },
  {
    id: 'topography-columns',
    label: 'Pontos topográficos ou levantamento de pilares',
    acceptedHint: '.csv, .dxf, .json, .pdf',
  },
  {
    id: 'automation-panels',
    label: 'Documentação de automação e quadros',
    acceptedHint: '.pdf, .dxf, .csv, .json',
  },
] as const;

/**
 * Validates exact deterministic sum of the published historical sector areas (127.435,70 m²).
 */
export function validatePublishedAreaSum(): {
  sumM2: number;
  expectedTotalM2: number;
  matchesExact: boolean;
} {
  const sumCents = CD1_GPA_PUBLISHED_SECTORS.reduce(
    (acc, sec) => acc + Math.round(sec.publishedAreaM2 * 100),
    0
  );
  const sumM2 = Number((sumCents / 100).toFixed(2));
  const expectedTotalM2 = CD1_GPA_SITE_IDENTITY.publishedTotalAreaM2;
  return {
    sumM2,
    expectedTotalM2,
    matchesExact: sumM2 === expectedTotalM2,
  };
}

/**
 * Projects WGS84 geodetic coordinates (lat/lon in degrees) to SIRGAS 2000 / UTM Zone 23S (EPSG:31983)
 * using the GRS80 ellipsoid Transverse Mercator series expansion.
 */
export function wgs84ToSirgas2000Utm23S(latDeg: number, lonDeg: number): Cd1SirgasUtm23SCoord {
  if (
    !Number.isFinite(latDeg) ||
    !Number.isFinite(lonDeg) ||
    latDeg < -80 ||
    latDeg > 84 ||
    lonDeg < -180 ||
    lonDeg > 180
  ) {
    throw new Error('Coordenadas WGS84 fora da faixa válida para projeção UTM 23S (EPSG:31983).');
  }

  // GRS80 ellipsoid parameters (SIRGAS 2000)
  const a = 6378137.0;
  const f = 1 / 298.257222101;
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);
  const k0 = 0.9996;
  const lon0Rad = (-45 * Math.PI) / 180; // UTM Zone 23 central meridian = 45°W

  const latRad = (latDeg * Math.PI) / 180;
  const lonRad = (lonDeg * Math.PI) / 180;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const tanLat = Math.tan(latRad);

  const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = ep2 * cosLat * cosLat;
  const A = cosLat * (lonRad - lon0Rad);

  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const M =
    a *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * latRad -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * latRad) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * latRad) -
      ((35 * e6) / 3072) * Math.sin(6 * latRad));

  const easting =
    500000 +
    k0 *
      N *
      (A +
        ((1 - T + C) * A ** 3) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5) / 120);

  const rawNorthing =
    k0 *
    (M +
      N *
        tanLat *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6) / 720));

  const northing = latDeg < 0 ? rawNorthing + 10000000 : rawNorthing;

  return {
    epsg: 'EPSG:31983',
    datum: 'SIRGAS 2000',
    zone: '23S',
    eastingM: Number(easting.toFixed(3)),
    northingM: Number(northing.toFixed(3)),
  };
}

/**
 * Transforms a SIRGAS 2000 UTM 23S coordinate into the local project frame CD1-LOCAL-001.
 */
export function sirgas2000UtmToCd1Local(
  utm: Cd1SirgasUtm23SCoord,
  origin: Cd1LocalOriginSpec,
  elevationM: number | null,
  floorLabel: string
): Cd1LocalCoord {
  const dE = utm.eastingM - origin.referenceUtm.eastingM;
  const dN = utm.northingM - origin.referenceUtm.northingM;
  const rad = (origin.azimuthDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const xM = dE * cosA + dN * sinA;
  const yM = -dE * sinA + dN * cosA;
  const zM =
    elevationM !== null && origin.elevationM !== null
      ? Number((elevationM - origin.elevationM).toFixed(3))
      : elevationM;

  return {
    originId: origin.originId,
    xM: Number(xM.toFixed(3)),
    yM: Number(yM.toFixed(3)),
    zM,
    floorLabel,
  };
}

/**
 * Enforces vertical datum governance: Google Earth / SRTM / photo-estimated altitudes
 * can NEVER be promoted to engineering elevations without vertical datum validation.
 */
export function validateVerticalDatumElevation(
  source: Cd1VerticalDatumSource,
  elevationM: number | null,
  verticalDatum: Cd1VerticalDatumCode
): Cd1VerticalDatumValidation {
  if (source === 'google-earth' || source === 'srtm' || source === 'photo-estimate') {
    return {
      allowedForEngineering: false,
      vucStatus: 'UNVERIFIED',
      reason:
        'Bloqueado pelo critério VUC: altitude do Google Earth, SRTM ou estimativa fotográfica não é convertida em cota de engenharia sem validação do datum vertical.',
    };
  }
  if (verticalDatum === 'UNVALIDATED') {
    return {
      allowedForEngineering: false,
      vucStatus: 'UNVERIFIED',
      reason:
        'Datum vertical não validado. Informe SIRGAS2000-IMBITUBA, RN-IBGE ou LOCAL-BENCHMARK-LEVELING.',
    };
  }
  if (elevationM === null || !Number.isFinite(elevationM)) {
    return {
      allowedForEngineering: false,
      vucStatus: 'UNVERIFIED',
      reason: 'Cota altimétrica ausente ou não numérica.',
    };
  }
  return {
    allowedForEngineering: true,
    vucStatus: 'PASS',
    reason: `Cota ${elevationM.toFixed(3)} m validada em ${verticalDatum} via ${source}.`,
  };
}

export function buildInitialCd1GeoTree(): Cd1GeoTreeNode[] {
  const defaultDetail = 'Polígono/posição provisória — aguarda fonte geométrica topográfica ou planta verificada.';
  return [
    { id: 'CD1-GEO', parentId: null, label: 'CD1-GEO (Raiz de implantação)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'SITE_BOUNDARY', parentId: 'CD1-GEO', label: 'SITE_BOUNDARY (Perímetro do terreno)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'BUILDING_A', parentId: 'CD1-GEO', label: 'BUILDING_A (Bloco A — 2 pavimentos)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'LEVEL_00', parentId: 'BUILDING_A', label: 'LEVEL_00 (Bloco A — pavimento inferior · 33.297 m² doc.)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'LEVEL_01', parentId: 'BUILDING_A', label: 'LEVEL_01 (Bloco A — pavimento superior · 58.968 m² doc.)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'BUILDING_B', parentId: 'CD1-GEO', label: 'BUILDING_B (Bloco B · 17.086,41 m² doc.)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'BUILDING_C', parentId: 'CD1-GEO', label: 'BUILDING_C (Bloco C · 11.106,80 m² doc.)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'SUPPORT_AREAS', parentId: 'CD1-GEO', label: 'SUPPORT_AREAS (Áreas de apoio · 6.977,49 m² doc.)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'ACCESS_ROADS', parentId: 'CD1-GEO', label: 'ACCESS_ROADS (Vias internas e acesso SP-330)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'LOADING_DOCKS', parentId: 'CD1-GEO', label: 'LOADING_DOCKS (Docas de carga e descarga)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
    { id: 'SURVEY_CONTROL_POINTS', parentId: 'CD1-GEO', label: 'SURVEY_CONTROL_POINTS (Marcos topográficos / pilares)', vucStatus: 'UNVERIFIED', geometrySource: 'provisional-reference', sourceDetail: defaultDetail },
  ];
}

export function createInitialCd1GpaSurveyState(nowIso = new Date().toISOString()): Cd1GpaSurveyState {
  const refUtm = wgs84ToSirgas2000Utm23S(
    CD1_GPA_SITE_IDENTITY.provisionalReferenceLatDeg,
    CD1_GPA_SITE_IDENTITY.provisionalReferenceLonDeg
  );

  return {
    projectId: CD1_GPA_SITE_IDENTITY.projectId,
    projectName: CD1_GPA_SITE_IDENTITY.projectName,
    referenceAddress: CD1_GPA_SITE_IDENTITY.referenceAddress,
    corporateRegistry: CD1_GPA_SITE_IDENTITY.corporateRegistry,
    documentarySourceNote: CD1_GPA_SITE_IDENTITY.documentarySourceNote,
    publishedTotalAreaM2: CD1_GPA_SITE_IDENTITY.publishedTotalAreaM2,
    provisionalWgs84: {
      latDeg: CD1_GPA_SITE_IDENTITY.provisionalReferenceLatDeg,
      lonDeg: CD1_GPA_SITE_IDENTITY.provisionalReferenceLonDeg,
      source: 'public-prospectus',
      vucStatus: 'UNVERIFIED',
    },
    localOrigin: {
      originId: 'CD1-LOCAL-001',
      referenceUtm: refUtm,
      azimuthDeg: 0,
      physicalMonumentId: 'AGUARDANDO-MARCO-FISICO-CAMPO',
      verticalDatum: 'UNVALIDATED',
      elevationM: null,
      vucStatus: 'UNVERIFIED',
    },
    geoTree: buildInitialCd1GeoTree(),
    controlPoints: [],
    hvacItems: [],
    ingestedFiles: [],
    updatedAt: nowIso,
  };
}

export function updateGeoNodeVerification(
  tree: Cd1GeoTreeNode[],
  nodeId: Cd1GeoNodeId,
  geometrySource: Cd1GeoTreeNode['geometrySource'],
  sourceDetail: string,
  nowIso = new Date().toISOString()
): Cd1GeoTreeNode[] {
  const cleanDetail = sourceDetail.trim();
  const canPass =
    geometrySource !== 'provisional-reference' && cleanDetail.length >= 6;

  return tree.map((node) => {
    if (node.id !== nodeId) return node;
    return {
      ...node,
      geometrySource,
      vucStatus: canPass ? 'PASS' : 'UNVERIFIED',
      sourceDetail:
        cleanDetail ||
        'Fonte geométrica insuficiente — mantido como UNVERIFIED pelo critério VUC.',
      verifiedAt: canPass ? nowIso : undefined,
    };
  });
}

export function isNonFieldOrigin(origin: Cd1EvidenceOrigin): boolean {
  return (
    origin === 'public-prospectus' ||
    origin === 'aerial-image' ||
    origin === 'photo-interpretation'
  );
}

export function validateFieldPhotoEvidence(photo?: Cd1FieldPhotoRecord): {
  valid: boolean;
  reason: string;
} {
  if (!photo) {
    return { valid: false, reason: 'Foto obrigatória ausente.' };
  }
  const hasFields =
    photo.photoId.trim().length > 0 &&
    photo.capturedAt.trim().length > 0 &&
    photo.location.trim().length > 0 &&
    photo.cadObjectId.trim().length > 0 &&
    Number.isFinite(photo.orientationDeg) &&
    photo.orientationDeg >= 0 &&
    photo.orientationDeg <= 360;

  if (!hasFields) {
    return {
      valid: false,
      reason: 'Foto incompleta: exige photoId, data, local, orientação (0–360°) e vínculo ao objeto CAD.',
    };
  }
  return {
    valid: true,
    reason: `Foto ${photo.photoId} vinculada a ${photo.cadObjectId} (${photo.orientationDeg}°).`,
  };
}

export function validateFieldMeasurementEvidence(measurement?: Cd1MeasurementMetadata): {
  valid: boolean;
  blockedByNonFieldOrigin: boolean;
  reason: string;
} {
  if (!measurement) {
    return {
      valid: false,
      blockedByNonFieldOrigin: false,
      reason: 'Medição ausente: registre instrumento, método e precisão.',
    };
  }
  if (isNonFieldOrigin(measurement.evidenceOrigin)) {
    return {
      valid: false,
      blockedByNonFieldOrigin: true,
      reason:
        'Bloqueado pelo critério VUC: interpretação de fotografia, imagem aérea ou prospecto não autoriza PASS.',
    };
  }
  const complete =
    measurement.instrument.trim().length > 0 &&
    measurement.method.trim().length > 0 &&
    measurement.accuracySpec.trim().length > 0;
  if (!complete) {
    return {
      valid: false,
      blockedByNonFieldOrigin: false,
      reason: 'Registro metrológico incompleto: informe instrumento, método e precisão.',
    };
  }
  return {
    valid: true,
    blockedByNonFieldOrigin: false,
    reason: `${measurement.instrument} · ${measurement.method} (${measurement.accuracySpec}).`,
  };
}

/**
 * Evaluates a single HVAC item against all 7 field protocol identifiers (HVAC-EQP .. HVAC-TEST)
 * enforcing the VUC rule: no item receives PASS from photo/aerial interpretation alone.
 */
export function evaluateHvacItemVuc(item: Cd1HvacSurveyItem): Cd1HvacItemVucEvaluation {
  const plateCheck = validateFieldPhotoEvidence(item.platePhoto);
  const contextCheck = validateFieldPhotoEvidence(item.contextPhoto);
  const measCheck = validateFieldMeasurementEvidence(item.measurement);
  const blockedByPhotoOrAerialRule =
    isNonFieldOrigin(item.evidenceOrigin) || measCheck.blockedByNonFieldOrigin;

  const hasCoords =
    Number.isFinite(item.positionLocal.xM) &&
    Number.isFinite(item.positionLocal.yM) &&
    item.positionLocal.zM !== null &&
    Number.isFinite(item.positionLocal.zM) &&
    item.positionLocal.floorLabel.trim().length > 0;

  const checks: Cd1FieldProtocolCheck[] = [
    {
      code: 'HVAC-EQP',
      requirement: CD1_FIELD_PROTOCOL_SPECS[0].requirement,
      status:
        plateCheck.valid && contextCheck.valid && !blockedByPhotoOrAerialRule
          ? 'PASS'
          : 'UNVERIFIED',
      detail:
        plateCheck.valid && contextCheck.valid
          ? blockedByPhotoOrAerialRule
            ? 'Fotos presentes, porém origem marcada como interpretação aérea/fotográfica — mantido UNVERIFIED.'
            : `Placa (${item.platePhoto!.photoId}) + contexto (${item.contextPhoto!.photoId}) validados.`
          : `Placa: ${plateCheck.reason} Contexto: ${contextCheck.reason}`,
    },
    {
      code: 'HVAC-POS',
      requirement: CD1_FIELD_PROTOCOL_SPECS[1].requirement,
      status: hasCoords && measCheck.valid && !blockedByPhotoOrAerialRule ? 'PASS' : 'UNVERIFIED',
      detail:
        hasCoords && measCheck.valid && !blockedByPhotoOrAerialRule
          ? `X=${item.positionLocal.xM}m Y=${item.positionLocal.yM}m Z=${item.positionLocal.zM}m (${item.positionLocal.floorLabel}) · ${measCheck.reason}`
          : !hasCoords
            ? 'Coordenadas locais X, Y, Z e pavimento incompletas.'
            : measCheck.reason,
    },
    {
      code: 'HVAC-CON',
      requirement: CD1_FIELD_PROTOCOL_SPECS[2].requirement,
      status:
        item.connectionsSummary.trim().length >= 5 && !blockedByPhotoOrAerialRule
          ? 'PASS'
          : 'UNVERIFIED',
      detail:
        item.connectionsSummary.trim().length >= 5 && !blockedByPhotoOrAerialRule
          ? item.connectionsSummary.trim()
          : 'Ligações e interfaces aguardam levantamento em campo.',
    },
    {
      code: 'HVAC-PIP',
      requirement: CD1_FIELD_PROTOCOL_SPECS[3].requirement,
      status:
        item.pipingSummary.trim().length >= 5 && measCheck.valid && !blockedByPhotoOrAerialRule
          ? 'PASS'
          : 'UNVERIFIED',
      detail:
        item.pipingSummary.trim().length >= 5 && measCheck.valid && !blockedByPhotoOrAerialRule
          ? item.pipingSummary.trim()
          : 'Traçado, diâmetro e isolamento aguardam medição em campo.',
    },
    {
      code: 'HVAC-AIR',
      requirement: CD1_FIELD_PROTOCOL_SPECS[4].requirement,
      status:
        item.airDistributionSummary.trim().length >= 5 && measCheck.valid && !blockedByPhotoOrAerialRule
          ? 'PASS'
          : 'UNVERIFIED',
      detail:
        item.airDistributionSummary.trim().length >= 5 && measCheck.valid && !blockedByPhotoOrAerialRule
          ? item.airDistributionSummary.trim()
          : 'Dutos, seção e terminais aguardam medição em campo.',
    },
    {
      code: 'HVAC-CTL',
      requirement: CD1_FIELD_PROTOCOL_SPECS[5].requirement,
      status:
        item.automationSummary.trim().length >= 5 && !blockedByPhotoOrAerialRule
          ? 'PASS'
          : 'UNVERIFIED',
      detail:
        item.automationSummary.trim().length >= 5 && !blockedByPhotoOrAerialRule
          ? item.automationSummary.trim()
          : 'Controlador, sensores e protocolo aguardam verificação.',
    },
    {
      code: 'HVAC-TEST',
      requirement: CD1_FIELD_PROTOCOL_SPECS[6].requirement,
      status:
        item.performanceSummary.trim().length >= 5 && measCheck.valid && !blockedByPhotoOrAerialRule
          ? 'PASS'
          : 'UNVERIFIED',
      detail:
        item.performanceSummary.trim().length >= 5 && measCheck.valid && !blockedByPhotoOrAerialRule
          ? `${item.performanceSummary.trim()} · ${measCheck.reason}`
          : 'Medição e teste funcional aguardam instrumento e registro.',
    },
  ];

  const pendingItems = checks
    .filter((c) => c.status !== 'PASS')
    .map((c) => `${c.code}: ${c.detail}`);

  const overallStatus: Cd1VucStatus =
    pendingItems.length === 0 && !blockedByPhotoOrAerialRule ? 'PASS' : 'UNVERIFIED';

  return {
    itemId: item.id,
    tag: item.tag,
    overallStatus,
    blockedByPhotoOrAerialRule,
    checks,
    pendingItems,
  };
}

/**
 * Classifies an uploaded file into the 7-slot CD1 initial ingestion checklist and reports
 * honestly what ParametrIX already imports natively vs what needs conversion or field measurement.
 */
export function classifyCd1IngestedFile(params: {
  filename: string;
  sizeBytes: number;
  explicitSlotId?: Cd1IngestionSlotId;
  contentPreview?: string;
  nowIso?: string;
}): Cd1IngestedFileRecord {
  const filename = params.filename.trim() || 'arquivo_sem_nome';
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : '';
  const lower = filename.toLowerCase();

  let capability: Cd1ImportCapability;
  let canPromoteToPass = false;
  let diagnosticNote: string;

  if (['dxf', 'ifc', 'step', 'stp', 'stl', 'obj', '3dm', 'ipt', 'svg'].includes(ext)) {
    capability = 'direct-3d-import';
    canPromoteToPass = ['dxf', 'ifc', 'step', 'stp'].includes(ext);
    diagnosticNote =
      ext === 'ipt'
        ? 'ParametrIX analisa .IPT via OLE2/ACIS; se ASM fechado, exportar STEP AP214/AP203.'
        : `Importação CAD direta suportada no Viewport 3D (.${ext.toUpperCase()}). Validação de cota depende de conferência de campo/marco CD1-LOCAL-001.`;
  } else if (['csv', 'json'].includes(ext)) {
    capability = 'tabular-direct-import';
    canPromoteToPass = true;
    diagnosticNote =
      'Ingestão tabular direta suportada (pontos topográficos SIRGAS 2000/UTM 23S ou inventário HVAC).';
  } else if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    capability = 'reference-photo-evidence';
    canPromoteToPass = false;
    diagnosticNote =
      'Foto registrada como evidência visual (HVAC-EQP). Critério VUC: foto isolada nunca marca cota, pilar ou equipamento como PASS.';
  } else if (['dwg', 'pdf', 'xlsx', 'xls', 'xml'].includes(ext)) {
    capability = 'document-reference-needs-conversion';
    canPromoteToPass = false;
    diagnosticNote =
      ext === 'dwg'
        ? 'DWG proprietário recebido no pacote documental: converter para DXF/IFC para geometria direta no Viewport 3D.'
        : `Documento .${ext.toUpperCase()} registrado como referência; extração métrica para CAD requer conversão DXF/IFC/CSV ou medição em campo.`;
  } else {
    capability = 'unsupported-needs-triage';
    canPromoteToPass = false;
    diagnosticNote = `Extensão .${ext || 'desconhecida'} registrada em triagem; defina formato de conversão (DXF, IFC, STEP, CSV ou foto).`;
  }

  let slotId: Cd1IngestionSlotId;
  if (params.explicitSlotId) {
    slotId = params.explicitSlotId;
  } else if (lower.includes('placa') || lower.includes('nameplate') || lower.includes('tag')) {
    slotId = 'equipment-nameplate-photos';
  } else if (lower.includes('topo') || lower.includes('pilar') || lower.includes('utm') || lower.includes('marco')) {
    slotId = 'topography-columns';
  } else if (lower.includes('modbus') || lower.includes('bacnet') || lower.includes('quadro') || lower.includes('clp') || lower.includes('autom')) {
    slotId = 'automation-panels';
  } else if (lower.includes('invent') || lower.includes('equip') || ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
    slotId = 'equipment-inventory';
  } else if (lower.includes('hvac') || lower.includes('duto') || lower.includes('chiller') || lower.includes('climo')) {
    slotId = 'hvac-plans-diagrams';
  } else if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    slotId = 'site-photos';
  } else {
    slotId = 'arch-struct-plans';
  }

  const ingestedAt = params.nowIso ?? new Date().toISOString();
  const vucHash = computeDeterministicVucHash('CD1_GPA_INGESTION_FILE', {
    slotId,
    filename,
    sizeBytes: params.sizeBytes,
    ext,
    contentPreview: (params.contentPreview ?? '').slice(0, 512),
  });

  return {
    id: `cd1-file-${vucHash.slice(4, 14).toLowerCase()}`,
    slotId,
    filename,
    extension: ext,
    sizeBytes: Math.max(0, Math.round(params.sizeBytes)),
    capability,
    canPromoteToPass,
    importedInto3D: capability === 'direct-3d-import',
    diagnosticNote,
    vucHash,
    ingestedAt,
  };
}

/**
 * Parses a real topographic survey CSV into SIRGAS 2000 / UTM 23S + CD1-LOCAL-001 control points.
 * Supported columns: id,label,sector,easting_m,northing_m,lat,lon,elevation_m,vertical_datum,vertical_source,instrument,method,accuracy
 */
export function parseTopographicCsvPoints(
  csvText: string,
  localOrigin: Cd1LocalOriginSpec
): { points: Cd1SurveyControlPoint[]; rejectedRows: string[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { points: [], rejectedRows: ['CSV vazio ou sem linhas de dados após o cabeçalho.'] };
  }

  const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);

  const validSectors = new Set<Cd1SectorId>(CD1_GPA_PUBLISHED_SECTORS.map((s) => s.id));
  const points: Cd1SurveyControlPoint[] = [];
  const rejectedRows: string[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = lines[r].split(sep).map((c) => c.trim());
    const get = (name: string) => {
      const i = idx(name);
      return i >= 0 && i < cols.length ? cols[i] : '';
    };

    const id = get('id') || `PT-${String(r).padStart(3, '0')}`;
    const label = get('label') || id;
    const rawSector = get('sector') as Cd1SectorId;
    const sectorId: Cd1SectorId = validSectors.has(rawSector)
      ? rawSector
      : 'BUILDING_A_LEVEL_00';

    const eastingRaw = Number(get('easting_m'));
    const northingRaw = Number(get('northing_m'));
    const latRaw = Number(get('lat'));
    const lonRaw = Number(get('lon'));

    let utm23s: Cd1SirgasUtm23SCoord;
    let wgs84: { latDeg: number; lonDeg: number } | undefined;

    if (Number.isFinite(eastingRaw) && eastingRaw > 0 && Number.isFinite(northingRaw) && northingRaw > 0) {
      utm23s = {
        epsg: 'EPSG:31983',
        datum: 'SIRGAS 2000',
        zone: '23S',
        eastingM: Number(eastingRaw.toFixed(3)),
        northingM: Number(northingRaw.toFixed(3)),
      };
    } else if (Number.isFinite(latRaw) && Number.isFinite(lonRaw) && get('lat') !== '' && get('lon') !== '') {
      try {
        utm23s = wgs84ToSirgas2000Utm23S(latRaw, lonRaw);
        wgs84 = { latDeg: latRaw, lonDeg: lonRaw };
      } catch {
        rejectedRows.push(`Linha ${r + 1} (${id}): coordenadas lat/lon fora da faixa válida.`);
        continue;
      }
    } else {
      rejectedRows.push(`Linha ${r + 1} (${id}): informe easting_m/northing_m ou lat/lon numéricos.`);
      continue;
    }

    const elevStr = get('elevation_m');
    const elevationM = elevStr !== '' && Number.isFinite(Number(elevStr)) ? Number(elevStr) : null;
    const rawDatum = get('vertical_datum').toUpperCase();
    const verticalDatum: Cd1VerticalDatumCode =
      rawDatum === 'SIRGAS2000-IMBITUBA' ||
      rawDatum === 'RN-IBGE' ||
      rawDatum === 'LOCAL-BENCHMARK-LEVELING'
        ? rawDatum
        : 'UNVALIDATED';

    const rawSource = get('vertical_source').toLowerCase();
    const verticalSource: Cd1VerticalDatumSource =
      rawSource === 'topographic-leveling' ||
      rawSource === 'gnss-rtk-geoid' ||
      rawSource === 'google-earth' ||
      rawSource === 'srtm' ||
      rawSource === 'photo-estimate'
        ? rawSource
        : 'google-earth';

    const instrument = get('instrument');
    const method = get('method');
    const accuracySpec = get('accuracy');
    const vertValidation = validateVerticalDatumElevation(verticalSource, elevationM, verticalDatum);
    const hasInstrument = instrument.length > 0 && method.length > 0 && accuracySpec.length > 0;
    const vucStatus: Cd1VucStatus =
      vertValidation.allowedForEngineering && hasInstrument ? 'PASS' : 'UNVERIFIED';

    const local = sirgas2000UtmToCd1Local(
      utm23s,
      localOrigin,
      vertValidation.allowedForEngineering ? elevationM : null,
      sectorId === 'BUILDING_A_LEVEL_01' ? 'LEVEL_01' : 'LEVEL_00'
    );

    points.push({
      id,
      label,
      sectorId,
      wgs84,
      utm23s,
      local,
      verticalDatum,
      verticalSource,
      instrument,
      method,
      accuracySpec,
      evidenceOrigin: hasInstrument ? 'survey-instrument' : 'public-prospectus',
      vucStatus,
      vucReason: !vertValidation.allowedForEngineering
        ? vertValidation.reason
        : hasInstrument
          ? `Marco ${id} validado (${instrument} · ${accuracySpec}).`
          : 'Coordenadas carregadas, mas faltam instrumento, método e precisão.',
    });
  }

  return { points, rejectedRows };
}

/**
 * Parses an HVAC inventory CSV into typed Cd1HvacSurveyItem rows (all starting UNVERIFIED
 * until plate+context photos and field measurements are attached).
 */
export function parseHvacInventoryCsv(csvText: string): {
  items: Cd1HvacSurveyItem[];
  rejectedRows: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { items: [], rejectedRows: ['CSV de inventário HVAC vazio ou sem linhas de dados.'] };
  }

  const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);
  const validFronts = new Set<Cd1HvacFrontId>(CD1_HVAC_FRONTS.map((f) => f.id));
  const validArch = new Set<Cd1HvacArchitecture>(CD1_HVAC_ARCHITECTURES.map((a) => a.id));
  const validSectors = new Set<Cd1SectorId>(CD1_GPA_PUBLISHED_SECTORS.map((s) => s.id));

  const items: Cd1HvacSurveyItem[] = [];
  const rejectedRows: string[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = lines[r].split(sep).map((c) => c.trim());
    const get = (name: string) => {
      const i = idx(name);
      return i >= 0 && i < cols.length ? cols[i] : '';
    };

    const tag = get('tag');
    if (!tag) {
      rejectedRows.push(`Linha ${r + 1}: coluna obrigatória "tag" vazia.`);
      continue;
    }

    const rawFront = get('front').toUpperCase() as Cd1HvacFrontId;
    const frontId: Cd1HvacFrontId = validFronts.has(rawFront) ? rawFront : 'HVAC-01';
    const rawArch = get('architecture').toLowerCase() as Cd1HvacArchitecture;
    const architecture: Cd1HvacArchitecture = validArch.has(rawArch) ? rawArch : 'unclassified';
    const rawSector = get('sector').toUpperCase() as Cd1SectorId;
    const sectorId: Cd1SectorId = validSectors.has(rawSector)
      ? rawSector
      : 'BUILDING_A_LEVEL_00';

    const xNum = Number(get('x_m'));
    const yNum = Number(get('y_m'));
    const zStr = get('z_m');
    const zNum = zStr !== '' && Number.isFinite(Number(zStr)) ? Number(zStr) : null;

    items.push({
      id: `hvac-${tag.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${r}`,
      tag,
      frontId,
      architecture,
      sectorId,
      cadObjectId: `CAD-${tag.toUpperCase().replace(/[^A-Z0-9_-]+/g, '_')}`,
      brand: get('brand') || 'A verificar em campo',
      model: get('model') || 'A verificar em campo',
      capacityLabel: get('capacity') || 'A medir',
      assetCode: get('asset_code') || 'SEM-PATRIMONIO',
      powerSupply: get('power_supply') || 'A verificar',
      operationalState: get('status') || 'UNVERIFIED',
      positionLocal: {
        originId: 'CD1-LOCAL-001',
        xM: Number.isFinite(xNum) ? xNum : 0,
        yM: Number.isFinite(yNum) ? yNum : 0,
        zM: zNum,
        floorLabel: sectorId === 'BUILDING_A_LEVEL_01' ? 'LEVEL_01' : 'LEVEL_00',
      },
      connectionsSummary: get('connections'),
      pipingSummary: get('piping'),
      airDistributionSummary: get('air_distribution'),
      automationSummary: get('automation'),
      performanceSummary: get('performance'),
      evidenceOrigin: 'public-prospectus',
    });
  }

  return { items, rejectedRows };
}

/**
 * Evaluates full VUC audit across ingestion slots (0/7..7/7), CD1-GEO tree, control points,
 * HVAC field protocol items, and all 8 deliverables.
 */
export function evaluateCd1SurveyVuc(
  state: Cd1GpaSurveyState,
  nowIso = new Date().toISOString()
): Cd1SurveyVucAudit {
  const filledSlotSet = new Set(state.ingestedFiles.map((f) => f.slotId));
  const ingestionCompletedSlots = filledSlotSet.size;
  const verifiedGeoNodes = state.geoTree.filter((n) => n.vucStatus === 'PASS').length;
  const verifiedControlPoints = state.controlPoints.filter((p) => p.vucStatus === 'PASS').length;
  const itemEvaluations = state.hvacItems.map((item) => evaluateHvacItemVuc(item));
  const verifiedHvacItems = itemEvaluations.filter((e) => e.overallStatus === 'PASS').length;

  const hasArchPlan = filledSlotSet.has('arch-struct-plans');
  const hasHvacPlan = filledSlotSet.has('hvac-plans-diagrams');
  const hasAutoDoc = filledSlotSet.has('automation-panels');
  const hasControlPointPass = verifiedControlPoints > 0;
  const allGeoPass = verifiedGeoNodes === state.geoTree.length;
  const allHvacPass = state.hvacItems.length > 0 && verifiedHvacItems === state.hvacItems.length;

  const deliverables: Cd1DeliverableStatus[] = [
    {
      id: 'DEL-01',
      title: 'Implantação geográfica do terreno e dos blocos',
      status: allGeoPass && hasControlPointPass ? 'PASS' : 'PROVISIONAL_READY',
      blockerSummary:
        allGeoPass && hasControlPointPass
          ? 'CD1-GEO e marcos SIRGAS 2000/UTM 23S verificados.'
          : 'Polígonos provisórios (UNVERIFIED) — exige marco físico CD1-LOCAL-001 e levantamento topográfico.',
    },
    {
      id: 'DEL-02',
      title: 'Planta CAD por pavimento',
      status: hasArchPlan && allGeoPass ? 'PASS' : 'UNVERIFIED',
      blockerSummary:
        hasArchPlan && allGeoPass
          ? 'Plantas arquitetônicas/estruturais verificadas por pavimento.'
          : 'Aguarda ingestão de plantas arquitetônicas/estruturais (DWG/DXF/PDF) e conferência de pilares.',
    },
    {
      id: 'DEL-03',
      title: 'Modelo 3D de arquitetura e áreas técnicas necessárias ao HVAC',
      status: hasArchPlan && allGeoPass ? 'PASS' : 'PROVISIONAL_READY',
      blockerSummary:
        hasArchPlan && allGeoPass
          ? 'Modelo 3D arquitetônico e áreas técnicas validado.'
          : 'Disponível apenas volumetria provisória de referência (UNVERIFIED) até ingestão de plantas e pilares.',
    },
    {
      id: 'DEL-04',
      title: 'Inventário HVAC com identificadores únicos',
      status: allHvacPass ? 'PASS' : state.hvacItems.length > 0 ? 'PROVISIONAL_READY' : 'UNVERIFIED',
      blockerSummary: allHvacPass
        ? `${verifiedHvacItems} equipamento(s) HVAC validados com placa, contexto e medição.`
        : state.hvacItems.length > 0
          ? `${verifiedHvacItems}/${state.hvacItems.length} itens HVAC em PASS; pendente protocolo de campo.`
          : 'Nenhum equipamento HVAC cadastrado com placa e foto contextual.',
    },
    {
      id: 'DEL-05',
      title: 'Plantas de equipamentos, dutos e tubulações',
      status: hasHvacPlan && allHvacPass ? 'PASS' : 'UNVERIFIED',
      blockerSummary:
        hasHvacPlan && allHvacPass
          ? 'Plantas HVAC, dutos (HVAC-AIR) e tubulações (HVAC-PIP) verificadas.'
          : 'Aguarda plantas HVAC existentes e levantamento em campo de HVAC-PIP e HVAC-AIR.',
    },
    {
      id: 'DEL-06',
      title: 'Diagramas de controle e comunicação',
      status: hasAutoDoc && allHvacPass ? 'PASS' : 'UNVERIFIED',
      blockerSummary:
        hasAutoDoc && allHvacPass
          ? 'Documentação de quadros e protocolo Modbus/BACnet (HVAC-CTL) verificados.'
          : 'Aguarda documentação de automação/quadros e conferência de controladores/NTCs.',
    },
    {
      id: 'DEL-07',
      title: 'Relatório de evidências e pendências VUC',
      status: 'PROVISIONAL_READY',
      blockerSummary: `Checklist ${ingestionCompletedSlots}/7 · Geo ${verifiedGeoNodes}/${state.geoTree.length} · HVAC ${verifiedHvacItems}/${state.hvacItems.length}.`,
    },
    {
      id: 'DEL-08',
      title: 'Exportação DXF/IFC e documentação técnica',
      status: allGeoPass && allHvacPass ? 'PASS' : 'PROVISIONAL_READY',
      blockerSummary:
        allGeoPass && allHvacPass
          ? 'Pacote DXF/IFC certificado com status VUC PASS.'
          : 'Exportação DXF/IFC ativa com marca d’água explícita STATUS=UNVERIFIED até fechamento de campo.',
    },
  ];

  const blockers: string[] = [];
  if (ingestionCompletedSlots < 7) {
    blockers.push(`Pacote inicial de ingestão incompleto (${ingestionCompletedSlots}/7 fontes recebidas).`);
  }
  if (!hasControlPointPass) {
    blockers.push('Nenhum marco topográfico validado em SIRGAS 2000/UTM 23S com datum vertical verificado.');
  }
  if (!allGeoPass) {
    blockers.push(`Árvore CD1-GEO com ${state.geoTree.length - verifiedGeoNodes} nós ainda UNVERIFIED.`);
  }
  if (state.hvacItems.length === 0) {
    blockers.push('Inventário HVAC vazio — aguarda cadastro com evidência de campo (HVAC-EQP..HVAC-TEST).');
  } else if (!allHvacPass) {
    blockers.push(`${state.hvacItems.length - verifiedHvacItems} item(ns) HVAC pendentes de evidência VUC completa.`);
  }

  const overallStatus: Cd1VucStatus = blockers.length === 0 ? 'PASS' : 'UNVERIFIED';

  const proof = buildVucExecutionProof(
    'CD1_GPA_HVAC_SURVEY',
    `CD1 GPA Osasco · ${overallStatus} · Ingestão ${ingestionCompletedSlots}/7 · Geo ${verifiedGeoNodes}/${state.geoTree.length} · HVAC ${verifiedHvacItems}/${state.hvacItems.length}`,
    {
      projectId: state.projectId,
      overallStatus,
      ingestionCompletedSlots,
      verifiedGeoNodes,
      verifiedControlPoints,
      verifiedHvacItems,
      totalHvacItems: state.hvacItems.length,
      ingestedHashes: state.ingestedFiles.map((f) => f.vucHash).sort(),
      origin: state.localOrigin,
    },
    nowIso
  );

  return {
    overallStatus,
    ingestionCompletedSlots,
    ingestionTotalSlots: 7,
    verifiedGeoNodes,
    totalGeoNodes: state.geoTree.length,
    verifiedControlPoints,
    totalControlPoints: state.controlPoints.length,
    verifiedHvacItems,
    totalHvacItems: state.hvacItems.length,
    itemEvaluations,
    deliverables,
    blockers,
    proof,
  };
}

/**
 * Deterministic schematic footprints derived strictly from the published documentary areas
 * for provisional visualization ONLY (never marked as surveyed geometry).
 */
interface ProvisionalSectorBox {
  sector: Cd1PublishedSectorSpec;
  x0M: number;
  y0M: number;
  widthM: number;
  depthM: number;
  z0M: number;
  heightM: number;
}

function computeProvisionalSectorLayout(): ProvisionalSectorBox[] {
  // Rectangular footprints whose width * depth matches published documentary areas (provisional only)
  const boxes: ProvisionalSectorBox[] = [
    {
      sector: CD1_GPA_PUBLISHED_SECTORS[0], // Bloco A L00: 33297 m² = 260m x 128.065m
      x0M: 0,
      y0M: 0,
      widthM: 260,
      depthM: Number((33297 / 260).toFixed(3)),
      z0M: 0,
      heightM: 12,
    },
    {
      sector: CD1_GPA_PUBLISHED_SECTORS[1], // Bloco A L01: 58968 m² = 260m x 226.800m
      x0M: 0,
      y0M: 0,
      widthM: 260,
      depthM: Number((58968 / 260).toFixed(3)),
      z0M: 12,
      heightM: 10,
    },
    {
      sector: CD1_GPA_PUBLISHED_SECTORS[2], // Bloco B: 17086.41 m² = 150m x 113.909m
      x0M: 280,
      y0M: 0,
      widthM: 150,
      depthM: Number((17086.41 / 150).toFixed(3)),
      z0M: 0,
      heightM: 12,
    },
    {
      sector: CD1_GPA_PUBLISHED_SECTORS[3], // Bloco C: 11106.80 m² = 120m x 92.557m
      x0M: 280,
      y0M: 132,
      widthM: 120,
      depthM: Number((11106.8 / 120).toFixed(3)),
      z0M: 0,
      heightM: 11,
    },
    {
      sector: CD1_GPA_PUBLISHED_SECTORS[4], // Apoio: 6977.49 m² = 90m x 77.528m
      x0M: 450,
      y0M: 0,
      widthM: 90,
      depthM: Number((6977.49 / 90).toFixed(3)),
      z0M: 0,
      heightM: 6,
    },
  ];
  return boxes;
}

/**
 * Exports a real ASCII DXF file containing the CD1-GEO layers, provisional sector footprints,
 * registered survey control points, and HVAC equipment markers.
 */
export function exportCd1ProvisionalDxf(state: Cd1GpaSurveyState): string {
  const audit = evaluateCd1SurveyVuc(state);
  const boxes = computeProvisionalSectorLayout();
  const lines: string[] = [
    '999',
    `PARAMETRIX CD1 GPA OSASCO DXF | STATUS=${audit.overallStatus} | VUC=${audit.proof.vucHash}`,
    '999',
    'AVISO: POLIGONOS PROVISORIOS DE REFERENCIA DOCUMENTAL (UNVERIFIED) ATE LEVANTAMENTO TOPOGRAFICO',
    '0', 'SECTION',
    '2', 'ENTITIES',
  ];

  for (const box of boxes) {
    const layer = `CD1_GEO_${box.sector.id}_${audit.overallStatus}`;
    const x1 = box.x0M + box.widthM;
    const y1 = box.y0M + box.depthM;
    lines.push(
      '0', 'LWPOLYLINE',
      '8', layer,
      '90', '4',
      '70', '1',
      '38', box.z0M.toFixed(3),
      '10', box.x0M.toFixed(3), '20', box.y0M.toFixed(3),
      '10', x1.toFixed(3), '20', box.y0M.toFixed(3),
      '10', x1.toFixed(3), '20', y1.toFixed(3),
      '10', box.x0M.toFixed(3), '20', y1.toFixed(3)
    );
  }

  for (const pt of state.controlPoints) {
    lines.push(
      '0', 'CIRCLE',
      '8', `CD1_GEO_SURVEY_CONTROL_POINTS_${pt.vucStatus}`,
      '10', pt.local.xM.toFixed(3),
      '20', pt.local.yM.toFixed(3),
      '30', (pt.local.zM ?? 0).toFixed(3),
      '40', '1.500'
    );
  }

  for (const item of state.hvacItems) {
    const evalItem = evaluateHvacItemVuc(item);
    lines.push(
      '0', 'CIRCLE',
      '8', `CD1_${item.frontId}_${item.architecture.toUpperCase()}_${evalItem.overallStatus}`,
      '10', item.positionLocal.xM.toFixed(3),
      '20', item.positionLocal.yM.toFixed(3),
      '30', (item.positionLocal.zM ?? 0).toFixed(3),
      '40', '2.000'
    );
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n') + '\n';
}

/**
 * Exports a valid IFC4 (ISO-10303-21) model containing CD1-GEO spatial hierarchy,
 * provisional sector faces (IFCPOLYLOOP/IFCFACE), Pset_VUC_Verification, and HVAC elements.
 */
export function exportCd1ProvisionalIfc(state: Cd1GpaSurveyState): string {
  const audit = evaluateCd1SurveyVuc(state);
  const boxes = computeProvisionalSectorLayout();
  const rows: string[] = [
    'ISO-10303-21;',
    'HEADER;',
    `FILE_DESCRIPTION(('CD1 GPA Osasco CAD/HVAC Survey - STATUS=${audit.overallStatus} - VUC=${audit.proof.vucHash}'),'2;1');`,
    `FILE_NAME('cd1_gpa_osasco_hvac.ifc','${state.updatedAt}',('ParametrIX'),('GPA CD1 Survey'),'ParametrIX IFC4','ParametrIX','${audit.overallStatus}');`,
    "FILE_SCHEMA(('IFC4'));",
    'ENDSEC;',
    'DATA;',
    `#1=IFCPROJECT('CD1-GPA-OSASCO',$,'${state.projectName}','${state.referenceAddress}',$,$,$,$,$);`,
    `#2=IFCSITE('CD1-GEO-SITE',$,'CD1-GEO','SIRGAS 2000 UTM 23S EPSG:31983 | Origin CD1-LOCAL-001 | ${audit.overallStatus}',$,$,$,$,.ELEMENT.,$,$,$,$,$);`,
    `#3=IFCPROPERTYSET('CD1-VUC-PSET',$,'Pset_VUC_Verification','Status=${audit.overallStatus};VucHash=${audit.proof.vucHash};Ingestion=${audit.ingestionCompletedSlots}/7',());`,
  ];

  let nextId = 10;
  for (const box of boxes) {
    const p1 = nextId++;
    const p2 = nextId++;
    const p3 = nextId++;
    const p4 = nextId++;
    const loop = nextId++;
    const bound = nextId++;
    const face = nextId++;
    const bld = nextId++;
    const x1 = box.x0M + box.widthM;
    const y1 = box.y0M + box.depthM;
    rows.push(`#${p1}=IFCCARTESIANPOINT((${box.x0M.toFixed(3)},${box.y0M.toFixed(3)},${box.z0M.toFixed(3)}));`);
    rows.push(`#${p2}=IFCCARTESIANPOINT((${x1.toFixed(3)},${box.y0M.toFixed(3)},${box.z0M.toFixed(3)}));`);
    rows.push(`#${p3}=IFCCARTESIANPOINT((${x1.toFixed(3)},${y1.toFixed(3)},${box.z0M.toFixed(3)}));`);
    rows.push(`#${p4}=IFCCARTESIANPOINT((${box.x0M.toFixed(3)},${y1.toFixed(3)},${box.z0M.toFixed(3)}));`);
    rows.push(`#${loop}=IFCPOLYLOOP((#${p1},#${p2},#${p3},#${p4}));`);
    rows.push(`#${bound}=IFCFACEOUTERBOUND(#${loop},.T.);`);
    rows.push(`#${face}=IFCFACE((#${bound}));`);
    rows.push(
      `#${bld}=IFCBUILDING('${box.sector.id}',$,'${box.sector.label}','AreaDoc=${box.sector.publishedAreaM2}m2|STATUS=UNVERIFIED',$,$,$,$,.ELEMENT.,$,$,$);`
    );
  }

  for (const item of state.hvacItems) {
    const evalItem = evaluateHvacItemVuc(item);
    const id = nextId++;
    const ifcClass =
      item.frontId === 'HVAC-02'
        ? 'IFCDUCTSEGMENT'
        : item.frontId === 'HVAC-03'
          ? 'IFCPIPESEGMENT'
          : item.frontId === 'HVAC-04'
            ? 'IFCSENSOR'
            : 'IFCUNITARYEQUIPMENT';
    rows.push(
      `#${id}=${ifcClass}('${item.cadObjectId}',$,'${item.tag}','Front=${item.frontId}|Arch=${item.architecture}|Sector=${item.sectorId}|VUC=${evalItem.overallStatus}',$,$,$,$,$);`
    );
  }

  rows.push('ENDSEC;', 'END-ISO-10303-21;');
  return rows.join('\n') + '\n';
}

function appendBoxTriangles(
  out: number[],
  x0: number,
  y0: number,
  z0: number,
  sx: number,
  sy: number,
  sz: number
): void {
  const x1 = x0 + sx;
  const y1 = y0 + sy;
  const z1 = z0 + sz;
  // ParametrIX Viewport uses Y-up (X=local X, Y=elevation Z, Z=local Y)
  const v: [number, number, number][] = [
    [x0, z0, y0], // 0
    [x1, z0, y0], // 1
    [x1, z0, y1], // 2
    [x0, z0, y1], // 3
    [x0, z1, y0], // 4
    [x1, z1, y0], // 5
    [x1, z1, y1], // 6
    [x0, z1, y1], // 7
  ];
  const tris = [
    [0, 2, 1], [0, 3, 2], // bottom
    [4, 5, 6], [4, 6, 7], // top
    [0, 1, 5], [0, 5, 4], // front
    [2, 3, 7], [2, 7, 6], // back
    [1, 2, 6], [1, 6, 5], // right
    [3, 0, 4], [3, 4, 7], // left
  ];
  for (const [a, b, c] of tris) {
    out.push(...v[a], ...v[b], ...v[c]);
  }
}

/**
 * Builds a provisional 3D ImportedCadModel for ParametrIX's Three.js Viewport.
 * Scaled cleanly into viewport units (1 unit = 2 meters) and explicitly tagged UNVERIFIED.
 */
export function buildCd1ProvisionalViewportModel(state: Cd1GpaSurveyState): ImportedCadModel {
  const audit = evaluateCd1SurveyVuc(state);
  const boxes = computeProvisionalSectorLayout();
  const scale = 0.45; // Fits ~540m x 240m complex cleanly into ~243 x 108 viewport mm space
  const offsetX = -270;
  const offsetY = -115;

  const allCoords: number[] = [];
  const components: CadComponentPart[] = [];
  let triCursor = 0;

  const palette = ['#0ea5e9', '#38bdf8', '#22c55e', '#f59e0b', '#94a3b8'];

  boxes.forEach((box, idx) => {
    const compCoords: number[] = [];
    const bx = (box.x0M + offsetX) * scale;
    const by = (box.y0M + offsetY) * scale;
    const bz = box.z0M * scale;
    const bsx = box.widthM * scale;
    const bsy = box.depthM * scale;
    const bsz = box.heightM * scale;
    appendBoxTriangles(compCoords, bx, by, bz, bsx, bsy, bsz);
    allCoords.push(...compCoords);
    triCursor += 12;

    const compPositions = new Float32Array(compCoords);
    components.push({
      id: `cd1-comp-${box.sector.id.toLowerCase()}`,
      name: `${box.sector.label} (${box.sector.publishedAreaM2.toLocaleString('pt-BR')} m² doc. · UNVERIFIED)`,
      sourceLayer: `CD1_GEO_${box.sector.geoNodeId}`,
      family: 'Estrutura BIM',
      subFamily: 'Implantação Provisória CD1-GEO',
      inferredMaterial: 'matte-plastic',
      maskColorHex: palette[idx % palette.length],
      positions: compPositions,
      normals: computeTriangleNormals(compPositions),
      triangleCount: 12,
      center: [bx + bsx / 2, bz + bsz / 2, by + bsy / 2],
      size: [bsx, bsz, bsy],
    });
  });

  state.hvacItems.forEach((item, idx) => {
    const compCoords: number[] = [];
    const hx = (item.positionLocal.xM + offsetX) * scale;
    const hy = (item.positionLocal.yM + offsetY) * scale;
    const hz = (item.positionLocal.zM ?? 1) * scale;
    const dim = 4.2;
    appendBoxTriangles(compCoords, hx, hy, hz, dim, dim, dim * 0.8);
    allCoords.push(...compCoords);
    triCursor += 12;

    const compPositions = new Float32Array(compCoords);
    components.push({
      id: `cd1-hvac-${idx}-${item.tag.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: `${item.tag} (${item.frontId} · ${item.architecture})`,
      sourceLayer: `CD1_${item.frontId}`,
      family: 'MEP / HVAC',
      subFamily: item.architecture,
      inferredMaterial: 'aluminum',
      maskColorHex: item.architecture === 'process-refrigeration' ? '#06b6d4' : '#f97316',
      positions: compPositions,
      normals: computeTriangleNormals(compPositions),
      triangleCount: 12,
      center: [hx + dim / 2, hz + (dim * 0.8) / 2, hy + dim / 2],
      size: [dim, dim * 0.8, dim],
    });
  });

  const positions = new Float32Array(allCoords);
  const normals = computeTriangleNormals(positions);
  const boundingBox = computeBounds(positions);

  return {
    id: `cd1-gpa-provisional-${audit.proof.vucHash.slice(4, 12).toLowerCase()}`,
    filename: 'cd1_gpa_osasco_implantacao_provisoria.ifc',
    format: 'IFC',
    positions,
    normals,
    triangleCount: triCursor,
    entityCount: components.length,
    layers: Array.from(new Set(components.map((c) => c.sourceLayer))),
    boundingBox,
    notes: `CD1 — GPA Osasco (Implantação Provisória ${audit.overallStatus}) · 5 setores documentais (127.435,70 m²) + ${state.hvacItems.length} item(ns) HVAC · VUC ${audit.proof.vucHash}`,
    components,
    detectedProfile: {
      partName: 'CD1 — GPA Osasco (Implantação Provisória CAD/HVAC · UNVERIFIED)',
      manufacturer: 'GPA — Levantamento CD1 Osasco',
      modelCode: 'CD1-LOCAL-001',
      segment: 'arquitetura-bim',
      primaryMaterial: 'matte-plastic',
      specifications: [
        'Área documental publicada: 127.435,70 m² (UNVERIFIED)',
        'Sistema de referência: SIRGAS 2000 / UTM 23S (EPSG:31983)',
      ],
      certifications: ['NBR 16401', 'ASHRAE 62.1', 'SIRGAS 2000 EPSG:31983'],
      intendedUse: 'Implantação geográfica provisória e inventário CAD/HVAC governado por VUC.',
      safetyCriteria: {
        recommendedLoadN: 5000,
        supportMode: 'four-corner-pins',
        loadPattern: 'uniform-pressure',
        minSafetyFactor: 2.0,
        maxDeflectionMm: 15,
        criticalInspectionNote:
          'Modelo provisório (UNVERIFIED). Pilares, cotas e equipamentos só passam a PASS após medição de campo ou planta verificada.',
      },
      detectedFrom: 'CD1 GPA Osasco Survey Kernel (UNVERIFIED)',
    },
  };
}

/**
 * Generates a complete VUC Evidence & Pending Items Report in structured JSON + Markdown.
 */
export function buildCd1VucEvidenceReport(
  state: Cd1GpaSurveyState,
  nowIso = new Date().toISOString()
): {
  audit: Cd1SurveyVucAudit;
  jsonReport: string;
  markdownReport: string;
} {
  const audit = evaluateCd1SurveyVuc(state, nowIso);
  const areaCheck = validatePublishedAreaSum();

  const payload = {
    schema: 'parametrix.cd1-gpa-hvac-vuc-report.v1',
    generatedAt: nowIso,
    site: {
      projectId: state.projectId,
      projectName: state.projectName,
      referenceAddress: state.referenceAddress,
      corporateRegistry: state.corporateRegistry,
      documentarySourceNote: state.documentarySourceNote,
      publishedAreaCheck: areaCheck,
      publishedSectors: CD1_GPA_PUBLISHED_SECTORS,
    },
    coordinateContract: {
      globalWgs84: state.provisionalWgs84,
      engineeringEpsg: 'EPSG:31983',
      localOrigin: state.localOrigin,
      verticalDatumRule:
        'Altitude do Google Earth/SRTM/estimativa fotográfica nunca é convertida em cota de engenharia sem validação do datum vertical.',
    },
    audit,
  };

  const mdLines: string[] = [
    `# Relatório de Evidências e Pendências VUC — ${state.projectName}`,
    '',
    `- **Status VUC Geral:** \`${audit.overallStatus}\``,
    `- **Hash VUC:** \`${audit.proof.vucHash}\``,
    `- **Endereço de referência:** ${state.referenceAddress}`,
    `- **Cadastro empresarial:** ${state.corporateRegistry}`,
    `- **Checklist de ingestão inicial:** ${audit.ingestionCompletedSlots}/${audit.ingestionTotalSlots}`,
    `- **Árvore CD1-GEO verificada:** ${audit.verifiedGeoNodes}/${audit.totalGeoNodes}`,
    `- **Marcos topográficos validados:** ${audit.verifiedControlPoints}/${audit.totalControlPoints}`,
    `- **Itens HVAC em PASS:** ${audit.verifiedHvacItems}/${audit.totalHvacItems}`,
    '',
    '## Áreas Documentais Históricas (UNVERIFIED — Não medidas em campo)',
    '',
    '| Setor | Área publicada (m²) | Status VUC |',
    '| --- | ---: | --- |',
    ...CD1_GPA_PUBLISHED_SECTORS.map(
      (s) => `| ${s.label} | ${s.publishedAreaM2.toFixed(2)} | ${s.vucStatus} |`
    ),
    `| **Total** | **${areaCheck.sumM2.toFixed(2)}** | **UNVERIFIED** |`,
    '',
    '## Pendências Bloqueadoras VUC',
    '',
    ...(audit.blockers.length > 0
      ? audit.blockers.map((b) => `- ${b}`)
      : ['- Nenhuma pendência bloqueadora. Levantamento pronto para certificação final.']),
    '',
    '## Entregáveis do Levantamento',
    '',
    ...audit.deliverables.map((d) => `- **${d.id} (${d.status})** — ${d.title}: ${d.blockerSummary}`),
  ];

  return {
    audit,
    jsonReport: JSON.stringify(payload, null, 2),
    markdownReport: mdLines.join('\n') + '\n',
  };
}
