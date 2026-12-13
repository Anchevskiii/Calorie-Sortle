import 'reflect-metadata';
import { CORRELATION_HEADER } from '@caloriesort/logging';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { correlationMiddleware } from './logging/correlation.middleware';
import { GatewayLogger } from './logging/gateway-logger';
import { httpLoggingMiddleware } from './logging/http-logging.middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.enableShutdownHooks();
  app.use(correlationMiddleware);
  const logger = app.get(GatewayLogger);
  app.use(httpLoggingMiddleware(logger));

  const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Guest-Id', CORRELATION_HEADER],
    exposedHeaders: [CORRELATION_HEADER],
    credentials: true,
  });

  const config = new DocumentBuilder()
    .setTitle('api-gateway')
    .setVersion('1.0')
    .addGlobalParameters({
      name: CORRELATION_HEADER,
      in: 'header',
      required: false,
      schema: { type: 'string', format: 'uuid' },
      description: 'Gateway vrne isti ID v odgovoru. Če glava manjka, je neveljavna ali se ponovi, ustvari nov UUID.',
    })
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: '/openapi.json' });

  await app.listen(Number(process.env.PORT ?? 3000));
  logger.info('API Gateway started');
}

void bootstrap();
