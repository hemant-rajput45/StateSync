import type { ApiEnvelope } from '../types/system';
import type { CreateWorkspacePayload, Workspace } from '../types/workspace';
import { apiClient } from './apiClient';

export const workspaceService = {
  async list(): Promise<Workspace[]> {
    const { data } = await apiClient.get<ApiEnvelope<Workspace[]>>('/workspaces');
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Failed to load workspaces');
    }
    return data.data;
  },

  async create(payload: CreateWorkspacePayload): Promise<Workspace> {
    const { data } = await apiClient.post<ApiEnvelope<Workspace>>('/workspaces', payload);
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Failed to create workspace');
    }
    return data.data;
  },

  async getById(workspaceId: string): Promise<Workspace> {
    const { data } = await apiClient.get<ApiEnvelope<Workspace>>(
      `/workspaces/${workspaceId}`
    );
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Failed to load workspace');
    }
    return data.data;
  },
};
