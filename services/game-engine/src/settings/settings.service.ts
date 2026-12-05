import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_SETTINGS, type GameSettings } from '../rules/settings.js';
import type { SettingsDto, SettingsResponseDto } from './settings.dto.js';

const SETTINGS_ID = 1;

const defaultsRow: SettingsDto = {
  roundSize: DEFAULT_SETTINGS.roundSize,
  lives: DEFAULT_SETTINGS.lives,
  timedSeconds: DEFAULT_SETTINGS.timedSeconds,
  difficultyStep: DEFAULT_SETTINGS.difficultyStep,
  pointsFullyCorrect: DEFAULT_SETTINGS.points.fullyCorrect,
  pointsPerCorrectPosition: DEFAULT_SETTINGS.points.perCorrectPosition,
  multiplierEasy: DEFAULT_SETTINGS.multipliers.easy,
  multiplierMedium: DEFAULT_SETTINGS.multipliers.medium,
  multiplierHard: DEFAULT_SETTINGS.multipliers.hard,
};

/** Game rules stored in one database row (id 1). The seeder creates it with the README defaults. */
@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<SettingsResponseDto> {
    const row = await this.prisma.settings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...defaultsRow },
      update: {},
    });
    const { id: _id, updatedAt, ...settings } = row;
    return { ...settings, updatedAt: updatedAt.toISOString() };
  }

  async update(input: SettingsDto): Promise<SettingsResponseDto> {
    const { id: _id, updatedAt, ...settings } = await this.prisma.settings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...input },
      update: input,
    });
    return { ...settings, updatedAt: updatedAt.toISOString() };
  }

  /** Settings in the shape the game rules use. A new game stores a copy of them. */
  async getGameSettings(): Promise<GameSettings> {
    const s = await this.get();
    return {
      roundSize: s.roundSize,
      lives: s.lives,
      timedSeconds: s.timedSeconds,
      difficultyStep: s.difficultyStep,
      points: { fullyCorrect: s.pointsFullyCorrect, perCorrectPosition: s.pointsPerCorrectPosition },
      multipliers: { easy: s.multiplierEasy, medium: s.multiplierMedium, hard: s.multiplierHard },
    };
  }

  static defaults(): SettingsDto {
    return { ...defaultsRow };
  }
}
