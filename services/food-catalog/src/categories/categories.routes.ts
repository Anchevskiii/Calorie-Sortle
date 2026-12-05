import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { errorResponse, IdParams, NoContent } from '../common/schemas.js';
import { CategoryBody, CategorySchema } from './categories.schemas.js';
import type { CategoriesService } from './categories.service.js';

const INTERNAL = 'Internal: used by the Admin service. Not exposed through the API Gateway.';

export const categoriesRoutes: FastifyPluginAsyncTypebox<{ service: CategoriesService }> = async (app, { service }) => {
  app.get(
    '/categories',
    {
      schema: {
        tags: ['categories'],
        summary: 'List food categories',
        description: `Returns all food categories with the number of foods in each. ${INTERNAL}`,
        response: { 200: Type.Array(CategorySchema) },
      },
    },
    async () => service.list(),
  );

  app.post(
    '/categories',
    {
      schema: {
        tags: ['categories'],
        summary: 'Create a category',
        description: `Adds a new food category. ${INTERNAL}`,
        body: CategoryBody,
        response: {
          201: CategorySchema,
          400: errorResponse('Invalid body'),
          409: errorResponse('A category with this key already exists'),
        },
      },
    },
    async (request, reply) => reply.status(201).send(await service.create(request.body)),
  );

  app.put(
    '/categories/:id',
    {
      schema: {
        tags: ['categories'],
        summary: 'Replace a category',
        description: `Replaces the key, name and emoji of a category. ${INTERNAL}`,
        params: IdParams,
        body: CategoryBody,
        response: {
          200: CategorySchema,
          400: errorResponse('Invalid body or ID'),
          404: errorResponse('Category does not exist'),
          409: errorResponse('Another category already uses this key'),
        },
      },
    },
    async (request) => service.update(request.params.id, request.body),
  );

  app.delete(
    '/categories/:id',
    {
      schema: {
        tags: ['categories'],
        summary: 'Delete an empty category',
        description: `Deletes a category that has no foods. ${INTERNAL}`,
        params: IdParams,
        response: {
          204: NoContent,
          404: errorResponse('Category does not exist'),
          409: errorResponse('Category still has foods'),
        },
      },
    },
    async (request, reply) => {
      await service.delete(request.params.id);
      return reply.status(204).send(null);
    },
  );
};
