import { CriterionKey } from '@/types/game.type';

export interface CriterionInfo {
  key: CriterionKey;
  label: string;
  unit: string;
}

export interface ApiErrorPayload {
  message?: string | string[];
  statusCode?: number;
  error?: string;
}
