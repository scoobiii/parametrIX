/**
 * GOS3
 * file: cd1VisionPipeline.ts
 * responsibility: Deterministic ParametrIX Vision (CD1 Vision) kernel: real ZIP/JPEG-EXIF binary parsers, 4-situation scale governance, Detect/Classify vs Measure/Reconstruct separation, IBM x3550 M2 offload manifest, layered 2D DXF vector plan exporter, and VUC audit for CD1 GPA Osasco
 * owner: turbix-platform / parametrIX-integration
 * version: 0.1.0
 * date: 2026-12-16
 * directory: src/kernel
 * status: active
 * tests: unit, contract, vuc
 * gates: gos3-header, typecheck, coverage-100, vuc
 * consumers: Cd1VisionSubPanel.tsx, server.ts, sqliteStore.ts, tests/cd1VisionPipeline.test.ts
 */

import { buildVucExecutionProof } from './vucHash';
import type { VucExecutionProof } from '../types/cad';
import {
  CD1_GPA_SITE_IDENTITY,
  sirgas2000UtmToCd1Local,
  validateVerticalDatumElevation,
  wgs84ToSirgas2000Utm23S,
  type Cd1LocalOriginSpec,
  type Cd1SectorId,
  type Cd1VerticalDatumCode,
  type Cd1VerticalDatumSource,
  type Cd1VucStatus,
} from './cd1GpaHvacSurvey';

export type Cd1VisionTierId =
  | 'android-capture'
  | 'ibm-x3550-m2-compute'
  | 'parametrix-reconstruction'
  | 'vuc-validation';

export interface Cd1VisionArchitectureTier {
  id: Cd1VisionTierId;
  name: string;
  hostRole: string;
  responsibilities: string[];
}

export type Cd1VisionToolId =
  | 'opencv'
  | 'yolo'
  | 'sam2'
  | 'ocr'
  | 'colmap'
  | 'opendronemap'
  | 'pdal'
  | 'gdal-proj-spatialite'
  | 'freecad-occt';

export type Cd1VisionToolStatus = 'installed' | 'missing' | 'not-probed';

export interface Cd1VisionToolSpec {
  id: Cd1VisionToolId;
  name: string;
  roleInCd1: string;
  executionHost: 'ibm-x3550-m2';
  probeBinaries: string[];
  status: Cd1VisionToolStatus;
  detectedVersion: string | null;
}

export type Cd1VisionStageId =
  | 'ingestao'
  | 'qualidade'
  | 'reconhecimento'
  | 'reconstrucao'
  | 'gis'
  | 'cad'
  | 'vuc';

export interface Cd1VisionStageSpec {
  id: Cd1VisionStageId;
  order: number;
  title: string;
  summary: string;
}

export type Cd1VisionScaleSituation =
  | 'known-scale-target'
  | 'multi-view-photogrammetry'
  | 'exif-gnss-metadata'
  | 'no-metric-reference';

export type Cd1VisionMeasurementMethod =
  | 'apriltag-target'
  | 'reference-scale-bar'
  | 'colmap-photogrammetry'
  | 'laser-disto-field'
  | 'gnss-exif-only'
  | 'unscaled-pixel-only';

export type Cd1VisionObjectClass =
  | 'pilar'
  | 'rack'
  | 'evaporadora'
  | 'luminaria'
  | 'tubulacao'
  | 'porta'
  | 'corredor'
  | 'access-point'
  | 'etiqueta-ocr'
  | 'outro';

export type Cd1VisionMediaKind = 'photo' | 'pdf' | 'video' | 'gis' | 'cad' | 'other';

export interface Cd1VisionZipEntry {
  entryPath: string;
  filename: string;
  compressedSizeBytes: number;
  uncompressedSizeBytes: number;
  compressionMethod: number;
  crc32Hex: string;
  isDirectory: boolean;
  mediaKind: Cd1VisionMediaKind;
  isSafePath: boolean;
}

export interface Cd1VisionZipInspectionResult {
  validZip: boolean;
  totalEntries: number;
  safeEntriesCount: number;
  unsafePathsBlocked: string[];
  photoCount: number;
  gisCount: number;
  cadCount: number;
  pdfCount: number;
  videoCount: number;
  totalUncompressedBytes: number;
  entries: Cd1VisionZipEntry[];
  error?: string;
}

export interface Cd1VisionExifMetadata {
  format: 'JPEG' | 'OTHER';
  hasExif: boolean;
  hasGnss: boolean;
  widthPx: number | null;
  heightPx: number | null;
  make: string | null;
  model: string | null;
  dateTimeOriginal: string | null;
  focalLengthMm: number | null;
  gpsLatitudeDeg: number | null;
  gpsLongitudeDeg: number | null;
  gpsAltitudeM: number | null;
}

export interface Cd1VisionIngestSourceCheck {
  allowed: boolean;
  code: 'ALLOWED_LOCAL_PACKAGE' | 'BLOCKED_GOOGLE_PHOTOS_SCRAPING' | 'BLOCKED_UNVERIFIED_REMOTE_URL';
  reason: string;
  recommendedAction: string;
}

export interface Cd1VisionPhotoRecord {
  id: string;
  batchId: string;
  filename: string;
  relativePath: string;
  sectorId: Cd1SectorId;
  sizeBytes: number;
  sha256Hex: string;
  widthPx: number | null;
  heightPx: number | null;
  sharpnessLaplacian: number | null;
  isDuplicateOfPhotoId: string | null;
  exif: Cd1VisionExifMetadata;
  scaleSituation: Cd1VisionScaleSituation;
  scaleReferenceNote: string;
  ingestedAt: string;
}

export interface Cd1VisionIngestBatch {
  id: string;
  label: string;
  sectorId: Cd1SectorId;
  sourceKind: 'zip-export' | 'original-photos' | 'qfield-package';
  archiveFilename: string | null;
  archiveSha256Hex: string;
  totalFilesInPackage: number;
  ingestedPhotoCount: number;
  duplicatePhotoCount: number;
  createdAt: string;
}

export interface Cd1VisionDetectedObject {
  id: string;
  objectClass: Cd1VisionObjectClass;
  label: string;
  ocrText: string;
  maskPolygonPx: Array<[number, number]>;
  bboxPx: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  estimatedDimensions: {
    widthM: number | null;
    heightM: number | null;
    depthM: number | null;
    unit: 'm' | 'mm';
  };
  gisPosition: {
    sectorId: Cd1SectorId;
    sirgasEastingM: number | null;
    sirgasNorthingM: number | null;
    localXM: number | null;
    localYM: number | null;
    elevationM: number | null;
    crs: 'EPSG:31983';
  };
  scaleSituation: Cd1VisionScaleSituation;
  measurementMethod: Cd1VisionMeasurementMethod;
  uncertaintyMm: number | null;
  maxToleranceMm: number;
  sourcePhotoId: string;
  sourcePhotoFilename: string;
  sourcePhotoSha256: string;
  claimedMetricApproved: boolean;
  validationStatus: Cd1VucStatus;
  validationNotes: string;
}

export interface Cd1VisionState {
  projectId: 'CD1-GPA-OSASCO';
  moduleId: 'PARAMETRIX-CD1-VISION';
  updatedAt: string;
  batches: Cd1VisionIngestBatch[];
  photos: Cd1VisionPhotoRecord[];
  objects: Cd1VisionDetectedObject[];
  toolchain: Cd1VisionToolSpec[];
}

export interface Cd1VisionObjectEvaluation {
  objectId: string;
  classificationStatus: 'CLASSIFIED' | 'INCOMPLETE';
  metricValidationStatus: Cd1VucStatus;
  canExportApprovedCad: boolean;
  reasons: string[];
}

export interface Cd1VisionPhotoQualityEvaluation {
  photoId: string;
  resolutionOk: boolean;
  exifPreserved: boolean;
  isDuplicate: boolean;
  sharpnessStatus: 'SHARP' | 'BLURRY' | 'UNMEASURED';
  canEnterPhotogrammetry: boolean;
  notes: string[];
}

export interface Cd1VisionPipelineAudit {
  overallStatus: Cd1VucStatus;
  totalBatches: number;
  totalPhotos: number;
  uniquePhotos: number;
  duplicatePhotos: number;
  photosWithExif: number;
  photosWithGnss: number;
  photosWithMetricScale: number;
  totalObjects: number;
  classifiedObjects: number;
  metricApprovedObjects: number;
  unverifiedObjects: number;
  failedObjects: number;
  installedToolsCount: number;
  totalToolsCount: number;
  stageStatuses: Record<Cd1VisionStageId, Cd1VucStatus>;
  blockers: string[];
  proof: VucExecutionProof;
}

export interface Cd1VisionIbmJobManifest {
  manifestVersion: '1.0.0';
  projectId: 'CD1-GPA-OSASCO';
  targetHost: 'ibm-x3550-m2';
  generatedAt: string;
  sourceRule: string;
  batches: Array<{
    batchId: string;
    sectorId: Cd1SectorId;
    archiveFilename: string | null;
    archiveSha256Hex: string;
    photoCount: number;
  }>;
  photos: Array<{
    photoId: string;
    filename: string;
    sectorId: Cd1SectorId;
    sha256Hex: string;
    scaleSituation: Cd1VisionScaleSituation;
    hasExif: boolean;
    hasGnss: boolean;
  }>;
  requestedSteps: Array<{
    stage: Cd1VisionStageId;
    tools: Cd1VisionToolId[];
    enforceMetricScaleGate: boolean;
  }>;
  vucContract: {
    verifyEndpoint: '/api/cd1-vision/verify-vuc';
    blockUnscaledMetricApproval: true;
    manifestHash: string;
  };
}

export const MAX_ZIP_ENTRIES = 2000;
export const MIN_RECOMMENDED_WIDTH_PX = 1280;
export const MIN_RECOMMENDED_HEIGHT_PX = 720;
export const MIN_SHARPNESS_LAPLACIAN = 85;

export const CD1_VISION_ARCHITECTURE_TIERS: readonly Cd1VisionArchitectureTier[] = [
  {
    id: 'android-capture',
    name: 'Android — Captura de Campo',
    hostRole: 'Coleta em campo e consulta móvel',
    responsibilities: [
      'QField, câmera original sem compressão, vídeos e GNSS',
      'Preservação integral de nomes de arquivo e metadados EXIF',
      'Registro de alvos AprilTag / régua de escala e medições manuais de conferência',
    ],
  },
  {
    id: 'ibm-x3550-m2-compute',
    name: 'IBM x3550 M2 — Processamento Pesado',
    hostRole: 'Servidor local de visão computacional, fotogrametria e GIS',
    responsibilities: [
      'OpenCV (correção de perspectiva, calibração e nitidez) e OCR (PaddleOCR / Tesseract)',
      'YOLO (detecção/classificação) e SAM / SAM 2 (segmentação e máscaras)',
      'COLMAP, OpenDroneMap, PDAL, GDAL/PROJ/SpatiaLite e FreeCAD/OpenCASCADE',
    ],
  },
  {
    id: 'parametrix-reconstruction',
    name: 'ParametrIX — Reconstrução CAD/BIM',
    hostRole: 'Planta interna vetorial 2D e modelo CAD 3D rastreável',
    responsibilities: [
      'Associação de pilares, racks, evaporadoras, luminárias, tubulações, portas, corredores e APs',
      'Separação estrita entre Detectar/Classificar e Medir/Reconstruir',
      'Exportação DXF vetorial por camada, IFC4 e vínculo com árvore CD1-GEO',
    ],
  },
  {
    id: 'vuc-validation',
    name: 'VUC — Validação Formal',
    hostRole: 'Auditoria criptográfica SHA-256 + Ed25519',
    responsibilities: [
      'Rastreabilidade de foto de origem, hash SHA-256, escala, método e incerteza (mm)',
      'Bloqueio determinístico contra aprovação dimensional sem referência métrica',
      'Emissão auditável de estados PASS / FAIL / UNVERIFIED',
    ],
  },
] as const;

export const CD1_VISION_PIPELINE_STAGES: readonly Cd1VisionStageSpec[] = [
  {
    id: 'ingestao',
    order: 1,
    title: 'Ingestão',
    summary: 'ZIP por bloco/setor, fotos originais com EXIF, PDF, vídeo e GIS (sem scraping Google Fotos).',
  },
  {
    id: 'qualidade',
    order: 2,
    title: 'Qualidade',
    summary: 'Nitidez, resolução, perspectiva e bloqueio de duplicatas exatas por SHA-256.',
  },
  {
    id: 'reconhecimento',
    order: 3,
    title: 'Reconhecimento',
    summary: 'OCR (APs, racks, etiquetas), detecção YOLO, máscaras/contornos SAM e classificação.',
  },
  {
    id: 'reconstrucao',
    order: 4,
    title: 'Reconstrução',
    summary: 'Calibração métrica (AprilTag/escala), fotogrametria multi-vista e estimativa de incerteza.',
  },
  {
    id: 'gis',
    order: 5,
    title: 'GIS',
    summary: 'Associação ao terreno CD1-GEO, Blocos A/B/C, pavimentos e coordenadas SIRGAS 2000 / UTM 23S.',
  },
  {
    id: 'cad',
    order: 6,
    title: 'CAD',
    summary: 'Planta interna vetorial 2D (DXF) e geometria 3D com camadas separadas por classe e status.',
  },
  {
    id: 'vuc',
    order: 7,
    title: 'VUC',
    summary: 'Auditoria formal de evidências, escala, tolerâncias e certificado Ed25519 verificável.',
  },
] as const;

export const CD1_VISION_DEFAULT_TOOLCHAIN: readonly Cd1VisionToolSpec[] = [
  {
    id: 'opencv',
    name: 'OpenCV',
    roleInCd1: 'Correção de perspectiva, calibração de câmera, AprilTag e nitidez',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['opencv_version'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'yolo',
    name: 'YOLO',
    roleInCd1: 'Detecção e classificação de pilares, racks, evaporadoras, luminárias e portas',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['yolo'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'sam2',
    name: 'SAM / SAM 2',
    roleInCd1: 'Segmentação fina e extração de máscaras/contornos por objeto',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['sam2'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'ocr',
    name: 'OCR (PaddleOCR / Tesseract)',
    roleInCd1: 'Leitura de etiquetas de APs, racks, quadros elétricos e tags HVAC',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['tesseract', 'paddleocr'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'colmap',
    name: 'COLMAP',
    roleInCd1: 'Reconstrução 3D SfM/MVS a partir de fotos com sobreposição',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['colmap'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'opendronemap',
    name: 'OpenDroneMap',
    roleInCd1: 'Fotogrametria de imagens aéreas e ortomosaico do galpão',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['odm'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'pdal',
    name: 'PDAL',
    roleInCd1: 'Processamento e filtragem de nuvens de pontos LAS/LAZ/E57',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['pdal'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'gdal-proj-spatialite',
    name: 'GDAL / PROJ / SpatiaLite',
    roleInCd1: 'Referenciamento SIRGAS 2000 / UTM 23S e integração GIS',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['gdalinfo', 'proj', 'spatialite'],
    status: 'not-probed',
    detectedVersion: null,
  },
  {
    id: 'freecad-occt',
    name: 'FreeCAD / OpenCASCADE',
    roleInCd1: 'Conversão de geometria reconstruída para sólidos B-Rep, STEP e IFC',
    executionHost: 'ibm-x3550-m2',
    probeBinaries: ['freecadcmd', 'FreeCADCmd'],
    status: 'not-probed',
    detectedVersion: null,
  },
] as const;

export const CD1_VISION_OBJECT_CLASS_META: Record<
  Cd1VisionObjectClass,
  { label: string; dxfLayer: string; colorHex: string }
> = {
  pilar: { label: 'Pilar Estrutural', dxfLayer: 'CD1_VISION_PILAR', colorHex: '#38bdf8' },
  rack: { label: 'Rack / Porta-Paletes / TI', dxfLayer: 'CD1_VISION_RACK', colorHex: '#f59e0b' },
  evaporadora: { label: 'Evaporadora / HVAC', dxfLayer: 'CD1_VISION_EVAPORADORA', colorHex: '#10b981' },
  luminaria: { label: 'Luminária', dxfLayer: 'CD1_VISION_LUMINARIA', colorHex: '#facc15' },
  tubulacao: { label: 'Tubulação / Duto', dxfLayer: 'CD1_VISION_TUBULACAO', colorHex: '#06b6d4' },
  porta: { label: 'Porta / Doca', dxfLayer: 'CD1_VISION_PORTA', colorHex: '#a855f7' },
  corredor: { label: 'Corredor Logístico', dxfLayer: 'CD1_VISION_CORREDOR', colorHex: '#94a3b8' },
  'access-point': { label: 'Access Point (TI / Wi-Fi)', dxfLayer: 'CD1_VISION_ACCESS_POINT', colorHex: '#ec4899' },
  'etiqueta-ocr': { label: 'Etiqueta / Código OCR', dxfLayer: 'CD1_VISION_ETIQUETA_OCR', colorHex: '#fb923c' },
  outro: { label: 'Outro Objeto', dxfLayer: 'CD1_VISION_OUTRO', colorHex: '#64748b' },
};

export const CD1_VISION_SCALE_SITUATION_META: Record<
  Cd1VisionScaleSituation,
  { label: string; allowsMetricApproval: boolean; guidance: string }
> = {
  'known-scale-target': {
    label: 'Escala conhecida (AprilTag / Régua / Cota de Referência)',
    allowsMetricApproval: true,
    guidance: 'Permite extrair dimensões calibradas com incerteza declarada em mm.',
  },
  'multi-view-photogrammetry': {
    label: 'Múltiplas vistas (Fotogrametria COLMAP / OpenDroneMap)',
    allowsMetricApproval: true,
    guidance: 'Permite reconstrução 3D métrica quando amarrada a alvos/pontos de controle.',
  },
  'exif-gnss-metadata': {
    label: 'Metadados EXIF / Câmera / GNSS (sem alvo métrico)',
    allowsMetricApproval: false,
    guidance: 'Posiciona a captura aproximadamente, mas não aprova cota CAD sem calibração métrica.',
  },
  'no-metric-reference': {
    label: 'Sem referência métrica (somente visual)',
    allowsMetricApproval: false,
    guidance: 'Pode classificar objetos, mas NUNCA gera dimensões ou coordenadas CAD aprovadas.',
  },
};

export function createInitialCd1VisionState(
  nowIso: string = new Date().toISOString()
): Cd1VisionState {
  return {
    projectId: 'CD1-GPA-OSASCO',
    moduleId: 'PARAMETRIX-CD1-VISION',
    updatedAt: nowIso,
    batches: [],
    photos: [],
    objects: [],
    toolchain: CD1_VISION_DEFAULT_TOOLCHAIN.map((tool) => ({
      ...tool,
      probeBinaries: [...tool.probeBinaries],
    })),
  };
}

export function validateVisionIngestSourceUrl(rawInput: string): Cd1VisionIngestSourceCheck {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('photos.app.goo.gl') ||
    lower.includes('photos.google.com') ||
    lower.includes('google photos')
  ) {
    return {
      allowed: false,
      code: 'BLOCKED_GOOGLE_PHOTOS_SCRAPING',
      reason:
        'Scraping de álbuns do Google Fotos é bloqueado: desde 31/03/2025 a API retorna 403 PERMISSION_DENIED para álbuns compartilhados e o link não entrega originais com EXIF auditável.',
      recommendedAction:
        'Exporte as fotos originais do Google Fotos preservando nomes e EXIF, compacte em ZIP por bloco/setor (ex.: CD1_BlocoA_Inferior.zip) e importe localmente.',
    };
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return {
      allowed: false,
      code: 'BLOCKED_UNVERIFIED_REMOTE_URL',
      reason:
        'Links externos não entregam bytes auditáveis com hash SHA-256 garantido nem garantem preservação de EXIF.',
      recommendedAction:
        'Baixe os arquivos originais e faça upload do pacote ZIP ou das fotos locais diretamente no ParametrIX Vision.',
    };
  }
  return {
    allowed: true,
    code: 'ALLOWED_LOCAL_PACKAGE',
    reason: 'Fonte local válida para ingestão auditada por SHA-256 e leitura de EXIF.',
    recommendedAction: 'Prossiga com a ingestão do pacote ZIP ou lote de fotos originais.',
  };
}

export function classifyVisionMediaKind(filename: string): Cd1VisionMediaKind {
  const lower = filename.trim().toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';
  if (['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff', '.heic', '.dng'].includes(ext)) {
    return 'photo';
  }
  if (ext === '.pdf') return 'pdf';
  if (['.mp4', '.mov', '.mkv', '.avi', '.webm'].includes(ext)) return 'video';
  if (['.kml', '.kmz', '.geojson', '.gpkg', '.shp', '.prj', '.dbf', '.shx', '.las', '.laz', '.e57'].includes(ext)) {
    return 'gis';
  }
  if (['.dwg', '.dxf', '.ifc', '.step', '.stp', '.rvt', '.obj', '.stl'].includes(ext)) {
    return 'cad';
  }
  return 'other';
}

export function isSafeArchiveEntryPath(rawPath: string): boolean {
  if (!rawPath || rawPath.includes('\0')) return false;
  const normalized = rawPath.replace(/\\/g, '/');
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) return false;
  const segments = normalized.split('/');
  return !segments.some((seg) => seg === '..');
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function decodeAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) {
    const code = bytes[i];
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

export function inspectZipPackageEntries(bytes: Uint8Array): Cd1VisionZipInspectionResult {
  const emptyError = (error: string): Cd1VisionZipInspectionResult => ({
    validZip: false,
    totalEntries: 0,
    safeEntriesCount: 0,
    unsafePathsBlocked: [],
    photoCount: 0,
    gisCount: 0,
    cadCount: 0,
    pdfCount: 0,
    videoCount: 0,
    totalUncompressedBytes: 0,
    entries: [],
    error,
  });

  if (bytes.length < 22) {
    return emptyError('Arquivo menor que cabeçalho mínimo ZIP (22 bytes).');
  }

  // Locate End of Central Directory (EOCD: 0x06054b50) scanning backwards (up to 65KB comment)
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    return emptyError('Assinatura EOCD ZIP (PK\\x05\\x06) não encontrada.');
  }

  const totalEntriesDeclared = readUint16LE(bytes, eocdOffset + 10);
  const centralDirSize = readUint32LE(bytes, eocdOffset + 12);
  const centralDirOffset = readUint32LE(bytes, eocdOffset + 16);

  if (totalEntriesDeclared > MAX_ZIP_ENTRIES) {
    return emptyError(
      `Pacote ZIP excede o limite de segurança de ${MAX_ZIP_ENTRIES} entradas (${totalEntriesDeclared}). Divida por bloco/setor.`
    );
  }
  if (centralDirOffset + centralDirSize > eocdOffset) {
    return emptyError('Diretório central ZIP fora dos limites do buffer.');
  }

  const entries: Cd1VisionZipEntry[] = [];
  const unsafePathsBlocked: string[] = [];
  let cursor = centralDirOffset;
  let photoCount = 0;
  let gisCount = 0;
  let cadCount = 0;
  let pdfCount = 0;
  let videoCount = 0;
  let totalUncompressedBytes = 0;

  for (let idx = 0; idx < totalEntriesDeclared; idx++) {
    if (cursor + 46 > bytes.length) {
      return emptyError('Entrada do diretório central ZIP truncada.');
    }
    const sig = readUint32LE(bytes, cursor);
    if (sig !== 0x02014b50) {
      return emptyError('Assinatura de entrada do diretório central ZIP inválida.');
    }
    const compressionMethod = readUint16LE(bytes, cursor + 10);
    const crc32 = readUint32LE(bytes, cursor + 16);
    const compressedSizeBytes = readUint32LE(bytes, cursor + 20);
    const uncompressedSizeBytes = readUint32LE(bytes, cursor + 24);
    const fileNameLen = readUint16LE(bytes, cursor + 28);
    const extraLen = readUint16LE(bytes, cursor + 30);
    const commentLen = readUint16LE(bytes, cursor + 32);

    const nameStart = cursor + 46;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > bytes.length) {
      return emptyError('Nome de arquivo truncado dentro do diretório central ZIP.');
    }
    const rawName = new TextDecoder('utf-8', { fatal: false }).decode(
      bytes.subarray(nameStart, nameEnd)
    );
    const normalizedPath = rawName.replace(/\\/g, '/');
    const isSafePath = isSafeArchiveEntryPath(rawName);
    const isDirectory = normalizedPath.endsWith('/');
    const baseName = normalizedPath.split('/').filter(Boolean).pop() ?? normalizedPath;
    const mediaKind = isDirectory ? 'other' : classifyVisionMediaKind(baseName);

    if (!isSafePath) {
      unsafePathsBlocked.push(rawName);
    } else if (!isDirectory) {
      totalUncompressedBytes += uncompressedSizeBytes;
      if (mediaKind === 'photo') photoCount++;
      else if (mediaKind === 'gis') gisCount++;
      else if (mediaKind === 'cad') cadCount++;
      else if (mediaKind === 'pdf') pdfCount++;
      else if (mediaKind === 'video') videoCount++;
    }

    entries.push({
      entryPath: normalizedPath,
      filename: baseName,
      compressedSizeBytes,
      uncompressedSizeBytes,
      compressionMethod,
      crc32Hex: crc32.toString(16).toUpperCase().padStart(8, '0'),
      isDirectory,
      mediaKind,
      isSafePath,
    });

    cursor = nameEnd + extraLen + commentLen;
  }

  return {
    validZip: true,
    totalEntries: entries.length,
    safeEntriesCount: entries.filter((e) => e.isSafePath && !e.isDirectory).length,
    unsafePathsBlocked,
    photoCount,
    gisCount,
    cadCount,
    pdfCount,
    videoCount,
    totalUncompressedBytes,
    entries,
  };
}

function readTiffU16(bytes: Uint8Array, offset: number, littleEndian: boolean): number {
  return littleEndian
    ? bytes[offset] | (bytes[offset + 1] << 8)
    : (bytes[offset] << 8) | bytes[offset + 1];
}

function readTiffU32(bytes: Uint8Array, offset: number, littleEndian: boolean): number {
  return littleEndian
    ? (bytes[offset] |
        (bytes[offset + 1] << 8) |
        (bytes[offset + 2] << 16) |
        (bytes[offset + 3] << 24)) >>>
        0
    : ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
        0;
}

function readTiffRational(
  bytes: Uint8Array,
  offset: number,
  littleEndian: boolean
): number | null {
  if (offset < 0 || offset + 8 > bytes.length) return null;
  const num = readTiffU32(bytes, offset, littleEndian);
  const den = readTiffU32(bytes, offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function readTiffAsciiValue(
  bytes: Uint8Array,
  tiffStart: number,
  entryOffset: number,
  count: number,
  littleEndian: boolean
): string | null {
  if (count <= 0) return null;
  const valueStart =
    count <= 4 ? entryOffset + 8 : tiffStart + readTiffU32(bytes, entryOffset + 8, littleEndian);
  if (valueStart < tiffStart || valueStart >= bytes.length) return null;
  const text = decodeAscii(bytes, valueStart, Math.min(count, 128));
  return text.length > 0 ? text : null;
}

function parseGpsCoordinateDms(
  bytes: Uint8Array,
  valueOffset: number,
  littleEndian: boolean
): number | null {
  const deg = readTiffRational(bytes, valueOffset, littleEndian);
  const min = readTiffRational(bytes, valueOffset + 8, littleEndian);
  const sec = readTiffRational(bytes, valueOffset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  return Number((deg + min / 60 + sec / 3600).toFixed(7));
}

export function parseJpegExifAndDimensions(bytes: Uint8Array): Cd1VisionExifMetadata {
  const base: Cd1VisionExifMetadata = {
    format: 'OTHER',
    hasExif: false,
    hasGnss: false,
    widthPx: null,
    heightPx: null,
    make: null,
    model: null,
    dateTimeOriginal: null,
    focalLengthMm: null,
    gpsLatitudeDeg: null,
    gpsLongitudeDeg: null,
    gpsAltitudeM: null,
  };

  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return base;
  }
  base.format = 'JPEG';

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (segLen < 2 || offset + 2 + segLen > bytes.length) break;

    // SOF0 / SOF2 image dimensions
    if ((marker === 0xc0 || marker === 0xc2) && segLen >= 7) {
      base.heightPx = (bytes[offset + 5] << 8) | bytes[offset + 6];
      base.widthPx = (bytes[offset + 7] << 8) | bytes[offset + 8];
    }

    // APP1 EXIF segment
    if (
      marker === 0xe1 &&
      segLen >= 16 &&
      decodeAscii(bytes, offset + 4, 6) === 'Exif'
    ) {
      const tiffStart = offset + 10;
      const byteOrder = decodeAscii(bytes, tiffStart, 2);
      if (byteOrder === 'II' || byteOrder === 'MM') {
        const littleEndian = byteOrder === 'II';
        const magic = readTiffU16(bytes, tiffStart + 2, littleEndian);
        if (magic === 42) {
          base.hasExif = true;
          const ifd0Rel = readTiffU32(bytes, tiffStart + 4, littleEndian);
          const ifd0Offset = tiffStart + ifd0Rel;
          let exifIfdRel = 0;
          let gpsIfdRel = 0;

          if (ifd0Offset + 2 <= bytes.length) {
            const count = readTiffU16(bytes, ifd0Offset, littleEndian);
            for (let i = 0; i < count; i++) {
              const entry = ifd0Offset + 2 + i * 12;
              if (entry + 12 > bytes.length) break;
              const tag = readTiffU16(bytes, entry, littleEndian);
              const valCount = readTiffU32(bytes, entry + 4, littleEndian);
              if (tag === 0x010f) {
                base.make = readTiffAsciiValue(bytes, tiffStart, entry, valCount, littleEndian);
              } else if (tag === 0x0110) {
                base.model = readTiffAsciiValue(bytes, tiffStart, entry, valCount, littleEndian);
              } else if (tag === 0x8769) {
                exifIfdRel = readTiffU32(bytes, entry + 8, littleEndian);
              } else if (tag === 0x8825) {
                gpsIfdRel = readTiffU32(bytes, entry + 8, littleEndian);
              }
            }
          }

          if (exifIfdRel > 0 && tiffStart + exifIfdRel + 2 <= bytes.length) {
            const exifOffset = tiffStart + exifIfdRel;
            const count = readTiffU16(bytes, exifOffset, littleEndian);
            for (let i = 0; i < count; i++) {
              const entry = exifOffset + 2 + i * 12;
              if (entry + 12 > bytes.length) break;
              const tag = readTiffU16(bytes, entry, littleEndian);
              const valCount = readTiffU32(bytes, entry + 4, littleEndian);
              if (tag === 0x9003) {
                base.dateTimeOriginal = readTiffAsciiValue(
                  bytes,
                  tiffStart,
                  entry,
                  valCount,
                  littleEndian
                );
              } else if (tag === 0x920a) {
                const ratRel = readTiffU32(bytes, entry + 8, littleEndian);
                const focal = readTiffRational(bytes, tiffStart + ratRel, littleEndian);
                if (focal !== null) base.focalLengthMm = Number(focal.toFixed(2));
              }
            }
          }

          if (gpsIfdRel > 0 && tiffStart + gpsIfdRel + 2 <= bytes.length) {
            const gpsOffset = tiffStart + gpsIfdRel;
            const count = readTiffU16(bytes, gpsOffset, littleEndian);
            let latRef = 'N';
            let lonRef = 'E';
            let altRef = 0;
            let rawLat: number | null = null;
            let rawLon: number | null = null;
            let rawAlt: number | null = null;

            for (let i = 0; i < count; i++) {
              const entry = gpsOffset + 2 + i * 12;
              if (entry + 12 > bytes.length) break;
              const tag = readTiffU16(bytes, entry, littleEndian);
              const valCount = readTiffU32(bytes, entry + 4, littleEndian);
              if (tag === 0x0001) {
                latRef = readTiffAsciiValue(bytes, tiffStart, entry, valCount, littleEndian) ?? 'N';
              } else if (tag === 0x0002) {
                const rel = readTiffU32(bytes, entry + 8, littleEndian);
                rawLat = parseGpsCoordinateDms(bytes, tiffStart + rel, littleEndian);
              } else if (tag === 0x0003) {
                lonRef = readTiffAsciiValue(bytes, tiffStart, entry, valCount, littleEndian) ?? 'E';
              } else if (tag === 0x0004) {
                const rel = readTiffU32(bytes, entry + 8, littleEndian);
                rawLon = parseGpsCoordinateDms(bytes, tiffStart + rel, littleEndian);
              } else if (tag === 0x0005) {
                altRef = bytes[entry + 8];
              } else if (tag === 0x0006) {
                const rel = readTiffU32(bytes, entry + 8, littleEndian);
                rawAlt = readTiffRational(bytes, tiffStart + rel, littleEndian);
              }
            }

            if (rawLat !== null && rawLon !== null) {
              base.gpsLatitudeDeg = latRef === 'S' ? -rawLat : rawLat;
              base.gpsLongitudeDeg = lonRef === 'W' ? -rawLon : rawLon;
              base.hasGnss = true;
            }
            if (rawAlt !== null) {
              base.gpsAltitudeM = Number((altRef === 1 ? -rawAlt : rawAlt).toFixed(2));
            }
          }
        }
      }
    }

    offset += 2 + segLen;
  }

  return base;
}

export function detectDuplicatePhotoId(
  sha256Hex: string,
  existingPhotos: readonly Cd1VisionPhotoRecord[]
): string | null {
  const normalized = sha256Hex.trim().toLowerCase();
  const match = existingPhotos.find((p) => p.sha256Hex.trim().toLowerCase() === normalized);
  return match ? match.id : null;
}

export function evaluateVisionPhotoQuality(
  photo: Cd1VisionPhotoRecord
): Cd1VisionPhotoQualityEvaluation {
  const notes: string[] = [];
  const resolutionOk =
    photo.widthPx !== null &&
    photo.heightPx !== null &&
    photo.widthPx >= MIN_RECOMMENDED_WIDTH_PX &&
    photo.heightPx >= MIN_RECOMMENDED_HEIGHT_PX;

  if (photo.widthPx === null || photo.heightPx === null) {
    notes.push('Resolução não medida nos bytes originais.');
  } else if (!resolutionOk) {
    notes.push(
      `Resolução ${photo.widthPx}×${photo.heightPx}px abaixo do mínimo recomendado (${MIN_RECOMMENDED_WIDTH_PX}×${MIN_RECOMMENDED_HEIGHT_PX}px).`
    );
  }

  const exifPreserved = photo.exif.hasExif;
  if (!exifPreserved) {
    notes.push('Metadados EXIF ausentes (possível recompressão ou exportação sem originais).');
  }

  const isDuplicate = photo.isDuplicateOfPhotoId !== null;
  if (isDuplicate) {
    notes.push(`Foto duplicada exata por SHA-256 de ${photo.isDuplicateOfPhotoId}.`);
  }

  let sharpnessStatus: 'SHARP' | 'BLURRY' | 'UNMEASURED' = 'UNMEASURED';
  if (photo.sharpnessLaplacian !== null) {
    if (photo.sharpnessLaplacian >= MIN_SHARPNESS_LAPLACIAN) {
      sharpnessStatus = 'SHARP';
    } else {
      sharpnessStatus = 'BLURRY';
      notes.push(
        `Nitidez baixa (Laplaciano ${photo.sharpnessLaplacian.toFixed(1)} < ${MIN_SHARPNESS_LAPLACIAN}).`
      );
    }
  } else {
    notes.push('Nitidez ainda não medida (aguarda OpenCV/Canvas no lote).');
  }

  const canEnterPhotogrammetry =
    resolutionOk && !isDuplicate && sharpnessStatus !== 'BLURRY';

  return {
    photoId: photo.id,
    resolutionOk,
    exifPreserved,
    isDuplicate,
    sharpnessStatus,
    canEnterPhotogrammetry,
    notes,
  };
}

export function evaluateVisionObjectVuc(
  obj: Cd1VisionDetectedObject
): Cd1VisionObjectEvaluation {
  const reasons: string[] = [];
  const hasValidHash = /^[a-f0-9]{64}$/i.test(obj.sourcePhotoSha256.trim());
  const hasValidBbox = obj.bboxPx.width > 0 && obj.bboxPx.height > 0;
  const hasMask = obj.maskPolygonPx.length >= 3;
  const hasDimension =
    (obj.estimatedDimensions.widthM !== null && obj.estimatedDimensions.widthM > 0) ||
    (obj.estimatedDimensions.heightM !== null && obj.estimatedDimensions.heightM > 0) ||
    (obj.estimatedDimensions.depthM !== null && obj.estimatedDimensions.depthM > 0);
  const hasLocalCoords =
    obj.gisPosition.localXM !== null && obj.gisPosition.localYM !== null;
  const hasSirgasCoords =
    obj.gisPosition.sirgasEastingM !== null && obj.gisPosition.sirgasNorthingM !== null;

  const classificationStatus: 'CLASSIFIED' | 'INCOMPLETE' =
    obj.label.trim().length > 0 && hasValidBbox && hasValidHash ? 'CLASSIFIED' : 'INCOMPLETE';

  if (!hasValidHash) {
    reasons.push('Hash SHA-256 da foto de origem ausente ou inválido (exige 64 hex).');
  }
  if (!hasValidBbox) {
    reasons.push('Bounding box em pixels inválido (largura/altura devem ser > 0).');
  }

  // Rule 1: Unscaled images can be classified, NEVER metric-approved
  if (
    obj.scaleSituation === 'no-metric-reference' ||
    obj.measurementMethod === 'unscaled-pixel-only'
  ) {
    if (obj.claimedMetricApproved) {
      reasons.push(
        'BLOQUEIO VUC: imagem sem referência métrica não pode gerar dimensões ou coordenadas CAD aprovadas.'
      );
      return {
        objectId: obj.id,
        classificationStatus,
        metricValidationStatus: 'FAIL',
        canExportApprovedCad: false,
        reasons,
      };
    }
    reasons.push(
      'Objeto classificado sem referência métrica; requer alvo AprilTag, fotogrametria ou medição de campo.'
    );
    return {
      objectId: obj.id,
      classificationStatus,
      metricValidationStatus: 'UNVERIFIED',
      canExportApprovedCad: false,
      reasons,
    };
  }

  // Rule 2: EXIF / GNSS only gives approximate capture position, not CAD metric approval
  if (
    obj.scaleSituation === 'exif-gnss-metadata' ||
    obj.measurementMethod === 'gnss-exif-only'
  ) {
    if (obj.claimedMetricApproved) {
      reasons.push(
        'BLOQUEIO VUC: EXIF/GNSS de captura não substitui calibração métrica CAD (alvo de escala ou controle topográfico).'
      );
      return {
        objectId: obj.id,
        classificationStatus,
        metricValidationStatus: 'FAIL',
        canExportApprovedCad: false,
        reasons,
      };
    }
    reasons.push('Referência apenas EXIF/GNSS; aguardando calibração métrica para aprovação CAD.');
    return {
      objectId: obj.id,
      classificationStatus,
      metricValidationStatus: 'UNVERIFIED',
      canExportApprovedCad: false,
      reasons,
    };
  }

  // Rule 3: Metric-capable methods (AprilTag, scale bar, photogrammetry, laser disto)
  if (!hasValidHash || !hasValidBbox) {
    return {
      objectId: obj.id,
      classificationStatus,
      metricValidationStatus: 'FAIL',
      canExportApprovedCad: false,
      reasons,
    };
  }

  if (obj.uncertaintyMm !== null && obj.uncertaintyMm > obj.maxToleranceMm) {
    reasons.push(
      `Incerteza de medição (${obj.uncertaintyMm} mm) excede tolerância permitida (${obj.maxToleranceMm} mm).`
    );
    return {
      objectId: obj.id,
      classificationStatus,
      metricValidationStatus: 'FAIL',
      canExportApprovedCad: false,
      reasons,
    };
  }

  const missingMetricParts: string[] = [];
  if (!hasMask) missingMetricParts.push('contorno/máscara (>= 3 vértices)');
  if (!hasDimension) missingMetricParts.push('dimensão medida (> 0 m)');
  if (!hasLocalCoords && !hasSirgasCoords) {
    missingMetricParts.push('coordenada local CD1-LOCAL-001 ou SIRGAS 2000');
  }
  if (obj.uncertaintyMm === null || obj.uncertaintyMm <= 0) {
    missingMetricParts.push('incerteza declarada (> 0 mm)');
  }

  if (missingMetricParts.length > 0) {
    reasons.push(`Medição métrica incompleta: falta ${missingMetricParts.join(', ')}.`);
    return {
      objectId: obj.id,
      classificationStatus,
      metricValidationStatus: obj.claimedMetricApproved ? 'FAIL' : 'UNVERIFIED',
      canExportApprovedCad: false,
      reasons,
    };
  }

  reasons.push(
    `Objeto medido via ${obj.measurementMethod} com incerteza ±${obj.uncertaintyMm} mm (<= ${obj.maxToleranceMm} mm) e rastreabilidade SHA-256.`
  );
  return {
    objectId: obj.id,
    classificationStatus,
    metricValidationStatus: 'PASS',
    canExportApprovedCad: true,
    reasons,
  };
}

export function evaluateCd1VisionPipelineVuc(
  state: Cd1VisionState,
  nowIso: string = state.updatedAt
): Cd1VisionPipelineAudit {
  const uniquePhotos = state.photos.filter((p) => p.isDuplicateOfPhotoId === null).length;
  const duplicatePhotos = state.photos.length - uniquePhotos;
  const photosWithExif = state.photos.filter((p) => p.exif.hasExif).length;
  const photosWithGnss = state.photos.filter((p) => p.exif.hasGnss).length;
  const photosWithMetricScale = state.photos.filter(
    (p) =>
      p.scaleSituation === 'known-scale-target' ||
      p.scaleSituation === 'multi-view-photogrammetry'
  ).length;

  const objectEvaluations = state.objects.map((o) => evaluateVisionObjectVuc(o));
  const classifiedObjects = objectEvaluations.filter(
    (e) => e.classificationStatus === 'CLASSIFIED'
  ).length;
  const metricApprovedObjects = objectEvaluations.filter(
    (e) => e.metricValidationStatus === 'PASS'
  ).length;
  const failedObjects = objectEvaluations.filter(
    (e) => e.metricValidationStatus === 'FAIL'
  ).length;
  const unverifiedObjects = objectEvaluations.filter(
    (e) => e.metricValidationStatus === 'UNVERIFIED'
  ).length;

  const qualityResults = state.photos.map((p) => evaluateVisionPhotoQuality(p));
  const blurryPhotos = qualityResults.filter((q) => q.sharpnessStatus === 'BLURRY').length;

  const installedToolsCount = state.toolchain.filter((t) => t.status === 'installed').length;
  const totalToolsCount = state.toolchain.length;

  const blockers: string[] = [];
  if (state.batches.length === 0 || state.photos.length === 0) {
    blockers.push(
      'Nenhuma foto original ou pacote ZIP ingerido. Exporte o bloco inferior/superior do CD1 preservando nomes e EXIF.'
    );
  }
  if (state.photos.length > 0 && photosWithMetricScale === 0) {
    blockers.push(
      'Nenhuma foto com referência métrica (AprilTag, escala conhecida ou multi-vista). Objetos serão apenas classificados (UNVERIFIED).'
    );
  }
  if (failedObjects > 0) {
    blockers.push(
      `${failedObjects} objeto(s) reprovado(s) no VUC (excesso de incerteza ou tentativa de aprovação sem escala métrica).`
    );
  }
  if (installedToolsCount === 0) {
    blockers.push(
      'Ferramentas de visão computacional/fotogrametria (OpenCV, YOLO, SAM 2, OCR, COLMAP, PDAL, GDAL) ainda não validadas no host local / IBM x3550 M2.'
    );
  }

  const stageStatuses: Record<Cd1VisionStageId, Cd1VucStatus> = {
    ingestao: state.photos.length > 0 ? 'PASS' : 'UNVERIFIED',
    qualidade:
      state.photos.length === 0
        ? 'UNVERIFIED'
        : blurryPhotos > 0
          ? 'UNVERIFIED'
          : 'PASS',
    reconhecimento: classifiedObjects > 0 ? 'PASS' : 'UNVERIFIED',
    reconstrucao:
      failedObjects > 0
        ? 'FAIL'
        : metricApprovedObjects > 0
          ? 'PASS'
          : 'UNVERIFIED',
    gis:
      state.objects.some(
        (o) =>
          (o.gisPosition.sirgasEastingM !== null && o.gisPosition.sirgasNorthingM !== null) ||
          (o.gisPosition.localXM !== null && o.gisPosition.localYM !== null)
      )
        ? failedObjects > 0
          ? 'FAIL'
          : 'PASS'
        : 'UNVERIFIED',
    cad:
      failedObjects > 0
        ? 'FAIL'
        : metricApprovedObjects > 0
          ? 'PASS'
          : 'UNVERIFIED',
    vuc:
      failedObjects > 0
        ? 'FAIL'
        : metricApprovedObjects > 0 && state.photos.length > 0
          ? 'PASS'
          : 'UNVERIFIED',
  };

  const overallStatus: Cd1VucStatus = stageStatuses.vuc;

  const proof = buildVucExecutionProof(
    'PARAMETRIX_CD1_VISION',
    `CD1 Vision ${overallStatus} (${state.photos.length} fotos · ${metricApprovedObjects}/${state.objects.length} PASS)`,
    {
      projectId: state.projectId,
      overallStatus,
      totalBatches: state.batches.length,
      totalPhotos: state.photos.length,
      uniquePhotos,
      metricApprovedObjects,
      failedObjects,
      unverifiedObjects,
      photoHashes: state.photos.map((p) => p.sha256Hex),
      objectIds: state.objects.map((o) => ({
        id: o.id,
        status: evaluateVisionObjectVuc(o).metricValidationStatus,
      })),
    },
    nowIso
  );

  return {
    overallStatus,
    totalBatches: state.batches.length,
    totalPhotos: state.photos.length,
    uniquePhotos,
    duplicatePhotos,
    photosWithExif,
    photosWithGnss,
    photosWithMetricScale,
    totalObjects: state.objects.length,
    classifiedObjects,
    metricApprovedObjects,
    unverifiedObjects,
    failedObjects,
    installedToolsCount,
    totalToolsCount,
    stageStatuses,
    blockers,
    proof,
  };
}

export function buildIbmX3550VisionJobManifest(
  state: Cd1VisionState,
  nowIso: string = new Date().toISOString()
): Cd1VisionIbmJobManifest {
  const payloadWithoutHash = {
    manifestVersion: '1.0.0' as const,
    projectId: state.projectId,
    targetHost: 'ibm-x3550-m2' as const,
    generatedAt: nowIso,
    sourceRule:
      'Somente fotos originais com SHA-256 e EXIF preservados; scraping de Google Fotos proibido.',
    batches: state.batches.map((b) => ({
      batchId: b.id,
      sectorId: b.sectorId,
      archiveFilename: b.archiveFilename,
      archiveSha256Hex: b.archiveSha256Hex,
      photoCount: b.ingestedPhotoCount,
    })),
    photos: state.photos.map((p) => ({
      photoId: p.id,
      filename: p.filename,
      sectorId: p.sectorId,
      sha256Hex: p.sha256Hex,
      scaleSituation: p.scaleSituation,
      hasExif: p.exif.hasExif,
      hasGnss: p.exif.hasGnss,
    })),
    requestedSteps: [
      { stage: 'qualidade' as const, tools: ['opencv' as const], enforceMetricScaleGate: false },
      {
        stage: 'reconhecimento' as const,
        tools: ['yolo' as const, 'sam2' as const, 'ocr' as const],
        enforceMetricScaleGate: false,
      },
      {
        stage: 'reconstrucao' as const,
        tools: ['opencv' as const, 'colmap' as const, 'opendronemap' as const, 'pdal' as const],
        enforceMetricScaleGate: true,
      },
      {
        stage: 'gis' as const,
        tools: ['gdal-proj-spatialite' as const],
        enforceMetricScaleGate: true,
      },
      {
        stage: 'cad' as const,
        tools: ['freecad-occt' as const],
        enforceMetricScaleGate: true,
      },
    ],
  };

  const hashProof = buildVucExecutionProof(
    'PARAMETRIX_CD1_VISION_IBM_MANIFEST',
    `Manifesto IBM x3550 M2 (${state.photos.length} fotos)`,
    payloadWithoutHash,
    nowIso
  );

  return {
    ...payloadWithoutHash,
    vucContract: {
      verifyEndpoint: '/api/cd1-vision/verify-vuc',
      blockUnscaledMetricApproval: true,
      manifestHash: hashProof.vucHash,
    },
  };
}

export function exportCd1VisionVectorPlanDxf(state: Cd1VisionState): string {
  const audit = evaluateCd1VisionPipelineVuc(state);
  const lines: string[] = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$INSUNITS',
    '70',
    '6', // meters
    '999',
    `PARAMETRIX_CD1_VISION STATUS=${audit.overallStatus} VUC=${audit.proof.vucHash}`,
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
  ];

  for (const obj of state.objects) {
    const evalRes = evaluateVisionObjectVuc(obj);
    const meta = CD1_VISION_OBJECT_CLASS_META[obj.objectClass];
    const layer = evalRes.canExportApprovedCad
      ? meta.dxfLayer
      : `${meta.dxfLayer}_UNVERIFIED`;

    const x = obj.gisPosition.localXM;
    const y = obj.gisPosition.localYM;

    // Only emit metric rectangle when local coordinates and real dimensions exist AND object is PASS
    if (
      evalRes.canExportApprovedCad &&
      x !== null &&
      y !== null &&
      obj.estimatedDimensions.widthM !== null &&
      obj.estimatedDimensions.widthM > 0
    ) {
      const w = obj.estimatedDimensions.widthM;
      const d =
        obj.estimatedDimensions.depthM !== null && obj.estimatedDimensions.depthM > 0
          ? obj.estimatedDimensions.depthM
          : w;
      const x0 = x - w / 2;
      const y0 = y - d / 2;
      const x1 = x + w / 2;
      const y1 = y + d / 2;
      const segs: Array<[number, number, number, number]> = [
        [x0, y0, x1, y0],
        [x1, y0, x1, y1],
        [x1, y1, x0, y1],
        [x0, y1, x0, y0],
      ];
      for (const [ax, ay, bx, by] of segs) {
        lines.push(
          '0',
          'LINE',
          '8',
          layer,
          '10',
          ax.toFixed(3),
          '20',
          ay.toFixed(3),
          '30',
          (obj.gisPosition.elevationM ?? 0).toFixed(3),
          '11',
          bx.toFixed(3),
          '21',
          by.toFixed(3),
          '31',
          (obj.gisPosition.elevationM ?? 0).toFixed(3)
        );
      }
      lines.push(
        '0',
        'TEXT',
        '8',
        layer,
        '10',
        x.toFixed(3),
        '20',
        y.toFixed(3),
        '30',
        (obj.gisPosition.elevationM ?? 0).toFixed(3),
        '40',
        '0.35',
        '1',
        `${obj.label} [PASS ±${obj.uncertaintyMm}mm] ${obj.ocrText ? `OCR:${obj.ocrText}` : ''}`.trim()
      );
    } else {
      // Unverified/unscaled objects are emitted ONLY as non-metric annotation notes (never fake geometry)
      lines.push(
        '0',
        'TEXT',
        '8',
        'CD1_VISION_UNVERIFIED_ANNOTATIONS',
        '10',
        (x ?? 0).toFixed(3),
        '20',
        (y ?? 0).toFixed(3),
        '30',
        '0.000',
        '40',
        '0.40',
        '1',
        `[${evalRes.metricValidationStatus}] ${obj.label} (${obj.objectClass}) SRC=${obj.sourcePhotoFilename}`
      );
    }
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

export function buildCd1VisionVucReport(state: Cd1VisionState): {
  audit: Cd1VisionPipelineAudit;
  markdownReport: string;
} {
  const audit = evaluateCd1VisionPipelineVuc(state);
  const lines = [
    '# Relatório VUC — ParametrIX Vision (CD1 GPA Osasco)',
    '',
    `- **Status Geral:** \`${audit.overallStatus}\``,
    `- **Hash VUC:** \`${audit.proof.vucHash}\``,
    `- **Lotes ingeridos:** ${audit.totalBatches}`,
    `- **Fotos:** ${audit.totalPhotos} (${audit.uniquePhotos} únicas, ${audit.duplicatePhotos} duplicatas SHA-256)`,
    `- **EXIF / GNSS / Escala métrica:** ${audit.photosWithExif} EXIF · ${audit.photosWithGnss} GNSS · ${audit.photosWithMetricScale} com referência métrica`,
    `- **Objetos:** ${audit.totalObjects} total · ${audit.classifiedObjects} classificados · ${audit.metricApprovedObjects} PASS métrico · ${audit.unverifiedObjects} UNVERIFIED · ${audit.failedObjects} FAIL`,
    `- **Toolchain IBM x3550 M2 / Host:** ${audit.installedToolsCount}/${audit.totalToolsCount} ferramentas detectadas`,
    '',
    '## Bloqueios Ativos',
    ...(audit.blockers.length > 0
      ? audit.blockers.map((b) => `- ${b}`)
      : ['- Nenhum bloqueio crítico ativo.']),
  ];
  return { audit, markdownReport: lines.join('\n') };
}

export interface Cd1QFieldIngestResult {
  validGeoJson: boolean;
  importedCount: number;
  skippedCount: number;
  batch: Cd1VisionIngestBatch | null;
  objectsCreated: Cd1VisionDetectedObject[];
  nextState: Cd1VisionState;
  errors: string[];
}

const VALID_SECTORS: readonly Cd1SectorId[] = [
  'BUILDING_A_LEVEL_00',
  'BUILDING_A_LEVEL_01',
  'BUILDING_B',
  'BUILDING_C',
  'SUPPORT_AREAS',
];

const VALID_OBJECT_CLASSES = Object.keys(CD1_VISION_OBJECT_CLASS_META) as Cd1VisionObjectClass[];

const VALID_SCALE_SITUATIONS: readonly Cd1VisionScaleSituation[] = [
  'known-scale-target',
  'multi-view-photogrammetry',
  'exif-gnss-metadata',
  'no-metric-reference',
];

const VALID_MEASUREMENT_METHODS: readonly Cd1VisionMeasurementMethod[] = [
  'apriltag-target',
  'reference-scale-bar',
  'colmap-photogrammetry',
  'laser-disto-field',
  'gnss-exif-only',
  'unscaled-pixel-only',
];

function toOptionalFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function ingestQFieldGeoJsonCollection(
  rawGeoJson: unknown,
  currentState: Cd1VisionState,
  localOrigin: Cd1LocalOriginSpec,
  nowIso: string = new Date().toISOString()
): Cd1QFieldIngestResult {
  const rec = rawGeoJson as { type?: unknown; features?: unknown; name?: unknown } | null;
  if (!rec || rec.type !== 'FeatureCollection' || !Array.isArray(rec.features)) {
    return {
      validGeoJson: false,
      importedCount: 0,
      skippedCount: 0,
      batch: null,
      objectsCreated: [],
      nextState: currentState,
      errors: ['GeoJSON QField inválido: esperado objeto { type: "FeatureCollection", features: [...] }.'],
    };
  }
  if (rec.features.length > 1000) {
    return {
      validGeoJson: false,
      importedCount: 0,
      skippedCount: rec.features.length,
      batch: null,
      objectsCreated: [],
      nextState: currentState,
      errors: ['GeoJSON QField excede o limite de 1000 feições por lote; divida por setor/bloco.'],
    };
  }

  const objectsCreated: Cd1VisionDetectedObject[] = [];
  const errors: string[] = [];
  let skippedCount = 0;

  for (let idx = 0; idx < rec.features.length; idx++) {
    const feat = rec.features[idx] as {
      geometry?: { type?: unknown; coordinates?: unknown };
      properties?: Record<string, unknown>;
    } | null;

    if (
      !feat ||
      !feat.geometry ||
      feat.geometry.type !== 'Point' ||
      !Array.isArray(feat.geometry.coordinates) ||
      feat.geometry.coordinates.length < 2
    ) {
      skippedCount++;
      errors.push(`Feição #${idx + 1} ignorada: apenas geometria Point [lon, lat(, z)] é aceita nesta ingestão.`);
      continue;
    }

    const lon = toOptionalFiniteNumber(feat.geometry.coordinates[0]);
    const lat = toOptionalFiniteNumber(feat.geometry.coordinates[1]);
    const rawZ = feat.geometry.coordinates.length >= 3 ? toOptionalFiniteNumber(feat.geometry.coordinates[2]) : null;
    if (lon === null || lat === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      skippedCount++;
      errors.push(`Feição #${idx + 1} ignorada: coordenadas WGS84 inválidas.`);
      continue;
    }

    const props = feat.properties ?? {};
    const sectorCandidate = String(props.sectorId ?? 'BUILDING_A_LEVEL_00') as Cd1SectorId;
    const sectorId: Cd1SectorId = VALID_SECTORS.includes(sectorCandidate)
      ? sectorCandidate
      : 'BUILDING_A_LEVEL_00';

    const classCandidate = String(props.objectClass ?? 'outro') as Cd1VisionObjectClass;
    const objectClass: Cd1VisionObjectClass = VALID_OBJECT_CLASSES.includes(classCandidate)
      ? classCandidate
      : 'outro';

    const scaleCandidate = String(props.scaleSituation ?? 'exif-gnss-metadata') as Cd1VisionScaleSituation;
    const scaleSituation: Cd1VisionScaleSituation = VALID_SCALE_SITUATIONS.includes(scaleCandidate)
      ? scaleCandidate
      : 'exif-gnss-metadata';

    const methodCandidate = String(props.measurementMethod ?? 'gnss-exif-only') as Cd1VisionMeasurementMethod;
    const measurementMethod: Cd1VisionMeasurementMethod = VALID_MEASUREMENT_METHODS.includes(methodCandidate)
      ? methodCandidate
      : 'gnss-exif-only';

    const verticalSource = (typeof props.verticalDatumSource === 'string'
      ? props.verticalDatumSource
      : 'google-earth') as Cd1VerticalDatumSource;
    const verticalDatum = (typeof props.verticalDatumCode === 'string'
      ? props.verticalDatumCode
      : 'UNVALIDATED') as Cd1VerticalDatumCode;
    const elevationCandidate = toOptionalFiniteNumber(props.elevationM) ?? rawZ;
    const vertCheck = validateVerticalDatumElevation(verticalSource, elevationCandidate, verticalDatum);

    const utm = wgs84ToSirgas2000Utm23S(lat, lon);
    const local = sirgas2000UtmToCd1Local(
      utm,
      localOrigin,
      vertCheck.allowedForEngineering ? elevationCandidate : null,
      sectorId
    );

    const photoSha256 = typeof props.photoSha256 === 'string' ? props.photoSha256.trim() : '';
    const photoFilename =
      typeof props.photoFilename === 'string' && props.photoFilename.trim()
        ? props.photoFilename.trim()
        : `qfield_feature_${idx + 1}.geojson`;

    const draft: Cd1VisionDetectedObject = {
      id: `QF-${idx + 1}-${nowIso.replace(/[^0-9]/g, '').slice(-8)}`,
      objectClass,
      label:
        typeof props.label === 'string' && props.label.trim()
          ? props.label.trim()
          : `QField ${CD1_VISION_OBJECT_CLASS_META[objectClass].label} #${idx + 1}`,
      ocrText: typeof props.ocrText === 'string' ? props.ocrText.trim() : '',
      maskPolygonPx: [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
      bboxPx: { x: 0, y: 0, width: 100, height: 100 },
      estimatedDimensions: {
        widthM: toOptionalFiniteNumber(props.widthM),
        heightM: toOptionalFiniteNumber(props.heightM),
        depthM: toOptionalFiniteNumber(props.depthM),
        unit: 'm',
      },
      gisPosition: {
        sectorId,
        sirgasEastingM: utm.eastingM,
        sirgasNorthingM: utm.northingM,
        localXM: local.xM,
        localYM: local.yM,
        elevationM: vertCheck.allowedForEngineering ? elevationCandidate : null,
        crs: 'EPSG:31983',
      },
      scaleSituation,
      measurementMethod,
      uncertaintyMm: toOptionalFiniteNumber(props.uncertaintyMm),
      maxToleranceMm: Math.max(1, toOptionalFiniteNumber(props.maxToleranceMm) ?? 25),
      sourcePhotoId: typeof props.sourcePhotoId === 'string' ? props.sourcePhotoId : `QF-SRC-${idx + 1}`,
      sourcePhotoFilename: photoFilename,
      sourcePhotoSha256: photoSha256,
      claimedMetricApproved: Boolean(props.claimedMetricApproved),
      validationStatus: 'UNVERIFIED',
      validationNotes: '',
    };

    const evalRes = evaluateVisionObjectVuc(draft);
    const notesParts = [...evalRes.reasons];
    if (elevationCandidate !== null && !vertCheck.allowedForEngineering) {
      notesParts.push(vertCheck.reason);
    }

    objectsCreated.push({
      ...draft,
      validationStatus: evalRes.metricValidationStatus,
      validationNotes: notesParts.join(' '),
    });
  }

  const batchLabel =
    typeof rec.name === 'string' && rec.name.trim()
      ? `QField GeoJSON: ${rec.name.trim()}`
      : `QField GeoJSON (${objectsCreated.length} feição(ões))`;
  const batchHashProof = buildVucExecutionProof(
    'PARAMETRIX_CD1_QFIELD_INGEST',
    batchLabel,
    { objectsCreated: objectsCreated.map((o) => ({ id: o.id, gis: o.gisPosition })) },
    nowIso
  );

  const batch: Cd1VisionIngestBatch = {
    id: `QF-BATCH-${nowIso.replace(/[^0-9]/g, '').slice(-8)}`,
    label: batchLabel,
    sectorId: objectsCreated[0]?.gisPosition.sectorId ?? 'BUILDING_A_LEVEL_00',
    sourceKind: 'qfield-package',
    archiveFilename: typeof rec.name === 'string' && rec.name.trim() ? `${rec.name.trim()}.geojson` : 'qfield_capture.geojson',
    archiveSha256Hex: batchHashProof.vucHash.replace(/^VUC-/, '').toLowerCase(),
    totalFilesInPackage: rec.features.length,
    ingestedPhotoCount: 0,
    duplicatePhotoCount: 0,
    createdAt: nowIso,
  };

  const nextState: Cd1VisionState = {
    ...currentState,
    updatedAt: nowIso,
    batches: [batch, ...currentState.batches],
    objects: [...objectsCreated, ...currentState.objects],
  };

  return {
    validGeoJson: true,
    importedCount: objectsCreated.length,
    skippedCount,
    batch,
    objectsCreated,
    nextState,
    errors,
  };
}

export function exportCd1QFieldGeoJson(state: Cd1VisionState): {
  type: 'FeatureCollection';
  name: string;
  crs: { type: 'name'; properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } };
  features: Array<{
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: [number, number] };
    properties: Record<string, string | number | boolean | null>;
  }>;
} {
  const features: Array<{
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: [number, number] };
    properties: Record<string, string | number | boolean | null>;
  }> = [
    {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [
          CD1_GPA_SITE_IDENTITY.provisionalReferenceLonDeg,
          CD1_GPA_SITE_IDENTITY.provisionalReferenceLatDeg,
        ],
      },
      properties: {
        featureKind: 'site-reference',
        projectId: state.projectId,
        label: 'CD1 — GPA Osasco (Referência Provisória SP-330 km 17,8)',
        vucStatus: 'UNVERIFIED',
        note: 'Referência pública de implantação; não substitui levantamento topográfico.',
      },
    },
  ];

  for (const photo of state.photos) {
    if (photo.exif.hasGnss && photo.exif.gpsLatitudeDeg !== null && photo.exif.gpsLongitudeDeg !== null) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [photo.exif.gpsLongitudeDeg, photo.exif.gpsLatitudeDeg],
        },
        properties: {
          featureKind: 'vision-photo-gnss',
          photoId: photo.id,
          filename: photo.filename,
          sectorId: photo.sectorId,
          sha256Hex: photo.sha256Hex,
          scaleSituation: photo.scaleSituation,
          vucStatus: photo.scaleSituation === 'known-scale-target' || photo.scaleSituation === 'multi-view-photogrammetry' ? 'PASS' : 'UNVERIFIED',
        },
      });
    }
  }

  for (const obj of state.objects) {
    const evalRes = evaluateVisionObjectVuc(obj);
    // Approximate WGS84 point around CD1 reference when only local XY exists, clearly marked with CRS metadata
    const dLat = (obj.gisPosition.localYM ?? 0) / 111320;
    const dLon =
      (obj.gisPosition.localXM ?? 0) /
      (111320 * Math.cos((CD1_GPA_SITE_IDENTITY.provisionalReferenceLatDeg * Math.PI) / 180));
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [
          Number((CD1_GPA_SITE_IDENTITY.provisionalReferenceLonDeg + dLon).toFixed(7)),
          Number((CD1_GPA_SITE_IDENTITY.provisionalReferenceLatDeg + dLat).toFixed(7)),
        ],
      },
      properties: {
        featureKind: 'vision-object',
        objectId: obj.id,
        label: obj.label,
        objectClass: obj.objectClass,
        ocrText: obj.ocrText,
        sectorId: obj.gisPosition.sectorId,
        sirgasEastingM: obj.gisPosition.sirgasEastingM,
        sirgasNorthingM: obj.gisPosition.sirgasNorthingM,
        localXM: obj.gisPosition.localXM,
        localYM: obj.gisPosition.localYM,
        elevationM: obj.gisPosition.elevationM,
        uncertaintyMm: obj.uncertaintyMm,
        sourcePhotoFilename: obj.sourcePhotoFilename,
        sourcePhotoSha256: obj.sourcePhotoSha256,
        vucStatus: evalRes.metricValidationStatus,
      },
    });
  }

  return {
    type: 'FeatureCollection',
    name: 'CD1_GPA_OSASCO_QFIELD_VISION',
    crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
    features,
  };
}
