import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import type { CurrentUserInfo } from '../common/current-user.js';
import { dateToDay, dayToDate } from '../common/dates.js';
import { DailyService } from '../daily/daily.service.js';
import { CRITERION_KEYS, criterionInfo } from '../rules/criteria.js';
import {
  acceptsLateAnswer,
  isGameOver,
  livesAfterRound,
  remainingSeconds,
  timedGameEndsAt,
} from '../rules/game-state.js';
import { isValidOrder } from '../rules/order.js';
import { scoreRound } from '../rules/scoring.js';
import { DAILY_ROUNDS, TIMED_GRACE_MS, type GameSettings } from '../rules/settings.js';
import { SettingsService } from '../settings/settings.service.js';
import type { AnswerResponseDto, GameStateDto, RoundDto, StartGameDto, StartGameResponseDto } from './games.dto.js';
import { GamesRepository, isUniqueViolation, type GameRow, type RoundRow } from './games.repository.js';
import { ResultsReporter } from './results-reporter.js';
import { RoundFactory, type RoundContext } from './round-factory.js';

/** Game rules in action: starting games, building rounds, checking answers and ending games. */
@Injectable()
export class GamesService {
  private readonly logger = new Logger(GamesService.name);

  constructor(
    private readonly games: GamesRepository,
    private readonly rounds: RoundFactory,
    private readonly daily: DailyService,
    private readonly settings: SettingsService,
    private readonly reporter: ResultsReporter,
    private readonly clock: Clock,
  ) {}

  /** POST /games */
  async start(user: CurrentUserInfo, input: StartGameDto): Promise<StartGameResponseDto> {
    const settings = await this.settings.getGameSettings();
    const isDaily = input.mode === 'daily';
    const day = isDaily ? this.daily.today() : null;

    let criteria = input.criteria?.length ? input.criteria : CRITERION_KEYS;
    if (day) {
      if (await this.daily.findPlayerGame(day, user.id)) {
        throw new ConflictException('You already played today’s daily challenge');
      }
      criteria = (await this.daily.getOrCreate(day)).rounds.map((r) => r.criterion) as typeof criteria;
    }

    const context: RoundContext = { mode: input.mode, criteria, settings, dailyDay: day };
    // The first round is built before the game exists, so a timed game's clock starts only when it is ready.
    const firstRound = await this.rounds.build(context, 1, []);
    const now = this.clock.now();

    try {
      const { game, round } = await this.games.createWithFirstRound(
        {
          userId: user.id,
          username: user.username,
          mode: input.mode,
          criteria,
          lives: input.mode === 'classic' ? settings.lives : null,
          dailyDate: day ? dayToDate(day) : null,
          startedAt: now,
          endsAt: input.mode === 'timed' ? timedGameEndsAt(now, settings) : null,
          settings,
        },
        firstRound,
        now,
      );
      return { game: this.toState(game, now), round: this.toRoundDto(game, round) };
    } catch (err) {
      if (isDaily && isUniqueViolation(err)) throw new ConflictException('You already played today’s daily challenge');
      throw err;
    }
  }

  /** GET /games/:id */
  async getState(user: CurrentUserInfo, id: string): Promise<GameStateDto> {
    const game = await this.closeIfTimeIsUp(await this.getGame(user, id));
    return this.toState(game, this.clock.now());
  }

  /** GET /games/:id/rounds/current: builds the round if it does not exist yet. */
  async getCurrentRound(user: CurrentUserInfo, id: string): Promise<RoundDto> {
    const game = await this.closeIfTimeIsUp(await this.getGame(user, id));
    if (game.status !== 'active') throw new ConflictException(`The game is ${game.status}`);
    return this.toRoundDto(game, await this.getOrCreateRound(game));
  }

  /** POST /games/:id/rounds/:n/answer */
  async answer(user: CurrentUserInfo, id: string, number: number, order: number[]): Promise<AnswerResponseDto> {
    let game = await this.getGame(user, id);
    const now = this.clock.now();

    if (game.status !== 'active') throw new ConflictException(`The game is ${game.status}`);
    if (!acceptsLateAnswer(game.endsAt, now)) {
      await this.finish(game.id);
      throw new ConflictException('Time is up, the game is over');
    }
    if (number !== game.currentRound) throw new ConflictException(`Round ${number} is not the current round (${game.currentRound})`);

    const round = await this.games.findRound(game.id, number);
    if (!round) throw new ConflictException(`Round ${number} has not been shown yet`);
    if (round.answeredAt) throw new ConflictException(`Round ${number} was already answered`);
    if (!isValidOrder(order, round.correctOrder)) {
      throw new BadRequestException('order must contain exactly the foods of this round, each once');
    }

    const settings = game.settings as unknown as GameSettings;
    const score = scoreRound(order, round.correctOrder, round.difficulty, settings);
    const lives = livesAfterRound(game.mode, game.lives, score.fullyCorrect);
    const roundsPlayed = game.roundsPlayed + 1;
    const over = isGameOver({ mode: game.mode, lives, roundsPlayed, endsAt: game.endsAt }, now);

    const saved = await this.games.saveAnswer(
      round.id,
      { submittedOrder: order, points: score.points, correctPositions: score.correctPositions, answeredAt: now },
      game.id,
      { score: { increment: score.points }, lives, roundsPlayed, currentRound: over ? game.currentRound : game.currentRound + 1 },
    );
    if (!saved) throw new ConflictException(`Round ${number} was already answered`);
    game = saved;

    if (over) game = (await this.finish(game.id)) ?? game;

    let nextRound: RoundDto | null = null;
    if (!over) {
      try {
        nextRound = this.toRoundDto(game, await this.getOrCreateRound(game));
      } catch (err) {
        // The answer is saved; the player can fetch the next round later with GET /rounds/current.
        this.logger.warn(`Could not build round ${game.currentRound} of game ${game.id}: ${(err as Error).message}`);
      }
    }

    const foods = round.correctOrder.map((foodId, i) => {
      const food = round.foods.find((f) => f.id === foodId)!;
      return { id: food.id, nameSl: food.nameSl, emoji: food.emoji, value: food.value, correctPosition: i + 1, submittedPosition: order.indexOf(foodId) + 1 };
    });

    return {
      result: {
        number,
        criterion: round.criterion,
        difficulty: round.difficulty,
        points: score.points,
        correctPositions: score.correctPositions,
        fullyCorrect: score.fullyCorrect,
        correctOrder: round.correctOrder,
        foods,
      },
      game: this.toState(game, this.clock.now()),
      nextRound,
    };
  }

  /** DELETE /games/:id ("End game", D10): the game is abandoned and does not count. */
  async abandon(user: CurrentUserInfo, id: string): Promise<void> {
    const game = await this.getGame(user, id);
    if (game.status === 'finished') throw new ConflictException('The game is already finished');
    await this.games.abandon(game.id, this.clock.now());
  }

  /** Ends a game by the rules and sends the result to Leaderboard in the background. */
  async finish(gameId: string): Promise<GameRow | null> {
    const game = await this.games.finish(gameId, this.clock.now());
    if (game) this.reporter.reportInBackground(game.id);
    return game;
  }

  /** Closes timed games whose time is over, also when the browser sent nothing (D7). */
  async finishExpiredTimedGames(): Promise<number> {
    const before = new Date(this.clock.now().getTime() - TIMED_GRACE_MS);
    const expired = await this.games.findExpiredTimedGames(before);
    for (const { id } of expired) await this.finish(id);
    return expired.length;
  }

  private async getGame(user: CurrentUserInfo, id: string): Promise<GameRow> {
    const game = await this.games.findForPlayer(id, user.id);
    if (!game) throw new NotFoundException(`Game ${id} does not exist`);
    return game;
  }

  private async closeIfTimeIsUp(game: GameRow): Promise<GameRow> {
    if (game.status === 'active' && game.mode === 'timed' && !acceptsLateAnswer(game.endsAt, this.clock.now())) {
      return (await this.finish(game.id)) ?? (await this.games.findById(game.id))!;
    }
    return game;
  }

  private async getOrCreateRound(game: GameRow): Promise<RoundRow> {
    const existing = await this.games.findRound(game.id, game.currentRound);
    if (existing) return existing;

    const context: RoundContext = {
      mode: game.mode,
      criteria: game.criteria,
      settings: game.settings as unknown as GameSettings,
      dailyDay: game.dailyDate ? dateToDay(game.dailyDate) : null,
    };
    const round = await this.rounds.build(context, game.currentRound, await this.games.usedFoodIds(game.id));
    return this.games.insertRound(game.id, round);
  }

  private toState(game: GameRow, now: Date): GameStateDto {
    return {
      id: game.id,
      mode: game.mode,
      status: game.status,
      score: game.score,
      lives: game.lives,
      currentRound: game.currentRound,
      roundsPlayed: game.roundsPlayed,
      criteria: game.criteria,
      startedAt: game.startedAt.toISOString(),
      endsAt: game.endsAt?.toISOString() ?? null,
      remainingSeconds: game.status === 'active' ? remainingSeconds(game.endsAt, now) : game.endsAt ? 0 : null,
      dailyDate: game.dailyDate ? dateToDay(game.dailyDate) : null,
      finishedAt: game.finishedAt?.toISOString() ?? null,
    };
  }

  /** The round without values: the player must not see them before answering. */
  private toRoundDto(game: GameRow, round: RoundRow): RoundDto {
    const { nameSl, unit } = criterionInfo(round.criterion);
    return {
      number: round.number,
      criterion: round.criterion,
      criterionNameSl: nameSl,
      unit,
      difficulty: round.difficulty,
      totalRounds: game.mode === 'daily' ? DAILY_ROUNDS : null,
      foods: round.foods.map(({ id, nameSl: name, emoji, imageUrl }) => ({ id, nameSl: name, emoji, imageUrl })),
    };
  }
}
