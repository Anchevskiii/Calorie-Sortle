import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, Max, Min } from 'class-validator';

/** Game rules the admin can change (PUT /settings replaces all of them). */
export class SettingsDto {
  @ApiProperty({ example: 5, minimum: 3, maximum: 8, description: 'Number of foods in a round' })
  @IsInt()
  @Min(3)
  @Max(8)
  roundSize: number;

  @ApiProperty({ example: 3, minimum: 1, maximum: 10, description: 'Lives at the start of a classic game' })
  @IsInt()
  @Min(1)
  @Max(10)
  lives: number;

  @ApiProperty({ example: 60, minimum: 15, maximum: 300, description: 'Length of a timed game in seconds' })
  @IsInt()
  @Min(15)
  @Max(300)
  timedSeconds: number;

  @ApiProperty({ example: 3, minimum: 1, maximum: 10, description: 'Difficulty goes up after this many rounds' })
  @IsInt()
  @Min(1)
  @Max(10)
  difficultyStep: number;

  @ApiProperty({ example: 10, minimum: 1, maximum: 100, description: 'Points for a fully correct round' })
  @IsInt()
  @Min(1)
  @Max(100)
  pointsFullyCorrect: number;

  @ApiProperty({ example: 2, minimum: 0, maximum: 50, description: 'Points per food in the right place (partly correct round)' })
  @IsInt()
  @Min(0)
  @Max(50)
  pointsPerCorrectPosition: number;

  @ApiProperty({ example: 1, minimum: 0.5, maximum: 5 })
  @IsNumber()
  @Min(0.5)
  @Max(5)
  multiplierEasy: number;

  @ApiProperty({ example: 1.5, minimum: 0.5, maximum: 5 })
  @IsNumber()
  @Min(0.5)
  @Max(5)
  multiplierMedium: number;

  @ApiProperty({ example: 2, minimum: 0.5, maximum: 5 })
  @IsNumber()
  @Min(0.5)
  @Max(5)
  multiplierHard: number;
}

export class SettingsResponseDto extends SettingsDto {
  @ApiProperty({ example: '2026-11-29T12:00:00.000Z' })
  updatedAt: string;
}
