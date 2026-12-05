export interface CapturedState {
  selectedTab: string;
  scrollY: number;
  content: string;
  workflowStage: string;
}

export interface CapturedSnapshot extends CapturedState {
  capturedAt: string;
}

export interface SaveStatePayload extends CapturedState {
  baseVersion?: number;
}

export interface ServerStateSnapshot extends CapturedState {
  id: string;
  workspaceId: string;
  version: number;
  capturedAt: string;
}

export interface StateSnapshotPayload extends CapturedState {}

export type ConflictResolution = 'KEEP_SERVER' | 'KEEP_LOCAL';

export interface ConflictRecord {
  id: string;
  workspaceId: string;
  baseVersion: number;
  serverVersion: number;
  clientPayload: StateSnapshotPayload;
  serverPayload: StateSnapshotPayload;
  status: 'OPEN' | 'RESOLVED';
  resolutionStrategy?: ConflictResolution | null;
  createdAt: string;
  resolvedAt?: string | null;
  resolvedVersion?: number | null;
}
