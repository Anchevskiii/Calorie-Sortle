import {
  BadRequestException,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { InvitationResponseDto } from './dto/invitation-response.dto';
import { InvitationsService } from './invitations.service';

@ApiTags('vabila (interno)')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post()
  @ApiOperation({ summary: 'Ustvari enkratno kodo vabila (interno)' })
  @ApiCreatedResponse({ type: InvitationResponseDto })
  create(): Promise<InvitationResponseDto> {
    return this.invitations.create();
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Prekliči neporabljeno vabilo (interno)' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNoContentResponse({ description: 'Vabilo je preklicano.' })
  @ApiBadRequestResponse({ description: 'ID vabila ni veljaven UUID.' })
  @ApiNotFoundResponse({ description: 'Vabilo ne obstaja.' })
  @ApiConflictResponse({ description: 'Vabilo je že porabljeno ali preklicano.' })
  revoke(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new BadRequestException('ID vabila ni veljaven UUID.'),
      }),
    )
    id: string,
  ): Promise<void> {
    return this.invitations.revoke(id);
  }
}
