import {
  AdminDashboard,
  AuditLogEntry,
  CreateFoodPayload,
  DailyChallengeResponse,
  DailyChallengeRoundInput,
  FoodCategory,
  FoodItem,
  ImportFoodsPayload,
  UsdaSearchResponse,
  UserStatusUpdateResponse,
} from '@/interfaces/admin.interface';
import { apiClient } from '@/services/api.client';

export const adminService = {
  async getDashboard(): Promise<AdminDashboard> {
    const { data } = await apiClient.get<AdminDashboard>('/admin/dashboard');
    return data;
  },

  async getAuditLog(limit = 20): Promise<AuditLogEntry[]> {
    const { data } = await apiClient.get<AuditLogEntry[]>('/admin/audit-log', {
      params: { limit },
    });
    return data;
  },

  async getCategories(): Promise<FoodCategory[]> {
    const { data } = await apiClient.get<FoodCategory[]>('/admin/categories');
    return data;
  },

  async searchUsda(q: string, page = 1, pageSize = 20): Promise<UsdaSearchResponse> {
    const { data } = await apiClient.get<UsdaSearchResponse>('/admin/usda/search', {
      params: { q, page, pageSize },
      skipErrorToast: true,
    } as Record<string, unknown>);
    return data;
  },

  async importFood(payload: ImportFoodsPayload): Promise<FoodItem> {
    const { data } = await apiClient.post<FoodItem>('/admin/foods/import', payload, {
      skipErrorToast: true,
    } as Record<string, unknown>);
    return data;
  },

  async createFood(payload: CreateFoodPayload): Promise<FoodItem> {
    const { data } = await apiClient.post<FoodItem>('/admin/foods', payload);
    return data;
  },

  async updateUserStatus(
    userId: string,
    isBanned: boolean,
    reason?: string,
  ): Promise<UserStatusUpdateResponse> {
    const { data } = await apiClient.put<UserStatusUpdateResponse>(
      `/admin/users/${encodeURIComponent(userId)}/status`,
      {
        isBanned,
        ...(reason ? { reason } : {}),
      },
    );
    return data;
  },

  async setDailyChallenge(
    date: string,
    rounds: DailyChallengeRoundInput[],
  ): Promise<DailyChallengeResponse> {
    const { data } = await apiClient.put<DailyChallengeResponse>(
      `/admin/daily-challenge/${encodeURIComponent(date)}`,
      { rounds },
    );
    return data;
  },

  async deleteResult(resultId: string): Promise<void> {
    await apiClient.delete(`/admin/results/${encodeURIComponent(resultId)}`);
  },

  async deleteUser(userId: string): Promise<void> {
    await apiClient.delete(`/admin/users/${encodeURIComponent(userId)}`);
  },
};
