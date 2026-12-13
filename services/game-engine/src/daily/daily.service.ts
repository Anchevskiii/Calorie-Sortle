import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { FoodCatalogClient, NotEnoughFoodsError, type CatalogSample, type SampleRequest } from '../clients/food-catalog.client.js';
import { Clock } from '../common/clock.js';
import type { CurrentUserInfo } from '../common/current-user.js';
import { dayInTimeZone } from '../common/dates.js';
import type { NewRound, StoredDailyRound, StoredFood } from '../games/round-types.js';
import { CRITERION_KEYS, criterionInfo, type CriterionKey } from '../rules/criteria.js';
import { classifyDifficulty, dailyDifficulty, minAdjacentGap } from '../rules/difficulty.js';
import { correctOrder } from '../rules/order.js';
import { seededRandom, shuffle } from '../rules/random.js';
import { DAILY_ROUNDS } from '../rules/settings.js';
import { SettingsService } from '../settings/settings.service.js';
import type { DailyChallengeDto, DailyInfoDto, SetDailyChallengeDto } from './daily.dto.js';
import { DailyRepository, type DailyChallengeRow } from './daily.repository.js';

/**
 * The daily challenge (D8): three rounds, each with a different criterion, easy → medium → hard,
 * the same for every player. It is created on the first request of the day and stored, so later
 * players get exactly the same foods, even if the catalog changes during the day.
 */
@Injectable()
export class DailyService {
  constructor(
    private readonly repository: DailyRepository,
    private readonly foodCatalog: FoodCatalogClient,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Today in Slovenia: the daily challenge changes at midnight Ljubljana time. */
  today(): string {
    return dayInTimeZone(this.clock.now(), 'Europe/Ljubljana');
  }

  async getOrCreate(day: string): Promise<DailyChallengeRow> {
    const existing = await this.repository.find(day);
    if (existing) return existing;

    const rounds = await this.generate(day);
    await this.repository.createIfMissing(day, rounds);
    // Read back: if two requests generated at the same time, both use the one that was stored first.
    return (await this.repository.find(day))!;
  }

  /** The player's game for this day, if they already used the attempt. */
  findPlayerGame(day: string, userId: string) {
    return this.repository.findPlayerGame(day, userId);
  }

  /** Round `number` (1–3) of the challenge, ready to be stored in a game. */
  async getRound(day: string, number: number): Promise<NewRound> {
    const challenge = await this.getOrCreate(day);
    const round = challenge.rounds[number - 1];
    if (!round) throw new NotFoundException(`The daily challenge has no round ${number}`);
    return { number, ...round, correctOrder: correctOrder(round.foods) };
  }

  async info(user: CurrentUserInfo): Promise<DailyInfoDto> {
    const day = this.today();
    const challenge = await this.getOrCreate(day);
    const game = await this.repository.findPlayerGame(day, user.id);
    return {
      date: day,
      totalRounds: DAILY_ROUNDS,
      criteria: challenge.rounds.map((r) => {
        const { key, nameSl, unit } = criterionInfo(r.criterion);
        return { key, nameSl, unit };
      }),
      played: game !== null,
      game,
    };
  }

  /** Admin sets the challenge for a day by hand. Not allowed once somebody started it (D23). */
  async setManual(day: string, input: SetDailyChallengeDto): Promise<DailyChallengeDto> {
    await this.ensureNotStarted(day);

    const ids = [...new Set(input.rounds.flatMap((r) => r.foodIds))];
    const foods = new Map((await this.foodCatalog.getFoods(ids)).map((f) => [f.id, f]));
    const missing = ids.filter((id) => !foods.get(id)?.isActive);
    if (missing.length) throw new BadRequestException(`Unknown or hidden foods: ${missing.join(', ')}`);

    const rounds: StoredDailyRound[] = input.rounds.map((round, i) => {
      const criterion = round.criterion as CriterionKey;
      const stored: StoredFood[] = round.foodIds.map((id) => {
        const food = foods.get(id)!;
        return { id, nameSl: food.nameSl, emoji: food.emoji ?? food.category.emoji, imageUrl: food.imageUrl, value: food[criterion] };
      });
      const values = stored.map((f) => f.value);
      if (new Set(values).size !== values.length) {
        throw new BadRequestException(`Round ${i + 1}: two foods have the same ${criterion} value, the order would not be unique`);
      }
      // Shown in a random order, so the admin's order gives nothing away.
      return { criterion, difficulty: classifyDifficulty(minAdjacentGap(values)), foods: shuffle(stored, seededRandom(`${day}-${i}`)) };
    });

    await this.repository.upsertManual(day, rounds);
    return this.toDto({ day, isManual: true, rounds });
  }

  /** Removes the challenge of a day (it is generated again on the next request). */
  async remove(day: string): Promise<void> {
    if (!(await this.repository.find(day))) throw new NotFoundException(`There is no daily challenge for ${day}`);
    await this.ensureNotStarted(day);
    await this.repository.delete(day);
  }

  toDto(challenge: DailyChallengeRow): DailyChallengeDto {
    return {
      date: challenge.day,
      isManual: challenge.isManual,
      rounds: challenge.rounds.map((r, i) => ({
        number: i + 1,
        criterion: r.criterion,
        difficulty: r.difficulty,
        foods: r.foods.map(({ id, nameSl, emoji, value }) => ({ id, nameSl, emoji, value })),
      })),
    };
  }

  private async ensureNotStarted(day: string): Promise<void> {
    const games = await this.repository.countGames(day);
    if (games > 0) throw new ConflictException(`The daily challenge for ${day} was already started by ${games} player(s)`);
  }

  /** Three different criteria chosen with the date as the seed, foods from Food Catalog. */
  private async generate(day: string): Promise<StoredDailyRound[]> {
    const { roundSize } = await this.settings.getGameSettings();
    const criteria = shuffle(CRITERION_KEYS, seededRandom(day)).slice(0, DAILY_ROUNDS);
    const used: number[] = [];
    const rounds: StoredDailyRound[] = [];

    for (const [i, criterion] of criteria.entries()) {
      const sample = await this.sampleRound({ criterion, difficulty: dailyDifficulty(i + 1), count: roundSize }, used);
      used.push(...sample.foods.map((f) => f.id));
      rounds.push({ criterion, difficulty: sample.difficulty, foods: sample.foods.map(({ id, nameSl, emoji, imageUrl, value }) => ({ id, nameSl, emoji, imageUrl, value })) });
    }
    return rounds;
  }

  /** Foods from earlier rounds are not repeated, unless too few are left: then repeats are allowed (D21). */
  private async sampleRound(request: Omit<SampleRequest, 'excludeIds'>, used: number[]): Promise<CatalogSample> {
    try {
      return await this.foodCatalog.sample({ ...request, excludeIds: used });
    } catch (err) {
      if (!(err instanceof NotEnoughFoodsError)) throw err;
    }
    try {
      return await this.foodCatalog.sample({ ...request, excludeIds: [] });
    } catch (err) {
      if (err instanceof NotEnoughFoodsError) {
        throw new ServiceUnavailableException('Not enough foods in the catalog for the daily challenge');
      }
      throw err;
    }
  }
}
