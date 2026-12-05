import { statesyncDb, type SyncQueueEntry } from './statesyncDb';
import type { SaveStatePayload } from '../types/state';

/**
 * Adds a pending workspace-state update to the offline outbox.
 * The entry is only removed after the server confirms the write.
 */
export async function enqueueStateSync(
  workspaceId: string,
  payload: SaveStatePayload
): Promise<void> {
  await statesyncDb.syncQueue.add({
    entityType: 'state',
    entityId: workspaceId,
    operation: 'UPDATE',
    payloadJson: JSON.stringify(payload),
    createdAt: new Date().toISOString(),
    retryCount: 0,
  });
}

export async function getOldestPendingSyncEntry(): Promise<SyncQueueEntry | null> {
  const entry = await statesyncDb.syncQueue.orderBy('createdAt').first();
  return entry ?? null;
}

export async function getOldestPendingSyncEntryForWorkspaces(workspaceIds: Set<string>): Promise<SyncQueueEntry | null> {
  if (workspaceIds.size === 0) return null;
  const entries = await statesyncDb.syncQueue.orderBy('createdAt').toArray();
  return entries.find((entry) => entry.entityType === 'state' && workspaceIds.has(entry.entityId)) ?? null;
}

export async function deleteSyncEntry(id: number): Promise<void> {
  await statesyncDb.syncQueue.delete(id);
}

export async function incrementSyncRetryCount(id: number): Promise<void> {
  const entry = await statesyncDb.syncQueue.get(id);
  if (entry) await statesyncDb.syncQueue.update(id, { retryCount: entry.retryCount + 1 });
}

export async function countPendingSyncEntries(): Promise<number> {
  return statesyncDb.syncQueue.count();
}

export async function countPendingSyncEntriesForWorkspace(workspaceId: string): Promise<number> {
  return statesyncDb.syncQueue
    .where('entityId')
    .equals(workspaceId)
    .and((entry) => entry.entityType === 'state')
    .count();
}
