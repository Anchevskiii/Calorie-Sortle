import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, PlayerEndpoint, type CurrentUserInfo } from '../common/current-user.js';
import { AnswerDto, AnswerResponseDto, GameStateDto, RoundDto, StartGameDto, StartGameResponseDto } from './games.dto.js';
import { GamesService } from './games.service.js';

@ApiTags('games')
@PlayerEndpoint()
@Controller('games')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Post()
  @ApiOperation({
    summary: 'Start a new game',
    description:
      'Starts a classic, timed (60 s) or daily game and returns the first round without values. ' +
      'Classic and timed games use the selected criteria (default: all). Any other active game of the player is abandoned (D9). ' +
      'The daily challenge can be played once per day.',
  })
  @ApiCreatedResponse({ type: StartGameResponseDto })
  @ApiBadRequestResponse({ description: 'Unknown mode or criterion' })
  @ApiConflictResponse({ description: 'The daily challenge was already played today' })
  @ApiServiceUnavailableResponse({ description: 'Food Catalog is not available or has too few foods' })
  start(@CurrentUser() user: CurrentUserInfo, @Body() body: StartGameDto): Promise<StartGameResponseDto> {
    return this.games.start(user, body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get the game state', description: 'Score, lives, current round and remaining time of one of the player’s games.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: GameStateDto })
  @ApiBadRequestResponse({ description: 'ID is not a UUID' })
  @ApiNotFoundResponse({ description: 'The player has no game with this ID' })
  getState(@CurrentUser() user: CurrentUserInfo, @Param('id', ParseUUIDPipe) id: string): Promise<GameStateDto> {
    return this.games.getState(user, id);
  }

  @Get(':id/rounds/current')
  @ApiOperation({
    summary: 'Get the current round',
    description: 'Foods, criterion and difficulty of the current round, without values (they are only known to the server).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RoundDto })
  @ApiNotFoundResponse({ description: 'The player has no game with this ID' })
  @ApiConflictResponse({ description: 'The game is finished or abandoned' })
  @ApiServiceUnavailableResponse({ description: 'Food Catalog is not available' })
  getCurrentRound(@CurrentUser() user: CurrentUserInfo, @Param('id', ParseUUIDPipe) id: string): Promise<RoundDto> {
    return this.games.getCurrentRound(user, id);
  }

  @Post(':id/rounds/:n/answer')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Submit the order of a round',
    description:
      'Checks the order, returns the correct order with values and the points, the new game state and the next round (D3). ' +
      'In a timed game an answer up to 2 s after the end still counts (auto-submit at 0 s).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'n', description: 'Number of the current round', example: 1 })
  @ApiOkResponse({ type: AnswerResponseDto })
  @ApiBadRequestResponse({ description: 'The order does not contain exactly the foods of the round' })
  @ApiNotFoundResponse({ description: 'The player has no game with this ID' })
  @ApiConflictResponse({ description: 'Not the current round, already answered, time is up or the game is over' })
  answer(
    @CurrentUser() user: CurrentUserInfo,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('n', ParseIntPipe) n: number,
    @Body() body: AnswerDto,
  ): Promise<AnswerResponseDto> {
    return this.games.answer(user, id, n, body.order);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({
    summary: 'End (abandon) a game',
    description: '"End game" after the player confirms (D10): the game is abandoned and does not count on the leaderboard. A daily attempt stays used.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'The game is abandoned' })
  @ApiNotFoundResponse({ description: 'The player has no game with this ID' })
  @ApiConflictResponse({ description: 'The game is already finished' })
  abandon(@CurrentUser() user: CurrentUserInfo, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.games.abandon(user, id);
  }
}
