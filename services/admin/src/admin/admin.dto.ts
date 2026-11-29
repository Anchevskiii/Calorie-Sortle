import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ImportFoodsDto {
  @ApiPropertyOptional({ example: 'apple', description: 'Search query for USDA FoodData Central' })
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({ example: 'Foundation', description: 'USDA data type filter' })
  @IsOptional()
  @IsString()
  dataType?: string;

  @ApiPropertyOptional({ example: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ type: [Number], example: [171688, 173944] })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  fdcIds?: number[];
}

export class CreateFoodDto {
  @ApiProperty({ example: 'Apple, raw' })
  @IsString()
  name!: string;

  @ApiProperty({ example: 'Jabolko, surovo' })
  @IsString()
  nameSl!: string;

  @ApiProperty({ example: 'Sadje' })
  @IsString()
  category!: string;

  @ApiProperty({ example: 52, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  calories!: number;

  @ApiProperty({ example: 2.4, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  fiber!: number;

  @ApiProperty({ example: 85.6, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  water!: number;

  @ApiProperty({ example: 0.3, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  protein!: number;

  @ApiProperty({ example: 10.4, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  sugar!: number;
}

export class UpdateUserStatusDto {
  @ApiProperty({ example: true, description: 'Whether the user account is banned' })
  @IsBoolean()
  isBanned!: boolean;

  @ApiPropertyOptional({ example: 'Kršitev pravil lestvice' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class DailyChallengeRoundDto {
  @ApiProperty({ example: 'protein', enum: ['calories', 'fiber', 'water', 'protein', 'sugar'] })
  @IsString()
  @IsIn(['calories', 'fiber', 'water', 'protein', 'sugar'])
  criterion!: string;

  @ApiProperty({ type: [Number], example: [1, 2, 3, 4] })
  @IsArray()
  @ArrayMinSize(4)
  @IsInt({ each: true })
  foodIds!: number[];
}

export class SetDailyChallengeDto {
  @ApiProperty({ type: [DailyChallengeRoundDto] })
  @IsArray()
  @ArrayMinSize(1)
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
