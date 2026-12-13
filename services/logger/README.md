# Logger

**Razvija:** Nika Varoščić · **Ogrodje:** Fastify (TypeScript) · **Baza:** PostgreSQL · **Naloga:** 4

Zbira zapise vseh storitev. Storitve s [skupno knjižnico](../../packages/logging/README.md) pošiljajo zapise v RabbitMQ, kjer čakajo v vrsti. Logger jih ob klicu `POST /logs` prenese v svojo bazo.

```
storitve ── JSON ──► RabbitMQ (izmenjevalnik caloriesort.logs ──► vrsta caloriesort.logs.queue)
                                                                        │ POST /logs
                                                                        ▼
                                          GET /logs/{od}/{do} ◄── tabela logs ──► DELETE /logs
```

| Pot | Kaj naredi |
|---|---|
| `POST /logs` | Prevzame vsa sporočila iz vrste, jih shrani in vrne `{ transferred }`. |
| `GET /logs/{od}/{do}` | Zapisi, preneseni v bazo med dnevoma (npr. `/logs/2026-12-01/2026-12-13`, oba dneva vključena, UTC), razvrščeni po času dogodka. |
| `DELETE /logs` | Izbriše vse shranjene zapise in vrne `{ deleted }`. Vrste se ne dotakne. |

Dokumentacija API je na `/docs`. Pogodba in diagrami so v [beleženju prek RabbitMQ](../../docs/07-belezenje.md).

## Datoteke

| Datoteka | Vsebina |
|---|---|
| [`src/main.ts`](src/main.ts) | Prebere nastavitve, odpre povezavo na bazo in zažene strežnik. |
| [`src/app.ts`](src/app.ts) | Tabela `logs`, vse tri poti in shranjevanje enega sporočila. |
| [`src/rabbitmq.ts`](src/rabbitmq.ts) | Jemlje sporočila iz vrste, dokler ni prazna. Vsako potrdi po shranjevanju. |
| [`src/log-entry.ts`](src/log-entry.ts) | Preveri, ali je sporočilo veljaven zapis po [shemi](../../docs/log-entry.schema.json). |

## Primer sporočila

Telo je JSON, poleg njega pa sta lastnosti AMQP `messageId` (vsako sporočilo svoj) in `correlationId` (ista za vse zapise ene zahteve):

```json
{
  "timestamp": "2026-12-13T10:25:32.797Z",
  "level": "INFO",
  "service": "api-gateway",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "message": "HTTP request completed",
  "method": "GET",
  "url": "http://api-gateway:3000/health",
  "statusCode": 200,
  "durationMs": 3
}
```

## Zakaj tako

- **Potrditev (ack) šele po vpisu v bazo:** sporočilo izgine iz vrste šele, ko je shranjeno. Če vpis ne uspe, ga vrnemo v vrsto (nack), prenos prekinemo in vrnemo `503`.
- **Enoličen `message_id`:** če se povezava prekine po vpisu in pred potrditvijo, RabbitMQ sporočilo dostavi znova. `ON CONFLICT (message_id) DO NOTHING` prepreči dvojnik. Po `correlationId` ne smemo odstranjevati dvojnikov, ker ga ima več zapisov ene zahteve.
- **Neveljavno sporočilo shranimo v `raw`:** tako se ne izgubi in ne ostane v vrsti, kjer bi zaustavilo vsak naslednji prenos.
- **Filter po času prenosa, razvrščanje po času dogodka:** naloga zahteva loge, *prenesene* med dvema datumoma. Ker vse zapise enega prenosa shranimo v isti milisekundi, jih razvrstimo po `timestamp`, da so zapisi ene zahteve v pravem zaporedju.
- **Izmenjevalnika in vrste ne ustvarjamo:** ustvari ju Compose iz [`rabbitmq/definitions.json`](../../rabbitmq/definitions.json).
- **Lastni zapisi gredo samo na standardni izhod:** če bi jih pošiljali v isto vrsto, bi vsak prenos ustvaril nova sporočila.
- **Ni za Gatewayem:** zapise bere razvijalec, ne igralec. V Compose je na `localhost:3010`.

## Zagon

```bash
docker compose up -d --build rabbitmq logger api-gateway
curl -H "X-Correlation-ID: 550e8400-e29b-41d4-a716-446655440000" localhost:3000/health
curl -X POST localhost:3010/logs
curl localhost:3010/logs/2026-12-01/2026-12-31
curl -X DELETE localhost:3010/logs
```

V korenskem `.env` morajo biti nastavljeni `RABBITMQ_*` (glej [README](../../README.md#hiter-zagon-z-docker-compose)). Upravljalni vmesnik RabbitMQ (`localhost:15672` pri privzetih vratih) pokaže, koliko sporočil čaka v vrsti `caloriesort.logs.queue`.

### Lokalno in testi

```bash
cp .env.example .env
npm run dev      # strežnik
npm test         # testi
```

Testi poti potrebujejo ločeno testno bazo in RabbitMQ (`DATABASE_URL_TEST`, `RABBITMQ_URL_TEST`), sicer se preskočijo. Testi oba izpraznijo, zato ne uporabi pravih. Zaženeš ju lahko z Dockerjem:

```bash
docker run -d --name logger-test-rabbitmq --user 999:999 -p 127.0.0.1:5673:5672 -e RABBITMQ_DEFAULT_USER=dev -e RABBITMQ_DEFAULT_PASS=dev rabbitmq:3-management
docker run -d --name logger-test-db -p 127.0.0.1:5440:5432 -e POSTGRES_DB=logger -e POSTGRES_USER=logger -e POSTGRES_PASSWORD=dev postgres:16-alpine
```

Nato v `.env` nastavi `DATABASE_URL_TEST=postgresql://logger:dev@localhost:5440/logger` in `RABBITMQ_URL_TEST=amqp://dev:dev@localhost:5673`. `--user 999:999` je potreben, ker se RabbitMQ na nekaterih namestitvah Dockerja sicer ne zažene (`.erlang.cookie: eacces`).
