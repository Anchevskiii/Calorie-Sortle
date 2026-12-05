import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { CRITERIA } from './criteria.js';

const CriterionSchema = Type.Object({
  key: Type.String({ description: 'Technical key used in API calls', examples: ['protein'] }),
  nameSl: Type.String({ description: 'Display name in Slovenian', examples: ['Beljakovine'] }),
  unit: Type.String({ description: 'Unit of the value per 100 g of food', examples: ['g'] }),
});

export const criteriaRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/criteria',
    {
      schema: {
        tags: ['criteria'],
        summary: 'List sorting criteria',
        description: 'Returns all criteria the player can sort foods by. Every value is expressed per 100 g of food.',
        response: { 200: Type.Array(CriterionSchema) },
      },
    },
    async () => CRITERIA.map(({ key, nameSl, unit }) => ({ key, nameSl, unit })),
  );
};
