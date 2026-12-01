import {
  GameHistoryEntry,
  LeaderboardEntry,
  PlayerStats,
} from '@/interfaces/leaderboard.interface';
import { apiClient } from '@/services/api.client';
import { GameMode } from '@/types/game.type';
import { LeaderboardPeriod } from '@/types/leaderboard.type';

export const leaderboardService = {
  async getLeaderboard(
    mode: GameMode,
    period: LeaderboardPeriod,
    limit = 20,
  ): Promise<LeaderboardEntry[]> {
    const { data } = await apiClient.get<LeaderboardEntry[]>('/leaderboard', {
      params: { mode, period, limit },
    });
    return data;
  },

  async getDailyLeaderboard(date: string): Promise<LeaderboardEntry[]> {
    const { data } = await apiClient.get<LeaderboardEntry[]>(
      `/leaderboard/daily/${encodeURIComponent(date)}`,
    );
    return data;
  },

  async getPlayerStats(userId: string): Promise<PlayerStats> {
    const { data } = await apiClient.get<PlayerStats>(`/stats/users/${encodeURIComponent(userId)}`);
    return data;
  },

  async getPlayerHistory(userId: string): Promise<GameHistoryEntry[]> {
    const { data } = await apiClient.get<GameHistoryEntry[]>(
      `/stats/users/${encodeURIComponent(userId)}/history`,
    );
    return data;
  },
};
