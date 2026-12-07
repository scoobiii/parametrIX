import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  GitBranch,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { triggerBlobDownload } from '../kernel/cadFormats';
import type { FatigueCycleAnalysisReport } from '../kernel/fatigueAnalysis';
import {
  evaluateAutomatedDrawingAudit,
  evaluateFastenerPreload,
  evaluateIso286Fit,
  evaluateStructuralProfile,
  METRIC_FASTENERS_CATALOG,
  STRUCTURAL_PROFILES_CATALOG,
} from '../kernel/engineeringStandardsLibrary';
import {
  PLM_VARIANT_OPTIONS_CATALOG,
  resolveVariantConfiguration,
} from '../kernel/plmGovernanceAndTwin';
import {
  evaluatePlmComplianceDossier,
  formatPlmDossierMarkdown,
} from '../kernel/plmStandards';
import { AgentHarnessDock, type AgentHarnessDockProps } from './AgentHarnessDock';
import type {
  CadComponentPart,
  CamCertificationReport,
  EvaluatedMesh,
  FeaResult,
  FormalVucCertificate,
  ImportedCadModel,
  Iso286FitCode,
  LayerToleranceComplianceReport,
  MaterialFinish,
  MultiphysicsCaeReport,
  PartEngineeringProfile,
  PlmChangeOrder,
  PlmLifecycleState,
  PlmRevisionRecord,
  PlmRoleAssignment,
  PlmUserRole,
  ScoobiiiVucProofReport,
  SessionDeliverable,
  VerificationVerdict,
} from '../types/cad';

interface PlmCompliancePanelProps {
  partProfile: PartEngineeringProfile;
  meshData: EvaluatedMesh;
  components: CadComponentPart[];
  materialFinish: MaterialFinish;
  feaResult: FeaResult;
  layerComplianceReport: LayerToleranceComplianceReport;
  scoobiiiProof: ScoobiiiVucProofReport;
  multiphysicsReport?: MultiphysicsCaeReport;
  fatigueReport?: FatigueCycleAnalysisReport;
  camCertReport?: CamCertificationReport;
  importedModel: ImportedCadModel | null;
  partNumber: string;
  revisionCode: string;
  lifecycleState: PlmLifecycleState;
  onChangeMeta: (patch: {
    partNumber?: string;
    revisionCode?: string;
    lifecycleState?: PlmLifecycleState;
  }) => void;
  userEmail: string;
  sessionToken?: string | null;
  onRecordDeliverable?: (d: Omit<SessionDeliverable, 'id' | 'timestamp'>) => void;
  onFormalVucEmitted?: (cert: FormalVucCertificate, domain: string) => void;
  harnessDockProps?: Omit<AgentHarnessDockProps, 'layer' | 'title'>;
  embedded?: boolean;
}

const VERDICT_BADGE: Record<VerificationVerdict, string> = {
  PASS: 'border-emerald-400/45 bg-emerald-500/12 text-emerald-300',
  FAIL: 'border-rose-400/45 bg-rose-500/12 text-rose-300',
  UNVERIFIED: 'border-amber-400/45 bg-amber-500/12 text-amber-300',
};

const ECO_STATUS_BADGE: Record<PlmChangeOrder['status'], string> = {
  ECR_OPEN: 'border-sky-400/45 bg-sky-500/12 text-sky-300',
  CCB_REVIEW: 'border-amber-400/45 bg-amber-500/12 text-amber-300',
  APPROVED: 'border-emerald-400/45 bg-emerald-500/12 text-emerald-300',
  REJECTED: 'border-rose-400/45 bg-rose-500/12 text-rose-300',
};

export const PlmCompliancePanel: React.FC<PlmCompliancePanelProps> = ({
  partProfile,
  meshData,
  components,
  materialFinish,
  feaResult,
  layerComplianceReport,
  scoobiiiProof,
  multiphysicsReport,
  fatigueReport,
  camCertReport,
  importedModel,
  partNumber,
  revisionCode,
  lifecycleState,
  onChangeMeta,
  userEmail,
  sessionToken = null,
  onRecordDeliverable,
  onFormalVucEmitted,
  harnessDockProps,
  embedded = false,
}) => {
  const [subTab, setSubTab] = useState<'standards' | 'bom' | 'eco' | 'hardware' | 'variants'>('standards');
  const [revisions, setRevisions] = useState<PlmRevisionRecord[]>([]);
  const [ecos, setEcos] = useState<PlmChangeOrder[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<PlmRoleAssignment[]>([]);
  const [actorRole, setActorRole] = useState<PlmUserRole>('ENGINEER');
  const [rbacTargetEmail, setRbacTargetEmail] = useState('');
  const [rbacTargetRole, setRbacTargetRole] = useState<PlmUserRole>('QUALITY_AUDITOR');
  const [fastenerCode, setFastenerCode] = useState('M10');
  const [fastenerAxialN, setFastenerAxialN] = useState(12000);
  const [profileCode, setProfileCode] = useState('W200x19.3');
  const [profileSpanMm, setProfileSpanMm] = useState(2400);
  const [fitCode, setFitCode] = useState<Iso286FitCode>('H7/g6');
  const [fitDiameterMm, setFitDiameterMm] = useState(25);
  const [selectedVariantCodes, setSelectedVariantCodes] = useState<string[]>(['COOL-LIQUID']);
  const [loadingPlm, setLoadingPlm] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [ecoTitle, setEcoTitle] = useState('Atualização de tolerância e material');
  const [ecoReason, setEcoReason] = useState(
    'Ajuste rastreado por revisão CAE/CAM para aderência ISO/ASME.'
  );
  const [ecoToRevision, setEcoToRevision] = useState('Rev-B');

  const dossier = useMemo(
    () =>
      evaluatePlmComplianceDossier({
        partNumber,
        revisionCode,
        lifecycleState,
        partProfile,
        meshData,
        components,
        materialFinish,
        feaResult,
        layerComplianceReport,
        scoobiiiProof,
        multiphysicsReport,
        fatigueReport,
        camCertReport,
        importedModel,
      }),
    [
      partNumber,
      revisionCode,
      lifecycleState,
      partProfile,
      meshData,
      components,
      materialFinish,
      feaResult,
      layerComplianceReport,
      scoobiiiProof,
      multiphysicsReport,
      fatigueReport,
      camCertReport,
      importedModel,
    ]
  );

  const fastenerResult = useMemo(
    () =>
      evaluateFastenerPreload({
        designation: fastenerCode,
        axialLoadN: fastenerAxialN,
        shearLoadN: 4000,
      }),
    [fastenerCode, fastenerAxialN]
  );

  const profileResult = useMemo(
    () =>
      evaluateStructuralProfile({
        designation: profileCode,
        spanMm: profileSpanMm,
        axialLoadN: 25000,
        bendingMomentNm: 4500,
      }),
    [profileCode, profileSpanMm]
  );

  const isoFitResult = useMemo(
    () => evaluateIso286Fit({ fitCode, nominalDiameterMm: fitDiameterMm }),
    [fitCode, fitDiameterMm]
  );

  const variantConfig = useMemo(
    () =>
      resolveVariantConfiguration({
        partNumber,
        baseRevision: revisionCode,
        baseBom: dossier.bom,
        selectedOptionCodes: selectedVariantCodes,
      }),
    [partNumber, revisionCode, dossier.bom, selectedVariantCodes]
  );

  const drawingAudit = useMemo(
    () =>
      evaluateAutomatedDrawingAudit({
        partName: partProfile.partName,
        designParams: {
          preset: 'shell',
          spanX: Math.round(meshData.boundingBox.size[0]) || 180,
          spanY: Math.round(meshData.boundingBox.size[1]) || 140,
          archHeight: 35,
          waveAmplitude: 8,
          twistDeg: 0,
          thicknessMm: 4,
          uDivisions: 24,
          vDivisions: 24,
          ribCountU: 4,
          ribCountV: 4,
          ribHeightMm: 12,
          attractorStrength: 0,
        },
        meshData,
        camSettings: {
          machineType: 'cnc-5axis',
          strategy: 'isoparm',
          toolId: 'tool-ball-8',
          stepoverPct: 24,
          stepdownMm: 2,
          stockMarginMm: 0.15,
          safeZMm: 25,
          cutSpeedMultiplier: 1,
          postFormat: 'fanuc-nc',
        },
        partProfile,
      }),
    [partProfile, meshData]
  );

  const buildAuthHeaders = (): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (sessionToken) h.Authorization = `Bearer ${sessionToken}`;
    return h;
  };

  const loadPlmState = async () => {
    setLoadingPlm(true);
    try {
      const resp = await fetch('/api/plm/state', {
        headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          revisions?: PlmRevisionRecord[];
          ecos?: PlmChangeOrder[];
          roleAssignments?: PlmRoleAssignment[];
          actor?: { role?: PlmUserRole };
        };
        setRevisions(data.revisions ?? []);
        setEcos(data.ecos ?? []);
        setRoleAssignments(data.roleAssignments ?? []);
        if (data.actor?.role) setActorRole(data.actor.role);
      }
    } catch {
      // Offline tolerance
    } finally {
      setLoadingPlm(false);
    }
  };

  useEffect(() => {
    void loadPlmState();
  }, [sessionToken]);

  const handleSaveRevision = async () => {
    setBusyAction(true);
    setStatusNote(null);
    try {
      const resp = await fetch('/api/plm/revisions', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          partNumber,
          revisionCode,
          lifecycleState,
          segment: partProfile.segment,
          materialFinish,
          title: `${partProfile.partName} — ${revisionCode}`,
          authorEmail: userEmail,
          notes: revisionNotes,
          dossier,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        error?: string;
        revision?: PlmRevisionRecord;
        formalVuc?: FormalVucCertificate;
      };
      if (!resp.ok) {
        throw new Error(payload.error || `HTTP ${resp.status}`);
      }
      if (payload.revision) {
        setRevisions((prev) => [
          payload.revision!,
          ...prev.filter((r) => r.id !== payload.revision!.id),
        ]);
      }
      if (payload.formalVuc) {
        onFormalVucEmitted?.(payload.formalVuc, 'PLM_REVISION_RELEASE');
      }
      onRecordDeliverable?.({
        filename: `${partNumber}_${revisionCode}_plm_dossier.json`,
        kind: 'REPORT',
        summary: `Revisão PLM ${partNumber} (${revisionCode} · ${lifecycleState}) · ${dossier.summary.passCount} PASS / ${dossier.summary.unverifiedCount} UNVERIFIED`,
      });
      setStatusNote(
        `Revisão ${partNumber} ${revisionCode} gravada (SQLite + Firestore + VUC ${payload.formalVuc?.vuc_id ?? dossier.vucHash}).`
      );
    } catch (err) {
      setStatusNote(
        err instanceof Error ? err.message : 'Erro ao gravar revisão PLM no servidor.'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateEco = async () => {
    setBusyAction(true);
    setStatusNote(null);
    try {
      const resp = await fetch('/api/plm/ecos', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          title: ecoTitle,
          reason: ecoReason,
          targetPartNumber: partNumber,
          fromRevision: revisionCode,
          toRevision: ecoToRevision,
          authorEmail: userEmail,
          affectedComponentIds: dossier.bom.map((b) => b.componentId),
          beforeVucHash: dossier.cadSha256,
          afterVucHash: dossier.vucHash,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        eco?: PlmChangeOrder;
        formalVuc?: FormalVucCertificate;
      };
      if (data.eco) {
        setEcos((prev) => [data.eco!, ...prev.filter((e) => e.id !== data.eco!.id)]);
      }
      if (data.formalVuc) {
        onFormalVucEmitted?.(data.formalVuc, 'PLM_ECO_CREATE');
      }
      setStatusNote(
        `ECO ${data.eco?.ecoNumber ?? ''} aberta para ${partNumber} (${revisionCode} → ${ecoToRevision}).`
      );
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Falha ao abrir ECO.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleTransitionEco = async (
    ecoId: string,
    nextStatus: PlmChangeOrder['status']
  ) => {
    setBusyAction(true);
    try {
      const resp = await fetch(`/api/plm/ecos/${encodeURIComponent(ecoId)}`, {
        method: 'PATCH',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ nextStatus }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        eco?: PlmChangeOrder;
        formalVuc?: FormalVucCertificate;
      };
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      if (data.eco) {
        setEcos((prev) => prev.map((e) => (e.id === data.eco!.id ? data.eco! : e)));
      }
      if (data.formalVuc) {
        onFormalVucEmitted?.(data.formalVuc, 'PLM_ECO_TRANSITION');
      }
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Falha ao atualizar status ECO.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAssignRbacRole = async () => {
    if (!rbacTargetEmail.trim()) return;
    setBusyAction(true);
    setStatusNote(null);
    try {
      const resp = await fetch('/api/plm/rbac/assign', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ email: rbacTargetEmail.trim(), role: rbacTargetRole }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        assignment?: PlmRoleAssignment;
      };
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      if (data.assignment) {
        setRoleAssignments((prev) => [
          data.assignment!,
          ...prev.filter((a) => a.email !== data.assignment!.email),
        ]);
        setRbacTargetEmail('');
        setStatusNote(`Perfil ${data.assignment.role} atribuído a ${data.assignment.email}.`);
      }
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Falha ao atribuir perfil RBAC.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportDossier = () => {
    const md = formatPlmDossierMarkdown(dossier);
    const filename = `${partNumber.replace(/[^A-Z0-9_-]/gi, '_')}_${revisionCode}_plm.md`;
    triggerBlobDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), filename);
    onRecordDeliverable?.({
      filename,
      kind: 'REPORT',
      summary: `Dossiê PLM Markdown exportado (${dossier.summary.totalStandards} normas, ${dossier.bom.length} itens BOM).`,
    });
  };

  const wrapperClass = embedded
    ? 'space-y-5'
    : 'w-full h-full overflow-y-auto bg-[#0b0e14] text-slate-100 p-4 sm:p-6 lg:p-8';

  return (
    <div className={wrapperClass}>
      <div className={embedded ? 'space-y-5' : 'max-w-6xl mx-auto space-y-6'}>
        {!embedded && harnessDockProps && (
          <AgentHarnessDock
            layer="erp"
            title="PLM & Normas · Traceability Harness"
            {...harnessDockProps}
          />
        )}

        {/* Header & Meta Bar */}
        <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-sky-400 font-medium">
                  <ClipboardCheck className="w-4 h-4" />
                  Rastreabilidade de Produto (PLM) & Normas de Engenharia
                </span>
                <span
                  className={`px-2 py-0.5 rounded border font-mono-tabular font-semibold ${VERDICT_BADGE[dossier.summary.overallComplianceVerdict]}`}
                >
                  Dossiê: {dossier.summary.overallComplianceVerdict}
                </span>
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-100">
                {partProfile.partName} · {partNumber} ({revisionCode})
              </h1>
              <p className="text-xs text-slate-400">{dossier.honestStatement}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportDossier}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0c1017] border border-white/15 hover:border-sky-400 text-slate-200 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                Exportar Dossiê .MD
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSaveRevision()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Salvar Revisão PLM (SQLite + Firestore + VUC)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-3 border-t border-white/10">
            <label className="space-y-1 block">
              <span className="text-slate-400">Part Number (PN)</span>
              <input
                type="text"
                value={partNumber}
                onChange={(e) => onChangeMeta({ partNumber: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-slate-400">Revisão</span>
              <input
                type="text"
                value={revisionCode}
                onChange={(e) => onChangeMeta({ revisionCode: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-slate-400">Ciclo de Vida (PLM)</span>
              <select
                value={lifecycleState}
                onChange={(e) =>
                  onChangeMeta({ lifecycleState: e.target.value as PlmLifecycleState })
                }
                className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg text-slate-100 outline-none focus:border-sky-400 cursor-pointer"
              >
                <option value="IN_WORK">IN_WORK (Em Projeto)</option>
                <option value="IN_REVIEW">IN_REVIEW (Revisão CCB)</option>
                <option value="RELEASED">RELEASED (Baseline Liberada)</option>
                <option value="OBSOLETE">OBSOLETE (Obsoleta)</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="text-slate-400">Notas da Revisão</span>
              <input
                type="text"
                placeholder="Ex: Após ensaio térmico e pré-CAM"
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg text-slate-100 outline-none focus:border-sky-400"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-400 pt-2 border-t border-white/8">
            <span>CAD SHA: {dossier.cadSha256}</span>
            <span>
              Normas: {dossier.summary.passCount} PASS · {dossier.summary.unverifiedCount} UNVERIFIED ·{' '}
              {dossier.summary.failCount} FAIL
            </span>
            <span>VUC Dossiê: {dossier.vucHash}</span>
          </div>
        </div>

        {statusNote && (
          <div className="px-4 py-2.5 bg-[#0c1017] border border-sky-400/40 rounded-lg text-xs font-mono-tabular text-sky-200">
            {statusNote}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#111620] border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('standards')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                subTab === 'standards'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Matriz Normativa ({dossier.summary.totalStandards})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('bom')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                subTab === 'bom'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Lista de Materiais BOM ({dossier.bom.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('eco')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                subTab === 'eco'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              ECO & Revisões ({revisions.length} rev · {ecos.length} ECO)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('hardware')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                subTab === 'hardware'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Normas Prontas & Hardware
            </button>
            <button
              type="button"
              onClick={() => setSubTab('variants')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                subTab === 'variants'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Variantes & RBAC ({actorRole})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadPlmState()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#111620] border border-white/10 hover:border-sky-400/50 rounded-lg text-slate-300 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingPlm ? 'animate-spin' : ''}`} />
            Sincronizar SQLite
          </button>
        </div>

        {/* Sub-view 1: Traceability Matrix & Standards */}
        {subTab === 'standards' && (
          <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Matriz de Rastreabilidade & Normas Aplicáveis ({partProfile.segment})
              </h2>
              <span className="text-[11px] text-amber-300 inline-flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                Normas com ensaio físico exigido permanecem UNVERIFIED até laudo experimental
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] text-slate-400">
                    <th className="py-2 pr-3 font-medium">Req ID</th>
                    <th className="py-2 px-3 font-medium">Norma</th>
                    <th className="py-2 px-3 font-medium">Domínio</th>
                    <th className="py-2 px-3 font-medium">Critério & Evidência Medida</th>
                    <th className="py-2 pl-3 font-medium text-right">Veredito</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {dossier.standardsEvaluated.map((row) => (
                    <tr key={row.requirementId} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 font-mono-tabular text-sky-300 whitespace-nowrap">
                        {row.requirementId}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-100">{row.standardCode}</div>
                        <div className="text-[11px] text-slate-400">{row.standardTitle}</div>
                        {row.requiresPhysicalTest && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded border border-amber-400/35 bg-amber-500/10 text-[10px] font-mono-tabular text-amber-200">
                            Requer Ensaio Físico
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-300 whitespace-nowrap">
                        {row.domain}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        <div>{row.criterionText}</div>
                        <div className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                          {row.measuredEvidence}
                        </div>
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-mono-tabular font-semibold ${VERDICT_BADGE[row.verdict]}`}
                        >
                          {row.verdict}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Sub-view 2: BOM */}
        {subTab === 'bom' && (
          <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Estrutura de Produto (Bill of Materials · BOM)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] text-slate-400">
                    <th className="py-2 pr-3 font-medium">#</th>
                    <th className="py-2 px-3 font-medium">Part Number</th>
                    <th className="py-2 px-3 font-medium">Componente</th>
                    <th className="py-2 px-3 font-medium">Material</th>
                    <th className="py-2 px-3 font-medium">Processo</th>
                    <th className="py-2 px-3 font-medium">Tolerância</th>
                    <th className="py-2 pl-3 font-medium text-right">Massa Est. (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 font-mono-tabular">
                  {dossier.bom.map((item) => (
                    <tr key={item.componentId} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 text-slate-400">{item.itemNo}</td>
                      <td className="py-2.5 px-3 text-sky-300">{item.partNumber}</td>
                      <td className="py-2.5 px-3 font-sans font-medium text-slate-100">
                        {item.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{item.material}</td>
                      <td className="py-2.5 px-3 font-sans text-slate-300">{item.processLabel}</td>
                      <td className="py-2.5 px-3 text-emerald-300">{item.toleranceSpec}</td>
                      <td className="py-2.5 pl-3 text-right text-slate-100">
                        {item.estimatedMassKg.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Sub-view 3: ECO & Saved Revisions */}
        {subTab === 'eco' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Create ECO + ECO list */}
            <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-4">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-sky-400" />
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  Ordens de Alteração de Engenharia (ECO)
                </h2>
              </div>

              <div className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="sm:col-span-2 space-y-1 block">
                    <span className="text-slate-400">Título da ECO</span>
                    <input
                      type="text"
                      value={ecoTitle}
                      onChange={(e) => setEcoTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#111620] border border-white/15 rounded text-slate-100 outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-slate-400">Revisão Alvo</span>
                    <input
                      type="text"
                      value={ecoToRevision}
                      onChange={(e) => setEcoToRevision(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#111620] border border-white/15 rounded font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
                    />
                  </label>
                </div>
                <label className="space-y-1 block">
                  <span className="text-slate-400">Justificativa Técnica</span>
                  <input
                    type="text"
                    value={ecoReason}
                    onChange={(e) => setEcoReason(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[#111620] border border-white/15 rounded text-slate-100 outline-none focus:border-sky-400"
                  />
                </label>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleCreateEco()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Abrir ECO ({revisionCode} → {ecoToRevision})
                </button>
              </div>

              {ecos.length === 0 ? (
                <p className="text-xs text-slate-400">Nenhuma ECO registrada ainda.</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {ecos.map((eco) => (
                    <div
                      key={eco.id}
                      className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-sky-300">
                          {eco.ecoNumber} · {eco.fromRevision} → {eco.toRevision}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-semibold ${ECO_STATUS_BADGE[eco.status]}`}
                        >
                          {eco.status}
                        </span>
                      </div>
                      <div className="font-medium text-slate-100">{eco.title}</div>
                      <div className="text-[11px] text-slate-400">{eco.reason}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8">
                        <span className="text-[10px] font-mono-tabular text-slate-500">
                          {eco.vucHash.slice(0, 18)}
                        </span>
                        <div className="flex items-center gap-1">
                          {eco.status === 'ECR_OPEN' && (
                            <button
                              type="button"
                              onClick={() => void handleTransitionEco(eco.id, 'CCB_REVIEW')}
                              className="px-2 py-1 text-[10px] rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 cursor-pointer"
                            >
                              Enviar CCB
                            </button>
                          )}
                          {(eco.status === 'ECR_OPEN' || eco.status === 'CCB_REVIEW') && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleTransitionEco(eco.id, 'APPROVED')}
                                className="px-2 py-1 text-[10px] rounded border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 cursor-pointer"
                              >
                                Aprovar
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleTransitionEco(eco.id, 'REJECTED')}
                                className="px-2 py-1 text-[10px] rounded border border-rose-400/40 bg-rose-500/10 text-rose-200 cursor-pointer"
                              >
                                Rejeitar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Revisions */}
            <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  Histórico de Revisões Salvas (Vault SQLite)
                </h2>
              </div>

              {revisions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Nenhuma revisão PLM salva ainda. Clique em &quot;Salvar Revisão PLM&quot; acima
                  para congelar o baseline atual com assinatura VUC Ed25519.
                </p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3 bg-[#0c1017] border border-white/10 rounded-lg space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-slate-100">
                          {rev.partNumber} · {rev.revisionCode}
                        </span>
                        <span className="px-2 py-0.5 rounded border border-emerald-400/35 bg-emerald-500/10 text-[10px] font-mono-tabular text-emerald-200">
                          {rev.lifecycleState}
                        </span>
                      </div>
                      <div className="text-slate-300">{rev.title}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-400">
                        <span>
                          Normas PASS: {rev.standardsPassCount}/{rev.standardsTotalCount} · BOM:{' '}
                          {rev.bomCount}
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          {rev.formalVucId || rev.vucHash.slice(0, 16)}
                        </span>
                      </div>
                      {rev.notes && (
                        <div className="text-[11px] text-slate-400 pt-1 border-t border-white/8">
                          {rev.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="p-3 rounded-lg bg-[#0c1017] border border-white/8 text-[11px] text-slate-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                Cada revisão grava o digest SHA-256 geométrico, matriz de normas e certificado Ed25519 em SQLite offline + Firestore nomeado.
              </div>
            </div>
          </div>
        )}

        {/* Sub-view 4: Tabulated Fasteners, Structural Profiles, ISO 286 Fits & Drawing Audit */}
        {subTab === 'hardware' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-3 text-xs">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Parafusos DIN/ISO &amp; Perfis Estruturais NBR 8800 / AISC
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 block">
                  <span className="text-slate-400">Parafuso Métrico</span>
                  <select
                    value={fastenerCode}
                    onChange={(e) => setFastenerCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
                  >
                    {METRIC_FASTENERS_CATALOG.map((f) => (
                      <option key={f.designation} value={f.designation}>
                        {f.designation} ({f.standardCode} · {f.propertyClass})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="text-slate-400">Tração Axial (N)</span>
                  <input
                    type="number"
                    value={fastenerAxialN}
                    onChange={(e) => setFastenerAxialN(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
                  />
                </label>
              </div>
              <div className="p-2.5 bg-[#0c1017] border border-white/10 rounded font-mono-tabular space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Pré-carga / Torque</span>
                  <span className="text-sky-300">
                    {fastenerResult.recommendedPreloadN} N · {fastenerResult.tighteningTorqueNm} Nm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">FS Axial / Cisalhamento</span>
                  <span className={fastenerResult.verdict === 'PASS' ? 'text-emerald-300' : 'text-rose-300'}>
                    {fastenerResult.axialSafetyFactor} / {fastenerResult.shearSafetyFactor} ({fastenerResult.verdict})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="space-y-1 block">
                  <span className="text-slate-400">Perfil Estrutural</span>
                  <select
                    value={profileCode}
                    onChange={(e) => setProfileCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
                  >
                    {STRUCTURAL_PROFILES_CATALOG.map((p) => (
                      <option key={p.designation} value={p.designation}>
                        {p.designation} ({p.massKgPerM} kg/m)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="text-slate-400">Vão L (mm)</span>
                  <input
                    type="number"
                    value={profileSpanMm}
                    onChange={(e) => setProfileSpanMm(Math.max(200, Number(e.target.value) || 200))}
                    className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
                  />
                </label>
              </div>
              <div className="p-2.5 bg-[#0c1017] border border-white/10 rounded font-mono-tabular space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Pcr Euler / Esbeltez λ</span>
                  <span className="text-slate-200">
                    {(profileResult.eulerBucklingLoadN / 1000).toFixed(1)} kN · λ={profileResult.slendernessRatio}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Utilização Combinada</span>
                  <span className={profileResult.verdict === 'PASS' ? 'text-emerald-300' : 'text-rose-300'}>
                    {(profileResult.combinedUtilizationRatio * 100).toFixed(1)}% ({profileResult.verdict})
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-3 text-xs">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Ajuste ISO 286-2 &amp; Auditoria Automática de Desenho/GD&amp;T
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 block">
                  <span className="text-slate-400">Ajuste ISO 286</span>
                  <select
                    value={fitCode}
                    onChange={(e) => setFitCode(e.target.value as Iso286FitCode)}
                    className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
                  >
                    <option value="H7/g6">H7/g6 (Deslizante)</option>
                    <option value="H7/h6">H7/h6 (Posicionamento)</option>
                    <option value="H8/f7">H8/f7 (Folga Ampla)</option>
                    <option value="H7/k6">H7/k6 (Transição)</option>
                    <option value="H7/p6">H7/p6 (Interferência)</option>
                  </select>
                </label>
                <label className="space-y-1 block">
                  <span className="text-slate-400">Diâmetro Nominal (mm)</span>
                  <input
                    type="number"
                    min={3}
                    max={180}
                    value={fitDiameterMm}
                    onChange={(e) => setFitDiameterMm(Math.max(3, Math.min(180, Number(e.target.value) || 25)))}
                    className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
                  />
                </label>
              </div>
              <div className="p-2.5 bg-[#0c1017] border border-white/10 rounded font-mono-tabular space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Furo / Eixo (µm)</span>
                  <span className="text-sky-300">
                    [{isoFitResult.holeDeviationUm.join(', ')}] / [{isoFitResult.shaftDeviationUm.join(', ')}]
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Folga Mín..Máx</span>
                  <span className="text-emerald-300">
                    {isoFitResult.minClearanceUm}..{isoFitResult.maxClearanceUm} µm ({isoFitResult.fitKind})
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                {drawingAudit.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="p-2 bg-[#0c1017] border border-white/8 rounded flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-slate-200 truncate">{chk.criterion}</div>
                      <div className="text-[10px] font-mono-tabular text-slate-400">
                        {chk.standardRef} · {chk.measuredText}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular shrink-0 ${VERDICT_BADGE[chk.verdict]}`}
                    >
                      {chk.verdict}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Sub-view 5: Variant BOM Configurator & RBAC Governance */}
        {subTab === 'variants' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Gestão de Variantes &amp; Configuração BOM ({variantConfig.variantId})
              </h2>
              <div className="space-y-2">
                {PLM_VARIANT_OPTIONS_CATALOG.map((opt) => {
                  const checked = selectedVariantCodes.includes(opt.optionCode);
                  return (
                    <label
                      key={opt.optionCode}
                      className="flex items-center justify-between gap-2 p-2.5 bg-[#0c1017] border border-white/10 rounded-lg cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 text-slate-200">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedVariantCodes((prev) =>
                              e.target.checked
                                ? [...prev, opt.optionCode]
                                : prev.filter((c) => c !== opt.optionCode)
                            )
                          }
                        />
                        <span>{opt.label}</span>
                      </span>
                      <span className="font-mono-tabular text-slate-400">
                        {opt.massDeltaKg >= 0 ? `+${opt.massDeltaKg}` : opt.massDeltaKg} kg · R$ {opt.costDeltaBrl}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="p-3 bg-[#0c1017] border border-sky-400/30 rounded-lg font-mono-tabular space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Itens BOM / Massa Resultante</span>
                  <span className="text-sky-300">
                    {variantConfig.resolvedBomCount} itens · {variantConfig.resolvedMassKg} kg
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Delta Custo / Hash VUC</span>
                  <span className="text-emerald-300">
                    +R$ {variantConfig.resolvedCostDeltaBrl} · {variantConfig.vucHash.slice(0, 14)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  Controle de Acesso RBAC (Sessão Google)
                </h2>
                <span className="px-2 py-0.5 rounded border border-sky-400/40 bg-sky-500/12 text-sky-200 font-mono-tabular">
                  {actorRole}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Aprovações de ECO e liberações RELEASED exigem sessão Google com papel QUALITY_AUDITOR ou PLM_ADMIN no servidor.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="email"
                  placeholder="engenheiro@empresa.com"
                  value={rbacTargetEmail}
                  onChange={(e) => setRbacTargetEmail(e.target.value)}
                  className="sm:col-span-2 px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded text-slate-100"
                />
                <select
                  value={rbacTargetRole}
                  onChange={(e) => setRbacTargetRole(e.target.value as PlmUserRole)}
                  className="px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
                >
                  <option value="ENGINEER">ENGINEER</option>
                  <option value="CAM_OPERATOR">CAM_OPERATOR</option>
                  <option value="QUALITY_AUDITOR">QUALITY_AUDITOR</option>
                  <option value="PLM_ADMIN">PLM_ADMIN</option>
                </select>
              </div>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleAssignRbacRole()}
                className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold cursor-pointer disabled:opacity-60"
              >
                Atribuir Perfil RBAC (Admin)
              </button>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                {roleAssignments.map((ra) => (
                  <div
                    key={ra.email}
                    className="p-2 bg-[#0c1017] border border-white/8 rounded flex items-center justify-between font-mono-tabular"
                  >
                    <span className="text-slate-200">{ra.email}</span>
                    <span className="text-sky-300">{ra.role}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
