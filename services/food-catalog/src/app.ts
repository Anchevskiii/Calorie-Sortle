import { STATUS_CODES } from 'node:http';
import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { CORRELATION_HEADER, withCorrelation, type Logger } from '@caloriesort/logging';
import { CategoriesRepository } from './categories/categories.repository.js';
import { categoriesRoutes } from './categories/categories.routes.js';
import { CategoriesService } from './categories/categories.service.js';
import { criteriaRoutes } from './criteria/criteria.routes.js';
import type { PrismaClient } from './db.js';
import { HttpError } from './errors.js';
import { FoodsRepository } from './foods/foods.repository.js';
import { foodsRoutes } from './foods/foods.routes.js';
import { FoodsService } from './foods/foods.service.js';
import { Prisma } from './generated/prisma/client.js';
import { healthRoutes } from './health/health.routes.js';
import type { UsdaApi } from './usda/usda.client.js';
import { usdaRoutes } from './usda/usda.routes.js';

export interface AppOptions {
  prisma: PrismaClient;
  /** USDA adapter (a fake one in tests). */
  usda: UsdaApi;
  /** Publishes a log of every request to RabbitMQ. Tests leave it out. */
  logger?: Logger;
  fastify?: FastifyServerOptions;
}

/**
 * Builds the Fastify application without starting the HTTP server,
 * so tests can call routes with `app.inject()`.
 */
export async function buildApp({ prisma, usda, logger, fastify = {} }: AppOptions) {
  const app = Fastify({
    ...fastify,
    // The request ID is the correlation ID: the one in the X-Correlation-ID header if it is a valid UUID
    // (the Gateway and Game Engine send it), otherwise a new one. Fastify's own logs show it as reqId too.
    genReqId: (req) => withCorrelation(req.headers[CORRELATION_HEADER.toLowerCase()], (id) => id),
  }).withTypeProvider<TypeBoxTypeProvider>();

  // Return the correlation ID to the caller, so it can find the logs of its request.
  app.addHook('onRequest', async (request, reply) => {
    reply.header(CORRELATION_HEADER, request.id);
  });

  // When a request is finished, log its method, URL, status and duration to RabbitMQ.
  // The Docker health check calls /health every 10 s; those calls are not logged.
  app.addHook('onResponse', async (request, reply) => {
    if (!logger || request.routeOptions.url === '/health') return;
    withCorrelation(request.id, () =>
      logger.request('HTTP request completed', {
        method: request.method,
        url: `http://${request.host}${request.url}`, // the logger drops the query string
        statusCode: reply.statusCode,
        durationMs: Math.round(reply.elapsedTime),
      }),
    );
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const send = (statusCode: number, message: string) =>
      reply.status(statusCode).send({ statusCode, error: STATUS_CODES[statusCode], message });

    if (error instanceof HttpError) return send(error.statusCode, error.message);
    if (error.validation) return send(400, error.message);
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      // Safety net for races between the service checks and the write.
      if (error.code === 'P2002') return send(409, 'A record with the same unique value already exists');
      if (error.code === 'P2025') return send(404, 'Record does not exist');
      if (error.code === 'P2003') return send(409, 'Record is still referenced by other records');
    }
    if (error.statusCode && error.statusCode < 500) return send(error.statusCode, error.message);

    request.log.error(error);
    return send(500, 'Unexpected server error');
  });

  // The OpenAPI document is generated from the route schemas,
  // so it always matches the actual validation and responses.
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'Food Catalog API',
        version: '0.1.0',
        description:
          'Catalog of foods and drinks with nutrient values per 100 g, imported from USDA FoodData Central. ' +
          'Only GET /criteria is public through the API Gateway; all other routes are internal (Admin, Game Engine).',
      },
      tags: [
        { name: 'health', description: 'Service status' },
        { name: 'criteria', description: 'Sorting criteria (public)' },
        { name: 'categories', description: 'Food categories (internal, Admin)' },
        { name: 'foods', description: 'Foods and round sampling (internal, Admin and Game Engine)' },
        { name: 'usda', description: 'Search in USDA FoodData Central before importing (internal, Admin)' },
      ],
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  const categoriesRepository = new CategoriesRepository(prisma);
  const foodsRepository = new FoodsRepository(prisma);

  await app.register(healthRoutes, { prisma });
  await app.register(criteriaRoutes);
  await app.register(categoriesRoutes, { service: new CategoriesService(categoriesRepository) });
  const foodsService = new FoodsService(foodsRepository, categoriesRepository, usda);
  await app.register(foodsRoutes, { service: foodsService });
  await app.register(usdaRoutes, { service: foodsService });

  app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
