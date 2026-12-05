import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countLocalConflicts, getLocalConflict } from '../db/conflictRepository';
import { countPendingSyncEntries, enqueueStateSync } from '../db/syncQueueRepository';
import { useConnectivityStore } from '../store/useConnectivityStore';
import { useSyncStore } from '../store/useSyncStore';
import type { ConflictRecord } from '../types/state';

vi.mock('./stateService', () => ({
  stateService: {
    saveState: vi.fn(),
    getLatestState: vi.fn(),
    listConflicts: vi.fn(),
    resolveConflict: vi.fn(),
  },
}));

vi.mock('./workspaceService', () => ({
  workspaceService: { list: vi.fn(async () => [{ id: 'ws-1' }, { id: 'ws-2' }]) },
}));

import { stateService } from './stateService';
import { flushPendingSyncs } from './syncService';
import { workspaceService } from './workspaceService';

const conflictRecord: ConflictRecord = {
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
};

function conflictAxiosError(): axios.AxiosError {
  const response = {
    status: 409,
    data: {
      success: false,
      message: 'Conflict detected: the server version has advanced beyond your last sync',
      data: conflictRecord,
      timestamp: '2026-01-01T00:00:00.000Z',
    },
  } as unknown as axios.AxiosResponse;

  return new axios.AxiosError(
    'Request failed with status code 409',
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    response
  );
}

beforeEach(() => {
  useConnectivityStore.getState().setOnline(true);
  useSyncStore.setState({
    isSyncing: false,
    pendingCount: 0,
    conflictCount: 0,
    lastSyncedAt: null,
    lastError: null,
  });
  vi.mocked(stateService.saveState).mockReset();
});

describe('syncService.flushPendingSyncs', () => {
  it('records a 409 conflict locally, drops the entry, and continues draining', async () => {
    await enqueueStateSync('ws-1', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'local',
      workflowStage: 'DRAFT',
      baseVersion: 1,
    });
    await enqueueStateSync('ws-2', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'other',
      workflowStage: 'DRAFT',
      baseVersion: 5,
    });

    vi.mocked(stateService.saveState)
      .mockRejectedValueOnce(conflictAxiosError())
      .mockResolvedValueOnce({
        id: 'state-2',
        workspaceId: 'ws-2',
        version: 6,
        selectedTab: 'notes',
        scrollY: 0,
        content: 'other',
        workflowStage: 'DRAFT',
        capturedAt: '2026-01-01T00:00:00.000Z',
      });

    await flushPendingSyncs();

    expect(await countPendingSyncEntries()).toBe(0);
    expect(await countLocalConflicts()).toBe(1);

    const conflict = await getLocalConflict('ws-1');
    expect(conflict?.serverVersion).toBe(2);

    expect(useSyncStore.getState().conflictCount).toBe(1);
    expect(useSyncStore.getState().lastError).toBeNull();
  });

  it('does not treat a generic error as a conflict and keeps the entry queued', async () => {
    await enqueueStateSync('ws-1', {
      selectedTab: 'notes',
      scrollY: 0,
      content: 'local',
      workflowStage: 'DRAFT',
      baseVersion: 1,
    });

    vi.mocked(stateService.saveState).mockRejectedValueOnce(new Error('Network error'));

    await flushPendingSyncs();

    expect(await countPendingSyncEntries()).toBe(1);
    expect(await countLocalConflicts()).toBe(0);
    expect(useSyncStore.getState().lastError).toBe('Network error');
  });

  it('does not send queued data unless the authenticated user owns its workspace', async () => {
    await enqueueStateSync('another-users-workspace', {
      selectedTab: 'notes', scrollY: 0, content: 'private content', workflowStage: 'REVIEW', baseVersion: 1,
    });
    vi.mocked(workspaceService.list).mockResolvedValueOnce([]);

    await flushPendingSyncs();

    expect(stateService.saveState).not.toHaveBeenCalled();
    expect(await countPendingSyncEntries()).toBe(1);
  });
});
