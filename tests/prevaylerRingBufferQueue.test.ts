import { describe, expect, it } from 'vitest';
import {
  commitPrevaylerBatchStep,
  fractionatePromptToPrevaylerBatch,
  resumePrevaylerBatchFromCrash,
} from '../src/kernel/prevaylerRingBufferQueue';

describe('Prevayler Ring-Buffer Crash-Resumable Queue', () => {
  it('fractionates IAE UGEE1000BR turbine prompts into 7 atomic ring-buffer stages', () => {
    const batch = fractionatePromptToPrevaylerBatch({
      prompt: '   ',
    });
    expect(batch.targetPresetId).toBe('preset-iae-ugee1000br');
    expect(batch.items).toHaveLength(7);
    expect(batch.ringCapacity).toBe(8);
    expect(batch.ringMask).toBe(7);
    expect(batch.status).toBe('running');
    expect(batch.journal[0]?.action).toBe('ENQUEUE');
    expect(batch.snapshotVucHash).toMatch(/^VUC-/);
  });

  it('fractionates garfo downhill and gear prompts with optional explicit targetPresetId & batchId', () => {
    const forkBatch = fractionatePromptToPrevaylerBatch({
      prompt: 'garfo boxxer downhill',
    });
    expect(forkBatch.targetPresetId).toBe('preset-dh-fork');
    expect(forkBatch.items).toHaveLength(4);
    expect(forkBatch.items[0]?.atomicPrompt).toContain('garfo downhill');

    const gearBatch = fractionatePromptToPrevaylerBatch({
      prompt: 'flange ou engrenagem padrao',
      batchId: 'pv-custom-gear',
    });
    expect(gearBatch.batchId).toBe('pv-custom-gear');
    expect(gearBatch.targetPresetId).toBe('preset-gear-m2-z24');
    expect(gearBatch.items[0]?.atomicPrompt).toContain('engrenagem m2 z24');

    const forcedPreset = fractionatePromptToPrevaylerBatch({
      prompt: 'teste genérico',
      targetPresetId: 'preset-cnc-flange',
    });
    expect(forcedPreset.targetPresetId).toBe('preset-cnc-flange');
  });

  it('commits atomic steps (success & failure) and resumes cleanly after crash', () => {
    let batch = fractionatePromptToPrevaylerBatch({
      prompt: 'montar turbina nacional ugee1000br etanol',
    });

    // Step 0 fails explicitly -> status fails while cursor advances without updating lastCommittedIndex
    batch = commitPrevaylerBatchStep(batch, {
      resultSummary: 'Erro simulado de torque',
      stepVucHash: 'VUC-ERR-0',
      ok: false,
    });
    expect(batch.items[0]?.status).toBe('failed');
    expect(batch.lastCommittedIndex).toBe(-1);

    // Step 1 succeeds
    batch = commitPrevaylerBatchStep(batch, {
      resultSummary: 'Impelidor validado',
      stepVucHash: 'VUC-OK-1',
    });
    expect(batch.items[1]?.status).toBe('committed');
    expect(batch.lastCommittedIndex).toBe(1);
    expect(batch.status).toBe('running');

    // Simulate crash resume -> should point directly at seqIndex 2
    const resumeMid = resumePrevaylerBatchFromCrash(batch);
    expect(resumeMid.nextPendingItem?.seqIndex).toBe(2);
    expect(resumeMid.resumedState.crashRecoveryCount).toBe(1);
    expect(resumeMid.resumedState.journal.at(-1)?.action).toBe('RESUME');
    batch = resumeMid.resumedState;

    // Drain remaining steps 2..6
    for (let i = 2; i < 7; i += 1) {
      batch = commitPrevaylerBatchStep(batch, {
        resultSummary: `Estágio ${i} concluído`,
        stepVucHash: `VUC-OK-${i}`,
      });
    }
    expect(batch.status).toBe('completed');
    expect(batch.lastCommittedIndex).toBe(6);

    // Calling commit & resume when already completed stays idempotent
    const extraCommit = commitPrevaylerBatchStep(batch, {
      resultSummary: 'No-op',
      stepVucHash: 'VUC-NOOP',
    });
    expect(extraCommit.status).toBe('completed');

    const resumeDone = resumePrevaylerBatchFromCrash(batch);
    expect(resumeDone.nextPendingItem).toBeNull();
    expect(resumeDone.resumedState.status).toBe('completed');
  });
});
