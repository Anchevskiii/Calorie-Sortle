# Leaderboard & Stats

Shranjuje končne rezultate iger, iz njih računa lestvice in statistiko. Opis in poti so v [opisu storitev](../../docs/03-storitve.md#leaderboard--stats).

## Kako deluje

- `POST /results`: Game Engine pošlje zaključeno igro. Rezultat in runde se shranijo v eni transakciji. Enaka ponovitev vrne isti ID, drugačna vsebina za isti `gameId` vrne `409`.
- `DELETE /results/{id}`: Admin odstrani rezultat z rundami.
- Lestvice in statistika (`GET /leaderboard`, `/stats/…`) so načrtovane ([načrt](../../docs/04-nacrt.md)).
- Baza: `results` in `result_rounds`, dostop prek Prisma 7.

## Zagon v Dockerju

```sh
docker compose up -d --build leaderboard
```

Vsebnik ob zagonu izvede migracije in, če je `LEADERBOARD_SEED=true`, naloži vzorčne rezultate.

## Lokalni razvoj

```sh
npm run build -w @caloriesort/leaderboard
npm run db:deploy -w @caloriesort/leaderboard
npm run db:seed -w @caloriesort/leaderboard
npm start -w @caloriesort/leaderboard
npm test -w @caloriesort/leaderboard
```

| Spremenljivka | Pomen |
|---|---|
| `PORT` | vrata, privzeto `3002` |
| `DATABASE_URL` | baza Leaderboarda (v `services/leaderboard/.env`) |
| `DB_POOL_MAX` | največ povezav, privzeto 5 |
| `DATABASE_URL_TEST` | ločena testna baza za e2e teste |
| `RABBITMQ_HOST`, `RABBITMQ_PORT` | v Compose `rabbitmq:5672`, lokalno naslov in vrata posrednika |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | prijava v RabbitMQ iz korenske datoteke `.env` |

Za preizkus sočasnih oddaj in izbrisa nastavi `DATABASE_URL_TEST` na ločeno bazo z izvedenimi migracijami. Brez nje Vitest preskoči le ta preizkus.

## Beleženje

Leaderboard sprejme `X-Correlation-ID` od Game Engina in Admina ter ga vrne tudi ob napaki. Če glava manjka, je neveljavna ali se ponovi, ustvari UUID v4. Zapis HTTP vsebuje metodo, predlogo poti, trajanje in status. Ob prekinjeni povezavi zabeleži opozorilo brez statusa. V zapisih ni imen igralcev, teles zahtev, parametrov poizvedbe ali ID-jev iz poti.

Po uspešnem vpisu nove igre objavi še `Result stored`, po dejanskem izbrisu pa `Result deleted`. Dogodek in zapis HTTP imata isti ID zahteve. Ponovitev oddaje ali neuspešen izbris ustvari samo zapis HTTP.

Compose zažene RabbitMQ skupaj z Leaderboardom. Če lokalno izpustiš vse štiri nastavitve RabbitMQ, se zapisi JSON izpišejo na standardni izhod.

## Zgradba

| Datoteka | Vsebina |
|---|---|
| `src/results/results.controller.ts` | poti |
| `src/results/results.service.ts`, `store-result.ts` | shranjevanje in primerjava ponovitev |
| `prisma/schema.prisma`, `prisma/migrations/` | model in migracije |
| `src/migrate/`, `src/seed/` | migracije in vzorčni podatki ob zagonu |
