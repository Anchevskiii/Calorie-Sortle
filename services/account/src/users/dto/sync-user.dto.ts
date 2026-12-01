import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SyncUserDto {
  @ApiProperty({ example: 'ana' })
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  username!: string;

  @ApiProperty({ example: 'ana@example.com' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiPropertyOptional({ enum: ['player', 'admin'], example: 'player' })
  @IsOptional()
  @IsIn(['player', 'admin'])
  role?: 'player' | 'admin';
}
