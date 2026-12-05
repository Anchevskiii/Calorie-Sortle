import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterUserDto {
  @ApiProperty({ description: 'Uporabniško ime (3–30 znakov).', example: 'ana' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Uporabniško ime mora biti besedilo.' })
  @MinLength(3, { message: 'Uporabniško ime mora vsebovati vsaj 3 znake.' })
  @MaxLength(30, { message: 'Uporabniško ime lahko vsebuje največ 30 znakov.' })
  username!: string;

  @ApiProperty({ description: 'E-poštni naslov.', example: 'ana@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'E-poštni naslov ni veljaven.' })
  @MaxLength(254, { message: 'E-poštni naslov je predolg.' })
  email!: string;

  @ApiProperty({ description: 'Geslo z najmanj 8 in največ 128 znaki.', minLength: 8, maxLength: 128 })
  @IsString({ message: 'Geslo mora biti besedilo.' })
  @IsNotEmpty({ message: 'Geslo je obvezno.' })
  @MinLength(8, { message: 'Geslo mora vsebovati vsaj 8 znakov.' })
  @MaxLength(128, { message: 'Geslo lahko vsebuje največ 128 znakov.' })
  password!: string;

  @ApiProperty({
    description: 'Neobvezna enkratna koda vabila.',
    required: false,
    example: 'B8yWP5cHjN9v1kZt7sF3QmX2aR6dL0pK',
  })
  @IsOptional()
  @IsString({ message: 'Koda vabila mora biti besedilo.' })
  @Matches(/^[A-Za-z0-9_-]{32}$/, {
    message: 'Koda vabila ni veljavne oblike.',
  })
  invitationCode?: string;
}
