import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Download,
  Flame,
  Gauge,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Waves,
  Wind,
} from 'lucide-react';
import { triggerBlobDownload } from '../kernel/cadFormats';
import {
  MULTIPHYSICS_MATERIAL_SPECS,
  evaluateMultiphysicsCae,
} from '../kernel/multiphysicsCae';
import {
  evaluateNurbsContinuityAndSurfaceQuality,
  solveAssemblyAndInterference,
} from '../kernel/assemblyInterferenceAndSurfaces';
import { evaluateVirtualTwinTick } from '../kernel/plmGovernanceAndTwin';
import type {
  EvaluatedMesh,
  ExternalToolchainProbeResult,
  FeaResult,
  FeaSettings,
  FluidMedium,
  FormalVucCertificate,
  ImportedCadModel,
  MaterialFinish,
  MultiphysicsBoundaryInput,
  NurbsSurfaceData,
  PartEngineeringProfile,
  SolverDeckExportResult,
  VerificationVerdict,
  VirtualTwinStateReport,
} from '../types/cad';

interface NativeCaeProbeState {
  checked: boolean;
  availableSolvers: string[];
  unavailableSolvers: string[];
}

interface MultiphysicsCaePanelProps {
  surface: NurbsSurfaceData;
  meshData: EvaluatedMesh;
  importedModel: ImportedCadModel | null;
  materialFinish: MaterialFinish;
  feaResult: FeaResult;
  feaSettings: FeaSettings;
  partProfile: PartEngineeringProfile;
  boundary: MultiphysicsBoundaryInput;
  onChangeBoundary: (patch: Partial<MultiphysicsBoundaryInput>) => void;
  onVerifyServerCae?: (
    boundary: MultiphysicsBoundaryInput
  ) => Promise<{ formalVuc?: FormalVucCertificate } | null>;
}

const VERDICT_BADGE: Record<VerificationVerdict, string> = {
  PASS: 'border-emerald-400/45 bg-emerald-500/12 text-emerald-300',
  FAIL: 'border-rose-400/45 bg-rose-500/12 text-rose-300',
  UNVERIFIED: 'border-amber-400/45 bg-amber-500/12 text-amber-300',
};

const FLUID_OPTIONS: { id: FluidMedium; label: string }[] = [
  { id: 'air', label: 'Ar Atmosférico (25 °C)' },
  { id: 'water-glycol', label: 'Água-Glicol 50/50 (CDU Liquid Cooling)' },
  { id: 'natural-gas-exhaust', label: 'Gás Natural / Exaustão Turbina' },
  { id: 'vacuum', label: 'Vácuo Orbital / Radiação Linearizada' },
];

export const MultiphysicsCaePanel: React.FC<MultiphysicsCaePanelProps> = ({
  surface,
  meshData,
  importedModel,
  materialFinish,
  feaResult,
  feaSettings,
  partProfile,
  boundary,
  onChangeBoundary,
  onVerifyServerCae,
}) => {
  const [verifying, setVerifying] = useState(false);
  const [serverReceipt, setServerReceipt] = useState<string | null>(null);
  const [nativeProbe, setNativeProbe] = useState<NativeCaeProbeState>({
    checked: false,
    availableSolvers: [],
    unavailableSolvers: [],
  });
  const [toolchainProbe, setToolchainProbe] = useState<ExternalToolchainProbeResult | null>(null);
  const [decks, setDecks] = useState<SolverDeckExportResult | null>(null);
  const [exportingDecks, setExportingDecks] = useState(false);
  const [clearanceGapMm, setClearanceGapMm] = useState(4);
  const [twinTempC, setTwinTempC] = useState(66);
  const [twinVibMmS, setTwinVibMmS] = useState(2.3);
  const [twinCurrentA, setTwinCurrentA] = useState(9.4);
  const [twinReport, setTwinReport] = useState<VirtualTwinStateReport | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/diagnostics/turbomachinery-libs')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            solvers?: { name: string; available: boolean }[];
            libraries?: { name: string; available: boolean }[];
          } | null
        ) => {
          if (cancelled || !data) return;
          const entries = [...(data.solvers ?? []), ...(data.libraries ?? [])];
          setNativeProbe({
            checked: true,
            availableSolvers: entries.filter((e) => e.available).map((e) => e.name),
            unavailableSolvers: entries.filter((e) => !e.available).map((e) => e.name),
          });
        }
      )
      .catch(() => {
        if (!cancelled) {
          setNativeProbe((prev) => ({ ...prev, checked: true }));
        }
      });
    void fetch('/api/toolchain/probe')
      .then((r) => (r.ok ? r.json() : null))
      .then((probeData: ExternalToolchainProbeResult | null) => {
        if (!cancelled && probeData) setToolchainProbe(probeData);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const report = useMemo(
    () =>
      evaluateMultiphysicsCae({
        meshData,
        feaResult,
        feaSettings,
        materialFinish,
        boundary,
        partProfile,
        importedModel,
      }),
    [meshData, feaResult, feaSettings, materialFinish, boundary, partProfile, importedModel]
  );

  const matSpec =
    MULTIPHYSICS_MATERIAL_SPECS[partProfile.primaryMaterial ?? materialFinish];

  const assemblyAnalysis = useMemo(() => {
    const half = meshData.boundingBox.size.map((s) => Math.max(5, s / 2)) as [number, number, number];
    return solveAssemblyAndInterference(
      [
        {
          partId: 'PRIMARY-PART',
          name: importedModel ? importedModel.filename : surface.name,
          translationMm: [0, 0, 0],
          rotationDeg: [0, 0, 0],
          localBoundsMinMm: [-half[0], -half[1], -half[2]],
          localBoundsMaxMm: [half[0], half[1], half[2]],
        },
        {
          partId: 'MATING-FLANGE',
          name: 'Flange / Fixação Auxiliar',
          translationMm: [0, 0, half[2] + clearanceGapMm + 12],
          rotationDeg: [0, 0, 0],
          localBoundsMinMm: [-half[0] * 0.6, -half[1] * 0.6, -12],
          localBoundsMaxMm: [half[0] * 0.6, half[1] * 0.6, 12],
        },
      ],
      [
        {
          id: 'MATE-AXIAL-01',
          type: 'distance',
          partAId: 'PRIMARY-PART',
          partBId: 'MATING-FLANGE',
          anchorAMm: [0, 0, half[2]],
          anchorBMm: [0, 0, -12],
          targetDistanceMm: clearanceGapMm,
        },
      ]
    );
  }, [meshData.boundingBox.size, importedModel, surface.name, clearanceGapMm]);

  const surfaceContinuity = useMemo(
    () => evaluateNurbsContinuityAndSurfaceQuality(surface, surface.name),
    [surface]
  );

  const localTwin = useMemo(
    () =>
      twinReport ??
      evaluateVirtualTwinTick({
        sample: {
          sourceProtocol: 'MQTT',
          machineId: 'cnc-5axis-01',
          spindleTempC: twinTempC,
          ambientTempC: boundary.ambientTempC,
          vibrationRmsMmS: twinVibMmS,
          motorCurrentA: twinCurrentA,
          coolantFlowLpm: 8.5,
          loopPressureBar: 3.1,
          dutySeconds: 60,
        },
      }),
    [twinReport, twinTempC, boundary.ambientTempC, twinVibMmS, twinCurrentA]
  );

  const handleGenerateSolverDecks = async () => {
    setExportingDecks(true);
    try {
      const resp = await fetch('/api/cae/solver-decks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partName: importedModel ? importedModel.filename : surface.name,
          materialFinish,
          feaSettings,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          decks?: SolverDeckExportResult;
          probe?: ExternalToolchainProbeResult;
        };
        if (data.decks) setDecks(data.decks);
        if (data.probe) setToolchainProbe(data.probe);
      }
    } finally {
      setExportingDecks(false);
    }
  };

  const handleIngestTwinTelemetry = async () => {
    try {
      const resp = await fetch('/api/twin/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceProtocol: 'MQTT',
          machineId: 'cnc-5axis-01',
          spindleTempC: twinTempC,
          ambientTempC: boundary.ambientTempC,
          vibrationRmsMmS: twinVibMmS,
          motorCurrentA: twinCurrentA,
          coolantFlowLpm: 8.5,
          loopPressureBar: 3.1,
          dutySeconds: 60,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { report?: VirtualTwinStateReport };
        if (data.report) setTwinReport(data.report);
      }
    } catch {
      // Fallback to local twin calculation
    }
  };

  const handleServerVerify = async () => {
    if (!onVerifyServerCae) return;
    setVerifying(true);
    setServerReceipt(null);
    try {
      const res = await onVerifyServerCae(boundary);
      if (res?.formalVuc) {
        setServerReceipt(
          `VUC Ed25519 emitido: ${res.formalVuc.vuc_id} (${res.formalVuc.status})`
        );
      } else {
        setServerReceipt('Cálculo local auditado; servidor indisponível para selo remoto.');
      }
    } catch (err) {
      setServerReceipt(
        err instanceof Error ? err.message : 'Falha ao validar multifísica no servidor.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Instrument Header & Solver Disclosure */}
      <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-sky-400/40 bg-sky-500/10 text-sky-200 font-mono-tabular">
              <Layers className="w-3.5 h-3.5" />
              {report.solverClass}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono-tabular font-semibold ${VERDICT_BADGE[report.overallVerdict]}`}
            >
              Veredito Numérico: {report.overallVerdict}
            </span>
            <span className="px-2 py-0.5 rounded border border-amber-400/35 bg-amber-500/10 text-amber-200 font-mono-tabular">
              Liberação Industrial: {report.productionReleaseStatus}
            </span>
          </div>
          <h2 className="font-display text-lg font-bold text-slate-100">
            Simulação Multifísica Acoplada — {importedModel ? importedModel.filename : surface.name}
          </h2>
          <p className="text-xs text-slate-400">
            Material ativo: <strong className="text-slate-200">{report.materialName}</strong> · k=
            {matSpec.thermalConductivityWmK} W/m·K · α={(matSpec.thermalExpansionCoeffPerK * 1e6).toFixed(1)} ppm/K ·
            T_máx={matSpec.maxServiceTempC} °C · L_c={report.characteristicLengthMm} mm.
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          {onVerifyServerCae && (
            <button
              type="button"
              disabled={verifying}
              onClick={() => void handleServerVerify()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 disabled:opacity-60 cursor-pointer transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              {verifying ? 'Emitindo VUC Ed25519...' : 'Validar Multifísica CAE (VUC Ed25519)'}
            </button>
          )}
          <span className="text-[11px] font-mono-tabular text-slate-400">
            {report.vucHash}
          </span>
        </div>
      </div>

      {serverReceipt && (
        <div className="px-4 py-2.5 bg-[#0c1017] border border-emerald-400/40 rounded-lg text-xs font-mono-tabular text-emerald-200">
          {serverReceipt}
        </div>
      )}

      {/* Boundary Conditions Controls */}
      <div className="p-4 sm:p-5 bg-[#111620] border border-white/10 rounded-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Condições de Contorno Multifísicas (Térmica · Fluido · Excitação Modal)
          </h3>
          {nativeProbe.checked && (
            <span className="text-[11px] font-mono-tabular text-slate-400">
              Solvers externos no host:{' '}
              {nativeProbe.availableSolvers.length > 0
                ? nativeProbe.availableSolvers.join(', ')
                : 'nenhum binário externo FEM/CFD instalado neste container'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1 block">
            <span className="text-slate-400">Temp. Ambiente (°C)</span>
            <input
              type="number"
              value={boundary.ambientTempC}
              onChange={(e) => onChangeBoundary({ ambientTempC: Number(e.target.value) || 0 })}
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-slate-400">Temp. Operação Alvo (°C)</span>
            <input
              type="number"
              value={boundary.operatingTempC}
              onChange={(e) => onChangeBoundary({ operatingTempC: Number(e.target.value) || 0 })}
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-slate-400">Fluxo Térmico q&quot; (W/m²)</span>
            <input
              type="number"
              min={0}
              value={boundary.heatFluxWm2}
              onChange={(e) =>
                onChangeBoundary({ heatFluxWm2: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-slate-400">Convecção Base h (W/m²·K)</span>
            <input
              type="number"
              min={1}
              value={boundary.convectionCoeffWm2K}
              onChange={(e) =>
                onChangeBoundary({ convectionCoeffWm2K: Math.max(1, Number(e.target.value) || 1) })
              }
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-slate-400">Meio Fluido</span>
            <select
              value={boundary.fluidMedium}
              onChange={(e) =>
                onChangeBoundary({ fluidMedium: e.target.value as FluidMedium })
              }
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg text-slate-100 outline-none focus:border-sky-400 cursor-pointer"
            >
              {FLUID_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-slate-400">Velocidade Escoamento (m/s)</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={boundary.fluidVelocityMs}
              onChange={(e) =>
                onChangeBoundary({ fluidVelocityMs: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-slate-400">Rotação / Excitação (RPM)</span>
            <input
              type="number"
              min={0}
              step={100}
              value={boundary.vibrationRpm}
              onChange={(e) =>
                onChangeBoundary({ vibrationRpm: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-slate-400">Fator Restrição Térmica (0..1)</span>
            <input
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={boundary.thermalRestraintFactor}
              onChange={(e) =>
                onChangeBoundary({
                  thermalRestraintFactor: Math.max(
                    0,
                    Math.min(1, Number(e.target.value) || 0)
                  ),
                })
              }
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>
        </div>
      </div>

      {/* 3 Telemetry Bays: Thermal, Fluid, Modal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Thermal + Thermo-Elastic */}
        <section className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                1. Termo-Elástico Acoplado
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-mono-tabular font-semibold ${VERDICT_BADGE[report.thermal.verdict]}`}
            >
              {report.thermal.verdict}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 bg-[#0c1017] border border-white/8 rounded-lg">
              <div className="text-[11px] text-slate-400">Temp. Estacionária</div>
              <div className="font-mono-tabular text-base font-bold text-slate-100">
                {report.thermal.steadySurfaceTempC} °C
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500">
                Margem: {report.thermal.thermalSafetyMarginC} °C (≤{report.thermal.maxServiceTempC})
              </div>
            </div>
            <div className="p-2.5 bg-[#0c1017] border border-white/8 rounded-lg">
              <div className="text-[11px] text-slate-400">Von Mises Acoplado</div>
              <div className="font-mono-tabular text-base font-bold text-amber-300">
                {report.thermal.coupledVonMisesMpa} MPa
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500">
                SF Acoplado: {report.thermal.coupledSafetyFactor}×
              </div>
            </div>
          </div>

          <dl className="space-y-1 text-xs font-mono-tabular border-t border-white/8 pt-2.5">
            <div className="flex justify-between">
              <dt className="text-slate-400">Tensão Térmica Induzida</dt>
              <dd className="text-slate-200">{report.thermal.thermalStressMpa} MPa</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Deformação Térmica</dt>
              <dd className="text-slate-200">{report.thermal.thermalStrainPpm} ppm</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Número de Biot (Bi)</dt>
              <dd className="text-slate-200">{report.thermal.biotNumber}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">h Efetivo</dt>
              <dd className="text-slate-200">{report.thermal.effectiveConvectionWm2K} W/m²·K</dd>
            </div>
          </dl>
        </section>

        {/* Fluid Boundary */}
        <section className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wind className="w-4 h-4 text-sky-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                2. Camada Limite & Escoamento
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-mono-tabular font-semibold ${VERDICT_BADGE[report.fluid.verdict]}`}
            >
              {report.fluid.verdict}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 bg-[#0c1017] border border-white/8 rounded-lg">
              <div className="text-[11px] text-slate-400">Reynolds (Re)</div>
              <div className="font-mono-tabular text-base font-bold text-sky-300">
                {report.fluid.reynoldsNumber.toLocaleString('pt-BR')}
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500 uppercase">
                {report.fluid.regime}
              </div>
            </div>
            <div className="p-2.5 bg-[#0c1017] border border-white/8 rounded-lg">
              <div className="text-[11px] text-slate-400">Arrasto Estimado</div>
              <div className="font-mono-tabular text-base font-bold text-slate-100">
                {report.fluid.dragForceN} N
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500">
                q_din = {report.fluid.dynamicPressurePa} Pa
              </div>
            </div>
          </div>

          <dl className="space-y-1 text-xs font-mono-tabular border-t border-white/8 pt-2.5">
            <div className="flex justify-between">
              <dt className="text-slate-400">Meio Ativo</dt>
              <dd className="text-slate-200">{report.fluid.medium}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Velocidade</dt>
              <dd className="text-slate-200">{report.fluid.velocityMs} m/s</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Extração Térmica Convectiva</dt>
              <dd className="text-emerald-300">{report.fluid.heatRemovalEstimateW} W</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Área Superficial</dt>
              <dd className="text-slate-200">{report.surfaceAreaCm2} cm²</dd>
            </div>
          </dl>
        </section>

        {/* Modal Frequency & Resonance */}
        <section className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Waves className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                3. Análise Modal & Ressonância
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-mono-tabular font-semibold ${VERDICT_BADGE[report.modal.verdict]}`}
            >
              {report.modal.verdict}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 bg-[#0c1017] border border-white/8 rounded-lg">
              <div className="text-[11px] text-slate-400">1º Modo Natural (f₁)</div>
              <div className="font-mono-tabular text-base font-bold text-emerald-300">
                {report.modal.mode1Hz} Hz
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500">
                f₂={report.modal.mode2Hz} · f₃={report.modal.mode3Hz} Hz
              </div>
            </div>
            <div className="p-2.5 bg-[#0c1017] border border-white/8 rounded-lg">
              <div className="text-[11px] text-slate-400">Margem Ressonância</div>
              <div className="font-mono-tabular text-base font-bold text-slate-100">
                {report.modal.resonanceMarginPct}%
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500">
                Limite seguro ≥ 15%
              </div>
            </div>
          </div>

          <dl className="space-y-1 text-xs font-mono-tabular border-t border-white/8 pt-2.5">
            <div className="flex justify-between">
              <dt className="text-slate-400">Excitação 1× / 2× Harmônico</dt>
              <dd className="text-slate-200">
                {report.modal.excitationHz} Hz / {report.modal.harmonic2xHz} Hz
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Rigidez Equivalente</dt>
              <dd className="text-slate-200">{report.modal.effectiveStiffnessNPerMm} N/mm</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Massa Modal Efetiva</dt>
              <dd className="text-slate-200">{report.modal.effectiveModalMassKg} kg</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Carregamento FEA Base</dt>
              <dd className="text-slate-200">{feaSettings.loadNewtons} N</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* 3D Assembly Interference + NURBS Continuity + Virtual Twin + Solver Decks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Box className="w-4 h-4 text-sky-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                4. Montagem 3D (Interferência) &amp; Continuidade NURBS G2
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-mono-tabular font-semibold ${VERDICT_BADGE[assemblyAnalysis.overallVerdict]}`}
            >
              {assemblyAnalysis.overallVerdict}
            </span>
          </div>

          <label className="block text-xs space-y-1">
            <span className="text-slate-400">Folga / Sobreposição de Teste no Mate Axial (mm)</span>
            <input
              type="number"
              step={0.5}
              value={clearanceGapMm}
              onChange={(e) => setClearanceGapMm(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 bg-[#0c1017] border border-white/15 rounded-lg font-mono-tabular text-slate-100 outline-none focus:border-sky-400"
            />
          </label>

          <dl className="space-y-1 text-xs font-mono-tabular border-t border-white/8 pt-2.5">
            <div className="flex justify-between">
              <dt className="text-slate-400">Colisões AABB / Resíduo Mate</dt>
              <dd className="text-slate-200">
                {assemblyAnalysis.collisionCount} colisão(ões) · Δ={assemblyAnalysis.maxConstraintResidualMm} mm
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Continuidade Superfície NURBS</dt>
              <dd className="text-emerald-300">
                {surfaceContinuity.continuityClass} · Class-A {surfaceContinuity.classAScorePct}%
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Salto Tangente G1 / Curvatura G2</dt>
              <dd className="text-slate-200">
                {surfaceContinuity.g1MaxTangentJumpDeg}° / Δκ={surfaceContinuity.g2MaxCurvatureDelta}
              </dd>
            </div>
          </dl>
        </section>

        <section className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                5. Gêmeo Virtual (Loop Fechado &amp; Palmgren-Miner)
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded border border-sky-400/40 bg-sky-500/12 text-sky-200 text-[11px] font-mono-tabular">
              {localTwin.healthStatus}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1 block">
              <span className="text-slate-400">Fuso (°C)</span>
              <input
                type="number"
                value={twinTempC}
                onChange={(e) => setTwinTempC(Number(e.target.value) || 0)}
                className="w-full px-2 py-1 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-slate-400">Vibração (mm/s)</span>
              <input
                type="number"
                step={0.2}
                value={twinVibMmS}
                onChange={(e) => setTwinVibMmS(Number(e.target.value) || 0)}
                className="w-full px-2 py-1 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-slate-400">Corrente (A)</span>
              <input
                type="number"
                step={0.5}
                value={twinCurrentA}
                onChange={(e) => setTwinCurrentA(Number(e.target.value) || 0)}
                className="w-full px-2 py-1 bg-[#0c1017] border border-white/15 rounded font-mono-tabular text-slate-100"
              />
            </label>
          </div>

          <div className="flex items-center justify-between text-xs font-mono-tabular pt-1">
            <span className="text-slate-300">
              Vida útil: {localTwin.remainingLifePct}% · Derating: {localTwin.thermalDeratePct}%
            </span>
            <button
              type="button"
              onClick={() => void handleIngestTwinTelemetry()}
              className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
            >
              Registrar Tick SQLite
            </button>
          </div>
        </section>
      </div>

      {/* External Solver Decks (CalculiX .inp / FreeCAD / CAMotics) */}
      <div className="p-4 bg-[#111620] border border-white/10 rounded-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-sky-400" />
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Decks MEF 3D / CAM Exportáveis (CalculiX · FreeCAD · CAMotics)
            </h3>
          </div>
          <button
            type="button"
            disabled={exportingDecks}
            onClick={() => void handleGenerateSolverDecks()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exportingDecks ? 'Gerando Decks...' : 'Gerar Decks (.inp / .py / .xml)'}
          </button>
        </div>

        {toolchainProbe && (
          <div className="flex flex-wrap gap-2 text-[11px] font-mono-tabular">
            {Object.entries(toolchainProbe.binaries).map(([k, v]) => (
              <span
                key={k}
                className={`px-2 py-0.5 rounded border ${
                  v.installed
                    ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                }`}
              >
                {k}: {v.installed ? v.path : 'NOT_INSTALLED (pronto no Docker.engineering)'}
              </span>
            ))}
          </div>
        )}

        {decks && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(new Blob([decks.calculixInp], { type: 'text/plain' }), 'parametrix_calculix.inp')
              }
              className="px-2.5 py-1.5 rounded border border-sky-400/40 bg-sky-500/10 text-sky-200 cursor-pointer"
            >
              Baixar CalculiX .inp
            </button>
            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(new Blob([decks.freecadMacroPy], { type: 'text/x-python' }), 'parametrix_freecad.py')
              }
              className="px-2.5 py-1.5 rounded border border-sky-400/40 bg-sky-500/10 text-sky-200 cursor-pointer"
            >
              Baixar Macro FreeCAD .py
            </button>
            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(new Blob([decks.camoticsXml], { type: 'application/xml' }), 'parametrix_camotics.xml')
              }
              className="px-2.5 py-1.5 rounded border border-sky-400/40 bg-sky-500/10 text-sky-200 cursor-pointer"
            >
              Baixar CAMotics .xml
            </button>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              {decks.deckSha256}
            </span>
          </div>
        )}
      </div>

      {/* Honest Caveats */}
      <div className="p-4 bg-[#111620] border border-amber-400/30 rounded-xl space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          Escopo Numérico & Limites do Solver Multifísico
        </div>
        <ul className="space-y-1 text-xs text-slate-300">
          {report.honestCaveats.map((caveat, i) => (
            <li key={i} className="flex items-start gap-2">
              <Gauge className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <span>{caveat}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
