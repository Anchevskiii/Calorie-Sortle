import { GameMode } from '@/types/game.type';

export const GAME_MODE_LABELS: Record<GameMode, string> = {
  classic: 'Klasični',
  daily: 'Dnevni izziv',
  timed: 'Na čas',
};

export function formatDateSl(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('sl-SI');
}

export function formatDateTimeSl(isoDate: string): string {
  return new Date(isoDate).toLocaleString('sl-SI');
}
