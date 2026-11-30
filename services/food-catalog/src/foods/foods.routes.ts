import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { errorResponse, IdParams, NoContent } from '../common/schemas.js';
import { FoodBody, FoodImportBody, FoodListQuery, FoodListSchema, FoodSchema, SampleQuery, SampleSchema } from './foods.schemas.js';
import type { FoodsService } from './foods.service.js';

const INTERNAL = 'Internal: not exposed through the API Gateway, the food database is not public (D17).';

export const foodsRoutes: FastifyPluginAsyncTypebox<{ service: FoodsService }> = async (app, { service }) => {
  app.get(
    '/foods',
    {
      schema: {
        tags: ['foods'],
        summary: 'List foods',
        description: `One page of foods, optionally filtered by search text, category, IDs or active state. ${INTERNAL} Used by the Admin service and by Game Engine (\`ids\`).`,
        querystring: FoodListQuery,
        response: { 200: FoodListSchema, 400: errorResponse('Invalid query') },
      },
    },
    async (request) => service.list(request.query),
  );

  app.get(
    '/foods/sample',
    {
      schema: {
        tags: ['foods'],
        summary: 'Pick foods for a game round',
        description:
          'Randomly picks active foods with different values of the criterion whose smallest relative gap matches the difficulty ' +
          '(easy ≥ 40 %, medium 15–40 %, hard < 15 %). If that is not possible, the closest difficulty is used and `exactMatch` is false. ' +
          `Returns the values, so it is for Game Engine only. ${INTERNAL}`,
        querystring: SampleQuery,
        response: {
          200: SampleSchema,
          400: errorResponse('Invalid query'),
          422: errorResponse('Not enough active foods with different values'),
        },
      },
    },
    async (request) => service.sample(request.query),
  );

  app.get(
    '/foods/:id',
    {
      schema: {
        tags: ['foods'],
        summary: 'Get one food',
        description: `A single food with all values. ${INTERNAL}`,
        params: IdParams,
        response: { 200: FoodSchema, 400: errorResponse('Invalid ID'), 404: errorResponse('Food does not exist') },
      },
    },
    async (request) => service.get(request.params.id),
  );

  app.post(
    '/foods',
    {
      schema: {
        tags: ['foods'],
        summary: 'Add a food by hand',
        description: `Adds a food that is not imported from USDA (source "manual"). Values are rounded to one decimal. ${INTERNAL}`,
        body: FoodBody,
        response: {
          201: FoodSchema,
          400: errorResponse('Invalid body or unknown category'),
          409: errorResponse('A food with this Slovenian name already exists'),
        },
      },
    },
    async (request, reply) => reply.status(201).send(await service.create(request.body)),
  );

  app.post(
    '/foods/import',
    {
      schema: {
        tags: ['foods'],
        summary: 'Import a food from USDA',
        description:
          'Adds the USDA food the admin picked from GET /usda/search. Values are taken from USDA (rounded to one decimal), ' +
          `the admin gives the Slovenian name, category and emoji. The food is active right away. ${INTERNAL}`,
        body: FoodImportBody,
        response: {
          201: FoodSchema,
          400: errorResponse('Invalid body or unknown category'),
          404: errorResponse('USDA has no food with this ID'),
          409: errorResponse('The USDA food or the Slovenian name is already in the catalog'),
          422: errorResponse('USDA has no value for one of the five criteria'),
          503: errorResponse('USDA is not available or USDA_API_KEY is not configured'),
        },
      },
    },
    async (request, reply) => reply.status(201).send(await service.importFromUsda(request.body)),
  );

  app.put(
    '/foods/:id',
    {
      schema: {
        tags: ['foods'],
        summary: 'Replace a food',
        description:
          'Replaces the Slovenian name, category, values, emoji, image and active state. Set `isActive: false` to hide a food from games. ' +
          `The USDA name, USDA ID and source cannot be changed. ${INTERNAL}`,
        params: IdParams,
        body: FoodBody,
        response: {
          200: FoodSchema,
          400: errorResponse('Invalid body, ID or unknown category'),
          404: errorResponse('Food does not exist'),
          409: errorResponse('Another food already has this Slovenian name'),
        },
      },
    },
    async (request) => service.update(request.params.id, request.body),
  );

  app.delete(
    '/foods/:id',
    {
      schema: {
        tags: ['foods'],
        summary: 'Delete a food',
        description: `Deletes a food permanently. To only hide it, use PUT with \`isActive: false\`. ${INTERNAL}`,
        params: IdParams,
        response: { 204: NoContent, 400: errorResponse('Invalid ID'), 404: errorResponse('Food does not exist') },
      },
    },
    async (request, reply) => {
      await service.delete(request.params.id);
      return reply.status(204).send(null);
    },
  );
};
