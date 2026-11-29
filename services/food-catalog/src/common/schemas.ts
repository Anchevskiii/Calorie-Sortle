import { Type } from 'typebox';

/** Body of every error response (same shape as Fastify's own validation errors). */
export function errorResponse(description: string) {
  return Type.Object(
    {
      statusCode: Type.Integer({ examples: [404] }),
      error: Type.String({ examples: ['Not Found'] }),
      message: Type.String({ examples: ['Food 999 does not exist'] }),
    },
    { description },
  );
}

export const IdParams = Type.Object({
  id: Type.Integer({ minimum: 1, description: 'ID of the record' }),
});

/** Comma separated list of IDs in a query string, e.g. "3,7,12". */
export const IdListString = (description: string) =>
  Type.String({ pattern: '^[0-9]+(,[0-9]+){0,199}$', description, examples: ['3,7,12'] });

export const parseIdList = (value: string | undefined): number[] =>
  value ? [...new Set(value.split(',').map(Number))] : [];

export const NoContent = Type.Null({ description: 'Deleted, no content' });
