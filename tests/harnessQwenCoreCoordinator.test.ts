import { describe, expect, it } from 'vitest';
import {
  PARAMETRIX_CORE_PERSONALITY,
  buildInteractionRoutingPlan,
  evaluateQualityGateAndProposeEvolution,
  formatHumanizedAgentMessage,
  selectHardwareCompatibleQwenProfile,
} from '../src/kernel/harnessQwenCoreCoordinator';

describe('harnessQwenCoreCoordinator', () => {
  it('exposes ParametrIX core personality in pt-BR with non-empty traits', () => {
    expect(PARAMETRIX_CORE_PERSONALITY.voiceLanguage).toBe('pt-BR');
    expect(PARAMETRIX_CORE_PERSONALITY.traits).toHaveLength(4);
  });

  it('selects hardware-compatible Qwen profiles across constrained, mobile-lite, desktop, and GPU workstation', () => {
    const constrainedOffline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'arm64',
      totalRamMiB: 3000,
      freeRamMiB: 450,
      hasGpu: false,
      isTermuxOrProot: true,
      liveQwenReachable: false,
    });
    expect(constrainedOffline.tier).toBe('constrained-offline');
    expect(constrainedOffline.executionMode).toBe('deterministic-simpletool-fallback');
    expect(constrainedOffline.maxWorkers).toBe(1);

    const constrainedOnline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'arm64',
      totalRamMiB: 3000,
      freeRamMiB: 500,
      hasGpu: false,
      isTermuxOrProot: true,
      liveQwenReachable: true,
      liveQwenEndpoint: 'http://127.0.0.1:11435/v1',
    });
    expect(constrainedOnline.executionMode).toBe('neural-gguf-http');

    const workstationOnline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'x64',
      totalRamMiB: 32000,
      freeRamMiB: 18000,
      hasGpu: true,
      isTermuxOrProot: false,
      liveQwenReachable: true,
    });
    expect(workstationOnline.tier).toBe('workstation-high');
    expect(workstationOnline.maxWorkers).toBe(4);
    expect(workstationOnline.executionMode).toBe('neural-gguf-http');

    const workstationOffline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'x64',
      totalRamMiB: 32000,
      freeRamMiB: 18000,
      hasGpu: true,
      isTermuxOrProot: false,
      liveQwenReachable: false,
    });
    expect(workstationOffline.executionMode).toBe('neural-gguf-setup-needed');

    const desktopMidOnline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'x64',
      totalRamMiB: 16000,
      freeRamMiB: 8000,
      hasGpu: false,
      isTermuxOrProot: false,
      liveQwenReachable: true,
    });
    expect(desktopMidOnline.tier).toBe('desktop-mid');
    expect(desktopMidOnline.executionMode).toBe('neural-gguf-http');

    const desktopMidOffline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'x64',
      totalRamMiB: 16000,
      freeRamMiB: 8000,
      hasGpu: false,
      isTermuxOrProot: false,
      liveQwenReachable: false,
    });
    expect(desktopMidOffline.executionMode).toBe('neural-gguf-setup-needed');

    const mobileArmOnline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'arm64',
      totalRamMiB: 3761,
      freeRamMiB: 1362,
      hasGpu: false,
      isTermuxOrProot: true,
      liveQwenReachable: true,
    });
    expect(mobileArmOnline.tier).toBe('mobile-lite');
    expect(mobileArmOnline.maxWorkers).toBe(2);
    expect(mobileArmOnline.executionMode).toBe('neural-gguf-http');

    const mobileOtherOffline = selectHardwareCompatibleQwenProfile({
      platform: 'linux',
      arch: 'x64',
      totalRamMiB: Number.NaN,
      freeRamMiB: -10,
      hasGpu: false,
      isTermuxOrProot: true,
      liveQwenReachable: false,
    });
    expect(mobileOtherOffline.tier).toBe('mobile-lite');
    expect(mobileOtherOffline.maxWorkers).toBe(1);
    expect(mobileOtherOffline.executionMode).toBe('neural-gguf-setup-needed');
  });

  it('routes 1x1, 1xN, Nx1, and NxN interactions with loop guards and approval rules', () => {
    const humanA = { id: 'h1', label: 'Marcos', kind: 'human' as const, role: 'Aprovador' };
    const humanB = { id: 'h2', label: 'QA', kind: 'human' as const, role: 'Auditor' };
    const agentA = { id: 'a1', label: 'Harness', kind: 'agent' as const, role: 'Coordenador' };
    const agentB = { id: 'a2', label: 'Qwen', kind: 'agent' as const, role: 'Executor' };

    expect(() =>
      buildInteractionRoutingPlan({ topology: '1x1', senders: [], receivers: [agentA] })
    ).toThrow(/ao menos um emissor/);

    const oneToOne = buildInteractionRoutingPlan({
      topology: '1x1',
      senders: [humanA],
      receivers: [agentA],
      maxTurnsPerChannel: 20,
      maxHops: 10,
    });
    expect(oneToOne.edges).toHaveLength(1);
    expect(oneToOne.edges[0].channel).toBe('human-to-agent');
    expect(oneToOne.maxTurnsPerChannel).toBe(12);
    expect(oneToOne.maxHops).toBe(6);
    expect(oneToOne.humanApprovalRequired).toBe(false);

    const agentToHuman = buildInteractionRoutingPlan({
      topology: 'Nx1',
      senders: [agentA, agentB],
      receivers: [humanA],
      concurrencyMode: 'parallel',
    });
    expect(agentToHuman.edges[0].channel).toBe('agent-to-human');
    expect(agentToHuman.concurrencyMode).toBe('parallel');

    const mesh = buildInteractionRoutingPlan({
      topology: 'NxN',
      senders: [humanA, agentA],
      receivers: [humanB, agentA, agentB],
    });
    // Self-loop agentA -> agentA must be skipped in NxN
    expect(mesh.edges).toHaveLength(5);
    expect(mesh.edges.some((e) => e.channel === 'human-to-human')).toBe(true);
    expect(mesh.edges.some((e) => e.channel === 'agent-to-agent' && e.requiresApproval)).toBe(true);
    expect(mesh.humanApprovalRequired).toBe(true);

    const agentOnly = buildInteractionRoutingPlan({
      topology: '1x1',
      senders: [agentA],
      receivers: [agentB],
      destructiveOrMergeIntent: true,
    });
    expect(agentOnly.humanApprovalRequired).toBe(true);
  });

  it('formats humanized messages with explicit evidence or NOT_VERIFIED marker', () => {
    const sender = { id: 'a1', label: 'Harness Core', kind: 'agent' as const, role: 'Autoridade' };
    const recipients = [{ id: 'h1', label: 'Marcos', kind: 'human' as const, role: 'Engenheiro' }];

    const verified = formatHumanizedAgentMessage({
      sender,
      recipients,
      intent: 'Fechamento de gate',
      body: 'Todos os testes passaram.',
      tone: 'direct-engineering',
      evidenceRef: 'VUC-ED25519-TEST',
    });
    expect(verified).toContain('Alinhamento técnico');
    expect(verified).toContain('VUC-ED25519-TEST');

    const unverified = formatHumanizedAgentMessage({
      sender,
      recipients,
      intent: 'Sonda local',
      body: '   ',
      tone: 'incident-alert',
    });
    expect(unverified).toContain('Atenção — bloqueio detectado');
    expect(unverified).toContain('NOT_VERIFIED');
  });

  it('blocks evolution into an Issue when any gate fails and proposes a Draft PR only when all gates pass', () => {
    const blocked = evaluateQualityGateAndProposeEvolution({
      linesPct: 98,
      functionsPct: 99,
      branchesPct: 97,
      statementsPct: 98,
      lintPassed: false,
      buildPassed: false,
      auditCadPassed: 59,
      auditCadTotal: 62,
      vucVerified: false,
      liveQwenVerified: false,
      requireLiveQwen: true,
      changedFiles: ['src/kernel/foo.ts', '  '],
    });
    expect(blocked.status).toBe('BLOCKED');
    expect(blocked.kind).toBe('issue');
    expect(blocked.deficits).toHaveLength(9);
    expect(blocked.requiresHumanApproval).toBe(true);
    expect(blocked.directPushToMainBlocked).toBe(true);
    expect(blocked.bodyMarkdown).toContain('src/kernel/foo.ts');

    const ready = evaluateQualityGateAndProposeEvolution({
      linesPct: 100,
      functionsPct: 100,
      branchesPct: 100,
      statementsPct: 100,
      lintPassed: true,
      buildPassed: true,
      auditCadPassed: 62,
      auditCadTotal: 62,
      vucVerified: true,
      liveQwenVerified: true,
      requireLiveQwen: true,
      deviceMaxWorkers: 1,
    });
    expect(ready.status).toBe('READY_FOR_PR_REVIEW');
    expect(ready.kind).toBe('draft-pr');
    expect(ready.deficits).toEqual([]);
    expect(ready.commands[1]).toContain('--maxWorkers=1');
    expect(ready.bodyMarkdown).toContain('Nenhum arquivo específico informado');
  });
});
