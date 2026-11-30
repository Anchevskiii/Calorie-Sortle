export type CriterionKey = 'calories' | 'fiber' | 'water' | 'protein' | 'sugar';

export interface CriterionInfo {
  key: CriterionKey;
  label: string;
  unit: string;
}

export const CRITERIA: CriterionInfo[] = [
  { key: 'calories', label: 'Kalorije', unit: 'kcal / 100 g' },
  { key: 'protein', label: 'Beljakovine', unit: 'g / 100 g' },
  { key: 'fiber', label: 'Vlaknine', unit: 'g / 100 g' },
  { key: 'sugar', label: 'Sladkor', unit: 'g / 100 g' },
  { key: 'water', label: 'Voda', unit: 'g / 100 g' },
];

export function getCriterionInfo(key: string): CriterionInfo {
  return CRITERIA.find((item) => item.key === key) ?? { key: 'calories', label: key, unit: 'na 100 g' };
}

export type GameMode = 'classic' | 'daily' | 'timed';
export type LeaderboardPeriod = 'day' | 'week' | 'all';
export type UserRole = 'player' | 'admin';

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

export interface GameFoodItem {
  id: number;
  nameSl: string;
  name?: string;
  category?: string;
}

export interface GameRound {
  number: number;
  criterion: CriterionKey;
  difficulty: 'easy' | 'medium' | 'hard';
  foods: GameFoodItem[];
}

export interface GameSession {
  gameId: string;
  mode: GameMode;
  score: number;
  lives: number | null;
  endsAt: string | null;
  status: 'active' | 'finished';
  round: GameRound | null;
}

export interface RevealedFoodValue {
  foodId: number;
  nameSl: string;
  value: number;
}

export interface RoundAnswerResult {
  correct: boolean;
  pointsEarned: number;
  totalScore: number;
  lives: number | null;
  endsAt: string | null;
  gameFinished: boolean;
  correctOrder: number[];
  values: RevealedFoodValue[];
  nextRound: GameRound | null;
}

export interface DailyChallengeStatus {
  date: string;
  played: boolean;
  score?: number;
}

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

export interface AdminDashboard {
  usersCount: number | null;
  foodsCount: number | null;
  gamesCount: number | null;
  auditLogCount: number;
  warnings: string[];
}

export interface AuditLogEntry {
  id: string;
  adminId: string;
  action: string;
  targetService: string;
  targetId: string | null;
  payload: unknown;
  createdAt: string;
}

export interface ImportFoodsPayload {
  query?: string;
  dataType?: string;
  limit?: number;
}

export interface CreateFoodPayload {
  name: string;
  nameSl: string;
  category: string;
  calories: number;
  fiber: number;
  water: number;
  protein: number;
  sugar: number;
}
