export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserProfile;
  activeDeviceId: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  deviceIdentifier?: string;
  deviceName?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  deviceIdentifier?: string;
  deviceName?: string;
}
