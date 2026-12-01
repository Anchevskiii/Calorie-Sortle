import { CriterionKey, Difficulty, GameMode, GameStatus } from '@/types/game.type';

export interface GameFoodItem {
  id: number;
  nameSl: string;
  emoji?: string;
  imageUrl?: string | null;
}

export interface GameRound {
  number: number;
  criterion: CriterionKey;
  criterionNameSl: string;
  unit: string;
  difficulty: Difficulty;
  totalRounds: number | null;
  foods: GameFoodItem[];
}

export interface GameState {
  id: string;
  mode: GameMode;
  status: GameStatus;
  score: number;
  lives: number | null;
  currentRound: number;
  roundsPlayed: number;
  criteria: string[];
  startedAt: string;
  endsAt: string | null;
  remainingSeconds: number | null;
  dailyDate: string | null;
  finishedAt: string | null;
}

export interface StartGameResponse {
  game: GameState;
  round: GameRound;
}

export interface RevealedFood {
  id: number;
  nameSl: string;
  emoji: string;
  value: number;
  correctPosition: number;
  submittedPosition: number;
}

export interface RoundResult {
  number: number;
  criterion: string;
  difficulty: Difficulty;
  points: number;
  correctPositions: number;
  fullyCorrect: boolean;
  correctOrder: number[];
  foods: RevealedFood[];
}

export interface AnswerResponse {
  result: RoundResult;
  game: GameState;
  nextRound: GameRound | null;
}

export interface DailyCriterionSummary {
  key: string;
  nameSl: string;
  unit: string;
}

export interface DailyGameSummary {
  id: string;
  status: string;
  score: number;
}

export interface DailyChallengeStatus {
  date: string;
  totalRounds: number;
  criteria: DailyCriterionSummary[];
  played: boolean;
  game: DailyGameSummary | null;
}
