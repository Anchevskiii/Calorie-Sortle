import { Injectable } from '@nestjs/common';
import { dayToDate } from '../common/dates.js';
import { Prisma } from '../generated/prisma/client.js';
import type { StoredDailyRound } from '../games/round-types.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface DailyChallengeRow {
  day: string;
  isManual: boolean;
  rounds: StoredDailyRound[];
}

/** All database access for daily challenges. */
@Injectable()
export class DailyRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(day: string): Promise<DailyChallengeRow | null> {
    const row = await this.prisma.dailyChallenge.findUnique({ where: { date: dayToDate(day) } });
    return row ? { day, isManual: row.isManual, rounds: row.rounds as unknown as StoredDailyRound[] } : null;
  }

  /** Inserts a generated challenge. Returns false if another request created it first. */
  async createIfMissing(day: string, rounds: StoredDailyRound[]): Promise<boolean> {
    try {
      await this.prisma.dailyChallenge.create({
        data: { date: dayToDate(day), rounds: rounds as unknown as Prisma.InputJsonValue, isManual: false },
      });
      return true;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return false;
      throw err;
    }
  }

  async upsertManual(day: string, rounds: StoredDailyRound[]): Promise<void> {
    const data = { rounds: rounds as unknown as Prisma.InputJsonValue, isManual: true };
    await this.prisma.dailyChallenge.upsert({ where: { date: dayToDate(day) }, create: { date: dayToDate(day), ...data }, update: data });
  }

  async delete(day: string): Promise<void> {
    await this.prisma.dailyChallenge.delete({ where: { date: dayToDate(day) } });
  }

  /** Games (any status) started for this challenge day. */
  countGames(day: string): Promise<number> {
    return this.prisma.game.count({ where: { dailyDate: dayToDate(day) } });
  }

  findPlayerGame(day: string, userId: string) {
    return this.prisma.game.findUnique({
      where: { userId_dailyDate: { userId, dailyDate: dayToDate(day) } },
      select: { id: true, status: true, score: true },
    });
  }
}
