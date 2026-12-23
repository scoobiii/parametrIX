import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve } from 'node:path';

let PORT = 3111;
let URL = `http://127.0.0.1:${PORT}`;
const TOKEN = 'token-de-teste';
let proc: ChildProcess;
const T = { 'cf-connecting-ip': '9.9.9.9' }; // simula chegada pelo tunel
const rpc = (body: any, headers: any = {}) => fetch(`${URL}/api/mcp`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const list = { jsonrpc: '2.0', id: 1, method: 'tools/list' };

async function pickFreePort(): Promise<number> {
  return new Promise((res, rej) => {
    const srv = createServer();
    srv.unref();
    srv.on('error', rej);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 3111;
      srv.close(() => res(port));
    });
  });
}

beforeAll(async () => {
  PORT = await pickFreePort();
  URL = `http://127.0.0.1:${PORT}`;
  proc = spawn(process.execPath, [resolve(process.cwd(), 'node_modules/tsx/dist/cli.mjs'), 'server.ts'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT), MCP_TOKEN: TOKEN, MCP_MAX_INFLIGHT: '2' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(URL)).ok) return; } catch {} await new Promise(r => setTimeout(r, 500)); }
  throw new Error('servidor nao subiu');
}, 40000);
afterAll(() => { proc?.kill('SIGTERM'); });

describe('integracao MCP', () => {
  it('tools/list local', async () => {
    const j: any = await (await rpc(list)).json();
    expect(j.result.tools.length).toBeGreaterThan(0);
  });
  it('nurbs_metrics com params padrao', async () => {
    const j: any = await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/call',
      params: { name: 'cad_evaluate_nurbs_metrics', arguments: {} } })).json();
    expect(j.result).toBeDefined();
  });
  it('briefing sem base64Data = erro -32602', async () => {
    const j: any = await (await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call',
      params: { name: 'cad_inspect_ipt_step_briefing', arguments: {} } })).json();
    expect(j.error?.code).toBe(-32602);
  });
  it('JSON malformado nao derruba (4xx)', async () => {
    const r = await fetch(`${URL}/api/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Connection: 'close' },
      body: '{x',
    });
    expect(r.status).toBeLessThan(500);
    expect((await rpc(list)).status).toBe(200);
  });
  it('/metrics local expone mcp_requests_total', async () => {
    const text = await (await fetch(`${URL}/metrics`, { headers: { Connection: 'close' } })).text();
    expect(text).toContain('mcp_requests_total');
  });
  it('CD1 Vision & QField via MCP JSON-RPC 2.0 (state, ingest, anti-scraping zip, register, export)', async () => {
    const stateRes: any = await (await rpc({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: { name: 'cd1_vision_get_state', arguments: {} },
    })).json();
    expect(stateRes.error, JSON.stringify(stateRes)).toBeUndefined();
    expect(stateRes.result?.structuredContent?.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);
    expect(stateRes.result?.structuredContent?.state?.toolchain?.length).toBe(9);

    const gpBlocked: any = await (await rpc({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: {
        name: 'cd1_vision_inspect_zip',
        arguments: { sourceUrl: 'https://photos.app.goo.gl/skutuskU4E2Peijr7' },
      },
    })).json();
    expect(gpBlocked.error?.code).toBe(-32602);
    expect(gpBlocked.error?.message).toContain('BLOCKED_GOOGLE_PHOTOS_SCRAPING');

    const qfRes: any = await (await rpc({
      jsonrpc: '2.0',
      id: 12,
      method: 'tools/call',
      params: {
        name: 'cd1_qfield_ingest_geojson',
        arguments: {
          persist: false,
          geojson: {
            type: 'FeatureCollection',
            name: 'QField_Test_CD1',
            features: [
              {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [-46.7712, -23.5089] },
                properties: { label: 'Pilar MCP QField', objectClass: 'pilar', sectorId: 'BUILDING_A_LEVEL_00' },
              },
            ],
          },
        },
      },
    })).json();
    expect(qfRes.error, JSON.stringify(qfRes)).toBeUndefined();
    expect(qfRes.result?.structuredContent?.importedCount).toBe(1);
    expect(qfRes.result?.structuredContent?.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);

    const regRes: any = await (await rpc({
      jsonrpc: '2.0',
      id: 13,
      method: 'tools/call',
      params: {
        name: 'cd1_vision_register_object',
        arguments: {
          label: 'Evaporadora MCP Sem Escala',
          objectClass: 'evaporadora',
          sourcePhotoFilename: 'IMG_MCP_01.jpg',
          sourcePhotoSha256: 'a'.repeat(64),
          scaleSituation: 'no-metric-reference',
          claimedMetricApproved: true,
        },
      },
    })).json();
    expect(regRes.error, JSON.stringify(regRes)).toBeUndefined();
    expect(regRes.result?.structuredContent?.evaluation?.metricValidationStatus).toBe('FAIL');
    expect(regRes.result?.structuredContent?.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);

    const expRes: any = await (await rpc({
      jsonrpc: '2.0',
      id: 14,
      method: 'tools/call',
      params: { name: 'cd1_vision_export_artifacts', arguments: { format: 'qfield-geojson' } },
    })).json();
    expect(expRes.error, JSON.stringify(expRes)).toBeUndefined();
    expect(expRes.result?.structuredContent?.artifact?.type).toBe('FeatureCollection');
    expect(expRes.result?.structuredContent?.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);
  });

  it('Biblioteca ParametrIX unificada via MCP e REST (todo projeto + CD1)', async () => {
    const regProj: any = await (await rpc({
      jsonrpc: '2.0',
      id: 20,
      method: 'tools/call',
      params: {
        name: 'parametrix_library_register_project',
        arguments: {
          name: 'Projeto CD1 Bloco A Dutos MCP',
          presetId: 'preset-cd1-gpa-osasco',
          segment: 'architecture',
        },
      },
    })).json();
    expect(regProj.error, JSON.stringify(regProj)).toBeUndefined();
    expect(regProj.result?.structuredContent?.project?.name).toBe('Projeto CD1 Bloco A Dutos MCP');
    expect(regProj.result?.structuredContent?.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);

    const listLib: any = await (await rpc({
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: { name: 'parametrix_library_list', arguments: { origin: 'all' } },
    })).json();
    expect(listLib.error, JSON.stringify(listLib)).toBeUndefined();
    expect(listLib.result?.structuredContent?.hasCd1Library).toBe(true);
    expect(listLib.result?.structuredContent?.presetsCount).toBe(13);
    expect(listLib.result?.structuredContent?.savedProjectsCount).toBeGreaterThanOrEqual(1);
    expect(
      listLib.result?.structuredContent?.entries?.some((e: any) => e.title === 'Projeto CD1 Bloco A Dutos MCP')
    ).toBe(true);
    expect(listLib.result?.structuredContent?.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);

    const restLib: any = await (await fetch(`${URL}/api/library/unified?origin=cd1-field-library`)).json();
    expect(restLib.hasCd1Library).toBe(true);
    expect(restLib.entries?.length).toBe(1);
    expect(restLib.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);
  });

  it('Agentes Ao Vivo Astra/Fable via REST e MCP (10 ferramentas + Ed25519)', async () => {
    const listRes: any = await (await fetch(`${URL}/api/live-agents`)).json();
    expect(listRes.count).toBe(6);

    const runRes: any = await (await fetch(`${URL}/api/live-agents/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: 'agent-astra-fable-orchestrator' }),
    })).json();
    expect(runRes.mission?.stepsTotal).toBe(10);
    expect(runRes.mission?.stepsSucceeded).toBe(10);
    expect(runRes.mission?.ed25519Verified).toBe(runRes.mission?.ed25519Checked);
    expect(runRes.mission?.ed25519Verified).toBeGreaterThanOrEqual(4);
    expect(runRes.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);

    const mcpAgent: any = await (await rpc({
      jsonrpc: '2.0',
      id: 22,
      method: 'tools/call',
      params: { name: 'parametrix_live_agent_run', arguments: { agentId: 'agent-library-curator' } },
    })).json();
    expect(mcpAgent.error, JSON.stringify(mcpAgent)).toBeUndefined();
    expect(mcpAgent.result?.structuredContent?.mission?.stepsSucceeded).toBe(1);
    expect(mcpAgent.result?.structuredContent?.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);
  });

  it('100% Docs (/llms.txt + onboarding) e 100% Conectores (20/20 + Ed25519)', async () => {
    const toolsResp: any = await (await rpc(list)).json();
    const toolNames: string[] = (toolsResp.result?.tools ?? []).map((t: any) => t.name);
    expect(toolNames.length).toBeGreaterThanOrEqual(38);

    const llmsTxt = await (await fetch(`${URL}/llms.txt`)).text();
    const missingInLlms = toolNames.filter((name) => !llmsTxt.includes(name));
    expect(missingInLlms).toEqual([]);

    const onboarding: any = await (await fetch(`${URL}/api/agent/onboarding`)).json();
    expect(onboarding.liveAgentsIntegration?.agentsCount).toBe(6);
    expect(onboarding.connectorsIntegration?.connectorsCount).toBe(20);
    expect(onboarding.harnessIntegration?.runEndpoint).toContain('/api/harness/run');

    const auditAll: any = await (await fetch(`${URL}/api/connectors/audit-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: { source: 'integration-test' } }),
    })).json();
    expect(auditAll.ok).toBe(true);
    expect(auditAll.passed).toBe(20);
    expect(auditAll.total).toBe(20);
    expect(auditAll.vucCertificate?.vuc_id).toMatch(/^VUC-ED25519-/);

    const verifyResp: any = await (await fetch(`${URL}/api/vuc/formal-verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ certificate: auditAll.vucCertificate }),
    })).json();
    expect(verifyResp.valid).toBe(true);

    const onboardResp: any = await (await fetch(`${URL}/api/system/onboard-profile`)).json();
    expect(onboardResp.profile?.schema).toBe('parametrix.platform-onboard.v3');
    expect(onboardResp.profile?.supported).toBe(true);
    expect(onboardResp.certificate?.vuc_id).toMatch(/^VUC-ED25519-/);
  });
});

describe('seguranca (via tunel simulado)', () => {
  it.each([['/'], ['/metrics'], ['/api/mcp/ramdisk-start'], ['/api/mcp/colab-gcloud-bridge'], ['/api/rag-mcp-agent']])(
    '%s = 404 pelo tunel', async (p) => {
      for (const m of ['GET', 'POST']) expect((await fetch(URL + p, { method: m, headers: T })).status).toBe(404);
    });
  it('sem token 401; token errado 401; token certo 200', async () => {
    expect((await rpc(list, T)).status).toBe(401);
    expect((await rpc(list, { ...T, Authorization: 'Bearer x' })).status).toBe(401);
    expect((await rpc(list, { ...T, Authorization: `Bearer ${TOKEN}` })).status).toBe(200);
  });
  it('payload gigante nao derruba o servidor', async () => {
    const big = 'A'.repeat(60 * 1024 * 1024);
    await fetch(`${URL}/api/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call',
        params: { name: 'cad_inspect_ipt_step_briefing', arguments: { base64Data: big } } }) }).catch(() => {});
    expect((await rpc(list)).status).toBe(200);
  }, 30000);
});

describe('stress / performance', () => {
  it('limite de concorrencia gera 429 sem erro 5xx inesperado', async () => {
    const heavy = { jsonrpc: '2.0', id: 4, method: 'tools/call',
      params: { name: 'cad_evaluate_nurbs_metrics', arguments: {} } };
    const rs = await Promise.all(Array.from({ length: 80 }, () => rpc(heavy)));
    const codes = rs.map(r => r.status);
    expect(codes.every(c => [200, 429, 503].includes(c))).toBe(true);
    expect(codes).toContain(200);
  }, 30000);
  it('tools/list: p95 < 50 ms em 200 chamadas sequenciais', async () => {
    const t: number[] = [];
    for (let i = 0; i < 200; i++) { const s = performance.now(); await rpc(list); t.push(performance.now() - s); }
    t.sort((a, b) => a - b); expect(t[Math.floor(t.length * 0.95)]).toBeLessThan(50);
  }, 30000);
});
