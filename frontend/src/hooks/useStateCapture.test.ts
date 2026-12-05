import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countPendingSyncEntriesForWorkspace } from '../db/syncQueueRepository';
import { getLatestLocalStateSnapshot } from '../db/stateRepository';
import { statesyncDb } from '../db/statesyncDb';
import { restoreWorkspaceState } from '../services/recoveryService';
import { useConnectivityStore } from '../store/useConnectivityStore';
import { useWorkspaceStateStore } from '../store/useWorkspaceStateStore';
import { createStateCaptureSession } from './useStateCapture';

const eventWindow = new EventTarget();
const eventDocument = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });

function setBrowserEvents() {
  vi.stubGlobal('window', eventWindow);
  vi.stubGlobal('document', eventDocument);
}

async function settlePersistence() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await statesyncDb.stateSnapshots.count()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe('useStateCapture persistence lifecycle', () => {
  beforeEach(() => {
    setBrowserEvents();
    useWorkspaceStateStore.getState().reset();
    useConnectivityStore.setState({ isOnline: false });
    useWorkspaceStateStore.getState().beginRestore('ws-1');
    useWorkspaceStateStore.getState().finishRestore();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('persists a normal debounced save to IndexedDB and the offline queue', async () => {
    const capture = createStateCaptureSession('ws-1');
    useWorkspaceStateStore.getState().setContent('draft');
    await new Promise((resolve) => setTimeout(resolve, 850));
    await settlePersistence();
    capture.dispose();

    expect((await getLatestLocalStateSnapshot('ws-1'))?.content).toBe('draft');
    expect(await countPendingSyncEntriesForWorkspace('ws-1')).toBe(1);
  });

  it('captures only the latest of rapid consecutive changes', async () => {
    const capture = createStateCaptureSession('ws-1');
    const store = useWorkspaceStateStore.getState();
    store.setContent('a');
    store.setContent('ab');
    store.setContent('abc');
    await new Promise((resolve) => setTimeout(resolve, 850));
    await settlePersistence();
    capture.dispose();

    expect((await getLatestLocalStateSnapshot('ws-1'))?.content).toBe('abc');
    expect(await statesyncDb.stateSnapshots.count()).toBe(1);
  });

  it('flushes pending changes when the capture component unmounts', async () => {
    const capture = createStateCaptureSession('ws-1');
    useWorkspaceStateStore.getState().setContent('before unmount');
    capture.dispose();
    await settlePersistence();

    expect((await getLatestLocalStateSnapshot('ws-1'))?.content).toBe('before unmount');
  });

  it('flushes pending changes on pagehide without requiring network access', async () => {
    const capture = createStateCaptureSession('ws-1');
    useWorkspaceStateStore.getState().setContent('pagehide draft');
    eventWindow.dispatchEvent(new Event('pagehide'));
    await settlePersistence();
    capture.dispose();

    expect((await getLatestLocalStateSnapshot('ws-1'))?.content).toBe('pagehide draft');
    expect(useConnectivityStore.getState().isOnline).toBe(false);
    expect(await countPendingSyncEntriesForWorkspace('ws-1')).toBe(1);
  });

  it('flushes when the document becomes hidden', async () => {
    const capture = createStateCaptureSession('ws-1');
    useWorkspaceStateStore.getState().setContent('hidden draft');
    Object.defineProperty(eventDocument, 'visibilityState', { configurable: true, value: 'hidden' });
    eventDocument.dispatchEvent(new Event('visibilitychange'));
    await settlePersistence();
    capture.dispose();

    expect((await getLatestLocalStateSnapshot('ws-1'))?.content).toBe('hidden draft');
  });

  it('coalesces duplicate flushes and restores the snapshot after a reload', async () => {
    const capture = createStateCaptureSession('ws-1');
    useWorkspaceStateStore.getState().setContent('recover me');
    capture.flush();
    capture.flush();
    await settlePersistence();
    capture.dispose();

    expect(await statesyncDb.stateSnapshots.count()).toBe(1);
    expect(await countPendingSyncEntriesForWorkspace('ws-1')).toBe(1);

    useWorkspaceStateStore.getState().beginRestore('ws-1');
    await restoreWorkspaceState('ws-1', () => false);
    expect(useWorkspaceStateStore.getState().content).toBe('recover me');
  });
});
