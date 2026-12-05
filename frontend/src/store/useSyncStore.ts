import { create } from 'zustand';

export type SyncStatus = 'offline' | 'syncing' | 'synced' | 'pending' | 'conflict';

interface SyncState {
  isSyncing: boolean;
  pendingCount: number;
  conflictCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  setSyncing: (isSyncing: boolean) => void;
  setPendingCount: (pendingCount: number) => void;
  setConflictCount: (conflictCount: number) => void;
  markSynced: (lastSyncedAt: string) => void;
  markError: (lastError: string) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  isSyncing: false,
  pendingCount: 0,
  conflictCount: 0,
  lastSyncedAt: null,
  lastError: null,
  setSyncing: (isSyncing) => set({ isSyncing }),
  setPendingCount: (pendingCount) => set({ pendingCount }),
  setConflictCount: (conflictCount) => set({ conflictCount }),
  markSynced: (lastSyncedAt) => set({ lastSyncedAt, lastError: null }),
  markError: (lastError) => set({ lastError }),
}));

