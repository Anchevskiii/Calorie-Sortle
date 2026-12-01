import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PublicUserResponseDto } from './dto/public-user-response.dto';
import { RegisterUserDto } from './dto/register-user.dto';
import { UsersService } from './users.service';

@ApiTags('registracija')
@Controller('auth')
export class AuthController {
  constructor(private readonly users: UsersService) {}

  @Post('register')
  @ApiOperation({ summary: 'Registriraj nov uporabniški račun' })
  @ApiCreatedResponse({ type: PublicUserResponseDto })
  @ApiBadRequestResponse({ description: 'Vhodni podatki niso veljavni.' })
  @ApiConflictResponse({
    description: 'Uporabniško ime/e-pošta je zasedena ali koda vabila ni več uporabna.',
  })
  register(@Body() dto: RegisterUserDto): Promise<PublicUserResponseDto> {
    return this.users.register(dto);
  }
}
