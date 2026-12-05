import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Put, type PipeTransform } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, PlayerEndpoint, type CurrentUserInfo } from '../common/current-user.js';
import { isValidDay } from '../common/dates.js';
import { DailyChallengeDto, DailyInfoDto, SetDailyChallengeDto } from './daily.dto.js';
import { DailyService } from './daily.service.js';

class ParseDayPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidDay(value)) throw new BadRequestException('date must be a valid day in the form YYYY-MM-DD');
    return value;
  }
}

const INTERNAL = 'Internal: used by the Admin service, not exposed through the API Gateway.';

/** Registered before GamesController, so "/games/daily" is not read as a game ID. */
@ApiTags('daily')
@Controller('games/daily')
export class DailyController {
  constructor(private readonly daily: DailyService) {}

  @Get()
  @PlayerEndpoint()
  @ApiOperation({
    summary: 'Get today’s daily challenge',
    description: 'Date, the three criteria and whether the player already used today’s attempt. Start it with POST /games { "mode": "daily" }.',
  })
  @ApiOkResponse({ type: DailyInfoDto })
  @ApiServiceUnavailableResponse({ description: 'Food Catalog is not available to create today’s challenge' })
  info(@CurrentUser() user: CurrentUserInfo): Promise<DailyInfoDto> {
    return this.daily.info(user);
  }

  @Put(':date')
  @ApiOperation({
    summary: 'Set the daily challenge of a day',
    description: `Sets the three rounds of a day by hand (criterion and food IDs per round). Difficulty is computed from the values. Not possible once a player has started that day’s challenge. ${INTERNAL}`,
  })
  @ApiParam({ name: 'date', example: '2026-11-30' })
  @ApiOkResponse({ type: DailyChallengeDto })
  @ApiBadRequestResponse({ description: 'Invalid date, unknown or hidden foods, or two equal values in a round' })
  @ApiConflictResponse({ description: 'A player already started this challenge' })
  @ApiServiceUnavailableResponse({ description: 'Food Catalog is not available' })
  set(@Param('date', ParseDayPipe) date: string, @Body() body: SetDailyChallengeDto): Promise<DailyChallengeDto> {
    return this.daily.setManual(date, body);
  }

  @Delete(':date')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Remove the daily challenge of a day',
    description: `Removes the challenge of a day; a new one is generated on the next request. Only while nobody has started it (D23). ${INTERNAL}`,
  })
  @ApiParam({ name: 'date', example: '2026-11-30' })
  @ApiNoContentResponse({ description: 'Removed' })
  @ApiBadRequestResponse({ description: 'Invalid date' })
  @ApiNotFoundResponse({ description: 'There is no challenge for this day' })
  @ApiConflictResponse({ description: 'A player already started this challenge' })
  remove(@Param('date', ParseDayPipe) date: string): Promise<void> {
    return this.daily.remove(date);
  }
}
