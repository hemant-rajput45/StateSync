import type { ApiEnvelope } from '../types/system';
import { apiClient } from './apiClient';

export interface ServerAnalyticsSummary {
  serverSnapshotCount: number;
  confirmedServerSaves: number;
  latestServerCaptureAt: string | null;
}

export const analyticsService = {
  async getSummary(): Promise<ServerAnalyticsSummary> {
    const { data } = await apiClient.get<ApiEnvelope<ServerAnalyticsSummary>>('/analytics/summary');
    if (!data.success || !data.data) throw new Error(data.message ?? 'Unable to load server analytics');
    return data.data;
  },
};
