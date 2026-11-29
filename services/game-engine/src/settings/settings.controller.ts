import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsDto, SettingsResponseDto } from './settings.dto.js';
import { SettingsService } from './settings.service.js';

const INTERNAL = 'Internal: used by the Admin service, not exposed through the API Gateway.';

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Get game settings', description: `Current game rules (round size, lives, time, points). ${INTERNAL}` })
  @ApiOkResponse({ type: SettingsResponseDto })
  get(): Promise<SettingsResponseDto> {
    return this.settings.get();
  }

  @Put()
  @ApiOperation({
    summary: 'Replace game settings',
    description: `Replaces all game rules. Games that are already running keep the rules they started with. ${INTERNAL}`,
  })
  @ApiOkResponse({ type: SettingsResponseDto })
  @ApiBadRequestResponse({ description: 'A value is missing or out of range' })
  update(@Body() body: SettingsDto): Promise<SettingsResponseDto> {
    return this.settings.update(body);
  }
}
