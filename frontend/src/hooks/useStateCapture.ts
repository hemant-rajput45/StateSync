import { useEffect } from 'react';
import { enqueueStateSync } from '../db/syncQueueRepository';
import { saveLocalStateSnapshot } from '../db/stateRepository';
import { restoreWorkspaceState } from '../services/recoveryService';
import { flushPendingSyncs } from '../services/syncService';
import { useAuthStore } from '../store/useAuthStore';
import { useConnectivityStore } from '../store/useConnectivityStore';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import type { SaveStatePayload } from '../types/state';
import { useToastStore } from '../store/useToastStore';

const SAVE_DEBOUNCE_MS = 800;

/**
 * Restores workspace state and persists meaningful changes locally before
 * scheduling server synchronization. Lifecycle flushes never make network calls.
 */
export function useStateCapture(workspaceId: string) {
  useEffect(() => {
    let cancelled = false;
    void restoreWorkspaceState(workspaceId, () => cancelled);
    return () => { cancelled = true; };
  }, [workspaceId]);

  useEffect(() => {
    const capture = createStateCaptureSession(workspaceId);
    return () => capture.dispose();
  }, [workspaceId]);
}

export interface StateCaptureSession {
  flush: () => void;
  dispose: () => void;
}

/** Isolated session also makes timer and browser lifecycle behavior testable. */
export function createStateCaptureSession(workspaceId: string): StateCaptureSession {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;
  let persistence = Promise.resolve();
  let latestFingerprint: string | null = null;
  let dirty = false;

  const flush = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    const state = useWorkspaceStateStore.getState();
    if (disposed || state.workspaceId !== workspaceId || state.isRestoring || !dirty) return;

    const payload: SaveStatePayload = {
      selectedTab: state.selectedTab,
      scrollY: state.scrollY,
      content: state.content,
      workflowStage: state.workflowStage,
      baseVersion: state.serverVersion ?? undefined,
    };
    const fingerprint = JSON.stringify(payload);
    if (fingerprint === latestFingerprint) { dirty = false; return; }
    latestFingerprint = fingerprint;
    dirty = false;

    const capturedAt = new Date().toISOString();
    // Chain writes so rapid flushes cannot complete out of order. This path is
    // entirely local and works whether or not the browser has network access.
    persistence = persistence.then(async () => {
      try {
        await saveLocalStateSnapshot({
          workspaceId,
          deviceId: useAuthStore.getState().deviceIdentifier,
          selectedTab: payload.selectedTab,
          scrollY: payload.scrollY,
          content: payload.content,
          workflowStage: payload.workflowStage,
          capturedAt,
          serverVersion: payload.baseVersion,
        });
        await enqueueStateSync(workspaceId, payload);
        if (useWorkspaceStateStore.getState().workspaceId === workspaceId) {
          useWorkspaceStateStore.getState().markSaved(capturedAt);
        }
        useToastStore.getState().push('Changes saved locally.', 'success');
        if (!disposed && useConnectivityStore.getState().isOnline) {
          void flushPendingSyncs();
        }
      } catch {
        // Keep capture best-effort; later changes can retry local persistence.
        latestFingerprint = null;
        dirty = true;
      }
    });
  };

  const schedule = () => {
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      flush();
    }, SAVE_DEBOUNCE_MS);
  };

  const unsubscribe = useWorkspaceStateStore.subscribe((state, previous) => {
    if (state.workspaceId !== workspaceId || state.isRestoring) return;
    if (
      state.selectedTab !== previous.selectedTab ||
      state.scrollY !== previous.scrollY ||
      state.content !== previous.content ||
      state.workflowStage !== previous.workflowStage
    ) {
      dirty = true;
      schedule();
    }
  });

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    flush,
    dispose: () => {
      if (disposed) return;
      // Mark disposed after flushing so a pending timer is committed on unmount.
      flush();
      disposed = true;
      unsubscribe();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
