import { getLocalConflict } from '../db/conflictRepository';
import { getLatestLocalStateSnapshot } from '../db/stateRepository';
import { countPendingSyncEntriesForWorkspace } from '../db/syncQueueRepository';
import { stateService } from './stateService';
import { useConnectivityStore } from '../store/useConnectivityStore';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import type { CapturedState } from '../types/state';

export type RestoreSource = 'server' | 'local' | 'none';

export interface ResolvedRestore {
  source: RestoreSource;
  snapshot: CapturedState & { capturedAt: string } | null;
  serverVersion: number | null;
}

export interface RestoreDecisionInput {
  isOnline: boolean;
  hasLocalSnapshot: boolean;
  hasPendingSync: boolean;
  hasOpenConflict: boolean;
  localSnapshot: (CapturedState & { capturedAt: string; serverVersion?: number }) | null;
  serverState: (CapturedState & { capturedAt: string; version: number }) | null;
}

/**
 * Pure decision function choosing which source to restore a workspace from.
 * Never restores server state over unsynced local edits or unresolved conflicts.
 */
export function resolveRestoreSource(input: RestoreDecisionInput): ResolvedRestore {
  const { isOnline, hasLocalSnapshot, hasPendingSync, hasOpenConflict, localSnapshot, serverState } =
    input;

  if (!isOnline) {
    if (hasLocalSnapshot && localSnapshot) {
      return { source: 'local', snapshot: localSnapshot, serverVersion: localSnapshot.serverVersion ?? null };
    }
    return { source: 'none', snapshot: null, serverVersion: null };
  }

  if (hasPendingSync || hasOpenConflict) {
    if (hasLocalSnapshot && localSnapshot) {
      return { source: 'local', snapshot: localSnapshot, serverVersion: localSnapshot.serverVersion ?? null };
    }
    return { source: 'none', snapshot: null, serverVersion: null };
  }

  if (!hasLocalSnapshot) {
    if (serverState) {
      return { source: 'server', snapshot: serverState, serverVersion: serverState.version };
    }
    return { source: 'none', snapshot: null, serverVersion: null };
  }

  if (localSnapshot) {
    const serverIsNewer =
      serverState != null &&
      (localSnapshot.serverVersion == null || serverState.version > localSnapshot.serverVersion);
    if (serverIsNewer && serverState) {
      return { source: 'server', snapshot: serverState, serverVersion: serverState.version };
    }
    return { source: 'local', snapshot: localSnapshot, serverVersion: localSnapshot.serverVersion ?? null };
  }

  return { source: 'none', snapshot: null, serverVersion: null };
}

/**
 * Restores a workspace on load, choosing between the local snapshot and the
 * latest server state without overwriting unsynced edits or unresolved conflicts.
 */
export async function restoreWorkspaceState(
  workspaceId: string,
  isCancelled: () => boolean
): Promise<void> {
  useWorkspaceStateStore.getState().beginRestore(workspaceId);

  try {
    const isOnline = useConnectivityStore.getState().isOnline;

    const [localSnapshot, pendingCount, openConflict, serverState] = await Promise.all([
      getLatestLocalStateSnapshot(workspaceId),
      countPendingSyncEntriesForWorkspace(workspaceId),
      getLocalConflict(workspaceId),
      isOnline ? stateService.getLatestState(workspaceId).catch(() => null) : Promise.resolve(null),
    ]);

    if (isCancelled()) return;

    const decision = resolveRestoreSource({
      isOnline,
      hasLocalSnapshot: localSnapshot != null,
      hasPendingSync: pendingCount > 0,
      hasOpenConflict: openConflict != null,
      localSnapshot: localSnapshot
        ? {
            selectedTab: localSnapshot.selectedTab,
            scrollY: localSnapshot.scrollY,
            content: localSnapshot.content,
            workflowStage: localSnapshot.workflowStage,
            capturedAt: localSnapshot.capturedAt,
            serverVersion: localSnapshot.serverVersion,
          }
        : null,
      serverState,
    });

    if (decision.snapshot) {
      useWorkspaceStateStore.getState().hydrate(decision.snapshot);
    }
    if (decision.serverVersion != null) {
      useWorkspaceStateStore.getState().setServerVersion(decision.serverVersion);
    }
  } catch {
    // Best-effort restore: local defaults remain authoritative on failure.
  } finally {
    if (!isCancelled()) {
      useWorkspaceStateStore.getState().finishRestore();
    }
  }
}

/**
 * Re-checks the active workspace on reconnect: only pulls newer server state
 * after verifying there are no pending sync entries or unresolved conflicts.
 */
export async function refreshActiveWorkspaceFromServer(): Promise<void> {
  if (!useConnectivityStore.getState().isOnline) return;

  const store = useWorkspaceStateStore.getState();
  const workspaceId = store.workspaceId;
  if (!workspaceId) return;

  const [pendingCount, openConflict, serverState] = await Promise.all([
    countPendingSyncEntriesForWorkspace(workspaceId),
    getLocalConflict(workspaceId),
    stateService.getLatestState(workspaceId).catch(() => null),
  ]);

  if (useWorkspaceStateStore.getState().workspaceId !== workspaceId) return;

  const decision = resolveRestoreSource({
    isOnline: true,
    hasLocalSnapshot: true,
    hasPendingSync: pendingCount > 0,
    hasOpenConflict: openConflict != null,
    localSnapshot: {
      selectedTab: store.selectedTab,
      scrollY: store.scrollY,
      content: store.content,
      workflowStage: store.workflowStage,
      capturedAt: store.lastSavedAt ?? new Date().toISOString(),
      serverVersion: store.serverVersion ?? undefined,
    },
    serverState,
  });

  if (decision.source === 'server' && decision.snapshot) {
    useWorkspaceStateStore.getState().hydrate(decision.snapshot);
    if (decision.serverVersion != null) {
      useWorkspaceStateStore.getState().setServerVersion(decision.serverVersion);
    }
  }
}
