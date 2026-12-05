import type { AuthResponse, LoginPayload, RegisterPayload, UserProfile } from '../types/auth';
import type { ApiEnvelope } from '../types/system';
import { apiClient } from './apiClient';
import { useAuthStore } from '../store/useAuthStore';

let verificationRequest: Promise<void> | null = null;

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiEnvelope<AuthResponse>>(
      '/auth/register',
      payload
    );
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Registration failed');
    }
    return data.data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiEnvelope<AuthResponse>>(
      '/auth/login',
      payload
    );
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Login failed');
    }
    return data.data;
  },

  async getMe(): Promise<UserProfile> {
    const { data } = await apiClient.get<ApiEnvelope<UserProfile>>('/auth/me');
    if (!data.success || !data.data) {
      throw new Error(data.message ?? 'Failed to fetch user profile');
    }
    return data.data;
  },

  verifyStoredSession(): Promise<void> {
    const auth = useAuthStore.getState();
    if (!auth.accessToken || auth.sessionStatus !== 'verifying') return Promise.resolve();
    if (!verificationRequest) {
      verificationRequest = authService.getMe()
        .then((user) => useAuthStore.getState().setUser(user))
        .catch(() => useAuthStore.getState().logout())
        .finally(() => { verificationRequest = null; });
    }
    return verificationRequest;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const { data } = await apiClient.patch<ApiEnvelope<null>>('/auth/password', { currentPassword, newPassword });
    if (!data.success) throw new Error(data.message ?? 'Password update failed');
  },
};
