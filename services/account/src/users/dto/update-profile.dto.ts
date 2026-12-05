import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiProperty({ description: 'Novo uporabniško ime (3–30 znakov).', example: 'ana' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Uporabniško ime mora biti besedilo.' })
  @MinLength(3, { message: 'Uporabniško ime mora vsebovati vsaj 3 znake.' })
  @MaxLength(30, { message: 'Uporabniško ime lahko vsebuje največ 30 znakov.' })
  username!: string;

  @ApiProperty({ description: 'Nov e-poštni naslov.', example: 'ana@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'E-poštni naslov ni veljaven.' })
  @MaxLength(254, { message: 'E-poštni naslov je predolg.' })
  email!: string;
}
