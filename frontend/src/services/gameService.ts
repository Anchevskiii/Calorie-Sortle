import { apiClient } from '@/services/apiClient';
import {
  CriterionKey,
  DailyChallengeStatus,
  GameMode,
  GameSession,
  RoundAnswerResult,
} from '@/types/domain';

export const gameService = {
  async startGame(mode: GameMode, criterion?: CriterionKey): Promise<GameSession> {
    const { data } = await apiClient.post<GameSession>('/games', {
      mode,
      ...(criterion ? { criterion } : {}),
    });
    return data;
  },

  async getGame(gameId: string): Promise<GameSession> {
    const { data } = await apiClient.get<GameSession>(`/games/${encodeURIComponent(gameId)}`);
    return data;
  },

  async submitRound(gameId: string, roundNumber: number, order: number[]): Promise<RoundAnswerResult> {
    const { data } = await apiClient.post<RoundAnswerResult>(
      `/games/${encodeURIComponent(gameId)}/rounds/${roundNumber}/answer`,
      { order },
    );
    return data;
  },

  async finishGame(gameId: string): Promise<GameSession> {
    const { data } = await apiClient.post<GameSession>(`/games/${encodeURIComponent(gameId)}/finish`);
    return data;
  },

  async getDailyStatus(): Promise<DailyChallengeStatus> {
    const { data } = await apiClient.get<DailyChallengeStatus>('/games/daily');
    return data;
  },
};
