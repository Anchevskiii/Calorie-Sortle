import { UserRole } from '@/types/auth.type';

export interface AuthUser {
  id: string;
  username: string;
  email?: string;
  role: UserRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  user?: AuthUser;
}
