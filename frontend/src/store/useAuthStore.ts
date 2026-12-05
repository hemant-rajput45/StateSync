import { create } from 'zustand';
import type { AuthResponse, UserProfile } from '../types/auth';

const STORAGE_TOKEN_KEY = 'statesync_access_token';
const STORAGE_USER_KEY = 'statesync_user_profile';
const STORAGE_DEVICE_ID_KEY = 'statesync_device_identifier';

function getOrCreateDeviceIdentifier(): string {
  if (typeof window === 'undefined') return 'web-default';
  const existing = window.localStorage.getItem(STORAGE_DEVICE_ID_KEY);
  if (existing) return existing;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `web-${crypto.randomUUID()}`
      : `web-${Date.now()}`;
  window.localStorage.setItem(STORAGE_DEVICE_ID_KEY, generated);
  return generated;
}

function readStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(STORAGE_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

interface AuthState {
  accessToken: string | null;
  user: UserProfile | null;
  sessionStatus: 'verifying' | 'authenticated' | 'anonymous';
  deviceIdentifier: string;
  setSession: (auth: AuthResponse) => void;
  setUser: (user: UserProfile) => void;
  markAnonymous: () => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_TOKEN_KEY) : null,
  user: readStoredUser(),
  sessionStatus: typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_TOKEN_KEY)
    ? 'verifying' : 'anonymous',
  deviceIdentifier: getOrCreateDeviceIdentifier(),
  setSession: (auth) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_TOKEN_KEY, auth.accessToken);
      window.localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(auth.user));
    }
    set({ accessToken: auth.accessToken, user: auth.user, sessionStatus: 'authenticated' });
  },
  setUser: (user) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    }
    set({ user, sessionStatus: 'authenticated' });
  },
  markAnonymous: () => set({ sessionStatus: 'anonymous' }),
  logout: () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_TOKEN_KEY);
      window.localStorage.removeItem(STORAGE_USER_KEY);
    }
    set({ accessToken: null, user: null, sessionStatus: 'anonymous' });
  },
}));
