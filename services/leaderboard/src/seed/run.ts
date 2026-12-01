import { PrismaService } from '../database/prisma.service';
import { loadLocalEnv } from '../local-env';
import type { ResultRoundDto, SubmitResultDto } from '../results/dto/submit-result.dto';
import { storeResult } from '../results/store-result';

const SEED_VERSION = 1;
const ANA_ID = '00000000-0000-4000-8000-000000000001';
const BOR_ID = '00000000-0000-4000-8000-000000000002';
const SAMPLE_DATE = '2026-11-29';
const CORRECT_ROUND: ResultRoundDto = {
  criterion: 'protein',
  correct: true,
  shownFoodIds: [12, 18, 24, 30],
  misplacedFoodIds: [],
};

const results: Array<SubmitResultDto & { id: string }> = [
  {
    id: '00000000-0000-4000-8000-000000001102',
    gameId: '00000000-0000-4000-8000-000000000102',
    userId: ANA_ID,
    username: 'ana',
    mode: 'classic',
    score: 20,
    playedAt: `${SAMPLE_DATE}T12:15:00Z`,
    rounds: [CORRECT_ROUND],
  },
  {
    id: '00000000-0000-4000-8000-000000001103',
    gameId: '00000000-0000-4000-8000-000000000103',
    userId: BOR_ID,
    username: 'bor',
    mode: 'classic',
    score: 10,
    playedAt: `${SAMPLE_DATE}T12:30:00Z`,
    rounds: [CORRECT_ROUND],
  },
  {
    id: '00000000-0000-4000-8000-000000001104',
    gameId: '00000000-0000-4000-8000-000000000104',
    userId: ANA_ID,
    username: 'ana',
    mode: 'daily',
    score: 10,
    playedAt: `${SAMPLE_DATE}T13:00:00Z`,
    challengeDate: SAMPLE_DATE,
    rounds: [CORRECT_ROUND],
  },
];

async function run(): Promise<void> {
  loadLocalEnv();
  const prisma = new PrismaService();
  try {
    const added = await prisma.$transaction(async (tx) => {
      const version = await tx.seedVersion.createMany({ data: { version: SEED_VERSION }, skipDuplicates: true });
      if (!version.count) return 0;

      let count = 0;
      for (const { id, ...result } of results) {
        const stored = await storeResult(tx, result, id);
        if (stored.created) count++;
      }
      return count;
    });
    console.log(`Added ${added} sample results`);
  } finally {
    await prisma.$disconnect();
  }
}

void run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
