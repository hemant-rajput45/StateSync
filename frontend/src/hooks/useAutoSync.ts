import { useEffect } from 'react';
import { countLocalConflicts } from '../db/conflictRepository';
import { countPendingSyncEntries } from '../db/syncQueueRepository';
import { refreshActiveWorkspaceFromServer } from '../services/recoveryService';
import { flushPendingSyncs } from '../services/syncService';
import { useSyncStore } from '../store/useSyncStore';
import { useAuthStore } from '../store/useAuthStore';
import { useNetworkStatus } from './useNetworkStatus';

/**
 * Registers global connectivity listeners, seeds the persisted conflict count,
 * flushes the offline outbox, and re-checks the active workspace for newer
 * server state whenever the browser reports it is back online.
 */
export function useAutoSync(): void {
  const isOnline = useNetworkStatus();
  const accessToken = useAuthStore((state) => state.accessToken);

  useEffect(() => {
    void Promise.all([countLocalConflicts(), countPendingSyncEntries()]).then(([conflicts, pending]) => {
      useSyncStore.getState().setConflictCount(conflicts);
      useSyncStore.getState().setPendingCount(pending);
    });
  }, []);

  useEffect(() => {
    if (isOnline && accessToken) {
      void flushPendingSyncs().then(() => void refreshActiveWorkspaceFromServer());
    }
  }, [isOnline, accessToken]);
}

