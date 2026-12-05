import { ApiProperty } from '@nestjs/swagger';

export class ManagedUserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana' })
  username!: string;

  @ApiProperty({ format: 'email', example: 'ana@example.com' })
  email!: string;

  @ApiProperty({ enum: ['player', 'admin'], example: 'player' })
  role!: 'player' | 'admin';

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ example: false })
  isBanned!: boolean;
}
