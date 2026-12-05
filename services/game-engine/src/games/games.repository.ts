import { Injectable } from '@nestjs/common';
import { Prisma, type Game, type Round } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { GameSettings } from '../rules/settings.js';
import type { NewRound, StoredFood } from './round-types.js';

export type GameRow = Game;
export type RoundRow = Omit<Round, 'foods'> & { foods: StoredFood[] };

const toRoundRow = (round: Round): RoundRow => ({ ...round, foods: round.foods as unknown as StoredFood[] });
const roundData = (round: NewRound) => ({
  number: round.number,
  criterion: round.criterion,
  difficulty: round.difficulty,
  foods: round.foods as unknown as Prisma.InputJsonValue,
  correctOrder: round.correctOrder,
});

export type NewGame = Pick<Game, 'userId' | 'username' | 'mode' | 'criteria' | 'lives' | 'dailyDate' | 'startedAt' | 'endsAt'> & {
  settings: GameSettings;
};

export const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

/** All database access for games and rounds. */
@Injectable()
export class GamesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a game together with its first round. Any other active game of the player is
   * abandoned in the same transaction (D9: at most one active game per player).
   */
  async createWithFirstRound(game: NewGame, firstRound: NewRound, now: Date): Promise<{ game: GameRow; round: RoundRow }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.game.updateMany({
        where: { userId: game.userId, status: 'active' },
        data: { status: 'abandoned', finishedAt: now },
      });
      const created = await tx.game.create({
        data: { ...game, settings: game.settings as unknown as Prisma.InputJsonValue, rounds: { create: roundData(firstRound) } },
        include: { rounds: true },
      });
      const { rounds, ...row } = created;
      return { game: row, round: toRoundRow(rounds[0]!) };
    });
  }

  /** A game of this player, or null (another player's game is treated as not existing). */
  findForPlayer(id: string, userId: string) {
    return this.prisma.game.findFirst({ where: { id, userId } });
  }

  findById(id: string) {
    return this.prisma.game.findUnique({ where: { id } });
  }

  async findRound(gameId: string, number: number): Promise<RoundRow | null> {
    const round = await this.prisma.round.findUnique({ where: { gameId_number: { gameId, number } } });
    return round ? toRoundRow(round) : null;
  }

  async findRounds(gameId: string): Promise<RoundRow[]> {
    return (await this.prisma.round.findMany({ where: { gameId }, orderBy: { number: 'asc' } })).map(toRoundRow);
  }

  /** IDs of all foods shown in the game so far (to avoid repeats, D2). */
  async usedFoodIds(gameId: string): Promise<number[]> {
    const rounds = await this.prisma.round.findMany({ where: { gameId }, select: { correctOrder: true } });
    return rounds.flatMap((r) => r.correctOrder);
  }

  /** Inserts a round; if another request inserted it first, returns that one. */
  async insertRound(gameId: string, round: NewRound): Promise<RoundRow> {
    try {
      return toRoundRow(await this.prisma.round.create({ data: { gameId, ...roundData(round) } }));
    } catch (err) {
      if (isUniqueViolation(err)) return (await this.findRound(gameId, round.number))!;
      throw err;
    }
  }

  /**
   * Stores the answer and the new game state in one transaction. The round is only updated
   * if it was not answered yet, so a double submit cannot count twice. Returns false in that case.
   */
  async saveAnswer(
    roundId: number,
    answer: { submittedOrder: number[]; points: number; correctPositions: number; answeredAt: Date },
    gameId: string,
    gameUpdate: Prisma.GameUpdateInput,
  ): Promise<GameRow | null> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.round.updateMany({ where: { id: roundId, answeredAt: null }, data: answer });
      if (count === 0) return null;
      return tx.game.update({ where: { id: gameId }, data: gameUpdate });
    });
  }

  /** Marks an active game as finished. Returns null if it was not active any more. */
  async finish(gameId: string, now: Date): Promise<GameRow | null> {
    const { count } = await this.prisma.game.updateMany({
      where: { id: gameId, status: 'active' },
      data: { status: 'finished', finishedAt: now },
    });
    return count ? this.findById(gameId) : null;
  }

  async abandon(gameId: string, now: Date): Promise<void> {
    await this.prisma.game.updateMany({ where: { id: gameId, status: 'active' }, data: { status: 'abandoned', finishedAt: now } });
  }

  /** Active timed games whose time (plus the grace period) is over. */
  findExpiredTimedGames(before: Date) {
    return this.prisma.game.findMany({
      where: { status: 'active', mode: 'timed', endsAt: { lt: before } },
      select: { id: true },
      take: 100,
    });
  }

  /** Finished games whose result Leaderboard has not accepted yet. */
  findUnreported(limit = 50) {
    return this.prisma.game.findMany({
      where: { status: 'finished', reported: false, reportError: null },
      select: { id: true },
      orderBy: { finishedAt: 'asc' },
      take: limit,
    });
  }

  markReported(gameId: string) {
    return this.prisma.game.update({ where: { id: gameId }, data: { reported: true, reportAttempts: { increment: 1 } } });
  }

  markReportFailed(gameId: string, permanentError?: string) {
    return this.prisma.game.update({
      where: { id: gameId },
      data: { reportAttempts: { increment: 1 }, ...(permanentError && { reportError: permanentError }) },
    });
  }
}
