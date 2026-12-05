export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  timestamp: string;
}

export interface SystemStatus {
  service: string;
  status: string;
  architecture: string;
  checkedAt: string;
}
