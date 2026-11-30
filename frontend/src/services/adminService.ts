import { apiClient } from '@/services/apiClient';
import {
  AdminDashboard,
  AuditLogEntry,
  CreateFoodPayload,
  CriterionKey,
  ImportFoodsPayload,
} from '@/types/domain';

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

  async importFoods(payload: ImportFoodsPayload): Promise<unknown> {
    const { data } = await apiClient.post('/admin/foods/import', payload);
    return data;
  },

  async createFood(payload: CreateFoodPayload): Promise<unknown> {
    const { data } = await apiClient.post('/admin/foods', payload);
    return data;
  },

  async updateUserStatus(userId: string, isBanned: boolean, reason?: string): Promise<unknown> {
    const { data } = await apiClient.put(`/admin/users/${encodeURIComponent(userId)}/status`, {
      isBanned,
      ...(reason ? { reason } : {}),
    });
    return data;
  },

  async setDailyChallenge(
    date: string,
    rounds: Array<{ criterion: CriterionKey; foodIds: number[] }>,
  ): Promise<unknown> {
    const { data } = await apiClient.put(`/admin/daily-challenge/${encodeURIComponent(date)}`, {
      rounds,
    });
    return data;
  },

  async deleteResult(resultId: string): Promise<void> {
    await apiClient.delete(`/admin/results/${encodeURIComponent(resultId)}`);
  },

  async deleteUser(userId: string): Promise<void> {
    await apiClient.delete(`/admin/users/${encodeURIComponent(userId)}`);
  },
};
