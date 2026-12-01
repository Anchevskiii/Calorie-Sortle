import { ApiProperty } from '@nestjs/swagger';

export class ResultResponseDto {
  @ApiProperty({ description: 'ID shranjenega rezultata.', format: 'uuid' })
  id!: string;
}
