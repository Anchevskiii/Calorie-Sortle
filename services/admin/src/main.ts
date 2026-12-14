import 'reflect-metadata';
import { CORRELATION_HEADER } from '@caloriesort/logging';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AdminLogger } from './logging/admin-logger';
import { httpLoggingMiddleware } from './logging/http-logging.middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.enableShutdownHooks();
  app.use(httpLoggingMiddleware(app.get(AdminLogger)));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('admin')
    .setDescription('CalorieSort Admin Service')
    .setVersion('1.0')
    .addGlobalParameters({
      name: CORRELATION_HEADER,
      in: 'header',
      required: false,
      schema: { type: 'string', format: 'uuid' },
      description:
        'Admin vrne isti ID v odgovoru in ga posreduje nadaljnjim storitvam. Ob manjkajoči ali neveljavni glavi ustvari nov UUID.',
    })
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: '/openapi.json' });

  await app.listen(Number(process.env.PORT ?? 3005));
  app.get(AdminLogger).info('Admin started');
}

void bootstrap();
