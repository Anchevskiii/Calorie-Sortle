import { ApiProperty } from '@nestjs/swagger';

export class InvitationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    description: 'Skrivna koda; prikaže se samo ob ustvarjanju vabila.',
    example: 'B8yWP5cHjN9v1kZt7sF3QmX2aR6dL0pK',
  })
  code!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;
}
