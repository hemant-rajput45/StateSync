import { describe, expect, it } from 'vitest';
import { statesyncDb, type LocalStateSnapshot } from '../db/statesyncDb';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import type { ServerStateSnapshot } from '../types/state';
import {
  buildContentSummary, mergeVersionHistory, restoreVersion, type VersionHistoryEntry,
} from './versionHistoryService';

const serverState: ServerStateSnapshot = {
  id: 'state-1',
  workspaceId: 'ws-1',
  version: 4,
  capturedAt: '2026-02-03T10:00:00.000Z',
  selectedTab: 'notes',
  scrollY: 10,
  content: 'server content',
  workflowStage: 'REVIEW',
};

function localSnapshot(overrides: Partial<LocalStateSnapshot> = {}): LocalStateSnapshot {
  return {
    id: 1,
    workspaceId: 'ws-1',
    deviceId: 'device-1',
    selectedTab: 'notes',
    scrollY: 5,
    content: 'local content',
    workflowStage: 'DRAFT',
    capturedAt: '2026-02-01T10:00:00.000Z',
    serverVersion: 2,
    ...overrides,
  };
}

describe('mergeVersionHistory', () => {
  it('merges server and local snapshots newest first', () => {
    const entries = mergeVersionHistory({
      serverState,
      localSnapshots: [
        localSnapshot({ capturedAt: '2026-02-02T10:00:00.000Z' }),
        localSnapshot({ id: 2, capturedAt: '2026-01-30T10:00:00.000Z' }),
      ],
    });

    expect(entries).toHaveLength(3);
    expect(entries[0].capturedAt).toBe('2026-02-03T10:00:00.000Z');
    expect(entries[1].capturedAt).toBe('2026-02-02T10:00:00.000Z');
    expect(entries[2].capturedAt).toBe('2026-01-30T10:00:00.000Z');
  });

  it('clearly distinguishes server versions from local snapshots', () => {
    const entries = mergeVersionHistory({
      serverState,
      localSnapshots: [localSnapshot()],
    });

    const server = entries.find((entry) => entry.id === 'server-4');
    const local = entries.find((entry) => entry.id === 'local-1');
    expect(server?.kind).toBe('server');
    expect(local?.kind).toBe('local');
  });

  it('returns only local snapshots when the server state is unavailable', () => {
    const entries = mergeVersionHistory({ serverState: null, localSnapshots: [localSnapshot()] });
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('local');
  });

  it('returns an empty list when no history is available', () => {
    expect(mergeVersionHistory({ serverState: null, localSnapshots: [] })).toEqual([]);
  });
});

describe('buildContentSummary', () => {
  it('summarizes and truncates long content', () => {
    const summary = buildContentSummary('word '.repeat(60));
    expect(summary.length).toBeLessThanOrEqual(113);
    expect(summary.endsWith('…')).toBe(true);
  });

  it('returns a fallback for empty content', () => {
    expect(buildContentSummary('   ')).toBe('No content');
  });
});

describe('restoreVersion', () => {
  it('preserves the current state before hydrating the selected version', async () => {
    useWorkspaceStateStore.setState({
      workspaceId: 'ws-1',
      selectedTab: 'overview',
      scrollY: 3,
      content: 'current draft',
      workflowStage: 'IN_PROGRESS',
      serverVersion: 3,
    });

    const entry: VersionHistoryEntry = {
      id: 'local-9',
      kind: 'local',
      capturedAt: '2026-02-01T10:00:00.000Z',
      version: 2,
      selectedTab: 'notes',
      scrollY: 12,
      content: 'older notes',
      workflowStage: 'DRAFT',
    };

    await restoreVersion('ws-1', entry);

    const store = useWorkspaceStateStore.getState();
    expect(store.content).toBe('older notes');
    expect(store.selectedTab).toBe('notes');
    expect(store.scrollY).toBe(12);
    expect(store.workflowStage).toBe('DRAFT');
    expect(store.serverVersion).toBe(3);

    const safetySnapshots = await statesyncDb.stateSnapshots.toArray();
    expect(safetySnapshots).toHaveLength(1);
    expect(safetySnapshots[0].content).toBe('current draft');
    expect(safetySnapshots[0].workflowStage).toBe('IN_PROGRESS');
  });

  it('refuses to restore a version for a workspace that is not open', async () => {
    useWorkspaceStateStore.setState({ workspaceId: null });
    const entry: VersionHistoryEntry = {
      id: 'local-9',
      kind: 'local',
      capturedAt: '2026-02-01T10:00:00.000Z',
      version: 2,
      selectedTab: 'notes',
      scrollY: 12,
      content: 'older notes',
      workflowStage: 'DRAFT',
    };

    await expect(restoreVersion('ws-1', entry)).rejects.toThrow(
      'This workspace is not currently open'
    );
  });
});
