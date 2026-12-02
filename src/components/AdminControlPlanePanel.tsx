/**
 * GOS3
 * file: AdminControlPlanePanel.tsx
 * responsibility: ADM control-plane HMI for environment diagnostics, agent governance and turbine-lab readiness
 * owner: turbix-platform / parametrIX-integration
 * version: 0.1.0
 * date: 2026-12-02
 * directory: src/components
 * status: experimental
 * tests: component, accessibility, integration, failure-state
 * gates: gos3-header, mock-detector, coverage-100-lines-branches, vuc
 * consumers: ParametrIX ADM, HIX agent governance, VUC evidence workflow
 * notes: Diagnostics are read-only; no database secret handling or physical test-bench control is implemented.
 */

import { useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Database, Gauge, LockKeyhole,
  Microscope, Network, RefreshCw, ShieldCheck, Thermometer, Wrench,
} from 'lucide-react';

type CheckState = 'idle' | 'checking' | 'pass' | 'fail' | 'unverified';
type Probe = { label: string; state: CheckState; detail: string };

const AGENTS = [
  ['ADM-ENV', 'Administrador de ambiente', 'SO, ARM64/x64, runtime, CPU/RAM, paths e variáveis não secretas.'],
  ['ADM-REPO', 'Guardião do repositório', 'Branch, PR, integridade Git, licenças, proveniência e arquivos de configuração.'],
  ['ADM-DEPS', 'Gestor de dependências', 'Lockfile, SBOM, CVEs, compatibilidade e instalação reproduzível.'],
  ['ADM-DB', 'Administrador de banco', 'Migrações, isolamento de testes, backup, restore e permissões.'],
  ['CAD-AGENT', 'Engenharia CAD', 'Geometria paramétrica, NURBS, STEP, malhas e desenho técnico.'],
  ['CAE-AGENT', 'Engenharia CAE', 'FEA, CFD, térmica, fadiga, incerteza e correlação experimental.'],
  ['CAM-AGENT', 'Manufatura CAM', 'BOM, toolpaths, pós-processadores, máquina e execução autorizada.'],
  ['ERP-AGENT', 'Operações ERP', 'Ordens, materiais, compras, estoque, custos e rastreabilidade.'],
  ['LAB-DYNO', 'Responsável pelo dinamômetro', 'Calibração, torque, rotação, potência, aquisição e intertravamentos.'],
  ['LAB-CLIMATE', 'Responsável pela câmara climática', 'Calibração, uniformidade, rampas, estabilização e limites ambientais.'],
  ['LAB-DATA', 'Metrologia e dados', 'Sensores, sincronização, incerteza, séries temporais e cadeia de custódia.'],
  ['VUC', 'Validator Universal Connector', 'Verificação independente, hashes, proveniência, evidências e PASS/FAIL/UNVERIFIED.'],
] as const;

const LAB_DEVICES = [
  { id: 'dyno', title: 'Dinamômetro de turbina', icon: Gauge, state: 'ADAPTADOR NÃO CONECTADO', details: 'Torque, RPM, potência, célula de carga, freio, overspeed e parada de emergência.' },
  { id: 'climate', title: 'Câmara climática', icon: Thermometer, state: 'ADAPTADOR NÃO CONECTADO', details: 'Temperatura, umidade quando aplicável, uniformidade, rampas, soak e intertravamentos.' },
  { id: 'daq', title: 'Aquisição e metrologia', icon: Activity, state: 'ADAPTADOR NÃO CONECTADO', details: 'Pressão, temperatura, vibração, vazão, combustível, sincronização e certificados de calibração.' },
] as const;

export function AdminControlPlanePanel() {
  const [busy, setBusy] = useState(false);
  const [probes, setProbes] = useState<Probe[]>([
    { label: 'Recursos do host', state: 'unverified', detail: 'Diagnóstico ainda não executado.' },
    { label: 'Onboarding de agentes', state: 'unverified', detail: 'Diagnóstico ainda não executado.' },
    { label: 'Estado SQLite', state: 'unverified', detail: 'Diagnóstico ainda não executado.' },
  ]);

  const runDiagnostics = async () => {
    setBusy(true);
    const checks: Array<[string, string]> = [
      ['Recursos do host', '/api/system/resources'],
      ['Onboarding de agentes', '/api/agent/onboarding'],
      ['Estado SQLite', '/api/sqlite/state'],
    ];
    const results: Probe[] = await Promise.all(checks.map(async ([label, url]) => {
      try {
        const response = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (!response.ok) return { label, state: 'fail', detail: 'HTTP ' + response.status };
        const payload: unknown = await response.json();
        const keys = payload && typeof payload === 'object' ? Object.keys(payload as Record<string, unknown>) : [];
        return { label, state: 'pass', detail: 'Endpoint respondeu; campos: ' + (keys.slice(0, 8).join(', ') || 'resposta JSON') };
      } catch {
        return { label, state: 'unverified', detail: 'Sem resposta. Verifique o servidor e repita.' };
      }
    }));
    setProbes(results);
    setBusy(false);
  };

  const statusIcon = (state: CheckState) => state === 'pass'
    ? <CheckCircle2 className="w-4 h-4 text-emerald-400" />
    : state === 'fail'
      ? <AlertTriangle className="w-4 h-4 text-rose-400" />
      : <AlertTriangle className="w-4 h-4 text-amber-400" />;

  return (
    <section className="w-full h-full overflow-y-auto bg-[#0b1018] text-slate-100 p-4 md:p-6 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sky-300 text-xs font-semibold uppercase tracking-[0.18em]">
            <ShieldCheck className="w-4 h-4" /> Control Plane · ADM
          </div>
          <h1 className="text-2xl md:text-3xl font-bold mt-2">Administração do ParametrIX</h1>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">Configuração do ambiente, governança dos agentes, banco de testes, engenharia e laboratório de turbinas. Ações críticas permanecem bloqueadas até autenticação, adaptadores e gates independentes estarem ativos.</p>
        </div>
        <button type="button" onClick={runDiagnostics} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/10 px-4 py-3 text-sm font-semibold text-sky-200 disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> {busy ? 'Verificando…' : 'Diagnosticar ambiente'}
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {probes.map((probe) => (
          <article key={probe.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">{statusIcon(probe.state)}{probe.label}</div>
            <p className="text-xs text-slate-400 mt-2">{probe.detail}</p>
            <p className="text-[10px] uppercase tracking-wider text-slate-500 mt-3">{probe.state}</p>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.05] p-4 md:p-5">
        <div className="flex items-center gap-2 font-semibold text-amber-200"><LockKeyhole className="w-4 h-4" /> Banco de dados · ambiente de testes</div>
        <p className="text-sm text-slate-300 mt-2">A conexão de teste exige autenticação administrativa. Este painel não solicita nem armazena senha: o endpoint seguro de teste, cofre de segredos, RBAC e auditoria precisam ser implementados no servidor antes de habilitar conexão, migração, reset ou restauração.</p>
        <div className="grid sm:grid-cols-2 gap-2 mt-4 text-xs">
          <div className="rounded-lg bg-black/20 p-3">SQLite local · <strong>diagnóstico somente leitura</strong></div>
          <div className="rounded-lg bg-black/20 p-3">Banco externo · <strong>credencial via secret manager</strong></div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2"><Network className="w-5 h-5 text-sky-300" /><h2 className="text-lg font-bold">Agentes e responsabilidades</h2></div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {AGENTS.map(([id, name, responsibility]) => (
            <article key={id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-2"><span className="text-xs font-mono text-sky-300">{id}</span><span className="text-[10px] text-amber-300">PAPEL DEFINIDO</span></div>
              <h3 className="font-semibold mt-2">{name}</h3>
              <p className="text-xs leading-relaxed text-slate-400 mt-1">{responsibility}</p>
            </article>
          ))}
        </div>
        <p className="text-xs text-slate-500">Este catálogo define papéis e limites; não declara agentes HIX provisionados ou executando. Cada agente deve receber somente ferramentas e permissões necessárias, com aprovação humana para operações críticas.</p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2"><Microscope className="w-5 h-5 text-sky-300" /><h2 className="text-lg font-bold">Laboratório de turbinas · instrumentação</h2></div>
        <div className="grid lg:grid-cols-3 gap-3">
          {LAB_DEVICES.map((device) => {
            const Icon = device.icon;
            return <article key={device.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center gap-2"><Icon className="w-5 h-5 text-sky-300" /><h3 className="font-semibold">{device.title}</h3></div>
              <p className="text-[10px] tracking-wider text-amber-300 mt-3">{device.state}</p>
              <p className="text-xs text-slate-400 mt-2">{device.details}</p>
            </article>;
          })}
        </div>
        <div className="rounded-xl border border-white/10 p-4">
          <h3 className="font-semibold flex items-center gap-2"><Wrench className="w-4 h-4 text-sky-300" /> Matriz de ensaios</h3>
          <p className="text-sm text-slate-300 mt-2">Perfis separados para condição de referência ISO aplicável e envelopes de operação quente/frio definidos pelo projeto, fabricante e instalação. Registrar rampas, estabilização, pontos de operação, limites de abortagem, calibração, incerteza e cadeia de custódia.</p>
          <p className="text-xs text-amber-200 mt-2">Não iniciar ensaio real por este painel: faltam identificação e calibração dos instrumentos, intertravamentos, análise de risco e integração validada com o controlador da bancada.</p>
        </div>
      </section>

      <section className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.04] p-4">
        <div className="flex items-center gap-2 font-semibold text-emerald-200"><Database className="w-4 h-4" /> Integração VUC</div>
        <p className="text-sm text-slate-300 mt-2">O VUC atua como verificador independente: PASS somente com evidência verificável; FAIL para violação demonstrada; UNVERIFIED para ausência de dados, instrumento desconectado ou prova incompleta. Cobertura de testes não substitui validação física, calibração ou certificação.</p>
      </section>
    </section>
  );
}
