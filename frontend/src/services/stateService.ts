import type {
  ConflictRecord,
  ConflictResolution,
  SaveStatePayload,
  ServerStateSnapshot,
} from '../types/state';
import type { ApiEnvelope } from '../types/system';
import { apiClient } from './apiClient';

export const stateService = {
  async saveState(workspaceId: string, payload: SaveStatePayload): Promise<ServerStateSnapshot> {
    const { data } = await apiClient.put<ApiEnvelope<ServerStateSnapshot>>(
      `/workspaces/${workspaceId}/state`,
      payload
    );
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Failed to save workspace state');
    }
    return data.data;
  },

  async getLatestState(workspaceId: string): Promise<ServerStateSnapshot | null> {
    const { data } = await apiClient.get<ApiEnvelope<ServerStateSnapshot | null>>(
      `/workspaces/${workspaceId}/state`
    );
    if (!data.success) {
      throw new Error(data.message ?? 'Failed to load workspace state');
    }
    return data.data ?? null;
  },

  async listConflicts(): Promise<ConflictRecord[]> {
    const { data } = await apiClient.get<ApiEnvelope<ConflictRecord[]>>('/sync/conflicts');
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Failed to load conflicts');
    }
    return data.data;
  },

  async resolveConflict(
    conflictId: string,
    resolution: ConflictResolution
  ): Promise<ConflictRecord> {
    const { data } = await apiClient.post<ApiEnvelope<ConflictRecord>>(
      `/sync/conflicts/${conflictId}/resolve`,
      { resolution }
    );
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Failed to resolve conflict');
    }
    return data.data;
  },
};
