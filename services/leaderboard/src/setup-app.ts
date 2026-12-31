import { BadRequestException, ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CORRELATION_HEADER } from '@caloriesort/logging';
import { LeaderboardLogger } from './logging/leaderboard-logger';
import { httpLoggingMiddleware } from './logging/http-logging.middleware';

export function setupApp(app: INestApplication): void {
  app.use(httpLoggingMiddleware(app.get(LeaderboardLogger)));
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: () => new BadRequestException('Podatki rezultata niso veljavni.'),
  }));

  const config = new DocumentBuilder()
    .setTitle('leaderboard')
    .setVersion('1.0')
    .addGlobalParameters({
      name: CORRELATION_HEADER,
      in: 'header',
      required: false,
      schema: { type: 'string', format: 'uuid' },
      description: 'Leaderboard vrne isti ID v odgovoru. Ob manjkajoči, neveljavni ali ponovljeni glavi ustvari nov UUID.',
    })
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: '/openapi.json' });
}
