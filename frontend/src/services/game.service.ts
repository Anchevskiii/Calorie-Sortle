import {
  AnswerResponse,
  DailyChallengeStatus,
  GameRound,
  GameState,
  StartGameResponse,
} from '@/interfaces/game.interface';
import { apiClient } from '@/services/api.client';
import { CriterionKey, GameMode } from '@/types/game.type';

export const gameService = {
  async startGame(mode: GameMode, criteria?: CriterionKey[]): Promise<StartGameResponse> {
    const { data } = await apiClient.post<StartGameResponse>('/games', {
      mode,
      ...(criteria && criteria.length > 0 ? { criteria } : {}),
    });
    return data;
  },

  async getGame(gameId: string): Promise<GameState> {
    const { data } = await apiClient.get<GameState>(`/games/${encodeURIComponent(gameId)}`);
    return data;
  },

  async getCurrentRound(gameId: string): Promise<GameRound> {
    const { data } = await apiClient.get<GameRound>(
      `/games/${encodeURIComponent(gameId)}/rounds/current`,
    );
    return data;
  },

  async submitRound(gameId: string, roundNumber: number, order: number[]): Promise<AnswerResponse> {
    const { data } = await apiClient.post<AnswerResponse>(
      `/games/${encodeURIComponent(gameId)}/rounds/${roundNumber}/answer`,
      { order },
    );
    return data;
  },

  async abandonGame(gameId: string): Promise<void> {
    await apiClient.delete(`/games/${encodeURIComponent(gameId)}`);
  },

  async getDailyStatus(): Promise<DailyChallengeStatus> {
    const { data } = await apiClient.get<DailyChallengeStatus>('/games/daily');
    return data;
  },
};
