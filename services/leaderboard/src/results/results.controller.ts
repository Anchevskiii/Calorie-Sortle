import {
  BadRequestException, Body, Controller, Delete, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiConflictResponse, ApiCreatedResponse, ApiNoContentResponse, ApiNotFoundResponse,
  ApiOkResponse, ApiOperation, ApiParam, ApiTags,
} from '@nestjs/swagger';
import type { ServerResponse } from 'node:http';
import { ResultResponseDto } from './dto/result-response.dto';
import { SubmitResultDto } from './dto/submit-result.dto';
import { ResultsService } from './results.service';

@ApiTags('Rezultati')
@Controller('results')
export class ResultsController {
  constructor(private readonly results: ResultsService) {}

  @Post()
  @ApiOperation({
    summary: 'Shrani rezultat zaključene igre',
    description: 'Interna operacija za Game Engine. V eni transakciji shrani rezultat in oddane runde.',
  })
  @ApiCreatedResponse({ type: ResultResponseDto, description: 'Rezultat je bil ustvarjen.' })
  @ApiOkResponse({ type: ResultResponseDto, description: 'Enak rezultat že obstaja. Vrne njegov ID.' })
  @ApiBadRequestResponse({ description: 'Podatki igre ali rund niso veljavni.' })
  @ApiConflictResponse({ description: 'Za isti gameId je že shranjena drugačna vsebina.' })
  async submit(@Body() input: SubmitResultDto, @Res() response: ServerResponse): Promise<void> {
    const result = await this.results.submit(input);
    const body: ResultResponseDto = { id: result.id };
    response.statusCode = result.created ? HttpStatus.CREATED : HttpStatus.OK;
    response.setHeader('content-type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(body));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Odstrani rezultat', description: 'Interna operacija za Admin. Izbriše tudi pripadajoče runde.' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNoContentResponse({ description: 'Rezultat in njegove runde so izbrisani.' })
  @ApiBadRequestResponse({ description: 'ID rezultata ni veljaven UUID.' })
  @ApiNotFoundResponse({ description: 'Rezultat ne obstaja.' })
  async remove(@Param('id', new ParseUUIDPipe({
    exceptionFactory: () => new BadRequestException('ID rezultata ni veljaven UUID.'),
  })) id: string): Promise<void> {
    await this.results.remove(id);
  }
}
