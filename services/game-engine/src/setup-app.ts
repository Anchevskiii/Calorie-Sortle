import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Shared setup for the real server (main.ts) and tests, so both behave the same.
 */
export function setupApp(app: INestApplication): void {
  // Validate every request body / query against its DTO and drop unknown fields.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  const config = new DocumentBuilder()
    .setTitle('Game Engine API')
    .setDescription('Game rules for CalorieSortle: games, rounds, scoring, lives, timed mode and the daily challenge.')
    .setVersion('0.1.0')
    .addTag('games', 'Classic, timed and daily games (players, through the API Gateway)')
    .addTag('daily', 'Daily challenge (GET for players; PUT and DELETE internal for the Admin service)')
    .addTag('settings', 'Game rules (internal, Admin service)')
    .addTag('health', 'Service status')
    .build();
  const document = SwaggerModule.createDocument(app, config);

  // Swagger UI on /docs, raw specification on /openapi.json.
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: 'openapi.json' });
}
