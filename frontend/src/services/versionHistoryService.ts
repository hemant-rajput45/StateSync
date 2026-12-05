import type { LocalStateSnapshot } from '../db/statesyncDb';
import { saveLocalStateSnapshot } from '../db/stateRepository';
import { useAuthStore } from '../store/useAuthStore';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import type { ServerStateSnapshot } from '../types/state';
import { useToastStore } from '../store/useToastStore';

export type VersionSource = 'server' | 'local';

export interface VersionHistoryEntry {
  id: string;
  kind: VersionSource;
  capturedAt: string;
  version: number | null;
  selectedTab: string;
  scrollY: number;
  content: string;
  workflowStage: string;
}

export interface VersionHistoryMergeInput {
  serverState: ServerStateSnapshot | null;
  localSnapshots: LocalStateSnapshot[];
}

/**
 * Builds a compact, human-readable summary of a snapshot's content for use in
 * history list rows.
 */
export function buildContentSummary(content: string): string {
  const trimmed = (content ?? '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'No content';
  return trimmed.length > 110 ? `${trimmed.slice(0, 110)}…` : trimmed;
}

/**
 * Pure merge that combines the single authoritative server version with every
 * local IndexedDB recovery point, ordered chronologically (newest first).
 */
export function mergeVersionHistory(input: VersionHistoryMergeInput): VersionHistoryEntry[] {
  const entries: VersionHistoryEntry[] = [];

  if (input.serverState) {
    entries.push({
      id: `server-${input.serverState.version}`,
      kind: 'server',
      capturedAt: input.serverState.capturedAt,
      version: input.serverState.version,
      selectedTab: input.serverState.selectedTab,
      scrollY: input.serverState.scrollY,
      content: input.serverState.content,
      workflowStage: input.serverState.workflowStage,
    });
  }

  input.localSnapshots.forEach((snapshot, index) => {
    entries.push({
      id: snapshot.id != null ? `local-${snapshot.id}` : `local-${index}-${snapshot.capturedAt}`,
      kind: 'local',
      capturedAt: snapshot.capturedAt,
      version: snapshot.serverVersion ?? null,
      selectedTab: snapshot.selectedTab,
      scrollY: snapshot.scrollY,
      content: snapshot.content,
      workflowStage: snapshot.workflowStage,
    });
  });

  return entries.sort(
    (a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt)
  );
}

/**
 * Restores a previously captured version. The current workspace state is first
 * persisted as a local safety snapshot so the user can undo the restore, then
 * the selected version is hydrated into the active editor. Persisting the
 * restored state and syncing it to the server is left to the existing state
 * capture hook so recovery and sync behavior stay in one place.
 */
export async function restoreVersion(
  workspaceId: string,
  entry: VersionHistoryEntry
): Promise<void> {
  const store = useWorkspaceStateStore.getState();
  if (store.workspaceId !== workspaceId) {
    throw new Error('This workspace is not currently open');
  }

  await saveLocalStateSnapshot({
    workspaceId,
    deviceId: useAuthStore.getState().deviceIdentifier,
    selectedTab: store.selectedTab,
    scrollY: store.scrollY,
    content: store.content,
    workflowStage: store.workflowStage,
    capturedAt: new Date().toISOString(),
    serverVersion: store.serverVersion ?? undefined,
  });

  useWorkspaceStateStore.getState().hydrate({
    selectedTab: entry.selectedTab,
    scrollY: entry.scrollY,
    content: entry.content,
    workflowStage: entry.workflowStage,
    capturedAt: entry.capturedAt,
  });
  useToastStore.getState().push('Snapshot restored to the workspace editor.', 'success');
}
