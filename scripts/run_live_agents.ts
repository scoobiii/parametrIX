import {
  LIVE_MCP_AGENTS_CATALOG,
  createHttpMcpTransport,
  getLiveMcpAgentSpec,
  runLiveMcpAgent,
} from '../src/kernel/liveMcpAgents';

function parseArg(prefix: string): string | null {
  const found = process.argv.slice(2).find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

async function runOnce(agentId: string, baseUrl: string, authToken?: string): Promise<void> {
  const spec = getLiveMcpAgentSpec(agentId);
  if (!spec) {
    console.error(
      `Agente inválido: "${agentId}". Disponíveis: ${LIVE_MCP_AGENTS_CATALOG.map((a) => a.id).join(', ')}`
    );
    process.exitCode = 1;
    return;
  }

  const transport = createHttpMcpTransport({ baseUrl, authToken });
  const report = await runLiveMcpAgent({
    agentId: spec.id,
    transport,
    maxConcurrency: 2,
  });

  console.log(`\n=== ${report.agentName} [${report.overallStatus}] (${report.totalDurationMs} ms) ===`);
  for (const step of report.steps) {
    const vucTag = step.vucId
      ? ` | ${step.vucId} (ed25519=${step.ed25519Verified === true ? 'OK' : String(step.ed25519Verified)})`
      : '';
    console.log(`  [${step.status.padEnd(10)}] ${step.toolName} (${step.durationMs}ms) -> ${step.summary}${vucTag}`);
  }
  console.log(`VUC_MISSION_HASH=${report.vucProof.vucHash}`);
  console.log(`TTS_PT_BR=${report.ttsSummaryPtBr}`);
  if (report.overallStatus !== 'PASS') {
    process.exitCode = 2;
  }
}

async function main(): Promise<void> {
  const agentId = parseArg('--agent=') ?? 'agent-astra-fable-orchestrator';
  const baseUrl = parseArg('--url=') ?? process.env.PARAMETRIX_URL ?? 'http://127.0.0.1:3000';
  const authToken = process.env.MCP_TOKEN || undefined;
  const watchMode = process.argv.includes('--watch');
  const intervalMs = Math.max(5000, Number(parseArg('--interval=') ?? '15000') || 15000);

  if (process.argv.includes('--list')) {
    console.log(JSON.stringify(LIVE_MCP_AGENTS_CATALOG, null, 2));
    return;
  }

  await runOnce(agentId, baseUrl, authToken);

  if (watchMode) {
    console.log(`\nModo contínuo ativo (${intervalMs} ms). Pressione Ctrl+C para encerrar.`);
    setInterval(() => {
      void runOnce(agentId, baseUrl, authToken).catch((err) => {
        console.error('Erro recuperável no ciclo de agentes:', err instanceof Error ? err.message : String(err));
      });
    }, intervalMs);
  }
}

void main();
