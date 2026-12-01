import { AuthUser } from '@/interfaces/auth.interface';
import { apiClient } from '@/services/api.client';

export const authService = {
  async getMe(): Promise<AuthUser> {
    const { data } = await apiClient.get<AuthUser>('/users/me');
    return data;
  },
};
