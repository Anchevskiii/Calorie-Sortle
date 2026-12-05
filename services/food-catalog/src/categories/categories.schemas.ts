import { Type, type Static } from 'typebox';

export const CategorySchema = Type.Object({
  id: Type.Integer({ examples: [1] }),
  key: Type.String({ description: 'Technical key', examples: ['fruit'] }),
  nameSl: Type.String({ description: 'Display name in Slovenian', examples: ['Sadje'] }),
  emoji: Type.String({ description: 'Shown when a food has no emoji of its own', examples: ['🍎'] }),
  foodCount: Type.Integer({ description: 'Number of foods in the category', examples: [20] }),
});

export const CategoryBody = Type.Object(
  {
    key: Type.String({
      pattern: '^[a-z0-9]+(-[a-z0-9]+)*$',
      minLength: 2,
      maxLength: 40,
      description: 'Lowercase letters, digits and dashes',
      examples: ['frozen-foods'],
    }),
    nameSl: Type.String({ minLength: 1, maxLength: 80, examples: ['Zamrznjena hrana'] }),
    emoji: Type.String({ minLength: 1, maxLength: 16, examples: ['🧊'] }),
  },
  { additionalProperties: false },
);

export type CategoryDto = Static<typeof CategorySchema>;
export type CategoryInput = Static<typeof CategoryBody>;
