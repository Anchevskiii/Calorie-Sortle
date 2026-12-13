import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const CRITERION_KEYS = ['calories', 'protein', 'fat', 'sugar', 'fiber'] as const;

export class ImportFoodsDto {
  @ApiProperty({ example: 169910, description: 'USDA FoodData Central ID' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  fdcId!: number;

  @ApiProperty({ example: 'Mango' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  nameSl!: string;

  @ApiProperty({ example: 'fruit' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  categoryKey!: string;

  @ApiPropertyOptional({ example: '🥭', nullable: true })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(16)
  emoji?: string | null;
}

export class CreateFoodDto {
  @ApiProperty({ example: 'Jabolko' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  nameSl!: string;

  @ApiProperty({ example: 'fruit' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  categoryKey!: string;

  @ApiProperty({ example: 52, minimum: 0, maximum: 1000 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1000)
  calories!: number;

  @ApiProperty({ example: 0.3, minimum: 0, maximum: 100 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  protein!: number;

  @ApiProperty({ example: 0.2, minimum: 0, maximum: 100 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  fat!: number;

  @ApiProperty({ example: 10.4, minimum: 0, maximum: 100 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  sugar!: number;

  @ApiProperty({ example: 2.4, minimum: 0, maximum: 100 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  fiber!: number;

  @ApiPropertyOptional({ example: '🍎', nullable: true })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(16)
  emoji?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  imageUrl?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateUserStatusDto {
  @ApiProperty({ example: true, description: 'Whether the user account is banned' })
  @IsBoolean()
  isBanned!: boolean;

  @ApiPropertyOptional({ example: 'Kršitev pravil lestvice' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class DailyChallengeRoundDto {
  @ApiProperty({ example: 'protein', enum: CRITERION_KEYS })
  @IsString()
  @IsIn(CRITERION_KEYS)
  criterion!: string;

  @ApiProperty({ type: [Number], example: [1, 2, 3, 4, 5] })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(8)
  @ArrayUnique()
  @IsInt({ each: true })
  foodIds!: number[];
}

export class SetDailyChallengeDto {
  @ApiProperty({ type: [DailyChallengeRoundDto], description: 'Exactly 3 rounds' })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => DailyChallengeRoundDto)
  rounds!: DailyChallengeRoundDto[];
}

export class AuditLogQueryDto {
  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ example: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @ApiPropertyOptional({ example: 'food-catalog' })
  @IsOptional()
  @IsString()
  targetService?: string;
}

export class DashboardResponseDto {
  @ApiProperty({ example: 42, nullable: true })
  usersCount!: number | null;

  @ApiProperty({ example: 120, nullable: true })
  foodsCount!: number | null;

  @ApiProperty({ example: 310, nullable: true })
  gamesCount!: number | null;

  @ApiProperty({ example: 8 })
  auditLogCount!: number;

  @ApiProperty({ type: [String], example: [] })
  warnings!: string[];
}

export class AuditLogEntryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  adminId!: string;

  @ApiProperty()
  action!: string;

  @ApiProperty()
  targetService!: string;

  @ApiProperty({ nullable: true })
  targetId!: string | null;

  @ApiProperty({ nullable: true })
  payload!: unknown;

  @ApiProperty()
  createdAt!: Date;
}

export class UsdaSearchQueryDto {
  @ApiProperty({ example: 'mango', minLength: 2, maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q!: string;

  @ApiPropertyOptional({ example: 1, minimum: 1, maximum: 50, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  page?: number;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}
