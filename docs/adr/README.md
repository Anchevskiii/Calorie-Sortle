# Arhitekturne odločitve (ADR)

- Vsaka odločitev ima svojo datoteko po [predlogi](00-predloga.md).
- Odločitve o pravilih igre so v [logiki igre](../02-logika-igre.md).

| Št. | Odločitev | Področje |
|---|---|---|
| [01](01-sistem-rest-in-api-gateway.md) | Komunikacija prek REST in API Gateway kot edina vstopna točka | sistem |
| [02](02-sistem-lastna-baza-za-vsako-storitev.md) | Vsaka storitev ima svojo bazo PostgreSQL, dostop prek Prisme | sistem |
| [03](03-food-catalog-game-engine-ogrodja.md) | Fastify za Food Catalog, NestJS za Game Engine | food-catalog, game-engine |
| [04](04-food-catalog-usda-in-seed.md) | Podatki iz USDA v lastno bazo, začetni podatki kot seed datoteka | food-catalog |
| [05](05-game-engine-posnetek-zivil-in-nastavitev.md) | Game Engine hrani posnetek živil v rundi in nastavitev v igri | game-engine |
| [06](06-food-catalog-game-engine-migracije.md) | Migracije in seed ob zagonu vsebnika, brez Prisma CLI v sliki | food-catalog, game-engine |
| [07](07-game-engine-asinhrono-porocanje.md) | Rezultati Leaderboardu asinhrono, s ponovnimi poskusi | game-engine |
| [08](08-sistem-supabase-auth.md) | Avtentikacija s Supabase Auth, žeton preveri Gateway | sistem |
| [09](09-sistem-skupno-belezenje.md) | Skupna knjižnica za beleženje v NestJS in Fastify | sistem |
