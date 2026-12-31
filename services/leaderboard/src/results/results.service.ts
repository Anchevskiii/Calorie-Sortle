import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { LeaderboardLogger } from '../logging/leaderboard-logger';
import type { SubmitResultDto } from './dto/submit-result.dto';
import { storeResult } from './store-result';

@Injectable()
export class ResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: LeaderboardLogger,
  ) {}

  async submit(input: SubmitResultDto): Promise<{ id: string; created: boolean }> {
    if ((input.mode === 'daily') !== (input.challengeDate !== undefined)) {
      throw new BadRequestException('Datum izziva je obvezen samo v dnevnem načinu.');
    }

    const playedYear = new Date(input.playedAt).getUTCFullYear();
    if (!Number.isInteger(playedYear) || playedYear < 1 || input.challengeDate?.startsWith('0000-')) {
      throw new BadRequestException('Datum ali čas rezultata ni veljaven.');
    }

    for (const round of input.rounds) {
      const shown = new Set(round.shownFoodIds);
      if (round.misplacedFoodIds.some((id) => !shown.has(id))) {
        throw new BadRequestException('Napačno razvrščeno živilo mora biti med prikazanimi živili.');
      }
      if (round.correct !== (round.misplacedFoodIds.length === 0)) {
        throw new BadRequestException('Pravilnost runde se mora ujemati s seznamom napačno razvrščenih živil.');
      }
    }

    const result = await this.prisma.$transaction((tx) => storeResult(tx, input));
    if (!result.matches) throw new ConflictException('Za to igro je že shranjen drugačen rezultat.');
    if (result.created) this.logger.info('Result stored');
    return { id: result.id, created: result.created };
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.prisma.result.deleteMany({ where: { id } });
    if (!deleted.count) throw new NotFoundException('Rezultat ne obstaja.');
    this.logger.info('Result deleted');
  }
}
