import { createHash } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import type { SubmitResultDto } from './dto/submit-result.dto';

export async function storeResult(
  tx: Prisma.TransactionClient,
  input: SubmitResultDto,
  id?: string,
): Promise<{ id: string; created: boolean; matches: boolean }> {
  const gameId = input.gameId.toLowerCase();
  const playedAt = new Date(input.playedAt);
  const challengeDate = input.challengeDate ? new Date(input.challengeDate) : null;
  const rounds = input.rounds.map((round, index) => ({
    position: index + 1,
    criterion: round.criterion,
    correct: round.correct,
    shownFoodIds: round.shownFoodIds,
    misplacedFoodIds: round.misplacedFoodIds,
  }));
  const data = {
    gameId,
    userId: input.userId,
    username: input.username,
    mode: input.mode,
    score: input.score,
    playedAt,
    challengeDate,
  };
  const submission = createHash('sha256').update(JSON.stringify({ ...data, rounds })).digest('hex');

  // Serialize submissions for the same game across instances before checking or writing.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(72707372, hashtext(${gameId}))`;
  const existing = await tx.result.findUnique({ where: { gameId }, select: { id: true, submission: true } });
  if (existing) {
    return { id: existing.id, created: false, matches: existing.submission === submission };
  }

  const created = await tx.result.create({
    data: { id, ...data, submission, rounds: { create: rounds } },
    select: { id: true },
  });
  return { id: created.id, created: true, matches: true };
}
