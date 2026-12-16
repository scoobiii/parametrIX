/**
 * GOS3
 * file: Cd1GpaHvacPanel.tsx
 * responsibility: Interactive CAD/HVAC field survey, SIRGAS 2000/UTM 23S geo-implantation, 7-source ingestion checklist, and VUC-governed DXF/IFC deliverables console for CD1 GPA Osasco
 * owner: turbix-platform / parametrIX-integration
 * version: 0.1.0
 * date: 2026-12-16
 * directory: src/components
 * status: active
 * tests: component, contract, vuc
 * gates: gos3-header, typecheck, a11y, vuc
 * consumers: App.tsx, OnboardingHelpView.tsx
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Download,
  FileText,
  FileUp,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wind,
} from 'lucide-react';
import { triggerBlobDownload } from '../kernel/cadFormats';
import {
  CD1_FIELD_PROTOCOL_SPECS,
  CD1_GPA_PUBLISHED_SECTORS,
  CD1_GPA_SITE_IDENTITY,
  CD1_HVAC_ARCHITECTURES,
  CD1_HVAC_FRONTS,
  CD1_INITIAL_INGESTION_SLOTS,
  buildCd1ProvisionalViewportModel,
  buildCd1VucEvidenceReport,
  classifyCd1IngestedFile,
  createInitialCd1GpaSurveyState,
  evaluateCd1SurveyVuc,
  evaluateHvacItemVuc,
  exportCd1ProvisionalDxf,
  exportCd1ProvisionalIfc,
  parseHvacInventoryCsv,
  parseTopographicCsvPoints,
  sirgas2000UtmToCd1Local,
  updateGeoNodeVerification,
  validatePublishedAreaSum,
  validateVerticalDatumElevation,
  wgs84ToSirgas2000Utm23S,
  type Cd1EvidenceOrigin,
  type Cd1GeoNodeId,
  type Cd1GeoTreeNode,
  type Cd1GpaSurveyState,
  type Cd1HvacArchitecture,
  type Cd1HvacFrontId,
  type Cd1HvacSurveyItem,
  type Cd1IngestionSlotId,
  type Cd1SectorId,
  type Cd1SurveyControlPoint,
  type Cd1VerticalDatumCode,
  type Cd1VerticalDatumSource,
} from '../kernel/cd1GpaHvacSurvey';
import { parseUploadedCadOrImageFile } from '../kernel/workspacePresets';
import { verifyFormalVucAndNotify } from '../kernel/vucToastNotifier';
import { Cd1VisionSubPanel } from './Cd1VisionSubPanel';
import type {
  FormalVucCertificate,
  ImportedCadModel,
  SessionDeliverable,
} from '../types/cad';

type SubViewId = 'geo' | 'vision' | 'ingestion' | 'fronts' | 'protocol' | 'deliverables';

const LOCAL_STORAGE_KEY = 'parametrix.cd1_gpa_hvac_survey.v1';

interface Cd1GpaHvacPanelProps {
  onLoadModelIntoViewport: (model: ImportedCadModel) => void;
  onRecordDeliverable?: (d: {
    filename: string;
    kind: SessionDeliverable['kind'];
    summary: string;
  }) => void;
}

function formatAreaBr(areaM2: number): string {
  return areaM2.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function loadCachedSurveyState(): Cd1GpaSurveyState {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Cd1GpaSurveyState>;
      if (parsed && parsed.projectId === 'CD1-GPA-OSASCO' && Array.isArray(parsed.geoTree)) {
        return parsed as Cd1GpaSurveyState;
      }
    }
  } catch {
    // Fallback to initial deterministic state
  }
  return createInitialCd1GpaSurveyState();
}

export const Cd1GpaHvacPanel: React.FC<Cd1GpaHvacPanelProps> = ({
  onLoadModelIntoViewport,
  onRecordDeliverable,
}) => {
  const [survey, setSurvey] = useState<Cd1GpaSurveyState>(() => loadCachedSurveyState());
  const [subView, setSubView] = useState<SubViewId>('geo');
  const [syncMessage, setSyncMessage] = useState<string>(
    'Referência documental inicial carregada (UNVERIFIED). Aguardando ingestão real.'
  );
  const [syncBusy, setSyncBusy] = useState(false);
  const [vucCert, setVucCert] = useState<FormalVucCertificate | null>(null);

  // Control point form state
  const [cpLabel, setCpLabel] = useState('M-01 Pilar A1');
  const [cpSector, setCpSector] = useState<Cd1SectorId>('BUILDING_A_LEVEL_00');
  const [cpLat, setCpLat] = useState(String(CD1_GPA_SITE_IDENTITY.provisionalReferenceLatDeg));
  const [cpLon, setCpLon] = useState(String(CD1_GPA_SITE_IDENTITY.provisionalReferenceLonDeg));
  const [cpElev, setCpElev] = useState('742.500');
  const [cpVertSource, setCpVertSource] = useState<Cd1VerticalDatumSource>('google-earth');
  const [cpVertDatum, setCpVertDatum] = useState<Cd1VerticalDatumCode>('UNVALIDATED');
  const [cpInstrument, setCpInstrument] = useState('');
  const [cpMethod, setCpMethod] = useState('');
  const [cpAccuracy, setCpAccuracy] = useState('');

  // Geo node verification form
  const [selectedGeoNode, setSelectedGeoNode] = useState<Cd1GeoNodeId>('SITE_BOUNDARY');
  const [geoSourceKind, setGeoSourceKind] =
    useState<Cd1GeoTreeNode['geometrySource']>('provisional-reference');
  const [geoSourceDetail, setGeoSourceDetail] = useState('');

  // HVAC front filter & creation form
  const [activeFrontFilter, setActiveFrontFilter] = useState<Cd1HvacFrontId | 'ALL'>('ALL');
  const [activeArchFilter, setActiveArchFilter] = useState<Cd1HvacArchitecture | 'ALL'>('ALL');
  const [newTag, setNewTag] = useState('EVAP-A0-01');
  const [newFront, setNewFront] = useState<Cd1HvacFrontId>('HVAC-01');
  const [newArch, setNewArch] = useState<Cd1HvacArchitecture>('unclassified');
  const [newSector, setNewSector] = useState<Cd1SectorId>('BUILDING_A_LEVEL_00');
  const [newBrand, setNewBrand] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newCapacity, setNewCapacity] = useState('');
  const [newAssetCode, setNewAssetCode] = useState('');
  const [newPower, setNewPower] = useState('');
  const [newOpState, setNewOpState] = useState('A verificar em campo');
  const [newX, setNewX] = useState('45');
  const [newY, setNewY] = useState('32');
  const [newZ, setNewZ] = useState('4.2');
  const [newOrigin, setNewOrigin] = useState<Cd1EvidenceOrigin>('photo-interpretation');

  // Protocol evidence editor state
  const [selectedHvacId, setSelectedHvacId] = useState<string>('');
  const [platePhotoId, setPlatePhotoId] = useState('');
  const [plateLocation, setPlateLocation] = useState('');
  const [plateOrientation, setPlateOrientation] = useState('90');
  const [contextPhotoId, setContextPhotoId] = useState('');
  const [contextLocation, setContextLocation] = useState('');
  const [contextOrientation, setContextOrientation] = useState('180');
  const [measInstrument, setMeasInstrument] = useState('');
  const [measMethod, setMeasMethod] = useState('');
  const [measAccuracy, setMeasAccuracy] = useState('');
  const [measOrigin, setMeasOrigin] = useState<Cd1EvidenceOrigin>('field-measurement');
  const [connText, setConnText] = useState('');
  const [pipText, setPipText] = useState('');
  const [airText, setAirText] = useState('');
  const [ctlText, setCtlText] = useState('');
  const [testText, setTestText] = useState('');

  // File upload refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingUploadSlot, setPendingUploadSlot] = useState<Cd1IngestionSlotId | undefined>(
    undefined
  );

  const areaValidation = useMemo(() => validatePublishedAreaSum(), []);
  const audit = useMemo(() => evaluateCd1SurveyVuc(survey), [survey]);

  // Initial load from SQLite backend if server is reachable
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/cd1-gpa/survey', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          survey?: Cd1GpaSurveyState;
          certificate?: FormalVucCertificate;
        };
        if (active && data.survey && data.survey.projectId === 'CD1-GPA-OSASCO') {
          setSurvey(data.survey);
          window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data.survey));
          if (data.certificate) setVucCert(data.certificate);
          setSyncMessage('Estado sincronizado com SQLite local (CD1-GPA-OSASCO).');
        }
      } catch {
        // Offline mode uses localStorage cache transparently
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persistSurvey = async (next: Cd1GpaSurveyState, feedback: string) => {
    const stamped: Cd1GpaSurveyState = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    setSurvey(stamped);
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore storage quota errors
    }
    setSyncMessage(feedback);
    try {
      const resp = await fetch('/api/cd1-gpa/survey', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ survey: stamped }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { certificate?: FormalVucCertificate };
        if (data.certificate) setVucCert(data.certificate);
      }
    } catch {
      // Kept safely in localStorage when offline
    }
  };

  const handleFileUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setSyncBusy(true);

    let nextState = survey;
    const notes: string[] = [];

    for (const file of Array.from(files)) {
      const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
      let previewText = '';
      if (['csv', 'json', 'dxf', 'ifc', 'step', 'stp', 'svg', 'txt'].includes(ext)) {
        try {
          previewText = await file.text();
        } catch {
          previewText = '';
        }
      }

      const record = classifyCd1IngestedFile({
        filename: file.name,
        sizeBytes: file.size,
        explicitSlotId: pendingUploadSlot,
        contentPreview: previewText.slice(0, 512),
      });

      nextState = {
        ...nextState,
        ingestedFiles: [record, ...nextState.ingestedFiles],
      };

      // Direct CSV ingestion for topography/columns or HVAC inventory
      if (ext === 'csv' && previewText) {
        if (record.slotId === 'topography-columns') {
          const parsed = parseTopographicCsvPoints(previewText, nextState.localOrigin);
          if (parsed.points.length > 0) {
            nextState = {
              ...nextState,
              controlPoints: [...parsed.points, ...nextState.controlPoints],
            };
            notes.push(
              `${file.name}: ${parsed.points.length} ponto(s) topográfico(s) carregado(s) (${parsed.rejectedRows.length} rejeitado(s)).`
            );
          } else {
            notes.push(`${file.name}: ${parsed.rejectedRows[0] || 'nenhum ponto válido.'}`);
          }
        } else if (record.slotId === 'equipment-inventory') {
          const parsed = parseHvacInventoryCsv(previewText);
          if (parsed.items.length > 0) {
            nextState = {
              ...nextState,
              hvacItems: [...parsed.items, ...nextState.hvacItems],
            };
            notes.push(
              `${file.name}: ${parsed.items.length} item(ns) HVAC importado(s) como UNVERIFIED (aguardando campo).`
            );
          } else {
            notes.push(`${file.name}: ${parsed.rejectedRows[0] || 'nenhum item válido.'}`);
          }
        }
      } else if (record.capability === 'direct-3d-import') {
        try {
          const cadModel = await parseUploadedCadOrImageFile(file);
          onLoadModelIntoViewport(cadModel);
          notes.push(`${file.name}: geometria importada direto no Viewport 3D (${cadModel.triangleCount} triângulos).`);
        } catch (err) {
          notes.push(
            `${file.name}: arquivado na ingestão; conversão 3D retornou aviso (${err instanceof Error ? err.message : 'erro'}).`
          );
        }
      } else {
        notes.push(`${file.name}: ${record.diagnosticNote}`);
      }
    }

    await persistSurvey(nextState, notes.join(' · '));
    setPendingUploadSlot(undefined);
    e.target.value = '';
    setSyncBusy(false);
  };

  const handleAddControlPoint = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(cpLat);
    const lon = Number(cpLon);
    const elevNum = cpElev.trim() !== '' && Number.isFinite(Number(cpElev)) ? Number(cpElev) : null;

    let utm23s;
    try {
      utm23s = wgs84ToSirgas2000Utm23S(lat, lon);
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Coordenadas WGS84 inválidas.');
      return;
    }

    const vertCheck = validateVerticalDatumElevation(cpVertSource, elevNum, cpVertDatum);
    const hasInstrument =
      cpInstrument.trim().length > 0 &&
      cpMethod.trim().length > 0 &&
      cpAccuracy.trim().length > 0;

    const status = vertCheck.allowedForEngineering && hasInstrument ? 'PASS' : 'UNVERIFIED';
    const local = sirgas2000UtmToCd1Local(
      utm23s,
      survey.localOrigin,
      vertCheck.allowedForEngineering ? elevNum : null,
      cpSector === 'BUILDING_A_LEVEL_01' ? 'LEVEL_01' : 'LEVEL_00'
    );

    const point: Cd1SurveyControlPoint = {
      id: `CP-${String(survey.controlPoints.length + 1).padStart(3, '0')}`,
      label: cpLabel.trim() || `Marco ${survey.controlPoints.length + 1}`,
      sectorId: cpSector,
      wgs84: { latDeg: lat, lonDeg: lon },
      utm23s,
      local,
      verticalDatum: cpVertDatum,
      verticalSource: cpVertSource,
      instrument: cpInstrument.trim(),
      method: cpMethod.trim(),
      accuracySpec: cpAccuracy.trim(),
      evidenceOrigin: hasInstrument ? 'survey-instrument' : 'public-prospectus',
      vucStatus: status,
      vucReason: !vertCheck.allowedForEngineering
        ? vertCheck.reason
        : hasInstrument
          ? `Marco validado em campo (${cpInstrument.trim()} · ${cpAccuracy.trim()}).`
          : 'Informe instrumento, método e precisão para promover este marco para PASS.',
    };

    const nextGeoTree =
      status === 'PASS'
        ? updateGeoNodeVerification(
            survey.geoTree,
            'SURVEY_CONTROL_POINTS',
            'topographic-survey',
            `${point.id}: ${point.instrument} (${point.verticalDatum})`
          )
        : survey.geoTree;

    await persistSurvey(
      {
        ...survey,
        localOrigin:
          status === 'PASS' && survey.localOrigin.vucStatus !== 'PASS'
            ? {
                ...survey.localOrigin,
                referenceUtm: utm23s,
                physicalMonumentId: point.label,
                verticalDatum: cpVertDatum,
                elevationM: elevNum,
                vucStatus: 'PASS',
              }
            : survey.localOrigin,
        geoTree: nextGeoTree,
        controlPoints: [point, ...survey.controlPoints],
      },
      `${point.id} registrado (${point.vucStatus}): ${point.vucReason}`
    );
  };

  const handleUpdateGeoNode = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedTree = updateGeoNodeVerification(
      survey.geoTree,
      selectedGeoNode,
      geoSourceKind,
      geoSourceDetail
    );
    const updatedNode = updatedTree.find((n) => n.id === selectedGeoNode);
    await persistSurvey(
      { ...survey, geoTree: updatedTree },
      `Nó ${selectedGeoNode} atualizado para ${updatedNode?.vucStatus ?? 'UNVERIFIED'}.`
    );
  };

  const handleAddHvacItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = newTag.trim();
    if (!cleanTag) {
      setSyncMessage('Informe o identificador único (TAG) do equipamento ou elemento HVAC.');
      return;
    }

    const xNum = Number(newX);
    const yNum = Number(newY);
    const zNum = newZ.trim() !== '' && Number.isFinite(Number(newZ)) ? Number(newZ) : null;

    const item: Cd1HvacSurveyItem = {
      id: `hvac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tag: cleanTag,
      frontId: newFront,
      architecture: newArch,
      sectorId: newSector,
      cadObjectId: `CAD-${cleanTag.toUpperCase().replace(/[^A-Z0-9_-]+/g, '_')}`,
      brand: newBrand.trim() || 'A verificar em campo',
      model: newModel.trim() || 'A verificar em campo',
      capacityLabel: newCapacity.trim() || 'A medir',
      assetCode: newAssetCode.trim() || 'SEM-PATRIMONIO',
      powerSupply: newPower.trim() || 'A verificar',
      operationalState: newOpState.trim() || 'UNVERIFIED',
      positionLocal: {
        originId: 'CD1-LOCAL-001',
        xM: Number.isFinite(xNum) ? xNum : 0,
        yM: Number.isFinite(yNum) ? yNum : 0,
        zM: zNum,
        floorLabel: newSector === 'BUILDING_A_LEVEL_01' ? 'LEVEL_01' : 'LEVEL_00',
      },
      connectionsSummary: '',
      pipingSummary: '',
      airDistributionSummary: '',
      automationSummary: '',
      performanceSummary: '',
      evidenceOrigin: newOrigin,
    };

    const nextItems = [item, ...survey.hvacItems];
    setSelectedHvacId(item.id);
    await persistSurvey(
      { ...survey, hvacItems: nextItems },
      `${item.tag} adicionado em ${item.frontId} (${item.architecture}) — status UNVERIFIED até evidência de campo.`
    );
  };

  const selectedHvacItem = useMemo(
    () => survey.hvacItems.find((i) => i.id === selectedHvacId) ?? survey.hvacItems[0] ?? null,
    [survey.hvacItems, selectedHvacId]
  );

  const selectedItemEval = useMemo(
    () => (selectedHvacItem ? evaluateHvacItemVuc(selectedHvacItem) : null),
    [selectedHvacItem]
  );

  const handleSaveFieldProtocolEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHvacItem) return;
    const nowIso = new Date().toISOString();

    const updatedItems = survey.hvacItems.map((item) => {
      if (item.id !== selectedHvacItem.id) return item;
      return {
        ...item,
        evidenceOrigin: measOrigin,
        connectionsSummary: connText.trim() || item.connectionsSummary,
        pipingSummary: pipText.trim() || item.pipingSummary,
        airDistributionSummary: airText.trim() || item.airDistributionSummary,
        automationSummary: ctlText.trim() || item.automationSummary,
        performanceSummary: testText.trim() || item.performanceSummary,
        platePhoto: platePhotoId.trim()
          ? {
              photoId: platePhotoId.trim(),
              kind: 'nameplate' as const,
              capturedAt: nowIso,
              location: plateLocation.trim() || item.sectorId,
              orientationDeg: Number(plateOrientation) || 0,
              cadObjectId: item.cadObjectId,
            }
          : item.platePhoto,
        contextPhoto: contextPhotoId.trim()
          ? {
              photoId: contextPhotoId.trim(),
              kind: 'context' as const,
              capturedAt: nowIso,
              location: contextLocation.trim() || item.sectorId,
              orientationDeg: Number(contextOrientation) || 0,
              cadObjectId: item.cadObjectId,
            }
          : item.contextPhoto,
        measurement:
          measInstrument.trim() || measMethod.trim() || measAccuracy.trim()
            ? {
                instrument: measInstrument.trim(),
                method: measMethod.trim(),
                accuracySpec: measAccuracy.trim(),
                evidenceOrigin: measOrigin,
                recordedAt: nowIso,
              }
            : item.measurement,
      };
    });

    const updatedTarget = updatedItems.find((i) => i.id === selectedHvacItem.id)!;
    const evaluation = evaluateHvacItemVuc(updatedTarget);

    await persistSurvey(
      { ...survey, hvacItems: updatedItems },
      `${updatedTarget.tag}: protocolo atualizado -> ${evaluation.overallStatus} (${evaluation.pendingItems.length} pendência(s)).`
    );
  };

  const handleOpenProvisional3D = () => {
    const model = buildCd1ProvisionalViewportModel(survey);
    onLoadModelIntoViewport(model);
    setSyncMessage('Modelo 3D provisório de implantação (UNVERIFIED) carregado no Viewport 3D.');
  };

  const handleExportDxf = () => {
    const dxf = exportCd1ProvisionalDxf(survey);
    const filename = `cd1_gpa_osasco_${audit.overallStatus.toLowerCase()}.dxf`;
    triggerBlobDownload(new Blob([dxf], { type: 'application/dxf' }), filename);
    onRecordDeliverable?.({
      filename,
      kind: 'DXF',
      summary: `Planta CD1 GPA Osasco (${audit.overallStatus}) · ${audit.proof.vucHash}`,
    });
    setSyncMessage(`Arquivo ${filename} exportado com layers CD1-GEO e status ${audit.overallStatus}.`);
  };

  const handleExportIfc = () => {
    const ifc = exportCd1ProvisionalIfc(survey);
    const filename = `cd1_gpa_osasco_${audit.overallStatus.toLowerCase()}.ifc`;
    triggerBlobDownload(new Blob([ifc], { type: 'application/x-step' }), filename);
    onRecordDeliverable?.({
      filename,
      kind: 'SRC',
      summary: `IFC4 CD1 GPA Osasco (${audit.overallStatus}) · ${audit.proof.vucHash}`,
    });
    setSyncMessage(`Arquivo ${filename} exportado com Pset_VUC_Verification.`);
  };

  const handleExportVucReport = (format: 'json' | 'md') => {
    const report = buildCd1VucEvidenceReport(survey);
    const filename = `cd1_gpa_osasco_vuc_report.${format}`;
    const content = format === 'json' ? report.jsonReport : report.markdownReport;
    const mime = format === 'json' ? 'application/json' : 'text/markdown';
    triggerBlobDownload(new Blob([content], { type: mime }), filename);
    onRecordDeliverable?.({
      filename,
      kind: 'REPORT',
      summary: `Relatório VUC CD1 GPA (${report.audit.overallStatus}) · ${report.audit.proof.vucHash}`,
    });
    setSyncMessage(`Relatório ${filename} gerado (${report.audit.overallStatus}).`);
  };

  const handleVerifyServerVuc = async () => {
    setSyncBusy(true);
    try {
      const resp = await fetch('/api/cd1-gpa/verify-vuc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ survey }),
      });
      if (!resp.ok) {
        setSyncMessage(`Falha HTTP ${resp.status} na emissão da prova VUC.`);
      } else {
        const data = (await resp.json()) as {
          certificate: FormalVucCertificate;
          verification: { valid: boolean };
        };
        setVucCert(data.certificate);
        await verifyFormalVucAndNotify(data.certificate, {
          domain: 'CD1_GPA_HVAC_VUC_AUDIT',
        });
        setSyncMessage(
          `Prova VUC Ed25519 emitida: ${data.certificate.vuc_id} (assinatura válida=${String(data.verification.valid)}).`
        );
      }
    } catch {
      setSyncMessage('Servidor indisponível; prova local SHA-256/VUC mantida em cache.');
    } finally {
      setSyncBusy(false);
    }
  };

  const filteredHvacItems = useMemo(
    () =>
      survey.hvacItems.filter(
        (item) =>
          (activeFrontFilter === 'ALL' || item.frontId === activeFrontFilter) &&
          (activeArchFilter === 'ALL' || item.architecture === activeArchFilter)
      ),
    [survey.hvacItems, activeFrontFilter, activeArchFilter]
  );

  const filledSlotSet = useMemo(
    () => new Set(survey.ingestedFiles.map((f) => f.slotId)),
    [survey.ingestedFiles]
  );

  const subTabs: { id: SubViewId; label: string }[] = [
    { id: 'geo', label: 'Implantação & Geo' },
    { id: 'vision', label: 'CD1 Vision (Foto/ZIP → CAD)' },
    { id: 'ingestion', label: `Ingestão (${audit.ingestionCompletedSlots}/7)` },
    { id: 'fronts', label: `Frentes HVAC (${survey.hvacItems.length})` },
    { id: 'protocol', label: 'Protocolo Campo' },
    { id: 'deliverables', label: 'Entregáveis & VUC' },
  ];

  return (
    <section
      aria-label="CD1 GPA Osasco — Levantamento CAD e HVAC"
      className="w-full h-full overflow-y-auto bg-[#0b1018] text-slate-100"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".dxf,.dwg,.ifc,.step,.stp,.stl,.obj,.3dm,.ipt,.svg,.pdf,.csv,.json,.xlsx,.xls,.png,.jpg,.jpeg,.webp"
        onChange={handleFileUploadChange}
        className="hidden"
        aria-label="Selecionar arquivos do pacote CD1 GPA"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-6">
        {/* Top Engineering Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/10">
          <div className="space-y-2 min-w-0">
            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium text-sky-300">CD1 — GPA Osasco</span>
              <span aria-hidden="true">·</span>
              <span>SP-330, km 17,8</span>
              <span aria-hidden="true">·</span>
              <span>SIRGAS 2000 / UTM 23S (EPSG:31983)</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-300">
                Status VUC: {audit.overallStatus}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
              Levantamento Geográfico, CAD e HVAC
            </h1>
            <p className="text-sm text-slate-400 max-w-3xl">
              {survey.referenceAddress}. Cadastro: {survey.corporateRegistry}. Localização pública e
              áreas históricas permanecem como referência provisória até evidência de campo ou
              documentação técnica verificada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPendingUploadSlot(undefined);
                fileInputRef.current?.click();
              }}
              disabled={syncBusy}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#0091ff] hover:bg-[#0284c7] text-white rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FileUp className="w-4 h-4 shrink-0" />
              <span>Anexar Arquivo CD1</span>
            </button>

            <button
              type="button"
              onClick={handleOpenProvisional3D}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#141c28] hover:bg-[#1b2636] border border-white/12 text-slate-100 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Abrir 3D Provisório</span>
            </button>

            <button
              type="button"
              onClick={handleVerifyServerVuc}
              disabled={syncBusy}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#141c28] hover:bg-[#1b2636] border border-white/12 text-slate-100 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Selar Prova VUC</span>
            </button>
          </div>
        </header>

        {/* Quantitative Summary Strip (4 metrics, tabular-nums, hairline flat cells) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-[#111722] border border-white/10">
            <div className="text-xs text-slate-400">Área documental publicada</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">
              {formatAreaBr(areaValidation.sumM2)} m²
            </div>
            <div className="mt-1 text-xs text-amber-300">
              UNVERIFIED · Referência histórica
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#111722] border border-white/10">
            <div className="text-xs text-slate-400">Pacote inicial de ingestão</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">
              {audit.ingestionCompletedSlots} / {audit.ingestionTotalSlots}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {survey.ingestedFiles.length} arquivo(s) recebido(s)
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#111722] border border-white/10">
            <div className="text-xs text-slate-400">Árvore CD1-GEO e Marcos</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">
              {audit.verifiedGeoNodes} / {audit.totalGeoNodes}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {audit.verifiedControlPoints} marco(s) SIRGAS 2000 PASS
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#111722] border border-white/10">
            <div className="text-xs text-slate-400">Inventário HVAC validado</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">
              {audit.verifiedHvacItems} / {audit.totalHvacItems}
            </div>
            <div className="mt-1 text-xs font-mono tabular-nums text-slate-400 truncate">
              {vucCert?.vuc_id || audit.proof.vucHash.slice(0, 18)}
            </div>
          </div>
        </div>

        {/* Live Feedback Line */}
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-[#111722] border border-white/10 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2"
        >
          <span>{syncMessage}</span>
          <span className="font-mono tabular-nums text-slate-500">
            Critério VUC: foto/imagem aérea nunca marca PASS
          </span>
        </div>

        {/* Segmented Functional Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Seções do levantamento CD1 GPA"
          className="flex items-center gap-1 p-1 bg-[#111722] border border-white/10 rounded-xl overflow-x-auto"
        >
          {subTabs.map((t) => {
            const active = subView === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubView(t.id)}
                className={`min-h-[42px] px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1d283a] text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* SUBVIEW 1: IMPLANTAÇÃO & GEO */}
        {subView === 'geo' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Published Sector Areas Table */}
              <div className="lg:col-span-7 rounded-xl bg-[#111722] border border-white/10 p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      1. Identificação geográfica e setores publicados
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Prospecto imobiliário histórico (sistemas.cvm.gov.br) — não verificado em campo.
                    </p>
                  </div>
                  <MapPin className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400">
                        <th className="py-2.5 pr-3 font-medium">Setor</th>
                        <th className="py-2.5 px-3 font-medium text-right">Área publicada</th>
                        <th className="py-2.5 pl-3 font-medium text-right">Status VUC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {CD1_GPA_PUBLISHED_SECTORS.map((sec) => (
                        <tr key={sec.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 pr-3 text-slate-200">{sec.label}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-100">
                            {formatAreaBr(sec.publishedAreaM2)} m²
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono text-amber-300">
                            {sec.vucStatus}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t border-white/15 font-semibold text-white">
                        <td className="py-2.5 pr-3">Total (soma determinística)</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatAreaBr(areaValidation.sumM2)} m²
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono text-amber-300">
                          UNVERIFIED
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400">Global (WGS84)</div>
                    <div className="mt-0.5 font-mono tabular-nums text-slate-100">
                      {survey.provisionalWgs84.latDeg.toFixed(4)},{' '}
                      {survey.provisionalWgs84.lonDeg.toFixed(4)}
                    </div>
                    <div className="text-slate-500">Integração de mapas</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Engenharia (EPSG:31983)</div>
                    <div className="mt-0.5 font-mono tabular-nums text-slate-100">
                      E {survey.localOrigin.referenceUtm.eastingM.toFixed(2)} m · N{' '}
                      {survey.localOrigin.referenceUtm.northingM.toFixed(2)} m
                    </div>
                    <div className="text-slate-500">SIRGAS 2000 / UTM 23S</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Local ({survey.localOrigin.originId})</div>
                    <div className="mt-0.5 font-mono tabular-nums text-slate-100">
                      {survey.localOrigin.physicalMonumentId}
                    </div>
                    <div className="text-slate-500">
                      Datum vertical: {survey.localOrigin.verticalDatum}
                    </div>
                  </div>
                </div>
              </div>

              {/* Survey Control Point & Vertical Datum Guard Form */}
              <form
                onSubmit={handleAddControlPoint}
                className="lg:col-span-5 rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">
                    Registrar marco topográfico / pilar
                  </h2>
                  <Compass className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                </div>
                <p className="text-xs text-slate-400">
                  Altitude do Google Earth ou SRTM é bloqueada pelo critério VUC e nunca vira cota
                  de engenharia sem validação do datum vertical.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-300">Identificador do marco</span>
                    <input
                      value={cpLabel}
                      onChange={(e) => setCpLabel(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Setor</span>
                    <select
                      value={cpSector}
                      onChange={(e) => setCpSector(e.target.value as Cd1SectorId)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    >
                      {CD1_GPA_PUBLISHED_SECTORS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Latitude WGS84 (°)</span>
                    <input
                      value={cpLat}
                      onChange={(e) => setCpLat(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Longitude WGS84 (°)</span>
                    <input
                      value={cpLon}
                      onChange={(e) => setCpLon(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Fonte altimétrica</span>
                    <select
                      value={cpVertSource}
                      onChange={(e) => setCpVertSource(e.target.value as Cd1VerticalDatumSource)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    >
                      <option value="google-earth">Google Earth (bloqueado VUC)</option>
                      <option value="srtm">SRTM (bloqueado VUC)</option>
                      <option value="photo-estimate">Estimativa fotográfica (bloqueado VUC)</option>
                      <option value="topographic-leveling">Nivelamento topográfico (campo)</option>
                      <option value="gnss-rtk-geoid">GNSS RTK + Geoide (campo)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Datum vertical</span>
                    <select
                      value={cpVertDatum}
                      onChange={(e) => setCpVertDatum(e.target.value as Cd1VerticalDatumCode)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    >
                      <option value="UNVALIDATED">UNVALIDATED</option>
                      <option value="SIRGAS2000-IMBITUBA">SIRGAS2000-IMBITUBA</option>
                      <option value="RN-IBGE">RN-IBGE</option>
                      <option value="LOCAL-BENCHMARK-LEVELING">LOCAL-BENCHMARK-LEVELING</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Cota / elevação (m)</span>
                    <input
                      value={cpElev}
                      onChange={(e) => setCpElev(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Instrumento (ex: Estação Total)</span>
                    <input
                      value={cpInstrument}
                      onChange={(e) => setCpInstrument(e.target.value)}
                      placeholder="Ex: Leica TS07 / GNSS RTK"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Método</span>
                    <input
                      value={cpMethod}
                      onChange={(e) => setCpMethod(e.target.value)}
                      placeholder="Ex: Poligonal fechada"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Precisão</span>
                    <input
                      value={cpAccuracy}
                      onChange={(e) => setCpAccuracy(e.target.value)}
                      placeholder="Ex: ±2 mm + 2 ppm"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#0091ff] hover:bg-[#0284c7] text-white rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Projetar em SIRGAS 2000 / UTM 23S e Registrar</span>
                </button>
              </form>
            </div>

            {/* CD1-GEO Hierarchy + Verification Control */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">
                    2. Estrutura geográfica CD1-GEO
                  </h2>
                  <Layers className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                </div>
                <div className="divide-y divide-white/5 text-xs">
                  {survey.geoTree.map((node) => {
                    const indent =
                      node.parentId === null
                        ? ''
                        : node.parentId === 'BUILDING_A'
                          ? 'pl-8'
                          : 'pl-4';
                    return (
                      <div
                        key={node.id}
                        className={`py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${indent}`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-slate-100 font-medium">{node.label}</div>
                          <div className="text-slate-400 truncate">{node.sourceDetail}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 font-mono">
                          <span className="text-slate-400">{node.geometrySource}</span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span
                            className={
                              node.vucStatus === 'PASS' ? 'text-emerald-400' : 'text-amber-300'
                            }
                          >
                            {node.vucStatus}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-4">
                <form
                  onSubmit={handleUpdateGeoNode}
                  className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3 text-xs"
                >
                  <h3 className="text-sm font-semibold text-white">
                    Atualizar fonte geométrica de nó CD1-GEO
                  </h3>
                  <label className="block space-y-1">
                    <span className="text-slate-300">Nó geográfico</span>
                    <select
                      value={selectedGeoNode}
                      onChange={(e) => setSelectedGeoNode(e.target.value as Cd1GeoNodeId)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono"
                    >
                      {survey.geoTree.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.id} ({n.vucStatus})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-300">Fonte geométrica</span>
                    <select
                      value={geoSourceKind}
                      onChange={(e) =>
                        setGeoSourceKind(e.target.value as Cd1GeoTreeNode['geometrySource'])
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    >
                      <option value="provisional-reference">Referência provisória (UNVERIFIED)</option>
                      <option value="topographic-survey">Levantamento topográfico</option>
                      <option value="gnss-rtk">GNSS RTK georreferenciado</option>
                      <option value="as-built-cad">Planta as-built conferida</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-300">Referência documental / ART / instrumento</span>
                    <input
                      value={geoSourceDetail}
                      onChange={(e) => setGeoSourceDetail(e.target.value)}
                      placeholder="Ex: Planta DXF rev.03 + poligonal Estação Total"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <button
                    type="submit"
                    className="w-full min-h-[42px] px-4 py-2 font-semibold bg-[#1d283a] hover:bg-[#26344b] text-white rounded-lg cursor-pointer"
                  >
                    Aplicar verificação ao nó
                  </button>
                </form>

                {/* Registered Control Points */}
                <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-semibold text-white">
                    Marcos registrados ({survey.controlPoints.length})
                  </h3>
                  {survey.controlPoints.length === 0 ? (
                    <p className="text-slate-400">
                      Nenhum marco físico registrado ainda. Use o formulário acima ou envie CSV no
                      slot de pontos topográficos.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {survey.controlPoints.map((pt) => (
                        <div key={pt.id} className="py-2 space-y-0.5">
                          <div className="flex items-center justify-between font-mono">
                            <span className="text-slate-100 font-semibold">
                              {pt.id} · {pt.label}
                            </span>
                            <span
                              className={
                                pt.vucStatus === 'PASS' ? 'text-emerald-400' : 'text-amber-300'
                              }
                            >
                              {pt.vucStatus}
                            </span>
                          </div>
                          <div className="font-mono tabular-nums text-slate-400">
                            UTM 23S: E {pt.utm23s.eastingM.toFixed(2)} · N{' '}
                            {pt.utm23s.northingM.toFixed(2)} · Local ({pt.local.xM}, {pt.local.yM},{' '}
                            {pt.local.zM ?? 'Z bloqueado'})
                          </div>
                          <div className="text-slate-500">{pt.vucReason}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 2: PACOTE INICIAL DE INGESTÃO (0/7 .. 7/7) */}
        {subView === 'ingestion' && (
          <div className="space-y-6">
            <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Pacote inicial de ingestão — Checklist de recebimento (
                    {audit.ingestionCompletedSlots}/7)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Você pode enviar arquivos de fontes diferentes; não é necessário ter todos para
                    começar. DXF/IFC/STEP/OBJ/STL abrem direto no Viewport 3D e CSV importa pontos
                    ou inventário HVAC.
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-semibold text-sky-300">
                  {audit.ingestionCompletedSlots}/7 fontes
                </span>
              </div>

              <div className="divide-y divide-white/5">
                {CD1_INITIAL_INGESTION_SLOTS.map((slot, idx) => {
                  const slotFiles = survey.ingestedFiles.filter((f) => f.slotId === slot.id);
                  const received = filledSlotSet.has(slot.id);
                  return (
                    <div
                      key={slot.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                          {received ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                          <span>
                            0{idx + 1}. {slot.label}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 pl-6">
                          Formatos aceitos: <span className="font-mono">{slot.acceptedHint}</span>
                          {slotFiles.length > 0 && (
                            <>
                              {' · '}
                              <span className="text-emerald-300 font-mono tabular-nums">
                                {slotFiles.length} arquivo(s) anexado(s)
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setPendingUploadSlot(slot.id);
                          fileInputRef.current?.click();
                        }}
                        className="min-h-[42px] px-3.5 py-2 text-xs font-medium bg-[#182232] hover:bg-[#223047] border border-white/10 text-slate-100 rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5 text-sky-400" />
                        <span>{received ? 'Adicionar outro' : 'Anexar fonte'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ingested Files Audit Table */}
            <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Arquivos ingeridos e triagem técnica ParametrIX ({survey.ingestedFiles.length})
              </h3>
              {survey.ingestedFiles.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Nenhum arquivo recebido ainda. Anexe o primeiro material disponível (plantas
                  PDF/DWG/DXF, fotos próprias, inventário CSV ou levantamento topográfico) para
                  iniciar a ingestão real.
                </p>
              ) : (
                <div className="divide-y divide-white/5 text-xs">
                  {survey.ingestedFiles.map((file) => (
                    <div
                      key={file.id}
                      className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium text-slate-100 flex flex-wrap items-center gap-2">
                          <span>{file.filename}</span>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono text-sky-300">{file.slotId}</span>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {(file.sizeBytes / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        <div className="text-slate-400">{file.diagnosticNote}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-[11px] text-slate-500">
                          {file.vucHash.slice(0, 14)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remover ${file.filename}`}
                          onClick={() =>
                            persistSurvey(
                              {
                                ...survey,
                                ingestedFiles: survey.ingestedFiles.filter((f) => f.id !== file.id),
                              },
                              `Arquivo ${file.filename} removido do pacote.`
                            )
                          }
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUBVIEW 3: FRENTES HVAC (HVAC-01 .. HVAC-05) */}
        {subView === 'fronts' && (
          <div className="space-y-6">
            {/* 5 Fronts Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {CD1_HVAC_FRONTS.map((front) => {
                const count = survey.hvacItems.filter((i) => i.frontId === front.id).length;
                const active = activeFrontFilter === front.id;
                return (
                  <button
                    key={front.id}
                    type="button"
                    onClick={() => setActiveFrontFilter(active ? 'ALL' : front.id)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#192536] border-sky-400/50'
                        : 'bg-[#111722] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono text-sky-300">
                      <span>{front.id}</span>
                      <span className="tabular-nums text-slate-300">{count}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">{front.title}</div>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-3">{front.scope}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* New HVAC Item Registration Form */}
              <form
                onSubmit={handleAddHvacItem}
                className="lg:col-span-5 rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">
                    Cadastrar elemento / equipamento HVAC
                  </h2>
                  <Wind className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                </div>
                <p className="text-slate-400">
                  Distinga climatização de conforto, ventilação, exaustão e refrigeração de
                  processo sem presumir arquitetura única.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-slate-300">TAG único</span>
                    <input
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      placeholder="Ex: CHILLER-B0-01"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Frente HVAC</span>
                    <select
                      value={newFront}
                      onChange={(e) => setNewFront(e.target.value as Cd1HvacFrontId)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    >
                      {CD1_HVAC_FRONTS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.id} · {f.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Arquitetura / tipo de sistema</span>
                    <select
                      value={newArch}
                      onChange={(e) => setNewArch(e.target.value as Cd1HvacArchitecture)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    >
                      {CD1_HVAC_ARCHITECTURES.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Setor / pavimento</span>
                    <select
                      value={newSector}
                      onChange={(e) => setNewSector(e.target.value as Cd1SectorId)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    >
                      {CD1_GPA_PUBLISHED_SECTORS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Marca</span>
                    <input
                      value={newBrand}
                      onChange={(e) => setNewBrand(e.target.value)}
                      placeholder="Da placa física"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Modelo</span>
                    <input
                      value={newModel}
                      onChange={(e) => setNewModel(e.target.value)}
                      placeholder="Da placa física"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Capacidade</span>
                    <input
                      value={newCapacity}
                      onChange={(e) => setNewCapacity(e.target.value)}
                      placeholder="Ex: 15 TR / 52 kW"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Patrimônio</span>
                    <input
                      value={newAssetCode}
                      onChange={(e) => setNewAssetCode(e.target.value)}
                      placeholder="Código GPA"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Alimentação elétrica</span>
                    <input
                      value={newPower}
                      onChange={(e) => setNewPower(e.target.value)}
                      placeholder="Ex: 380V 3F 60Hz"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Estado operacional</span>
                    <input
                      value={newOpState}
                      onChange={(e) => setNewOpState(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-slate-300">X local (m)</span>
                    <input
                      value={newX}
                      onChange={(e) => setNewX(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Y local (m)</span>
                    <input
                      value={newY}
                      onChange={(e) => setNewY(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Z local (m)</span>
                    <input
                      value={newZ}
                      onChange={(e) => setNewZ(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-slate-300">Origem inicial da informação</span>
                  <select
                    value={newOrigin}
                    onChange={(e) => setNewOrigin(e.target.value as Cd1EvidenceOrigin)}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                  >
                    <option value="photo-interpretation">Interpretação de foto (bloqueado PASS)</option>
                    <option value="aerial-image">Imagem aérea (bloqueado PASS)</option>
                    <option value="public-prospectus">Referência documental (UNVERIFIED)</option>
                    <option value="as-built-cad">Planta CAD existente</option>
                    <option value="field-measurement">Levantamento de campo direto</option>
                  </select>
                </label>

                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 py-2 font-semibold bg-[#0091ff] hover:bg-[#0284c7] text-white rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar ao inventário HVAC</span>
                </button>
              </form>

              {/* Filtered HVAC Inventory Table */}
              <div className="lg:col-span-7 rounded-xl bg-[#111722] border border-white/10 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-white">
                    Inventário cadastrado ({filteredHvacItems.length})
                  </h2>
                  <select
                    aria-label="Filtrar por arquitetura HVAC"
                    value={activeArchFilter}
                    onChange={(e) =>
                      setActiveArchFilter(e.target.value as Cd1HvacArchitecture | 'ALL')
                    }
                    className="min-h-[38px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-xs text-slate-200"
                  >
                    <option value="ALL">Todas arquiteturas</option>
                    {CD1_HVAC_ARCHITECTURES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredHvacItems.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Nenhum item HVAC neste filtro. Cadastre ao lado ou importe CSV no slot de
                    inventário de equipamentos.
                  </p>
                ) : (
                  <div className="divide-y divide-white/5 text-xs">
                    {filteredHvacItems.map((item) => {
                      const ev = evaluateHvacItemVuc(item);
                      const archLabel =
                        CD1_HVAC_ARCHITECTURES.find((a) => a.id === item.architecture)?.label ??
                        item.architecture;
                      return (
                        <div
                          key={item.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2 font-medium text-white">
                              <span className="font-mono">{item.tag}</span>
                              <span className="text-slate-500">·</span>
                              <span className="text-sky-300 font-mono">{item.frontId}</span>
                              <span className="text-slate-500">·</span>
                              <span className="text-slate-300">{archLabel}</span>
                              <span className="text-slate-500">·</span>
                              <span
                                className={
                                  ev.overallStatus === 'PASS'
                                    ? 'text-emerald-400 font-mono'
                                    : 'text-amber-300 font-mono'
                                }
                              >
                                {ev.overallStatus}
                              </span>
                            </div>
                            <div className="text-slate-400">
                              {item.brand} {item.model} · {item.capacityLabel} · Patrimônio{' '}
                              {item.assetCode} · Pos ({item.positionLocal.xM},{' '}
                              {item.positionLocal.yM}, {item.positionLocal.zM ?? '?'}) m
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedHvacId(item.id);
                                setSubView('protocol');
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#192334] hover:bg-[#23324a] text-slate-100 cursor-pointer"
                            >
                              Protocolo campo
                            </button>
                            <button
                              type="button"
                              aria-label={`Remover ${item.tag}`}
                              onClick={() =>
                                persistSurvey(
                                  {
                                    ...survey,
                                    hvacItems: survey.hvacItems.filter((x) => x.id !== item.id),
                                  },
                                  `Item ${item.tag} removido do inventário.`
                                )
                              }
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 4: PROTOCOLO DE CAMPO (HVAC-EQP .. HVAC-TEST) */}
        {subView === 'protocol' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Reference Table & Item Evaluation */}
            <div className="lg:col-span-6 rounded-xl bg-[#111722] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    4. Protocolo de campo (7 evidências obrigatórias)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Fotos exigem ID, data, local, orientação e vínculo CAD. Medidas exigem
                    instrumento, método e precisão.
                  </p>
                </div>
                <ClipboardCheck className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              </div>

              {survey.hvacItems.length > 0 && (
                <label className="block text-xs space-y-1">
                  <span className="text-slate-300">Item HVAC em auditoria</span>
                  <select
                    value={selectedHvacItem?.id ?? ''}
                    onChange={(e) => setSelectedHvacId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono"
                  >
                    {survey.hvacItems.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.tag} ({it.cadObjectId})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="divide-y divide-white/5 text-xs">
                {(selectedItemEval
                  ? selectedItemEval.checks
                  : CD1_FIELD_PROTOCOL_SPECS.map((s) => ({
                      code: s.code,
                      requirement: s.requirement,
                      status: 'UNVERIFIED' as const,
                      detail: 'Selecione ou cadastre um equipamento em Frentes HVAC.',
                    }))
                ).map((chk) => (
                  <div key={chk.code} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-slate-100">{chk.code}</span>
                      <span
                        className={
                          chk.status === 'PASS' ? 'text-emerald-400' : 'text-amber-300'
                        }
                      >
                        {chk.status}
                      </span>
                    </div>
                    <div className="text-slate-300">{chk.requirement}</div>
                    <div className="text-slate-500">{chk.detail}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Evidence Submission Form */}
            <form
              onSubmit={handleSaveFieldProtocolEvidence}
              className="lg:col-span-6 rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3 text-xs"
            >
              <h3 className="text-base font-semibold text-white">
                Registrar evidências de campo{' '}
                {selectedHvacItem ? `· ${selectedHvacItem.tag}` : ''}
              </h3>

              {!selectedHvacItem ? (
                <p className="text-slate-400">
                  Cadastre primeiro um equipamento na aba Frentes HVAC para vincular fotos da placa,
                  fotos contextuais e medições com instrumento.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-300">ID foto da placa</span>
                      <input
                        value={platePhotoId}
                        onChange={(e) => setPlatePhotoId(e.target.value)}
                        placeholder="IMG-PLACA-01"
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300">Local foto placa</span>
                      <input
                        value={plateLocation}
                        onChange={(e) => setPlateLocation(e.target.value)}
                        placeholder="Bloco A L00 eixo C4"
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300">Orientação (°)</span>
                      <input
                        value={plateOrientation}
                        onChange={(e) => setPlateOrientation(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-300">ID foto contextual</span>
                      <input
                        value={contextPhotoId}
                        onChange={(e) => setContextPhotoId(e.target.value)}
                        placeholder="IMG-CTX-01"
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300">Local foto contexto</span>
                      <input
                        value={contextLocation}
                        onChange={(e) => setContextLocation(e.target.value)}
                        placeholder="Corredor técnico A0"
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300">Orientação (°)</span>
                      <input
                        value={contextOrientation}
                        onChange={(e) => setContextOrientation(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100 font-mono tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-300">Instrumento de medição</span>
                      <input
                        value={measInstrument}
                        onChange={(e) => setMeasInstrument(e.target.value)}
                        placeholder="Ex: Trena laser Bosch GLM + termoanemômetro"
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300">Método</span>
                      <input
                        value={measMethod}
                        onChange={(e) => setMeasMethod(e.target.value)}
                        placeholder="Ex: Amarração em 2 pilares + traverse de duto"
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300">Precisão</span>
                      <input
                        value={measAccuracy}
                        onChange={(e) => setMeasAccuracy(e.target.value)}
                        placeholder="Ex: ±1,5 mm / ±0,2 °C"
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300">Origem da evidência</span>
                      <select
                        value={measOrigin}
                        onChange={(e) => setMeasOrigin(e.target.value as Cd1EvidenceOrigin)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                      >
                        <option value="field-measurement">Medição de campo (autoriza PASS)</option>
                        <option value="survey-instrument">Instrumento topográfico (autoriza PASS)</option>
                        <option value="as-built-cad">As-built conferido (autoriza PASS)</option>
                        <option value="photo-interpretation">Interpretação de foto (bloqueia PASS)</option>
                        <option value="aerial-image">Imagem aérea (bloqueia PASS)</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <input
                      value={connText}
                      onChange={(e) => setConnText(e.target.value)}
                      placeholder="HVAC-CON: Ligações elétricas, dreno, quadro QGBT e interfaces"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                    <input
                      value={pipText}
                      onChange={(e) => setPipText(e.target.value)}
                      placeholder="HVAC-PIP: Traçado, diâmetro DN e espessura de isolamento"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                    <input
                      value={airText}
                      onChange={(e) => setAirText(e.target.value)}
                      placeholder="HVAC-AIR: Dutos, seção (mm x mm), difusores, grelhas e vazão"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                    <input
                      value={ctlText}
                      onChange={(e) => setCtlText(e.target.value)}
                      placeholder="HVAC-CTL: Controlador, NTCs, Modbus RTU / BACnet IP e endereço"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                    <input
                      value={testText}
                      onChange={(e) => setTestText(e.target.value)}
                      placeholder="HVAC-TEST: Delta-T, pressão, corrente (A), vazão e teste funcional"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1018] border border-white/12 text-slate-100"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] px-4 py-2 font-semibold bg-[#0091ff] hover:bg-[#0284c7] text-white rounded-lg cursor-pointer"
                  >
                    Salvar evidências e reavaliar VUC
                  </button>
                </>
              )}
            </form>
          </div>
        )}

        {/* SUBVIEW 5: ENTREGÁVEIS & VUC */}
        {subView === 'deliverables' && (
          <div className="space-y-6">
            <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    5. Entregáveis do levantamento e exportação CAD / VUC
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Toda exportação carrega o status real ({audit.overallStatus}) e o hash VUC
                    determinístico.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportDxf}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-medium bg-[#192334] hover:bg-[#23324a] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    <span>Exportar DXF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportIfc}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-medium bg-[#192334] hover:bg-[#23324a] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    <span>Exportar IFC4</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportVucReport('json')}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-medium bg-[#192334] hover:bg-[#23324a] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Relatório VUC (JSON)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportVucReport('md')}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-medium bg-[#192334] hover:bg-[#23324a] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Relatório VUC (MD)</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-white/5 text-xs">
                {audit.deliverables.map((del) => (
                  <div
                    key={del.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-100">
                        <span className="font-mono text-sky-300 mr-2">{del.id}</span>
                        {del.title}
                      </div>
                      <div className="text-slate-400 mt-0.5">{del.blockerSummary}</div>
                    </div>
                    <span
                      className={`font-mono shrink-0 ${
                        del.status === 'PASS'
                          ? 'text-emerald-400'
                          : del.status === 'PROVISIONAL_READY'
                            ? 'text-sky-300'
                            : 'text-amber-300'
                      }`}
                    >
                      {del.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Blockers & Formal VUC Certificate */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3 text-xs">
                <h3 className="text-sm font-semibold text-white">
                  Pendências bloqueadoras VUC ({audit.blockers.length})
                </h3>
                {audit.blockers.length === 0 ? (
                  <p className="text-emerald-400">
                    Nenhuma pendência bloqueadora. Todas as evidências geográficas e HVAC atingiram
                    PASS.
                  </p>
                ) : (
                  <ul className="space-y-2 text-slate-300 list-disc pl-4">
                    {audit.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl bg-[#111722] border border-white/10 p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    Prova Formal VUC (SHA-256 + Ed25519)
                  </h3>
                  <button
                    type="button"
                    onClick={handleVerifyServerVuc}
                    disabled={syncBusy}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-[#192334] hover:bg-[#23324a] text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                    <span>Reemitir</span>
                  </button>
                </div>
                <div className="space-y-1.5 font-mono text-[11px] text-slate-300 break-all">
                  <div>
                    <span className="text-slate-500">Hash determinístico: </span>
                    {audit.proof.vucHash}
                  </div>
                  {vucCert && (
                    <>
                      <div>
                        <span className="text-slate-500">VUC ID: </span>
                        {vucCert.vuc_id}
                      </div>
                      <div>
                        <span className="text-slate-500">SHA-256 Output: </span>
                        {vucCert.hash_output}
                      </div>
                      <div>
                        <span className="text-slate-500">Status certificado: </span>
                        {vucCert.status} · {vucCert.timestamp}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        {subView === 'vision' && (
          <Cd1VisionSubPanel onRecordDeliverable={onRecordDeliverable} />
        )}
      </div>
    </section>
  );
};
