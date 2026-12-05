import axios from 'axios';

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const payload = err.response?.data as
      | { message?: string; data?: Record<string, string> }
      | undefined;
    if (payload?.data && typeof payload.data === 'object') {
      const firstFieldError = Object.values(payload.data)[0];
      if (firstFieldError) return firstFieldError;
    }
    if (payload?.message) return payload.message;
    if (!err.response && (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED')) {
      const endpoint = err.config?.baseURL ?? 'the configured StateSync API';
      return `Unable to reach ${endpoint}. The API is not responding. Start the backend and check its CORS allowlist for this frontend origin, then retry.`;
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
