import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { ListUsersResponseDto } from './dto/list-users-response.dto';
import { ManagedUserResponseDto } from './dto/managed-user-response.dto';
import { PublicUserResponseDto } from './dto/public-user-response.dto';
import { SetUserStatusDto } from './dto/set-user-status.dto';
import { SyncUserDto } from './dto/sync-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('uporabniki')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Pridobi stran uporabnikov (interno)' })
  @ApiOkResponse({ type: ListUsersResponseDto })
  list(@Query() query: ListUsersQueryDto): ReturnType<UsersService['list']> {
    return this.users.list(query.limit, query.offset);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Preberi javni profil' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: PublicUserResponseDto })
  @ApiBadRequestResponse({ description: 'ID uporabnika ni veljaven UUID.' })
  @ApiNotFoundResponse({ description: 'Uporabnik ne obstaja.' })
  getPublicProfile(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new BadRequestException('ID uporabnika ni veljaven UUID.'),
      }),
    )
    id: string,
  ): Promise<PublicUserResponseDto> {
    return this.users.findPublicProfile(id);
  }

  @Put(':id/profile')
  @ApiOperation({ summary: 'Zamenjaj profilne podatke uporabnika (interno)' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: ManagedUserResponseDto })
  @ApiBadRequestResponse({ description: 'Vhodni podatki ali ID niso veljavni.' })
  @ApiConflictResponse({ description: 'Uporabniško ime ali e-pošta je že zasedena.' })
  @ApiNotFoundResponse({ description: 'Uporabnik ne obstaja.' })
  updateProfile(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new BadRequestException('ID uporabnika ni veljaven UUID.'),
      }),
    )
    id: string,
    @Body() dto: UpdateProfileDto,
  ): Promise<ManagedUserResponseDto> {
    return this.users.updateProfile(id, dto);
  }

  @Put(':id/sync')
  @ApiOperation({ summary: 'Sinhroniziraj zunanjega uporabnika v bazo računov (interno)' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: ManagedUserResponseDto })
  @ApiBadRequestResponse({ description: 'Vhodni podatki ali ID niso veljavni.' })
  @ApiConflictResponse({ description: 'E-poštni naslov je že zaseden.' })
  syncExternal(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new BadRequestException('ID uporabnika ni veljaven UUID.'),
      }),
    )
    id: string,
    @Body() dto: SyncUserDto,
  ): Promise<ManagedUserResponseDto> {
    return this.users.syncExternalUser(id, dto);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Nastavi blokado uporabniškega računa (interno)' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: ManagedUserResponseDto })
  @ApiBadRequestResponse({ description: 'Vhodni podatki ali ID niso veljavni.' })
  @ApiNotFoundResponse({ description: 'Uporabnik ne obstaja.' })
  setStatus(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new BadRequestException('ID uporabnika ni veljaven UUID.'),
      }),
    )
    id: string,
    @Body() dto: SetUserStatusDto,
  ): Promise<ManagedUserResponseDto> {
    return this.users.setStatus(id, dto.isBanned);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Izbriši uporabniški račun (interno)' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNoContentResponse({ description: 'Račun je izbrisan.' })
  @ApiBadRequestResponse({ description: 'ID uporabnika ni veljaven UUID.' })
  @ApiNotFoundResponse({ description: 'Uporabnik ne obstaja.' })
  delete(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new BadRequestException('ID uporabnika ni veljaven UUID.'),
      }),
    )
    id: string,
  ): Promise<void> {
    return this.users.delete(id);
  }
}
