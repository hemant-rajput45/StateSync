import { statesyncDb } from './statesyncDb';
import type { ConflictRecord } from '../types/state';

export async function saveLocalConflict(conflict: ConflictRecord): Promise<void> {
  await statesyncDb.conflicts.put(conflict);
}

export async function getLocalConflict(workspaceId: string): Promise<ConflictRecord | null> {
  const conflict = await statesyncDb.conflicts.where('workspaceId').equals(workspaceId).first();
  return conflict ?? null;
}

export async function countLocalConflicts(): Promise<number> {
  return statesyncDb.conflicts.count();
}

export async function deleteLocalConflict(conflictId: string): Promise<void> {
  await statesyncDb.conflicts.delete(conflictId);
}
