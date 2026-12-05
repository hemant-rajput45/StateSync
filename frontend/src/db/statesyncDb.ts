import Dexie, { type Table } from 'dexie';
import type { ConflictRecord } from '../types/state';

export interface LocalWorkspaceRecord {
  id: string;
  name: string;
  updatedAt: string;
  syncStatus: 'synced' | 'pending' | 'conflict';
}

export interface LocalStateSnapshot {
  id?: number;
  workspaceId: string;
  deviceId: string;
  selectedTab: string;
  scrollY: number;
  content: string;
  workflowStage: string;
  capturedAt: string;
  serverVersion?: number;
}

export interface SyncQueueEntry {
  id?: number;
  entityType: 'workspace' | 'note' | 'task' | 'state';
  entityId: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  payloadJson: string;
  createdAt: string;
  retryCount: number;
}

/**
 * Offline-first IndexedDB database powered by Dexie.js.
 */
class StateSyncDatabase extends Dexie {
  workspaces!: Table<LocalWorkspaceRecord, string>;
  stateSnapshots!: Table<LocalStateSnapshot, number>;
  syncQueue!: Table<SyncQueueEntry, number>;
  conflicts!: Table<ConflictRecord, string>;

  constructor() {
    super('statesync_local_db');
    this.version(1).stores({
      workspaces: 'id, updatedAt, syncStatus',
      stateSnapshots: '++id, workspaceId, deviceId, capturedAt',
      syncQueue: '++id, entityType, entityId, createdAt',
    });
    this.version(2).stores({
      workspaces: 'id, updatedAt, syncStatus',
      stateSnapshots: '++id, workspaceId, deviceId, capturedAt',
      syncQueue: '++id, entityType, entityId, createdAt',
      conflicts: 'id, workspaceId, status, createdAt',
    });
  }
}

export const statesyncDb = new StateSyncDatabase();

