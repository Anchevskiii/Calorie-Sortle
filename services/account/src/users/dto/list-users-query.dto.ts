import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListUsersQueryDto {
  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit mora biti celo število.' })
  @Min(1, { message: 'limit mora biti vsaj 1.' })
  @Max(100, { message: 'limit je lahko največ 100.' })
  limit = 50;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'offset mora biti celo število.' })
  @Min(0, { message: 'offset ne sme biti negativen.' })
  offset = 0;
}
