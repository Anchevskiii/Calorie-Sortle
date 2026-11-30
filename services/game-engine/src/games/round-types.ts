import type { Difficulty } from '../rules/settings.js';

/** A food as stored in a round (snapshot with the value), in the order shown to the player. */
export interface StoredFood {
  id: number;
  nameSl: string;
  emoji: string;
  imageUrl: string | null;
  value: number;
}

/** Everything needed to insert a round. */
export interface NewRound {
  number: number;
  criterion: string;
  difficulty: Difficulty;
  foods: StoredFood[];
  correctOrder: number[];
}

/** A daily challenge round as stored in daily_challenges.rounds. */
export interface StoredDailyRound {
  criterion: string;
  difficulty: Difficulty;
  foods: StoredFood[];
}
