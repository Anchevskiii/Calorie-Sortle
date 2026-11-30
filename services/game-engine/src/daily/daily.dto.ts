import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, ValidateNested } from 'class-validator';
import { CRITERION_KEYS } from '../rules/criteria.js';
import { DAILY_ROUNDS, DIFFICULTIES, type Difficulty } from '../rules/settings.js';

export class CriterionInfoDto {
  @ApiProperty({ example: 'protein' }) key: string;
  @ApiProperty({ example: 'Beljakovine' }) nameSl: string;
  @ApiProperty({ example: 'g' }) unit: string;
}

export class DailyGameSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['active', 'finished', 'abandoned'] }) status: string;
  @ApiProperty({ example: 35 }) score: number;
}

export class DailyInfoDto {
  @ApiProperty({ example: '2026-11-29', description: 'Day of the challenge (Europe/Ljubljana)' }) date: string;
  @ApiProperty({ example: DAILY_ROUNDS }) totalRounds: number;
  @ApiProperty({ type: [CriterionInfoDto], description: 'Criteria of the three rounds, in order' }) criteria: CriterionInfoDto[];
  @ApiProperty({ example: false, description: 'Whether the player already used today’s attempt' }) played: boolean;
  @ApiProperty({ type: DailyGameSummaryDto, nullable: true }) game: DailyGameSummaryDto | null;
}

export class DailyRoundInputDto {
  @ApiProperty({ enum: CRITERION_KEYS, example: 'sugar' })
  @IsIn(CRITERION_KEYS)
  criterion: string;

  @ApiProperty({ type: [Number], example: [2, 14, 47, 88, 120], description: 'Food IDs from Food Catalog, values must all differ' })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(8)
  @ArrayUnique()
  @IsInt({ each: true })
  foodIds: number[];
}

export class SetDailyChallengeDto {
  @ApiProperty({ type: [DailyRoundInputDto], description: `Exactly ${DAILY_ROUNDS} rounds` })
  @IsArray()
  @ArrayMinSize(DAILY_ROUNDS)
  @ArrayMaxSize(DAILY_ROUNDS)
  @ValidateNested({ each: true })
  @Type(() => DailyRoundInputDto)
  rounds: DailyRoundInputDto[];
}

export class DailyFoodDto {
  @ApiProperty({ example: 2 }) id: number;
  @ApiProperty({ example: 'Banana' }) nameSl: string;
  @ApiProperty({ example: '🍌' }) emoji: string;
  @ApiProperty({ example: 12.2 }) value: number;
}

export class DailyRoundDto {
  @ApiProperty({ example: 1 }) number: number;
  @ApiProperty({ example: 'sugar' }) criterion: string;
  @ApiProperty({ enum: DIFFICULTIES, description: 'Computed from the values' }) difficulty: Difficulty;
  @ApiProperty({ type: [DailyFoodDto] }) foods: DailyFoodDto[];
}

export class DailyChallengeDto {
  @ApiProperty({ example: '2026-11-30' }) date: string;
  @ApiProperty({ example: true }) isManual: boolean;
  @ApiProperty({ type: [DailyRoundDto] }) rounds: DailyRoundDto[];
}
