import { describe, expect, it } from 'vitest';
import {
  countPendingSyncEntries,
  countPendingSyncEntriesForWorkspace,
  deleteSyncEntry,
  enqueueStateSync,
  getOldestPendingSyncEntry,
} from './syncQueueRepository';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('syncQueueRepository', () => {
  it('enqueues and retrieves the oldest pending entry', async () => {
    await enqueueStateSync('ws-1', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'first',
      workflowStage: 'DRAFT',
    });
    await wait(5);
    await enqueueStateSync('ws-2', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'second',
      workflowStage: 'DRAFT',
    });

    const oldest = await getOldestPendingSyncEntry();
    expect(oldest?.entityId).toBe('ws-1');
    expect(await countPendingSyncEntries()).toBe(2);
  });

  it('deletes an entry by id', async () => {
    await enqueueStateSync('ws-1', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'first',
      workflowStage: 'DRAFT',
    });

    const entry = await getOldestPendingSyncEntry();
    expect(entry?.id).toBeDefined();
    await deleteSyncEntry(entry!.id!);

    expect(await countPendingSyncEntries()).toBe(0);
  });

  it('counts pending entries for a specific workspace', async () => {
    await enqueueStateSync('ws-1', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'a',
      workflowStage: 'DRAFT',
    });
    await enqueueStateSync('ws-1', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'b',
      workflowStage: 'DRAFT',
    });
    await enqueueStateSync('ws-2', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'c',
      workflowStage: 'DRAFT',
    });

    expect(await countPendingSyncEntriesForWorkspace('ws-1')).toBe(2);
    expect(await countPendingSyncEntriesForWorkspace('ws-2')).toBe(1);
    expect(await countPendingSyncEntriesForWorkspace('ws-3')).toBe(0);
  });
});
