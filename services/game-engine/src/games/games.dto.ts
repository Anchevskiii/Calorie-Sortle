import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, IsOptional } from 'class-validator';
import { CRITERION_KEYS, type CriterionKey } from '../rules/criteria.js';
import { DIFFICULTIES, GAME_MODES, type Difficulty, type GameMode } from '../rules/settings.js';

// ---------- requests ----------

export class StartGameDto {
  @ApiProperty({ enum: GAME_MODES, example: 'classic' })
  @IsIn(GAME_MODES)
  mode: GameMode;

  @ApiPropertyOptional({
    enum: CRITERION_KEYS,
    isArray: true,
    example: ['calories', 'protein'],
    description: 'Criteria to play with (D1). Default: all. Ignored for the daily challenge.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(CRITERION_KEYS, { each: true })
  criteria?: CriterionKey[];
}

export class AnswerDto {
  @ApiProperty({
    type: [Number],
    example: [3, 7, 1, 9, 4],
    description: 'Food IDs of the round from the smallest to the largest value, each exactly once',
  })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  order: number[];
}

// ---------- responses ----------

export class RoundFoodDto {
  @ApiProperty({ example: 7 }) id: number;
  @ApiProperty({ example: 'Jabolko' }) nameSl: string;
  @ApiProperty({ example: '🍎' }) emoji: string;
  @ApiProperty({ type: String, nullable: true, example: null }) imageUrl: string | null;
}

/** A round as the player sees it: no values until the answer is sent. */
export class RoundDto {
  @ApiProperty({ example: 1 }) number: number;
  @ApiProperty({ enum: CRITERION_KEYS, example: 'protein' }) criterion: string;
  @ApiProperty({ example: 'Beljakovine' }) criterionNameSl: string;
  @ApiProperty({ example: 'g', description: 'Unit of the value per 100 g' }) unit: string;
  @ApiProperty({ enum: DIFFICULTIES, example: 'easy', description: 'Shown to the player (D4)' }) difficulty: Difficulty;
  @ApiProperty({ type: Number, nullable: true, example: null, description: 'Number of rounds (3 in the daily challenge, otherwise null)' })
  totalRounds: number | null;
  @ApiProperty({ type: [RoundFoodDto] }) foods: RoundFoodDto[];
}

export class GameStateDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: GAME_MODES }) mode: GameMode;
  @ApiProperty({ enum: ['active', 'finished', 'abandoned'] }) status: 'active' | 'finished' | 'abandoned';
  @ApiProperty({ example: 25 }) score: number;
  @ApiProperty({ type: Number, nullable: true, example: 3, description: 'Lives left (classic only)' }) lives: number | null;
  @ApiProperty({ example: 3, description: 'Number of the round the player is on' }) currentRound: number;
  @ApiProperty({ example: 2 }) roundsPlayed: number;
  @ApiProperty({ type: [String], example: ['calories', 'protein'] }) criteria: string[];
  @ApiProperty({ example: '2026-11-29T12:00:00.000Z' }) startedAt: string;
  @ApiProperty({ type: String, nullable: true, description: 'End of a timed game (server time)' }) endsAt: string | null;
  @ApiProperty({ type: Number, nullable: true, example: 42, description: 'Seconds left in a timed game' })
  remainingSeconds: number | null;
  @ApiProperty({ type: String, nullable: true, example: null, description: 'Day of the daily challenge' }) dailyDate: string | null;
  @ApiProperty({ type: String, nullable: true, example: null }) finishedAt: string | null;
}

export class StartGameResponseDto {
  @ApiProperty({ type: GameStateDto }) game: GameStateDto;
  @ApiProperty({ type: RoundDto }) round: RoundDto;
}

export class RevealedFoodDto {
  @ApiProperty({ example: 7 }) id: number;
  @ApiProperty({ example: 'Jabolko' }) nameSl: string;
  @ApiProperty({ example: '🍎' }) emoji: string;
  @ApiProperty({ example: 0.3, description: 'Value of the criterion per 100 g' }) value: number;
  @ApiProperty({ example: 1, description: 'Correct place (1 = smallest value)' }) correctPosition: number;
  @ApiProperty({ example: 2, description: 'Place the player chose' }) submittedPosition: number;
}

export class RoundResultDto {
  @ApiProperty({ example: 1 }) number: number;
  @ApiProperty({ example: 'protein' }) criterion: string;
  @ApiProperty({ enum: DIFFICULTIES }) difficulty: Difficulty;
  @ApiProperty({ example: 10 }) points: number;
  @ApiProperty({ example: 5 }) correctPositions: number;
  @ApiProperty({ example: true }) fullyCorrect: boolean;
  @ApiProperty({ type: [Number], example: [3, 7, 1, 9, 4], description: 'Food IDs from the smallest to the largest value' })
  correctOrder: number[];
  @ApiProperty({ type: [RevealedFoodDto], description: 'Foods with values, in the correct order' }) foods: RevealedFoodDto[];
}

export class AnswerResponseDto {
  @ApiProperty({ type: RoundResultDto }) result: RoundResultDto;
  @ApiProperty({ type: GameStateDto }) game: GameStateDto;
  @ApiProperty({
    type: RoundDto,
    nullable: true,
    description: 'The next round (D3), null when the game is over. Also null if Food Catalog was not reachable; then call GET /games/{id}/rounds/current.',
  })
  nextRound: RoundDto | null;
}
