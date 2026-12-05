import axios from 'axios';
import { countLocalConflicts, saveLocalConflict } from '../db/conflictRepository';
import {
  countPendingSyncEntries,
  deleteSyncEntry,
  getOldestPendingSyncEntryForWorkspaces,
  incrementSyncRetryCount,
} from '../db/syncQueueRepository';
import { extractErrorMessage } from '../lib/errorUtils';
import { useConnectivityStore } from '../store/useConnectivityStore';
import { useSyncStore } from '../store/useSyncStore';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import type { ConflictRecord, SaveStatePayload } from '../types/state';
import { stateService } from './stateService';
import { useToastStore } from '../store/useToastStore';
import { workspaceService } from './workspaceService';

let flushInProgress = false;

/**
 * Drains the offline sync queue to the backend state API. Each entry is only
 * removed after a successful write. A 409 conflict is recorded locally for user
 * resolution and does not block the rest of the queue; other failures keep the
 * entry (and any newer entries) queued for the next retry.
 */
export async function flushPendingSyncs(): Promise<void> {
  if (flushInProgress) return;

  if (!useConnectivityStore.getState().isOnline) {
    useSyncStore.getState().setPendingCount(await countPendingSyncEntries());
    return;
  }

  flushInProgress = true;
  useSyncStore.getState().setSyncing(true);
  let syncedCount = 0;
  try {
    // IndexedDB is shared by browser profiles. Confirm workspace ownership with
    // the authenticated API before sending any queued workspace content.
    const ownedWorkspaces = await workspaceService.list();
    const ownedWorkspaceIds = new Set(ownedWorkspaces.map((workspace) => workspace.id));
    while (true) {
      const entry = await getOldestPendingSyncEntryForWorkspaces(ownedWorkspaceIds);
      if (!entry) break;

      const id = entry.id;
      if (id === undefined) {
        throw new Error('Sync queue entry is missing its id');
      }

      const payload = JSON.parse(entry.payloadJson) as SaveStatePayload;
      try {
        const saved = await stateService.saveState(entry.entityId, payload);
        await deleteSyncEntry(id);
        syncedCount += 1;
        if (
          typeof saved.version === 'number' &&
          useWorkspaceStateStore.getState().workspaceId === entry.entityId
        ) {
          useWorkspaceStateStore.getState().setServerVersion(saved.version);
        }
      } catch (error) {
        if (isConflictError(error)) {
          await recordConflictLocally(error);
          await deleteSyncEntry(id);
          useToastStore.getState().push('A sync conflict needs your review.', 'info');
          continue;
        }
        await incrementSyncRetryCount(id);
        throw error;
      }
    }

    useSyncStore.getState().setPendingCount(await countPendingSyncEntries());
    useSyncStore.getState().markSynced(new Date().toISOString());
    if (syncedCount > 0) useToastStore.getState().push(`${syncedCount} change${syncedCount === 1 ? '' : 's'} synced successfully.`, 'success');
  } catch (error) {
    useSyncStore.getState().markError(extractErrorMessage(error, 'Sync failed'));
    useToastStore.getState().push('Sync paused. Your changes remain in the local queue.', 'error');
    useSyncStore.getState().setPendingCount(await countPendingSyncEntries());
  } finally {
    useSyncStore.getState().setSyncing(false);
    flushInProgress = false;
  }
}

function isConflictError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 409;
}

async function recordConflictLocally(error: unknown): Promise<void> {
  const conflict = extractConflict(error);
  if (conflict) {
    await saveLocalConflict(conflict);
  }
  useSyncStore.getState().setConflictCount(await countLocalConflicts());
}

function extractConflict(error: unknown): ConflictRecord | null {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as { data?: ConflictRecord } | undefined;
    if (payload?.data) return payload.data;
  }
  return null;
}

