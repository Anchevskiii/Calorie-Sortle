import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const GAME_MODES = ['classic', 'timed', 'daily'] as const;
const CRITERIA = ['calories', 'protein', 'fat', 'sugar', 'fiber'] as const;
const MAX_INTEGER = 2_147_483_647;

export class ResultRoundDto {
  @ApiProperty({ enum: CRITERIA, example: 'protein' })
  @IsIn(CRITERIA)
  criterion!: (typeof CRITERIA)[number];

  @ApiProperty({ description: 'Ali je bila runda v celoti pravilno razvrščena.' })
  @IsBoolean()
  correct!: boolean;

  @ApiProperty({ type: 'array', uniqueItems: true, minItems: 1, items: { type: 'integer', minimum: 1, maximum: MAX_INTEGER } })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(MAX_INTEGER, { each: true })
  shownFoodIds!: number[];

  @ApiProperty({ type: 'array', uniqueItems: true, items: { type: 'integer', minimum: 1, maximum: MAX_INTEGER } })
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(MAX_INTEGER, { each: true })
  misplacedFoodIds!: number[];
}

export class SubmitResultDto {
  @ApiProperty({ format: 'uuid', example: '00000000-0000-4000-8000-000000000101' })
  @IsUUID()
  gameId!: string;

  @ApiProperty({ minLength: 1, maxLength: 64, example: '00000000-0000-4000-8000-000000000001' })
  @IsString()
  @Length(1, 64)
  @Matches(/[^\s\u0000]/u)
  @Matches(/^[^\u0000]+$/u)
  userId!: string;

  @ApiProperty({ minLength: 1, maxLength: 50, example: 'ana' })
  @IsString()
  @Length(1, 50)
  @Matches(/[^\s\u0000]/u)
  @Matches(/^[^\u0000]+$/u)
  username!: string;

  @ApiProperty({ enum: GAME_MODES })
  @IsIn(GAME_MODES)
  mode!: (typeof GAME_MODES)[number];

  @ApiProperty({ type: 'integer', minimum: 0, maximum: MAX_INTEGER, example: 10 })
  @IsInt()
  @Min(0)
  @Max(MAX_INTEGER)
  score!: number;

  @ApiProperty({ format: 'date-time', example: '2026-11-29T12:00:00Z' })
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/)
  @IsISO8601({ strict: true, strictSeparator: true })
  playedAt!: string;

  @ApiPropertyOptional({ format: 'date', description: 'Obvezno samo v dnevnem načinu.', example: '2026-11-29' })
  @ValidateIf((result: SubmitResultDto) => result.mode === 'daily' || result.challengeDate !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  challengeDate?: string;

  @ApiProperty({ type: [ResultRoundDto], description: 'Oddane runde v vrstnem redu igre.' })
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ResultRoundDto)
  rounds!: ResultRoundDto[];
}
