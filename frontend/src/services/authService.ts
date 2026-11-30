import { apiClient } from '@/services/apiClient';
import { AuthUser } from '@/types/domain';

export const authService = {
  async getMe(): Promise<AuthUser> {
    const { data } = await apiClient.get<AuthUser>('/users/me');
    return data;
  },
};
