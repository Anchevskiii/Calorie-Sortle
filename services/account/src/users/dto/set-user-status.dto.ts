import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetUserStatusDto {
  @ApiProperty({ description: 'Ali je račun blokiran.', example: true })
  @IsBoolean({ message: 'Polje isBanned mora biti logična vrednost.' })
  isBanned!: boolean;
}
