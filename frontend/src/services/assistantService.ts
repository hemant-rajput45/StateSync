import type { ApiEnvelope } from '../types/system';
import { apiClient } from './apiClient';

export interface AssistantSnapshotSummary {
  capturedAt: string;
  workflowStage: string;
  selectedTab: string;
  contentLength: number;
}

export const assistantService = {
  async getStatus(): Promise<{ enabled: boolean; available: boolean }> {
    const { data } = await apiClient.get<ApiEnvelope<{ enabled: boolean; available: boolean }>>('/assistant/status');
    if (!data.success || !data.data) throw new Error(data.message ?? 'Unable to check AI availability');
    return data.data;
  },
  async ask(workspaceId: string, question: string, snapshots: AssistantSnapshotSummary[]): Promise<string> {
    const { data } = await apiClient.post<ApiEnvelope<{ answer: string }>>('/assistant', { question, snapshots }, { params: { workspaceId }, timeout: 45000 });
    if (!data.success || !data.data?.answer) throw new Error(data.message ?? 'Unable to get an assistant response');
    return data.data.answer;
  },
};
