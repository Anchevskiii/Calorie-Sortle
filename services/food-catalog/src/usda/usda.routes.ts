import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { errorResponse } from '../common/schemas.js';
import type { FoodsService } from '../foods/foods.service.js';
import { UsdaSearchQuery, UsdaSearchResultSchema } from './usda.schemas.js';

export const usdaRoutes: FastifyPluginAsyncTypebox<{ service: FoodsService }> = async (app, { service }) => {
  app.get(
    '/usda/search',
    {
      schema: {
        tags: ['usda'],
        summary: 'Search foods in USDA FoodData Central',
        description:
          'Searches the SR Legacy and Foundation data sets by name (in English). Each result shows the five values, ' +
          'which of them are missing and whether the food is already in the catalog. The admin then imports a result with ' +
          'POST /foods/import. Internal: used by the Admin service, not exposed through the API Gateway.',
        querystring: UsdaSearchQuery,
        response: {
          200: UsdaSearchResultSchema,
          400: errorResponse('Invalid query'),
          503: errorResponse('USDA is not available or USDA_API_KEY is not configured'),
        },
      },
    },
    async (request) => service.searchUsda(request.query),
  );
};
