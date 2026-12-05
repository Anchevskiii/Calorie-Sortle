import { ApiProperty } from '@nestjs/swagger';
import { ManagedUserResponseDto } from './managed-user-response.dto';

export class ListUsersResponseDto {
  @ApiProperty({ type: [ManagedUserResponseDto] })
  items!: ManagedUserResponseDto[];

  @ApiProperty({ example: 25 })
  total!: number;
}
