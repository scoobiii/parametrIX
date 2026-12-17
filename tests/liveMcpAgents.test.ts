import { describe, expect, it } from 'vitest';
import {
  LIVE_MCP_AGENTS_CATALOG,
  buildAgentExecutionPlan,
  createHttpMcpTransport,
  getLiveMcpAgentSpec,
  runLiveMcpAgent,
  type LiveMcpAgentId,
  type LiveMcpTransport,
} from '../src/kernel/liveMcpAgents';

describe('liveMcpAgents (100% coverage)', () => {
  it('exposes all 6 live agents and builds deterministic plans for each', () => {
    expect(LIVE_MCP_AGENTS_CATALOG).toHaveLength(6);
    expect(getLiveMcpAgentSpec('agent-astra-fable-orchestrator')?.mode).toBe('orchestrator');
    expect(getLiveMcpAgentSpec('unknown-agent')).toBeUndefined();

    expect(buildAgentExecutionPlan('agent-library-curator', { query: 'CD1' })[0].arguments).toEqual({
      origin: 'all',
      query: 'CD1',
    });
    expect(buildAgentExecutionPlan('agent-cad-nurbs-metrology')).toHaveLength(3);
    expect(
      buildAgentExecutionPlan('agent-cae-multiphysics', { loadNewtons: 8200 })[0].arguments
    ).toEqual({ feaSettings: { loadNewtons: 8200, targetSafetyFactor: 2.0 } });
    expect(buildAgentExecutionPlan('agent-cam-plm-auditor')).toHaveLength(2);
    expect(
      buildAgentExecutionPlan('agent-cd1-vision-qfield', { exportFormat: 'dxf' })[1].arguments
    ).toEqual({ format: 'dxf' });
    expect(buildAgentExecutionPlan('agent-astra-fable-orchestrator')).toHaveLength(10);
  });

  it('executes full orchestrator mission with verified Ed25519 certificates and honest verdicts', async () => {
    const transport: LiveMcpTransport = {
      async callTool(toolName) {
        switch (toolName) {
          case 'parametrix_library_list':
            return {
              ok: true,
              durationMs: 12,
              errorMessage: null,
              data: { totalEntries: 15, savedProjectsCount: 2, certificate: { vuc_id: 'VUC-ED25519-LIB' } },
            };
          case 'cad_get_bbox':
            return {
              ok: true,
              durationMs: 8,
              errorMessage: null,
              data: { volumeCm3: 166.35, surfaceAreaCm2: 302.45, triangleCount: 2496, formalVuc: { vuc_id: 'VUC-ED25519-BBOX' } },
            };
          case 'cad_evaluate_nurbs_metrics':
            return { ok: true, durationMs: 6, errorMessage: null, data: { surfaceAreaCm2: 302.45, triangleCount: 2496 } };
          case 'cad_get_scoobiii_vuc_proof':
            return { ok: true, durationMs: 5, errorMessage: null, data: { vucHash: 'VUC-SCOOBIII' } };
          case 'cad_run_structural_fea':
            return { ok: true, durationMs: 11, errorMessage: null, data: { safetyFactor: 4.2 } };
          case 'cae_run_multiphysics':
            return { ok: true, durationMs: 14, errorMessage: null, data: { verdict: 'FAIL' } };
          case 'cam_certify_release':
            return { ok: true, durationMs: 9, errorMessage: null, data: { releaseVerdict: 'PRE_VERIFIED_AWAITING_SHOPFLOOR', canExecuteOnMachine: false } };
          case 'plm_audit_standards':
            return { ok: true, durationMs: 7, errorMessage: null, data: { summary: { overallComplianceVerdict: 'FAIL', passCount: 2, unverifiedCount: 3, failCount: 1 } } };
          case 'cd1_vision_get_state':
            return { ok: true, durationMs: 15, errorMessage: null, data: { audit: { overallStatus: 'FAIL', totalPhotos: 0, totalObjects: 4, installedToolsCount: 0 }, certificate: { vuc_id: 'VUC-ED25519-CD1' } } };
          case 'cd1_vision_export_artifacts':
            return { ok: true, durationMs: 10, errorMessage: null, data: { format: 'qfield-geojson', artifact: { type: 'FeatureCollection', features: [{ id: 1 }] }, certificate: { vuc_id: 'VUC-ED25519-QF' } } };
          default:
            return { ok: true, durationMs: 1, errorMessage: null, data: {} };
        }
      },
      async verifyCertificate() {
        return { valid: true, reason: 'ok' };
      },
    };

    const report = await runLiveMcpAgent({
      agentId: 'agent-astra-fable-orchestrator',
      transport,
      nowIso: '2026-12-16T12:00:00.000Z',
    });

    expect(report.overallStatus).toBe('FAIL');
    expect(report.stepsTotal).toBe(10);
    expect(report.stepsSucceeded).toBe(10);
    expect(report.ed25519Checked).toBe(4);
    expect(report.ed25519Verified).toBe(4);
    expect(report.vucProof.vucHash).toMatch(/^VUC-/);
    expect(report.ttsSummaryPtBr).toContain('10 de 10');
  });

  it('covers PASS, UNVERIFIED, BLOCKED, FAIL, rejected Ed25519, empty data, and error branches', async () => {
    await expect(
      runLiveMcpAgent({
        agentId: 'invalid-id' as LiveMcpAgentId,
        transport: { callTool: async () => ({ ok: true, durationMs: 1, data: null, errorMessage: null }) },
      })
    ).rejects.toThrow('Agente MCP desconhecido');

    // All PASS path (CAM PASS + PLM PASS + CD1 PASS + export without features array)
    const passTransport: LiveMcpTransport = {
      async callTool(toolName) {
        if (toolName === 'cam_certify_release') {
          return { ok: true, durationMs: 2, errorMessage: null, data: { releaseVerdict: 'APPROVED', canExecuteOnMachine: true } };
        }
        if (toolName === 'plm_audit_standards') {
          return { ok: true, durationMs: 2, errorMessage: null, data: { summary: { overallComplianceVerdict: 'PASS', passCount: 6, unverifiedCount: 0, failCount: 0 } } };
        }
        if (toolName === 'cd1_vision_get_state') {
          return { ok: true, durationMs: 2, errorMessage: null, data: { audit: { overallStatus: 'PASS', totalPhotos: 5, totalObjects: 3, installedToolsCount: 9 }, certificate: { vuc_id: 'VUC-ED25519-OK' } } };
        }
        if (toolName === 'cd1_vision_export_artifacts') {
          return { ok: true, durationMs: 2, errorMessage: null, data: { format: 'dxf', artifact: { content: '0\nEOF' }, certificate: { vuc_id: 'VUC-ED25519-DXF' } } };
        }
        return { ok: true, durationMs: 2, errorMessage: null, data: {} };
      },
      async verifyCertificate() {
        return { valid: true, reason: 'ok' };
      },
    };
    const camPass = await runLiveMcpAgent({ agentId: 'agent-cam-plm-auditor', transport: passTransport });
    expect(camPass.overallStatus).toBe('PASS');
    const cd1Pass = await runLiveMcpAgent({ agentId: 'agent-cd1-vision-qfield', transport: passTransport });
    expect(cd1Pass.overallStatus).toBe('PASS');
    expect(cd1Pass.steps[1].summary).toContain('artefato emitido');

    // UNVERIFIED defaults & missing fields
    const unverifiedTransport: LiveMcpTransport = {
      async callTool(toolName) {
        if (toolName === 'cam_certify_release' || toolName === 'plm_audit_standards' || toolName === 'cd1_vision_get_state') {
          return { ok: true, durationMs: 2, errorMessage: null, data: {} };
        }
        if (toolName === 'cd1_vision_export_artifacts') {
          return { ok: true, durationMs: 2, errorMessage: null, data: {} };
        }
        return { ok: true, durationMs: 2, errorMessage: null, data: null };
      },
    };
    const camUnv = await runLiveMcpAgent({ agentId: 'agent-cam-plm-auditor', transport: unverifiedTransport });
    expect(camUnv.overallStatus).toBe('BLOCKED');
    const cd1Unv = await runLiveMcpAgent({ agentId: 'agent-cd1-vision-qfield', transport: unverifiedTransport });
    expect(cd1Unv.overallStatus).toBe('UNVERIFIED');
    const libEmpty = await runLiveMcpAgent({ agentId: 'agent-library-curator', transport: unverifiedTransport });
    expect(libEmpty.overallStatus).toBe('UNVERIFIED');

    // Rejected Ed25519 certificate -> FAIL
    const badSigTransport: LiveMcpTransport = {
      async callTool() {
        return { ok: true, durationMs: 3, errorMessage: null, data: { certificate: { vuc_id: 'VUC-ED25519-BAD' } } };
      },
      async verifyCertificate() {
        return { valid: false, reason: 'bad signature' };
      },
    };
    const badSig = await runLiveMcpAgent({ agentId: 'agent-library-curator', transport: badSigTransport });
    expect(badSig.overallStatus).toBe('FAIL');
    expect(badSig.steps[0].summary).toContain('assinatura Ed25519 rejeitada');

    // Tool error & thrown errors (Error and non-Error) + missing default numeric fields
    let callIdx = 0;
    const errorTransport: LiveMcpTransport = {
      async callTool() {
        callIdx++;
        if (callIdx === 1) return { ok: false, durationMs: 4, errorMessage: null, data: null };
        if (callIdx === 2) throw new Error('socket timeout');
        throw 'raw transport crash';
      },
    };
    const errReport = await runLiveMcpAgent({ agentId: 'agent-cad-nurbs-metrology', transport: errorTransport, maxConcurrency: 1 });
    expect(errReport.overallStatus).toBe('ERROR');
    expect(errReport.steps[0].errorMessage).toBe('Falha na chamada MCP.');
    expect(errReport.steps[1].errorMessage).toBe('socket timeout');
    expect(errReport.steps[2].errorMessage).toBe('raw transport crash');

    // Defaults for parametrix_library_list / cad_get_bbox / cad_evaluate_nurbs_metrics with empty {}
    const emptyObjTransport: LiveMcpTransport = {
      async callTool() {
        return { ok: true, durationMs: 1, errorMessage: null, data: {} };
      },
    };
    expect((await runLiveMcpAgent({ agentId: 'agent-library-curator', transport: emptyObjTransport })).overallStatus).toBe('PASS');
    expect((await runLiveMcpAgent({ agentId: 'agent-cad-nurbs-metrology', transport: emptyObjTransport })).overallStatus).toBe('PASS');
  });

  it('exercises createHttpMcpTransport across structuredContent, text JSON, raw text, HTTP/RPC errors, and formal-verify', async () => {
    const responses: Array<{ ok: boolean; status: number; body: unknown }> = [
      { ok: true, status: 200, body: { result: { structuredContent: { totalEntries: 15 } } } },
      { ok: true, status: 200, body: { result: { content: [{ text: '{"volumeCm3":10}' }] } } },
      { ok: true, status: 200, body: { result: { content: [{ text: 'not-json' }] } } },
      { ok: true, status: 200, body: { result: {} } },
      { ok: true, status: 200, body: { error: { code: -32602, message: 'bad arg' } } },
      { ok: true, status: 200, body: { error: { code: -32601 } } },
      { ok: true, status: 200, body: { error: {} } },
      { ok: false, status: 503, body: {} },
      { ok: true, status: 200, body: { valid: true, reason: 'verified' } },
      { ok: true, status: 200, body: { valid: false } },
      { ok: false, status: 400, body: {} },
    ];
    let i = 0;
    const fakeFetch = (async () => {
      const next = responses[i++];
      return {
        ok: next.ok,
        status: next.status,
        json: async () => next.body,
      } as unknown as Response;
    }) as typeof fetch;

    const transport = createHttpMcpTransport({
      baseUrl: 'http://127.0.0.1:3000/',
      authToken: 'secret-tok',
      fetchImpl: fakeFetch,
      timeoutMs: 5000,
    });

    expect((await transport.callTool('t1', {})).data).toEqual({ totalEntries: 15 });
    expect((await transport.callTool('t2', {})).data).toEqual({ volumeCm3: 10 });
    expect((await transport.callTool('t3', {})).data).toEqual({ rawText: 'not-json' });
    expect((await transport.callTool('t4', {})).data).toBeNull();
    expect((await transport.callTool('t5', {})).errorMessage).toBe('bad arg');
    expect((await transport.callTool('t6', {})).errorMessage).toBe('RPC -32601');
    expect((await transport.callTool('t7', {})).errorMessage).toBe('RPC -32603');
    expect((await transport.callTool('t8', {})).errorMessage).toBe('HTTP 503');

    expect(await transport.verifyCertificate?.({ vuc_id: 'X' })).toEqual({ valid: true, reason: 'verified' });
    expect(await transport.verifyCertificate?.({ vuc_id: 'Y' })).toEqual({ valid: false, reason: 'Sem detalhes' });
    expect(await transport.verifyCertificate?.({ vuc_id: 'Z' })).toEqual({ valid: false, reason: 'HTTP 400' });

    // Default fetch & no authToken instantiation check
    const defaultTransport = createHttpMcpTransport({ baseUrl: 'http://127.0.0.1:3000' });
    expect(typeof defaultTransport.callTool).toBe('function');
  });
});
