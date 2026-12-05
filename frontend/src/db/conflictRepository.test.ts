import { describe, expect, it } from 'vitest';
import type { ConflictRecord } from '../types/state';
import {
  countLocalConflicts,
  deleteLocalConflict,
  getLocalConflict,
  saveLocalConflict,
} from './conflictRepository';

function makeConflict(overrides: Partial<ConflictRecord> = {}): ConflictRecord {
  return {
    id: 'conflict-1',
    workspaceId: 'ws-1',
    baseVersion: 1,
    serverVersion: 2,
    clientPayload: { selectedTab: 'notes', scrollY: 0, content: 'local', workflowStage: 'DRAFT' },
    serverPayload: { selectedTab: 'notes', scrollY: 0, content: 'server', workflowStage: 'DRAFT' },
    status: 'OPEN',
    resolutionStrategy: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    resolvedAt: null,
    resolvedVersion: null,
    ...overrides,
  };
}

describe('conflictRepository', () => {
  it('saves and retrieves a conflict by workspace', async () => {
    await saveLocalConflict(makeConflict());

    const conflict = await getLocalConflict('ws-1');
    expect(conflict?.serverVersion).toBe(2);
    expect(conflict?.clientPayload.content).toBe('local');
    expect(await countLocalConflicts()).toBe(1);
  });

  it('deletes a conflict', async () => {
    await saveLocalConflict(makeConflict());
    await deleteLocalConflict('conflict-1');

    expect(await countLocalConflicts()).toBe(0);
    expect(await getLocalConflict('ws-1')).toBeNull();
  });
});
