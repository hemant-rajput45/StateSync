import { describe, expect, it } from 'vitest';
import { resolveRestoreSource, type RestoreDecisionInput } from './recoveryService';

const localSnapshot = {
  selectedTab: 'notes',
  scrollY: 42,
  content: 'local draft',
  workflowStage: 'IN_PROGRESS',
  capturedAt: '2026-01-01T00:00:00.000Z',
  serverVersion: 2,
};

const serverState = {
  selectedTab: 'notes',
  scrollY: 12,
  content: 'server draft',
  workflowStage: 'REVIEW',
  capturedAt: '2026-01-02T00:00:00.000Z',
  version: 3,
};

function decision(overrides: Partial<RestoreDecisionInput> = {}): RestoreDecisionInput {
  return {
    isOnline: true,
    hasLocalSnapshot: true,
    hasPendingSync: false,
    hasOpenConflict: false,
    localSnapshot,
    serverState,
    ...overrides,
  };
}

describe('resolveRestoreSource', () => {
  it('restores local snapshot for same-device refresh (no newer server)', () => {
    const result = resolveRestoreSource(decision({ serverState: { ...serverState, version: 2 } }));
    expect(result.source).toBe('local');
    expect(result.snapshot?.content).toBe('local draft');
    expect(result.serverVersion).toBe(2);
  });

  it('restores local snapshot for browser restart', () => {
    const result = resolveRestoreSource(decision({ serverState: null }));
    expect(result.source).toBe('local');
    expect(result.snapshot?.workflowStage).toBe('IN_PROGRESS');
  });

  it('restores server state for cross-device recovery (no local snapshot)', () => {
    const result = resolveRestoreSource(decision({ hasLocalSnapshot: false, localSnapshot: null }));
    expect(result.source).toBe('server');
    expect(result.snapshot?.content).toBe('server draft');
    expect(result.serverVersion).toBe(3);
  });

  it('restores full workflow (tab, scroll, content, stage) from server', () => {
    const result = resolveRestoreSource(decision({ hasLocalSnapshot: false, localSnapshot: null }));
    expect(result.snapshot).toMatchObject({
      selectedTab: 'notes',
      scrollY: 12,
      content: 'server draft',
      workflowStage: 'REVIEW',
    });
  });

  it('restores local snapshot when offline', () => {
    const result = resolveRestoreSource(decision({ isOnline: false }));
    expect(result.source).toBe('local');
    expect(result.snapshot?.content).toBe('local draft');
  });

  it('falls back to none when offline with no local snapshot', () => {
    const result = resolveRestoreSource(
      decision({ isOnline: false, hasLocalSnapshot: false, localSnapshot: null })
    );
    expect(result.source).toBe('none');
    expect(result.snapshot).toBeNull();
  });

  it('never overwrites local state when pending sync entries exist', () => {
    const result = resolveRestoreSource(decision({ hasPendingSync: true }));
    expect(result.source).toBe('local');
    expect(result.snapshot?.content).toBe('local draft');
  });

  it('never overwrites local state when an unresolved conflict exists', () => {
    const result = resolveRestoreSource(decision({ hasOpenConflict: true }));
    expect(result.source).toBe('local');
    expect(result.snapshot?.content).toBe('local draft');
  });

  it('pulls newer server state when local cache is synced and server advanced', () => {
    const result = resolveRestoreSource(decision({ serverState: { ...serverState, version: 5 } }));
    expect(result.source).toBe('server');
    expect(result.serverVersion).toBe(5);
  });
});
