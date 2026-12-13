import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CORRELATION_HEADER } from '@caloriesort/logging';
import { AccountLogger } from './logging/account-logger';
import { httpLoggingMiddleware } from './logging/http-logging.middleware';

export function setupApp(app: INestApplication): void {
  app.use(httpLoggingMiddleware(app.get(AccountLogger)));
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('account')
    .setVersion('1.0')
    .addGlobalParameters({
      name: CORRELATION_HEADER,
      in: 'header',
      required: false,
      schema: { type: 'string', format: 'uuid' },
      description: 'Account vrne isti ID v odgovoru. Ob manjkajoči, neveljavni ali ponovljeni glavi ustvari nov UUID.',
    })
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: '/openapi.json' });
}
