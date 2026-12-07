import { AuditLogPayload } from '@/types/admin.type';
import { CriterionKey, Difficulty } from '@/types/game.type';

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
  payload: AuditLogPayload;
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

export interface FoodCategory {
  id: number;
  key: string;
  nameSl: string;
  emoji: string;
  foodCount?: number;
}

export interface UsdaSearchValues {
  calories: number | null;
  protein: number | null;
  fat: number | null;
  sugar: number | null;
  fiber: number | null;
}

export interface UsdaSearchItem {
  fdcId: number;
  description: string;
  dataType: string;
  values: UsdaSearchValues;
  missing: string[];
  importable: boolean;
  catalogFood: { id: number; nameSl: string } | null;
}

export interface UsdaSearchResponse {
  items: UsdaSearchItem[];
  page: number;
  totalHits: number;
}

export interface FoodItem {
  id: number;
  fdcId: number | null;
  name: string;
  nameSl: string;
  category: FoodCategory;
  calories: number;
  protein: number;
  fat: number;
  sugar: number;
  fiber: number;
  emoji: string | null;
  imageUrl: string | null;
  source: 'usda' | 'manual';
  isActive: boolean;
}

export interface UserStatusUpdateResponse {
  id: string;
  isBanned: boolean;
}

export interface DailyChallengeRoundInput {
  criterion: CriterionKey;
  foodIds: number[];
}

export interface DailyChallengeRound {
  number: number;
  criterion: CriterionKey;
  difficulty: Difficulty;
}

export interface DailyChallengeResponse {
  date: string;
  isManual: boolean;
  rounds: DailyChallengeRound[];
}
