import { beforeEach, describe, expect, it } from 'vitest';
import { useWorkspaceStateStore } from './useWorkspaceStateStore';

describe('useWorkspaceStateStore', () => {
  beforeEach(() => {
    useWorkspaceStateStore.getState().reset();
  });

  it('tracks serverVersion and resets it on beginRestore', () => {
    useWorkspaceStateStore.getState().setServerVersion(5);
    expect(useWorkspaceStateStore.getState().serverVersion).toBe(5);

    useWorkspaceStateStore.getState().beginRestore('ws-1');
    expect(useWorkspaceStateStore.getState().serverVersion).toBeNull();
    expect(useWorkspaceStateStore.getState().isRestoring).toBe(true);
  });

  it('hydrates UI fields without clobbering serverVersion', () => {
    useWorkspaceStateStore.getState().setServerVersion(3);
    useWorkspaceStateStore.getState().hydrate({
      selectedTab: 'notes',
      scrollY: 10,
      content: 'hello',
      workflowStage: 'REVIEW',
      capturedAt: '2026-01-01T00:00:00.000Z',
    });

    expect(useWorkspaceStateStore.getState().content).toBe('hello');
    expect(useWorkspaceStateStore.getState().workflowStage).toBe('REVIEW');
    expect(useWorkspaceStateStore.getState().serverVersion).toBe(3);
  });
});
