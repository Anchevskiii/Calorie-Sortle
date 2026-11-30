export type CriterionKey = 'calories' | 'protein' | 'fat' | 'sugar' | 'fiber';

export interface CriterionInfo {
  key: CriterionKey;
  label: string;
  unit: string;
}

export const CRITERIA: CriterionInfo[] = [
  { key: 'calories', label: 'Kalorije', unit: 'kcal / 100 g' },
  { key: 'protein', label: 'Beljakovine', unit: 'g / 100 g' },
  { key: 'fat', label: 'Maščobe', unit: 'g / 100 g' },
  { key: 'sugar', label: 'Sladkor', unit: 'g / 100 g' },
  { key: 'fiber', label: 'Vlaknine', unit: 'g / 100 g' },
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
  emoji?: string;
  imageUrl?: string | null;
}

export interface GameRound {
  number: number;
  criterion: CriterionKey;
  criterionNameSl: string;
  unit: string;
  difficulty: 'easy' | 'medium' | 'hard';
  totalRounds: number | null;
  foods: GameFoodItem[];
}

export interface GameState {
  id: string;
  mode: GameMode;
  status: 'active' | 'finished' | 'abandoned';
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
  difficulty: 'easy' | 'medium' | 'hard';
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

export interface DailyChallengeStatus {
  date: string;
  totalRounds: number;
  criteria: Array<{ key: string; nameSl: string; unit: string }>;
  played: boolean;
  game: { id: string; status: string; score: number } | null;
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
  fdcId: number;
  nameSl: string;
  categoryKey: string;
  emoji?: string;
}

export interface CreateFoodPayload {
  nameSl: string;
  categoryKey: string;
  calories: number;
  protein: number;
  fat: number;
  sugar: number;
  fiber: number;
  emoji?: string;
}
