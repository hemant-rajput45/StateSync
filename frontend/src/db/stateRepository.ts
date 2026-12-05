import { statesyncDb, type LocalStateSnapshot } from './statesyncDb';

export async function saveLocalStateSnapshot(snapshot: LocalStateSnapshot): Promise<number> {
  return statesyncDb.stateSnapshots.add(snapshot);
}

export async function getLatestLocalStateSnapshot(
  workspaceId: string
): Promise<LocalStateSnapshot | null> {
  const latest = await statesyncDb.stateSnapshots
    .where('workspaceId')
    .equals(workspaceId)
    .reverse()
    .first();
  return latest ?? null;
}

/**
 * Returns every local recovery snapshot for a workspace, newest first.
 */
export async function listLocalSnapshotsForWorkspace(
  workspaceId: string
): Promise<LocalStateSnapshot[]> {
  const snapshots = await statesyncDb.stateSnapshots
    .where('workspaceId')
    .equals(workspaceId)
    .toArray();
  return snapshots.sort(
    (a, b) => Date.parse(b.capturedAt) - Date.parse(a.capturedAt)
  );
}