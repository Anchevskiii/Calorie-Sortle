import { CriterionKey, GameMode } from '@/types/game.type';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  score: number;
  roundsPlayed: number;
  roundsCorrect: number;
  playedAt: string;
}

export interface CriterionAccuracy {
  criterion: CriterionKey;
  accuracy: number;
  rounds: number;
}

export interface PlayerStats {
  userId: string;
  username: string;
  gamesPlayed: number;
  bestScore: number;
  averageScore: number;
  accuracyByCriterion: CriterionAccuracy[];
}

export interface GameHistoryEntry {
  gameId: string;
  mode: GameMode;
  score: number;
  roundsPlayed: number;
  roundsCorrect: number;
  playedAt: string;
}
