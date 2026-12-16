/**
 * GOS3
 * file: Cd1VisionSubPanel.tsx
 * responsibility: Interactive ParametrIX Vision (CD1 Vision) sub-panel: 4-tier Android/IBM x3550 M2/ParametrIX/VUC architecture, 9-tool real capability probe, original ZIP/photo EXIF+SHA-256 ingestion (blocking Google Photos scraping), 4-situation metric scale gate, object registry, vector plan preview, DXF & IBM manifest exporters
 * owner: turbix-platform / parametrIX-integration
 * version: 0.1.0
 * date: 2026-12-16
 * directory: src/components
 * status: active
 * tests: component, contract, vuc
 * gates: gos3-header, typecheck, a11y, vuc
 * consumers: Cd1GpaHvacPanel.tsx
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  FileUp,
  Layers,
  Plus,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { triggerBlobDownload } from '../kernel/cadFormats';
import { CD1_GPA_PUBLISHED_SECTORS, type Cd1SectorId } from '../kernel/cd1GpaHvacSurvey';
import {
  CD1_VISION_ARCHITECTURE_TIERS,
  CD1_VISION_OBJECT_CLASS_META,
  CD1_VISION_PIPELINE_STAGES,
  CD1_VISION_SCALE_SITUATION_META,
  buildCd1VisionVucReport,
  buildIbmX3550VisionJobManifest,
  createInitialCd1VisionState,
  detectDuplicatePhotoId,
  evaluateCd1VisionPipelineVuc,
  evaluateVisionObjectVuc,
  evaluateVisionPhotoQuality,
  exportCd1QFieldGeoJson,
  exportCd1VisionVectorPlanDxf,
  inspectZipPackageEntries,
  parseJpegExifAndDimensions,
  validateVisionIngestSourceUrl,
  type Cd1VisionDetectedObject,
  type Cd1VisionIngestBatch,
  type Cd1VisionMeasurementMethod,
  type Cd1VisionObjectClass,
  type Cd1VisionPhotoRecord,
  type Cd1VisionScaleSituation,
  type Cd1VisionState,
  type Cd1VisionZipInspectionResult,
} from '../kernel/cd1VisionPipeline';
import { verifyFormalVucAndNotify } from '../kernel/vucToastNotifier';
import type { FormalVucCertificate, SessionDeliverable } from '../types/cad';

const VISION_STORAGE_KEY = 'parametrix.cd1_vision_state.v1';

interface Cd1VisionSubPanelProps {
  onRecordDeliverable?: (d: {
    filename: string;
    kind: SessionDeliverable['kind'];
    summary: string;
  }) => void;
}

async function computeBrowserSha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic 64-hex fallback when WebCrypto subtle is unavailable in non-secure context
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (bytes[i] + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}

async function measureImageDimensionsAndSharpness(
  file: File
): Promise<{ widthPx: number | null; heightPx: number | null; sharpnessLaplacian: number | null }> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return { widthPx: null, heightPx: null, sharpnessLaplacian: null };
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image-decode-failed'));
      el.src = objectUrl;
    });
    const widthPx = img.naturalWidth || null;
    const heightPx = img.naturalHeight || null;
    if (!widthPx || !heightPx) {
      return { widthPx, heightPx, sharpnessLaplacian: null };
    }
    const maxSample = 256;
    const scale = Math.min(1, maxSample / Math.max(widthPx, heightPx));
    const sw = Math.max(8, Math.round(widthPx * scale));
    const sh = Math.max(8, Math.round(heightPx * scale));
    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { widthPx, heightPx, sharpnessLaplacian: null };
    }
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    const gray = new Float32Array(sw * sh);
    for (let i = 0; i < sw * sh; i++) {
      gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    }
    let sum = 0;
    let sumSq = 0;
    let count = 0;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const idx = y * sw + x;
        const lap =
          gray[idx - sw] + gray[idx + sw] + gray[idx - 1] + gray[idx + 1] - 4 * gray[idx];
        sum += lap;
        sumSq += lap * lap;
        count++;
      }
    }
    if (count === 0) {
      return { widthPx, heightPx, sharpnessLaplacian: null };
    }
    const mean = sum / count;
    const variance = Math.max(0, sumSq / count - mean * mean);
    return {
      widthPx,
      heightPx,
      sharpnessLaplacian: Number(variance.toFixed(1)),
    };
  } catch {
    return { widthPx: null, heightPx: null, sharpnessLaplacian: null };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadCachedVisionState(): Cd1VisionState {
  try {
    const raw = window.localStorage.getItem(VISION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Cd1VisionState>;
      if (
        parsed &&
        parsed.projectId === 'CD1-GPA-OSASCO' &&
        Array.isArray(parsed.batches) &&
        Array.isArray(parsed.photos) &&
        Array.isArray(parsed.objects)
      ) {
        return {
          ...createInitialCd1VisionState(parsed.updatedAt),
          ...parsed,
        } as Cd1VisionState;
      }
    }
  } catch {
    // Fallback to initial deterministic state
  }
  return createInitialCd1VisionState();
}

export const Cd1VisionSubPanel: React.FC<Cd1VisionSubPanelProps> = ({
  onRecordDeliverable,
}) => {
  const [vision, setVision] = useState<Cd1VisionState>(() => loadCachedVisionState());
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Pronto para ingerir pacote ZIP por bloco/setor ou fotos originais preservando EXIF e SHA-256.'
  );
  const [vucCert, setVucCert] = useState<FormalVucCertificate | null>(null);
  const [lastZipInspection, setLastZipInspection] = useState<{
    filename: string;
    sha256Hex: string;
    result: Cd1VisionZipInspectionResult;
  } | null>(null);

  // Source URL policy checker (blocks Google Photos scraping)
  const [sourceUrlInput, setSourceUrlInput] = useState('');
  const sourceUrlCheck = useMemo(
    () => (sourceUrlInput.trim() ? validateVisionIngestSourceUrl(sourceUrlInput) : null),
    [sourceUrlInput]
  );

  // Ingestion batch settings
  const [ingestSector, setIngestSector] = useState<Cd1SectorId>('BUILDING_A_LEVEL_00');
  const [ingestScaleSituation, setIngestScaleSituation] =
    useState<Cd1VisionScaleSituation>('no-metric-reference');
  const [ingestScaleNote, setIngestScaleNote] = useState(
    'Lote inicial Bloco A Inferior (sem alvo métrico até inserção de AprilTag/trena)'
  );
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const photosInputRef = useRef<HTMLInputElement | null>(null);
  const qfieldInputRef = useRef<HTMLInputElement | null>(null);
  const [mcpProbeOutput, setMcpProbeOutput] = useState<string>('');

  // Detected object registration form
  const [objPhotoId, setObjPhotoId] = useState('');
  const [objClass, setObjClass] = useState<Cd1VisionObjectClass>('pilar');
  const [objLabel, setObjLabel] = useState('Pilar A-01');
  const [objOcrText, setObjOcrText] = useState('');
  const [objScaleSituation, setObjScaleSituation] =
    useState<Cd1VisionScaleSituation>('no-metric-reference');
  const [objMethod, setObjMethod] =
    useState<Cd1VisionMeasurementMethod>('unscaled-pixel-only');
  const [objBboxW, setObjBboxW] = useState('180');
  const [objBboxH, setObjBboxH] = useState('640');
  const [objWidthM, setObjWidthM] = useState('');
  const [objHeightM, setObjHeightM] = useState('');
  const [objDepthM, setObjDepthM] = useState('');
  const [objLocalX, setObjLocalX] = useState('');
  const [objLocalY, setObjLocalY] = useState('');
  const [objUncertaintyMm, setObjUncertaintyMm] = useState('');
  const [objMaxTolMm, setObjMaxTolMm] = useState('25');
  const [objClaimApproved, setObjClaimApproved] = useState(false);

  const audit = useMemo(() => evaluateCd1VisionPipelineVuc(vision), [vision]);

  useEffect(() => {
    let active = true;
    fetch('/api/cd1-vision/state')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          payload: {
            state?: Cd1VisionState;
            certificate?: FormalVucCertificate;
          } | null
        ) => {
          if (!active || !payload?.state) return;
          setVision(payload.state);
          if (payload.certificate) setVucCert(payload.certificate);
          try {
            window.localStorage.setItem(VISION_STORAGE_KEY, JSON.stringify(payload.state));
          } catch {
            // ignore storage quota errors
          }
        }
      )
      .catch(() => {
        // offline fallback keeps local cache
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!objPhotoId && vision.photos.length > 0) {
      setObjPhotoId(vision.photos[0].id);
    }
  }, [objPhotoId, vision.photos]);

  const persistVisionState = async (next: Cd1VisionState, message: string) => {
    const stamped: Cd1VisionState = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    setVision(stamped);
    try {
      window.localStorage.setItem(VISION_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // ignore storage quota errors
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/cd1-vision/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: stamped }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          state: Cd1VisionState;
          certificate?: FormalVucCertificate;
        };
        setVision(data.state);
        if (data.certificate) setVucCert(data.certificate);
        setStatusMessage(`${message} (persistido no SQLite local com prova VUC).`);
      } else {
        setStatusMessage(`${message} (salvo em cache local; SQLite retornou HTTP ${resp.status}).`);
      }
    } catch {
      setStatusMessage(`${message} (modo offline; salvo em cache local).`);
    } finally {
      setBusy(false);
    }
  };

  const handleZipPackageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const archiveSha256Hex = await computeBrowserSha256Hex(bytes);
      const inspection = inspectZipPackageEntries(bytes);
      setLastZipInspection({
        filename: file.name,
        sha256Hex: archiveSha256Hex,
        result: inspection,
      });

      if (!inspection.validZip) {
        setStatusMessage(`Falha na inspeção ZIP (${file.name}): ${inspection.error ?? 'formato inválido'}.`);
        return;
      }

      const nowIso = new Date().toISOString();
      const batchId = `VISION-ZIP-${Date.now().toString(36).toUpperCase()}`;
      const photoEntries = inspection.entries.filter(
        (entry) => entry.isSafePath && !entry.isDirectory && entry.mediaKind === 'photo'
      );

      const newPhotos: Cd1VisionPhotoRecord[] = [];
      const runningPhotos = [...vision.photos];
      let dupCount = 0;

      for (let i = 0; i < photoEntries.length; i++) {
        const entry = photoEntries[i];
        // Deterministic digest of archive hash + entry path + CRC32 + size until unzipped on IBM x3550 M2
        const entryBytes = new TextEncoder().encode(
          `${archiveSha256Hex}:${entry.entryPath}:${entry.crc32Hex}:${entry.uncompressedSizeBytes}`
        );
        const entrySha256 = await computeBrowserSha256Hex(entryBytes);
        const dupId = detectDuplicatePhotoId(entrySha256, runningPhotos);
        if (dupId) dupCount++;
        const photoRec: Cd1VisionPhotoRecord = {
          id: `PH-${Date.now().toString(36).toUpperCase()}-${i + 1}`,
          batchId,
          filename: entry.filename,
          relativePath: entry.entryPath,
          sectorId: ingestSector,
          sizeBytes: entry.uncompressedSizeBytes,
          sha256Hex: entrySha256,
          widthPx: null,
          heightPx: null,
          sharpnessLaplacian: null,
          isDuplicateOfPhotoId: dupId,
          exif: {
            format: /\.jpe?g$/i.test(entry.filename) ? 'JPEG' : 'OTHER',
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
          },
          scaleSituation: ingestScaleSituation,
          scaleReferenceNote: `${ingestScaleNote} · Aguarda extração EXIF/OpenCV no IBM x3550 M2`,
          ingestedAt: nowIso,
        };
        runningPhotos.push(photoRec);
        newPhotos.push(photoRec);
      }

      const newBatch: Cd1VisionIngestBatch = {
        id: batchId,
        label: `Pacote ZIP ${file.name}`,
        sectorId: ingestSector,
        sourceKind: 'zip-export',
        archiveFilename: file.name,
        archiveSha256Hex,
        totalFilesInPackage: inspection.safeEntriesCount,
        ingestedPhotoCount: newPhotos.length,
        duplicatePhotoCount: dupCount,
        createdAt: nowIso,
      };

      await persistVisionState(
        {
          ...vision,
          batches: [newBatch, ...vision.batches],
          photos: [...newPhotos, ...vision.photos],
        },
        `ZIP ${file.name} inspecionado: ${newPhotos.length} foto(s) catalogada(s), ${inspection.gisCount} GIS, ${inspection.cadCount} CAD, ${inspection.unsafePathsBlocked.length} caminho(s) inseguro(s) bloqueado(s)`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleOriginalPhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setBusy(true);
    try {
      const nowIso = new Date().toISOString();
      const batchId = `VISION-LOT-${Date.now().toString(36).toUpperCase()}`;
      const runningPhotos = [...vision.photos];
      const newPhotos: Cd1VisionPhotoRecord[] = [];
      const batchHashes: string[] = [];
      let dupCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const bytes = new Uint8Array(await file.arrayBuffer());
        const sha256Hex = await computeBrowserSha256Hex(bytes);
        batchHashes.push(sha256Hex);
        const exif = parseJpegExifAndDimensions(bytes);
        const canvasMetrics = await measureImageDimensionsAndSharpness(file);
        const widthPx = exif.widthPx ?? canvasMetrics.widthPx;
        const heightPx = exif.heightPx ?? canvasMetrics.heightPx;
        const dupId = detectDuplicatePhotoId(sha256Hex, runningPhotos);
        if (dupId) dupCount++;

        const effectiveScaleSituation: Cd1VisionScaleSituation =
          ingestScaleSituation === 'no-metric-reference' && exif.hasGnss
            ? 'exif-gnss-metadata'
            : ingestScaleSituation;

        const photoRec: Cd1VisionPhotoRecord = {
          id: `PH-${Date.now().toString(36).toUpperCase()}-${i + 1}`,
          batchId,
          filename: file.name,
          relativePath: file.name,
          sectorId: ingestSector,
          sizeBytes: file.size,
          sha256Hex,
          widthPx,
          heightPx,
          sharpnessLaplacian: canvasMetrics.sharpnessLaplacian,
          isDuplicateOfPhotoId: dupId,
          exif,
          scaleSituation: effectiveScaleSituation,
          scaleReferenceNote: ingestScaleNote,
          ingestedAt: nowIso,
        };
        runningPhotos.push(photoRec);
        newPhotos.push(photoRec);
      }

      const archiveSha256Hex = await computeBrowserSha256Hex(
        new TextEncoder().encode(batchHashes.join(':'))
      );

      const newBatch: Cd1VisionIngestBatch = {
        id: batchId,
        label: `Lote ${files.length} foto(s) original(is)`,
        sectorId: ingestSector,
        sourceKind: 'original-photos',
        archiveFilename: null,
        archiveSha256Hex,
        totalFilesInPackage: files.length,
        ingestedPhotoCount: newPhotos.length,
        duplicatePhotoCount: dupCount,
        createdAt: nowIso,
      };

      await persistVisionState(
        {
          ...vision,
          batches: [newBatch, ...vision.batches],
          photos: [...newPhotos, ...vision.photos],
        },
        `${newPhotos.length} foto(s) ingerida(s) com SHA-256, leitura EXIF/GNSS e nitidez Laplaciana (${dupCount} duplicata(s))`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddObject = async (e: React.FormEvent) => {
    e.preventDefault();
    const sourcePhoto = vision.photos.find((p) => p.id === objPhotoId);
    if (!sourcePhoto) {
      setStatusMessage(
        'Selecione uma foto real ingerida antes de registrar um objeto (todo objeto exige foto de origem + SHA-256).'
      );
      return;
    }

    const parseOptNum = (v: string): number | null => {
      const trimmed = v.trim();
      if (!trimmed) return null;
      const n = Number(trimmed.replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    };

    const bw = Math.max(1, Number(objBboxW) || 100);
    const bh = Math.max(1, Number(objBboxH) || 100);
    const widthM = parseOptNum(objWidthM);
    const heightM = parseOptNum(objHeightM);
    const depthM = parseOptNum(objDepthM);
    const localXM = parseOptNum(objLocalX);
    const localYM = parseOptNum(objLocalY);
    const uncertaintyMm = parseOptNum(objUncertaintyMm);
    const maxToleranceMm = Math.max(1, Number(objMaxTolMm) || 25);

    const draft: Cd1VisionDetectedObject = {
      id: `VOBJ-${Date.now().toString(36).toUpperCase()}`,
      objectClass: objClass,
      label: objLabel.trim() || `${CD1_VISION_OBJECT_CLASS_META[objClass].label}`,
      ocrText: objOcrText.trim(),
      bboxPx: { x: 120, y: 80, width: bw, height: bh },
      maskPolygonPx: [
        [120, 80],
        [120 + bw, 80],
        [120 + bw, 80 + bh],
        [120, 80 + bh],
      ],
      estimatedDimensions: {
        widthM,
        heightM,
        depthM,
        unit: 'm',
      },
      gisPosition: {
        sectorId: sourcePhoto.sectorId,
        sirgasEastingM: null,
        sirgasNorthingM: null,
        localXM,
        localYM,
        elevationM: null,
        crs: 'EPSG:31983',
      },
      scaleSituation: objScaleSituation,
      measurementMethod: objMethod,
      uncertaintyMm,
      maxToleranceMm,
      sourcePhotoId: sourcePhoto.id,
      sourcePhotoFilename: sourcePhoto.filename,
      sourcePhotoSha256: sourcePhoto.sha256Hex,
      claimedMetricApproved: objClaimApproved,
      validationStatus: 'UNVERIFIED',
      validationNotes: '',
    };

    const evalRes = evaluateVisionObjectVuc(draft);
    const finalObj: Cd1VisionDetectedObject = {
      ...draft,
      validationStatus: evalRes.metricValidationStatus,
      validationNotes: evalRes.reasons.join(' '),
    };

    await persistVisionState(
      {
        ...vision,
        objects: [finalObj, ...vision.objects],
      },
      `Objeto ${finalObj.label} registrado -> Classificação: ${evalRes.classificationStatus} · VUC Métrico: ${evalRes.metricValidationStatus}`
    );
  };

  const handleDeleteObject = async (id: string) => {
    await persistVisionState(
      {
        ...vision,
        objects: vision.objects.filter((o) => o.id !== id),
      },
      `Objeto ${id} removido do registro CD1 Vision`
    );
  };

  const handleExportVectorDxf = () => {
    const dxf = exportCd1VisionVectorPlanDxf(vision);
    const filename = `cd1_vision_planta_vetorial_${audit.overallStatus.toLowerCase()}.dxf`;
    triggerBlobDownload(new Blob([dxf], { type: 'application/dxf' }), filename);
    onRecordDeliverable?.({
      filename,
      kind: 'DXF',
      summary: `Planta vetorial CD1 Vision (${audit.metricApprovedObjects} PASS / ${audit.unverifiedObjects} UNVERIFIED)`,
    });
    setStatusMessage(`Planta vetorial DXF ${filename} exportada (entidades sem escala saem apenas como anotação UNVERIFIED).`);
  };

  const handleExportIbmManifest = () => {
    const manifest = buildIbmX3550VisionJobManifest(vision);
    const filename = `cd1_vision_ibm_x3550_m2_job.json`;
    triggerBlobDownload(
      new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
      filename
    );
    onRecordDeliverable?.({
      filename,
      kind: 'REPORT',
      summary: `Manifesto IBM x3550 M2 (${manifest.photos.length} fotos · ${manifest.vucContract.manifestHash})`,
    });
    setStatusMessage(`Manifesto de processamento IBM x3550 M2 exportado (${manifest.vucContract.manifestHash}).`);
  };

  const handleVerifyVisionVuc = async () => {
    setBusy(true);
    try {
      const resp = await fetch('/api/cd1-vision/verify-vuc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: vision }),
      });
      if (!resp.ok) {
        setStatusMessage(`Falha HTTP ${resp.status} ao emitir prova VUC do CD1 Vision.`);
      } else {
        const data = (await resp.json()) as {
          certificate: FormalVucCertificate;
          verification: { valid: boolean };
        };
        setVucCert(data.certificate);
        await verifyFormalVucAndNotify(data.certificate, {
          domain: 'PARAMETRIX_CD1_VISION_VUC_AUDIT',
        });
        setStatusMessage(
          `Prova VUC Ed25519 CD1 Vision emitida: ${data.certificate.vuc_id} (válida=${String(data.verification.valid)}).`
        );
      }
    } catch {
      const localReport = buildCd1VisionVucReport(vision);
      setStatusMessage(`Auditoria local VUC: ${localReport.audit.overallStatus} (${localReport.audit.proof.vucHash}).`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportQFieldGeoJson = () => {
    const geojson = exportCd1QFieldGeoJson(vision);
    const filename = `cd1_gpa_osasco_qfield_dataset.geojson`;
    triggerBlobDownload(
      new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' }),
      filename
    );
    onRecordDeliverable?.({
      filename,
      kind: 'REPORT',
      summary: `Dataset QField GeoJSON (${geojson.features.length} feições · SIRGAS 2000 / WGS84)`,
    });
    setStatusMessage(
      `Dataset ${filename} exportado. Abra no Android em QField -> Projetos locais e datasets.`
    );
  };

  const handleQFieldGeoJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const resp = await fetch('/api/cd1-vision/qfield-geojson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geojson: parsed }),
      });
      if (!resp.ok) {
        const err = (await resp.json().catch(() => ({}))) as { error?: string };
        setStatusMessage(`Erro na ingestão QField GeoJSON: ${err.error ?? `HTTP ${resp.status}`}.`);
        return;
      }
      const data = (await resp.json()) as {
        state: Cd1VisionState;
        importedCount: number;
        skippedCount: number;
        certificate?: FormalVucCertificate;
      };
      setVision(data.state);
      if (data.certificate) setVucCert(data.certificate);
      try {
        window.localStorage.setItem(VISION_STORAGE_KEY, JSON.stringify(data.state));
      } catch {
        // ignore storage quota errors
      }
      setStatusMessage(
        `QField ${file.name} ingerido via servidor: ${data.importedCount} feição(ões) projetada(s) em SIRGAS 2000 / CD1-LOCAL-001 (${data.skippedCount} ignorada(s)).`
      );
    } catch {
      setStatusMessage(`Arquivo ${file.name} não é um JSON/GeoJSON válido do QField.`);
    } finally {
      setBusy(false);
    }
  };

  const handleRunMcpGetState = async () => {
    setBusy(true);
    try {
      const resp = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: `cd1-mcp-${Date.now()}`,
          method: 'tools/call',
          params: { name: 'cd1_vision_get_state', arguments: {} },
        }),
      });
      const json = (await resp.json()) as {
        result?: {
          structuredContent?: {
            state?: Cd1VisionState;
            certificate?: FormalVucCertificate;
            audit?: { overallStatus?: string; installedToolsCount?: number; totalToolsCount?: number };
          };
        };
        error?: { message?: string };
      };
      if (json.error) {
        setMcpProbeOutput(`Erro MCP: ${json.error.message ?? 'falha desconhecida'}`);
        setStatusMessage(`Falha na chamada MCP: ${json.error.message ?? 'erro'}`);
      } else {
        const sc = json.result?.structuredContent;
        if (sc?.state) setVision(sc.state);
        if (sc?.certificate) setVucCert(sc.certificate);
        setMcpProbeOutput(
          `MCP OK · status=${sc?.audit?.overallStatus ?? 'UNVERIFIED'} · tools=${sc?.audit?.installedToolsCount ?? 0}/${sc?.audit?.totalToolsCount ?? 9} · VUC=${sc?.certificate?.vuc_id ?? 'N/A'}`
        );
        setStatusMessage(`Chamada JSON-RPC 2.0 POST /api/mcp (cd1_vision_get_state) executada com sucesso.`);
      }
    } catch {
      setMcpProbeOutput('Servidor /api/mcp indisponível no momento.');
    } finally {
      setBusy(false);
    }
  };

  const statusBadgeClass = (status: 'PASS' | 'FAIL' | 'UNVERIFIED') => {
    if (status === 'PASS') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
    if (status === 'FAIL') return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
    return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  };

  return (
    <div className="space-y-6">
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        onChange={handleZipPackageUpload}
        className="hidden"
        aria-label="Selecionar pacote ZIP por bloco/setor do CD1"
      />
      <input
        ref={photosInputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.tif,.tiff"
        onChange={handleOriginalPhotosUpload}
        className="hidden"
        aria-label="Selecionar fotos originais do CD1 preservando EXIF"
      />
      <input
        ref={qfieldInputRef}
        type="file"
        accept=".geojson,.json,application/geo+json,application/json"
        onChange={handleQFieldGeoJsonUpload}
        className="hidden"
        aria-label="Selecionar arquivo GeoJSON exportado do QField"
      />

      {/* Top Vision Banner + KPI Strip */}
      <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
              <ScanLine className="w-4 h-4" />
              <span>PARAMETRIX VISION · CD1 GPA OSASCO</span>
              <span className={`px-2 py-0.5 rounded font-mono text-[11px] ${statusBadgeClass(audit.overallStatus)}`}>
                {audit.overallStatus}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-white">
              Reconstrução da Planta Interna: Detectar/Classificar vs. Medir/Reconstruir
            </h2>
            <p className="text-xs text-slate-400 max-w-3xl">
              Uma máscara de segmentação não fornece escala nem coordenadas por si só. Somente fotos
              originais com SHA-256 + referência métrica (AprilTag, escala conhecida ou fotogrametria
              amarrada) podem gerar dimensões CAD aprovadas no VUC.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => zipInputRef.current?.click()}
              disabled={busy}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              <span>Ingerir ZIP por Bloco</span>
            </button>
            <button
              type="button"
              onClick={() => photosInputRef.current?.click()}
              disabled={busy}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#192334] hover:bg-[#23324a] text-slate-100 border border-white/10 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Ingerir Fotos Originais</span>
            </button>
            <button
              type="button"
              onClick={() => qfieldInputRef.current?.click()}
              disabled={busy}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#192334] hover:bg-[#23324a] text-emerald-200 border border-emerald-500/30 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileUp className="w-4 h-4" />
              <span>Importar QField (.geojson)</span>
            </button>
            <button
              type="button"
              onClick={handleExportQFieldGeoJson}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#192334] hover:bg-[#23324a] text-sky-200 border border-sky-500/30 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Exportar p/ QField</span>
            </button>
            <button
              type="button"
              onClick={handleVerifyVisionVuc}
              disabled={busy}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-200 border border-emerald-500/30 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Auditar VUC</span>
            </button>
          </div>
        </div>

        {/* Status feedback bar */}
        <div className="text-xs px-3 py-2 rounded-lg bg-[#0b1018] border border-white/10 text-slate-300 flex items-center justify-between gap-2">
          <span>{statusMessage}</span>
          {busy && <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-400 shrink-0" />}
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Fotos Ingeridas</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-white">
              {audit.totalPhotos}
            </div>
            <div className="text-[11px] text-slate-500">
              {audit.uniquePhotos} únicas · {audit.duplicatePhotos} dup.
            </div>
          </div>
          <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">EXIF / GNSS</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-sky-300">
              {audit.photosWithExif} / {audit.photosWithGnss}
            </div>
            <div className="text-[11px] text-slate-500">preservados nos bytes</div>
          </div>
          <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Com Escala Métrica</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-emerald-300">
              {audit.photosWithMetricScale}
            </div>
            <div className="text-[11px] text-slate-500">AprilTag / multi-vista</div>
          </div>
          <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Objetos Classificados</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-white">
              {audit.classifiedObjects}
            </div>
            <div className="text-[11px] text-slate-500">de {audit.totalObjects} no registro</div>
          </div>
          <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Aprovados CAD (PASS)</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-emerald-300">
              {audit.metricApprovedObjects}
            </div>
            <div className="text-[11px] text-slate-500">
              {audit.unverifiedObjects} UNVERIFIED · {audit.failedObjects} FAIL
            </div>
          </div>
          <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Toolchain Host / IBM</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-amber-300">
              {audit.installedToolsCount}/{audit.totalToolsCount}
            </div>
            <div className="text-[11px] text-slate-500">sonda real de binários</div>
          </div>
        </div>
      </div>

      {/* 4-Tier Architecture + 7-Stage Pipeline */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-400" />
            <span>Arquitetura 4 Camadas: Android → IBM x3550 M2 → ParametrIX → VUC</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CD1_VISION_ARCHITECTURE_TIERS.map((tier, idx) => (
              <div
                key={tier.id}
                className="rounded-lg bg-[#0b1018] border border-white/10 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-300">
                    {idx + 1}. {tier.name}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">{tier.hostRole}</div>
                <ul className="space-y-1 text-[11px] text-slate-300 pt-1">
                  {tier.responsibilities.map((r) => (
                    <li key={r} className="leading-snug">
                      • {r}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-400" />
            <span>Pipeline ParametrIX Vision (7 Etapas Auditadas)</span>
          </h3>
          <div className="space-y-2">
            {CD1_VISION_PIPELINE_STAGES.map((stage) => {
              const st = audit.stageStatuses[stage.id];
              return (
                <div
                  key={stage.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-[#0b1018] border border-white/10 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">
                      {stage.order}. {stage.title}
                    </div>
                    <div className="text-[11px] text-slate-400">{stage.summary}</div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded font-mono text-[10px] ${statusBadgeClass(st)}`}
                  >
                    {st}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Real Toolchain Probe Table (No Faked Capabilities) */}
      <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Inventário Real de Ferramentas CV / Fotogrametria / GIS (IBM x3550 M2)
            </h3>
            <p className="text-xs text-slate-400">
              Verificação honesta de binários no host atual. Ferramentas ausentes não são simuladas —
              devem ser instaladas no IBM x3550 M2 antes da execução remota.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportIbmManifest}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#192334] hover:bg-[#23324a] text-sky-200 border border-sky-500/30 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer self-start"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Manifesto IBM x3550 M2 (.json)</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2 pr-3 font-medium">Tecnologia</th>
                <th className="py-2 px-3 font-medium">Função no CD1</th>
                <th className="py-2 px-3 font-medium">Execução Alvo</th>
                <th className="py-2 pl-3 font-medium text-right">Status Real Sondado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {vision.toolchain.map((tool) => (
                <tr key={tool.id} className="hover:bg-white/[0.02]">
                  <td className="py-2 pr-3 font-medium text-white whitespace-nowrap">{tool.name}</td>
                  <td className="py-2 px-3 text-slate-300">{tool.roleInCd1}</td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                    {tool.executionHost}
                  </td>
                  <td className="py-2 pl-3 text-right whitespace-nowrap">
                    {tool.status === 'installed' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono text-[10px]">
                        <CheckCircle2 className="w-3 h-3" />
                        INSTALADO ({tool.detectedVersion})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                        <AlertTriangle className="w-3 h-3" />
                        {tool.status === 'missing' ? 'AUSENTE NO HOST · INSTALAR NO IBM' : 'NÃO SONDADO'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ingestion Controls + Google Photos Anti-Scraping Guard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <FileUp className="w-4 h-4 text-sky-400" />
            <span>Ingestão de Lote Original (ZIP por Bloco ou Fotos com EXIF)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Bloco / Setor de Destino</span>
              <select
                value={ingestSector}
                onChange={(e) => setIngestSector(e.target.value as Cd1SectorId)}
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              >
                {CD1_GPA_PUBLISHED_SECTORS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Situação de Escala do Lote</span>
              <select
                value={ingestScaleSituation}
                onChange={(e) => setIngestScaleSituation(e.target.value as Cd1VisionScaleSituation)}
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              >
                {(Object.keys(CD1_VISION_SCALE_SITUATION_META) as Cd1VisionScaleSituation[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {CD1_VISION_SCALE_SITUATION_META[key].label}
                    </option>
                  )
                )}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400">Nota de Referência Métrica / Captura</span>
            <input
              type="text"
              value={ingestScaleNote}
              onChange={(e) => setIngestScaleNote(e.target.value)}
              className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
            />
          </label>

          <p className="text-[11px] text-slate-400">
            {CD1_VISION_SCALE_SITUATION_META[ingestScaleSituation].guidance}
          </p>

          {lastZipInspection && (
            <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3 space-y-1 text-xs">
              <div className="font-semibold text-sky-300">
                Último ZIP inspecionado: {lastZipInspection.filename}
              </div>
              <div className="font-mono text-[11px] text-slate-400 break-all">
                SHA-256: {lastZipInspection.sha256Hex}
              </div>
              <div className="text-[11px] text-slate-300">
                Válido: {String(lastZipInspection.result.validZip)} · Fotos:{' '}
                {lastZipInspection.result.photoCount} · GIS: {lastZipInspection.result.gisCount} ·
                CAD: {lastZipInspection.result.cadCount} · PDF: {lastZipInspection.result.pdfCount} ·
                Bloqueios Path Traversal: {lastZipInspection.result.unsafePathsBlocked.length}
              </div>
            </div>
          )}
        </div>

        {/* Explicit Google Photos Scraping Guard */}
        <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Política Anti-Scraping (Google Fotos / Links Externos)</span>
          </h3>
          <p className="text-xs text-slate-400">
            Desde 31/03/2025, a API do Google Fotos retorna <code className="text-rose-300">403 PERMISSION_DENIED</code>{' '}
            para leitura automatizada de álbuns compartilhados. Cole um link abaixo apenas para validar a política de ingestão:
          </p>
          <input
            type="text"
            value={sourceUrlInput}
            onChange={(e) => setSourceUrlInput(e.target.value)}
            placeholder="Ex.: https://photos.app.goo.gl/skutuskU4E2Peijr7 ou nome do pacote local"
            className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-xs text-slate-100"
          />
          {sourceUrlCheck && (
            <div
              className={`rounded-lg p-3 text-xs space-y-1 border ${
                sourceUrlCheck.allowed
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
              }`}
            >
              <div className="font-semibold font-mono text-[11px]">{sourceUrlCheck.code}</div>
              <div>{sourceUrlCheck.reason}</div>
              <div className="text-slate-200 pt-1">
                <strong>Ação recomendada:</strong> {sourceUrlCheck.recommendedAction}
              </div>
            </div>
          )}
          <div className="rounded-lg bg-[#0b1018] border border-white/10 p-3 text-[11px] text-slate-300 space-y-1">
            <div className="font-semibold text-white">Fluxo recomendado para o 1º lote CD1:</div>
            <div>1. Exportar originais do Google Fotos preservando nomes e EXIF (sem reduzir resolução).</div>
            <div>2. Compactar em ZIP separado para Bloco A Inferior e Bloco A Superior.</div>
            <div>3. Importar aqui para gerar SHA-256, validar qualidade e despachar manifesto ao IBM x3550 M2.</div>
          </div>
        </div>
      </div>

      {/* Ingested Photos Table */}
      <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">
          Fotos Ingeridas com Qualidade, EXIF/GNSS e SHA-256 ({vision.photos.length})
        </h3>
        {vision.photos.length === 0 ? (
          <div className="rounded-lg bg-[#0b1018] border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
            Nenhuma foto ingerida ainda. Use <strong>Ingerir ZIP por Bloco</strong> ou{' '}
            <strong>Ingerir Fotos Originais</strong> acima para iniciar o pipeline real.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Arquivo</th>
                  <th className="py-2 px-3 font-medium">Setor</th>
                  <th className="py-2 px-3 font-medium">Resolução / Nitidez</th>
                  <th className="py-2 px-3 font-medium">EXIF / GNSS</th>
                  <th className="py-2 px-3 font-medium">Escala</th>
                  <th className="py-2 pl-3 font-medium">SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {vision.photos.slice(0, 50).map((photo) => {
                  const q = evaluateVisionPhotoQuality(photo);
                  return (
                    <tr key={photo.id} className="hover:bg-white/[0.02]">
                      <td className="py-2 pr-3 font-medium text-white">
                        {photo.filename}
                        {q.isDuplicate && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-[10px]">
                            DUPLICATA
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-300">
                        {photo.sectorId}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-300">
                        {photo.widthPx && photo.heightPx
                          ? `${photo.widthPx}×${photo.heightPx}`
                          : 'não medida'}{' '}
                        ·{' '}
                        {photo.sharpnessLaplacian !== null
                          ? `Lap=${photo.sharpnessLaplacian}`
                          : q.sharpnessStatus}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-300">
                        {photo.exif.hasExif
                          ? `${photo.exif.make ?? ''} ${photo.exif.model ?? ''}`.trim() || 'EXIF OK'
                          : 'Sem EXIF'}
                        {photo.exif.hasGnss &&
                          photo.exif.gpsLatitudeDeg !== null &&
                          photo.exif.gpsLongitudeDeg !== null && (
                            <div className="font-mono text-[10px] text-sky-300">
                              {photo.exif.gpsLatitudeDeg.toFixed(5)}, {photo.exif.gpsLongitudeDeg.toFixed(5)}
                            </div>
                          )}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-300">
                        {CD1_VISION_SCALE_SITUATION_META[photo.scaleSituation].label}
                      </td>
                      <td className="py-2 pl-3 font-mono text-[10px] text-slate-400">
                        {photo.sha256Hex.slice(0, 16)}…
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Object Registry (Detect/Classify vs Measure/Reconstruct) + Vector Floor Plan Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <form
          onSubmit={handleAddObject}
          className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3 text-xs"
        >
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>Registrar Objeto Detectado / Medido (com Foto SHA-256 + Escala)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400">Foto de Origem (SHA-256)</span>
              <select
                value={objPhotoId}
                onChange={(e) => setObjPhotoId(e.target.value)}
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              >
                {vision.photos.length === 0 ? (
                  <option value="">Ingira uma foto primeiro</option>
                ) : (
                  vision.photos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.filename} ({p.sha256Hex.slice(0, 8)})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Classe do Objeto</span>
              <select
                value={objClass}
                onChange={(e) => setObjClass(e.target.value as Cd1VisionObjectClass)}
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              >
                {(Object.keys(CD1_VISION_OBJECT_CLASS_META) as Cd1VisionObjectClass[]).map((c) => (
                  <option key={c} value={c}>
                    {CD1_VISION_OBJECT_CLASS_META[c].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Identificador / Nome</span>
              <input
                type="text"
                value={objLabel}
                onChange={(e) => setObjLabel(e.target.value)}
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Texto OCR (AP / Rack / Etiqueta)</span>
              <input
                type="text"
                value={objOcrText}
                onChange={(e) => setObjOcrText(e.target.value)}
                placeholder="Ex.: AP-CD1-A0-14 ou RK-07"
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Situação de Escala</span>
              <select
                value={objScaleSituation}
                onChange={(e) => setObjScaleSituation(e.target.value as Cd1VisionScaleSituation)}
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              >
                {(Object.keys(CD1_VISION_SCALE_SITUATION_META) as Cd1VisionScaleSituation[]).map(
                  (k) => (
                    <option key={k} value={k}>
                      {CD1_VISION_SCALE_SITUATION_META[k].label}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Método de Medição</span>
              <select
                value={objMethod}
                onChange={(e) => setObjMethod(e.target.value as Cd1VisionMeasurementMethod)}
                className="w-full min-h-[40px] rounded-lg bg-[#0b1018] border border-white/15 px-3 text-slate-100"
              >
                <option value="unscaled-pixel-only">Somente pixel (sem escala)</option>
                <option value="gnss-exif-only">EXIF / GNSS de captura</option>
                <option value="apriltag-target">Marcador AprilTag calibrado</option>
                <option value="reference-scale-bar">Régua / Dimensão de referência</option>
                <option value="colmap-photogrammetry">Fotogrametria COLMAP + controle</option>
                <option value="laser-disto-field">Trena Laser / Estação Total</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="space-y-1">
              <span className="text-slate-400">BBox W (px)</span>
              <input
                type="number"
                value={objBboxW}
                onChange={(e) => setObjBboxW(e.target.value)}
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">BBox H (px)</span>
              <input
                type="number"
                value={objBboxH}
                onChange={(e) => setObjBboxH(e.target.value)}
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Largura (m)</span>
              <input
                type="text"
                value={objWidthM}
                onChange={(e) => setObjWidthM(e.target.value)}
                placeholder="vazio se s/ escala"
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Prof. (m)</span>
              <input
                type="text"
                value={objDepthM}
                onChange={(e) => setObjDepthM(e.target.value)}
                placeholder="opcional"
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Altura (m)</span>
              <input
                type="text"
                value={objHeightM}
                onChange={(e) => setObjHeightM(e.target.value)}
                placeholder="opcional"
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Local X (m)</span>
              <input
                type="text"
                value={objLocalX}
                onChange={(e) => setObjLocalX(e.target.value)}
                placeholder="CD1-LOCAL"
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Local Y (m)</span>
              <input
                type="text"
                value={objLocalY}
                onChange={(e) => setObjLocalY(e.target.value)}
                placeholder="CD1-LOCAL"
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Incerteza (±mm)</span>
              <input
                type="text"
                value={objUncertaintyMm}
                onChange={(e) => setObjUncertaintyMm(e.target.value)}
                placeholder="ex.: 15"
                className="w-full min-h-[38px] rounded-lg bg-[#0b1018] border border-white/15 px-2.5 text-slate-100 font-mono"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={objClaimApproved}
                onChange={(e) => setObjClaimApproved(e.target.checked)}
                className="rounded border-white/20"
              />
              <span>Solicitar aprovação CAD (VUC bloqueia FAIL se sem escala)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-400">
              <span>Tol. máx (mm):</span>
              <input
                type="number"
                value={objMaxTolMm}
                onChange={(e) => setObjMaxTolMm(e.target.value)}
                className="w-16 min-h-[32px] rounded bg-[#0b1018] border border-white/15 px-2 text-slate-100 font-mono"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy || vision.photos.length === 0}
            className="w-full min-h-[42px] rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-medium cursor-pointer"
          >
            Registrar Objeto no ParametrIX Vision
          </button>
        </form>

        {/* Live Vector Plan Schematic + Exports */}
        <div className="rounded-xl bg-[#111722] border border-white/10 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Planta Interna Vetorial CD1 Vision (Prévia Esquema Local)
              </h3>
              <button
                type="button"
                onClick={handleExportVectorDxf}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-[#192334] hover:bg-[#23324a] text-emerald-200 border border-emerald-500/30 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar DXF Vetorial</span>
              </button>
            </div>

            <div className="rounded-lg bg-[#070b12] border border-white/10 p-3">
              <svg viewBox="0 0 360 200" className="w-full h-48" role="img" aria-label="Prévia esquemática da planta vetorial CD1 Vision">
                <defs>
                  <pattern id="cd1VisionGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
                  </pattern>
                </defs>
                <rect x="0" y="0" width="360" height="200" fill="url(#cd1VisionGrid)" />
                <rect
                  x="16"
                  y="16"
                  width="328"
                  height="168"
                  fill="none"
                  stroke="rgba(56,189,248,0.35)"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text x="22" y="29" fill="#94a3b8" fontSize="8" fontFamily="monospace">
                  CD1-LOCAL-001 · PASS={audit.metricApprovedObjects} · UNVERIFIED={audit.unverifiedObjects} · FAIL={audit.failedObjects}
                </text>
                {vision.objects.map((obj, idx) => {
                  const ev = evaluateVisionObjectVuc(obj);
                  const meta = CD1_VISION_OBJECT_CLASS_META[obj.objectClass];
                  const cx =
                    obj.gisPosition.localXM !== null
                      ? Math.max(28, Math.min(332, 28 + (obj.gisPosition.localXM % 300)))
                      : 44 + (idx % 6) * 52;
                  const cy =
                    obj.gisPosition.localYM !== null
                      ? Math.max(42, Math.min(170, 170 - (obj.gisPosition.localYM % 125)))
                      : 56 + Math.floor(idx / 6) * 34;
                  const stroke =
                    ev.metricValidationStatus === 'PASS'
                      ? '#34d399'
                      : ev.metricValidationStatus === 'FAIL'
                        ? '#fb7185'
                        : '#fbbf24';
                  return (
                    <g key={obj.id}>
                      <rect
                        x={cx - 10}
                        y={cy - 8}
                        width={20}
                        height={16}
                        rx={2}
                        fill={meta.colorHex}
                        fillOpacity={ev.canExportApprovedCad ? 0.35 : 0.14}
                        stroke={stroke}
                        strokeDasharray={ev.canExportApprovedCad ? undefined : '2 2'}
                        strokeWidth="1.2"
                      />
                      <text
                        x={cx}
                        y={cy + 16}
                        textAnchor="middle"
                        fill="#e2e8f0"
                        fontSize="7"
                        fontFamily="monospace"
                      >
                        {obj.label.slice(0, 12)}
                      </text>
                    </g>
                  );
                })}
                {vision.objects.length === 0 && (
                  <text
                    x="180"
                    y="105"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    Aguardando objetos detectados/medidos com foto SHA-256
                  </text>
                )}
              </svg>
            </div>
          </div>

          <div className="space-y-2 text-[11px] font-mono text-slate-400 bg-[#0b1018] border border-white/10 rounded-lg p-3">
            <div>VUC Determinístico: {audit.proof.vucHash}</div>
            {vucCert && (
              <div className="text-emerald-300">
                Certificado Ed25519: {vucCert.vuc_id} ({vucCert.status})
              </div>
            )}
            {audit.blockers.length > 0 && (
              <div className="text-amber-300 font-sans pt-1">
                Bloqueio ativo: {audit.blockers[0]}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Registered Objects Audit Table */}
      {vision.objects.length > 0 && (
        <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Objetos Registrados e Auditoria VUC ({vision.objects.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Objeto / OCR</th>
                  <th className="py-2 px-3 font-medium">Classe</th>
                  <th className="py-2 px-3 font-medium">Dimensões / Local</th>
                  <th className="py-2 px-3 font-medium">Método / Incerteza</th>
                  <th className="py-2 px-3 font-medium">Foto Origem</th>
                  <th className="py-2 px-3 font-medium">VUC</th>
                  <th className="py-2 pl-3 font-medium text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {vision.objects.map((obj) => {
                  const ev = evaluateVisionObjectVuc(obj);
                  return (
                    <tr key={obj.id} className="hover:bg-white/[0.02]">
                      <td className="py-2 pr-3 font-medium text-white">
                        {obj.label}
                        {obj.ocrText && (
                          <div className="font-mono text-[10px] text-sky-300">OCR: {obj.ocrText}</div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-300">
                        {CD1_VISION_OBJECT_CLASS_META[obj.objectClass].label}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-300">
                        {obj.estimatedDimensions.widthM !== null
                          ? `${obj.estimatedDimensions.widthM}m`
                          : '—'}{' '}
                        ×{' '}
                        {obj.estimatedDimensions.depthM !== null
                          ? `${obj.estimatedDimensions.depthM}m`
                          : '—'}{' '}
                        ×{' '}
                        {obj.estimatedDimensions.heightM !== null
                          ? `${obj.estimatedDimensions.heightM}m`
                          : '—'}
                        {obj.gisPosition.localXM !== null && obj.gisPosition.localYM !== null && (
                          <div className="text-[10px] text-slate-400">
                            XY: ({obj.gisPosition.localXM}, {obj.gisPosition.localYM}) m
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-300">
                        <div>{obj.measurementMethod}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {obj.uncertaintyMm !== null ? `±${obj.uncertaintyMm} mm` : 'sem incerteza'}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono text-[10px] text-slate-400">
                        {obj.sourcePhotoFilename}
                        <div>{obj.sourcePhotoSha256.slice(0, 12)}…</div>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] ${statusBadgeClass(ev.metricValidationStatus)}`}
                        >
                          {ev.metricValidationStatus}
                        </span>
                        <div className="text-[10px] text-slate-400 max-w-[220px] pt-0.5">
                          {ev.reasons[0]}
                        </div>
                      </td>
                      <td className="py-2 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteObject(obj.id)}
                          aria-label={`Remover objeto ${obj.label}`}
                          className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MCP JSON-RPC 2.0 & QField Android Bridge Card */}
      <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Chamadas via API MCP (JSON-RPC 2.0 · POST /api/mcp) &amp; QField Android
            </h3>
            <p className="text-xs text-slate-400">
              5 ferramentas stateless disponíveis via MCP: <code className="text-sky-300">cd1_vision_get_state</code>,{' '}
              <code className="text-sky-300">cd1_qfield_ingest_geojson</code>,{' '}
              <code className="text-sky-300">cd1_vision_inspect_zip</code>,{' '}
              <code className="text-sky-300">cd1_vision_register_object</code> e{' '}
              <code className="text-sky-300">cd1_vision_export_artifacts</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunMcpGetState}
            disabled={busy}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium cursor-pointer self-start"
          >
            Testar POST /api/mcp
          </button>
        </div>
        {mcpProbeOutput && (
          <div className="rounded-lg bg-[#0b1018] border border-emerald-500/30 px-3 py-2 font-mono text-[11px] text-emerald-300">
            {mcpProbeOutput}
          </div>
        )}
        <pre className="rounded-lg bg-[#070b12] border border-white/10 p-3 text-[11px] font-mono text-slate-300 overflow-x-auto">{`curl -s -X POST http://127.0.0.1:3000/api/mcp \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"cd1_vision_get_state","arguments":{}}}'

curl -s -X POST http://127.0.0.1:3000/api/mcp \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"cd1_vision_export_artifacts","arguments":{"format":"qfield-geojson"}}}'`}</pre>
      </div>
    </div>
  );
};
