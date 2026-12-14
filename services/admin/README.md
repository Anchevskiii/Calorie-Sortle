# Admin

Zaledje za administratorski vmesnik. Opravila izvede s klici drugih storitev in vsako zapiše v revizijski dnevnik. Opis in poti so v [opisu storitev](../../docs/03-storitve.md#admin), klici so v isti tabeli.

## Kako deluje

- Nadzorna plošča prešteje uporabnike, živila in igre pri Accountu, Food Catalogu in Leaderboardu. Nedosegljiva storitev se pokaže kot opozorilo.
- Uvoz in ročni vnos živila (Food Catalog), blokada in izbris uporabnika (Account), dnevni izziv (Game Engine), izbris rezultata (Leaderboard).
- Napako ciljne storitve vrne naprej, napako 5xx kot `502`.
- Baza: `audit_log`, dostop prek Prisma 7.

## Zagon v Dockerju

```sh
docker compose up -d --build admin
```

Vsebnik ob zagonu izvede `prisma migrate deploy` in nato strežnik.

## Lokalni razvoj

```sh
npm run build -w @caloriesort/admin
npm start -w @caloriesort/admin
npm test -w @caloriesort/admin
```

| Spremenljivka | Pomen |
|---|---|
| `PORT` | vrata, privzeto `3005` |
| `DATABASE_URL` | baza Admina |
| `DB_POOL_MAX` | največ povezav, privzeto 5 |
| `ACCOUNT_URL`, `FOOD_CATALOG_URL`, `GAME_ENGINE_URL`, `LEADERBOARD_URL` | naslovi storitev |
| `HTTP_TIMEOUT_MS` | čas čakanja na storitev, privzeto 5000 |
| `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | povezava do RabbitMQ za beleženje (neobvezno lokalno) |

## Beleženje

Admin prek [skupne knjižnice](../../packages/logging/README.md) ob zagonu, zaključku vsake zahteve HTTP ter ob administratorskih dejanjih in opozorilih nadzorne plošče objavlja zapise v RabbitMQ. Če spremenljivke `RABBITMQ_*` niso nastavljene, se zapisi izpišejo kot JSON na standardni izhod.

Vhodna glava `X-Correlation-ID` se ohrani skozi celotno obdelavo zahteve, vrne v odgovoru in posreduje vsem nadaljnjim klicem HTTP proti storitvam Account, Food Catalog, Game Engine in Leaderboard.

## Zgradba

| Datoteka | Vsebina |
|---|---|
| `src/admin/admin.controller.ts` | poti |
| `src/admin/admin.service.ts` | klici storitev in revizijski dnevnik |
| `src/admin/admin.dto.ts` | validacija vhodov |
| `src/clients/service-client.ts` | klient HTTP za druge storitve in prenos `X-Correlation-ID` |
| `src/logging/admin-logger.ts` | storitveni `AdminLogger` nad `@caloriesort/logging` |
| `src/logging/http-logging.middleware.ts` | vmesna programska oprema za beleženje HTTP in korelacijo |
| `prisma/schema.prisma` | model `audit_log` |
