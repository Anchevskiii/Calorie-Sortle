# API Gateway

Edina vstopna točka za Frontend. Usmerja zahteve na storitve, preveri žeton Supabase in storitvam posreduje podatke o uporabniku. Nima baze in poslovne logike. Opis in seznam javnih poti sta v [opisu storitev](../../docs/03-storitve.md#api-gateway).

## Kako deluje

- Posreduje samo izrecno naštete kombinacije metode in poti (`/api/...`), vse ostale vrnejo `404`.
- Preveri `Authorization: Bearer <token>` (JWKS iz `SUPABASE_URL` ali `SUPABASE_JWT_SECRET`) in vlogo admin iz `app_metadata.role` ([ADR 08](../../docs/adr/08-sistem-supabase-auth.md)).
- Ob prvem klicu prijavljenega uporabnika ga vpiše v Account (`PUT /users/{id}/sync`).
- Storitvam pošlje `X-User-Id`, `X-User-Name` in `X-User-Role`. Neprijavljen igralec na `/api/games/**` je gost (`X-Guest-Id`).
- Nedosegljiva storitev vrne `502`, prekoračen čas `504`.

## Zagon v Dockerju

```sh
docker compose up -d --build api-gateway
```

Na gostitelju je dosegljiv na `http://localhost:3000` (`GATEWAY_PORT`).

## Lokalni razvoj

```sh
npm run build -w @caloriesort/api-gateway
npm start -w @caloriesort/api-gateway
npm test -w @caloriesort/api-gateway
```

| Spremenljivka | Pomen |
|---|---|
| `PORT` | vrata, privzeto `3000` |
| `ACCOUNT_URL`, `FOOD_CATALOG_URL`, `GAME_ENGINE_URL`, `LEADERBOARD_URL`, `ADMIN_URL` | naslovi storitev |
| `SUPABASE_URL`, `SUPABASE_JWT_SECRET` | preverjanje žetonov |
| `CORS_ORIGIN` | dovoljen izvor Frontenda |
| `HTTP_TIMEOUT_MS` | čas čakanja na storitev, privzeto 8000 |

## Beleženje

Gradnja Gatewaya samodejno zgradi [skupno knjižnico](../../packages/logging/README.md). NestJS ustvari en primerek `GatewayLogger`. Po uspešnem začetku poslušanja Gateway objavi zapis `API Gateway started` z imenom storitve `api-gateway`. Ob zaustavitvi počaka na čakajoče objave in zapre povezavo.

Compose ob zagonu Gatewaya zažene tudi RabbitMQ in počaka na stanje `healthy`. Gateway prejme `RABBITMQ_USER` in `RABBITMQ_PASSWORD` iz korenske datoteke `.env`. Znotraj omrežja vedno uporablja `rabbitmq:5672`, tudi če so vrata na gostitelju drugačna. Če RabbitMQ po zagonu postane nedosegljiv, knjižnica v ozadju obnavlja povezavo.

Pri lokalnem zagonu brez spremenljivk RabbitMQ Gateway izpiše zapis JSON na standardni izhod. Za objavo nastavi `RABBITMQ_USER`, `RABBITMQ_PASSWORD` in `RABBITMQ_PORT` v okolju procesa. Privzeti `RABBITMQ_HOST` je `localhost`. Nepopolna konfiguracija prepreči zagon.

Gateway pred preverjanjem prijave prebere `X-Correlation-ID`. Eno vrednost v obliki UUID ohrani, pri manjkajoči, ponovljeni ali neveljavni glavi pa ustvari UUID v4. ID je na voljo prek `currentCorrelationId()` med obdelavo zahteve in v glavi odgovora tudi ob napaki. CORS omogoča pošiljanje in branje glave v brskalniku.

Gateway posreduje izbrani ID pri vsakem internem klicu. Pri prvem branju profila imata `PUT /users/{id}/sync` in `GET /users/{id}` isti ID. Ko je uporabnik že v predpomnilniku, Gateway sinhronizacijo preskoči in za branje profila uporabi ID trenutne zahteve.

Ob zaključku vsake vhodne zahteve, tudi za `/health` in dokumentacijo, Gateway ustvari en [zapis HTTP](../../docs/07-belezenje.md#oblika-zapisa). Vsebuje metodo, interni URL Gatewaya, ID zahteve, trajanje v milisekundah in končno kodo odgovora. Raven je `WARN` za 4xx, `ERROR` za 5xx in `INFO` za druge odgovore. Če se povezava zapre pred zaključkom odgovora, Gateway zabeleži `WARN` brez kode odgovora.

Gateway izpusti parametre poizvedbe, glave in telesa zahtev ter odgovorov. Identifikatorje v poteh `/users/{id}` nadomesti z `:id`. Za preverjanje pošlji `GET /health` in primerjaj glavo odgovora `X-Correlation-ID` s poljem `correlationId` v vrsti `caloriesort.logs.queue`.

## Zgradba

| Datoteka | Vsebina |
|---|---|
| `src/logging/correlation.middleware.ts` | izbira ID-ja zahteve in nastavitev glave odgovora |
| `src/logging/http-logging.middleware.ts` | beleženje zaključka zahteve ali prekinitve povezave |
| `src/proxy/route-table.ts` | seznam dovoljenih poti, storitev in dostop |
| `src/proxy/proxy.controller.ts` | preverjanje dostopa in glave za storitve |
| `src/proxy/proxy.service.ts` | posredovanje zahteve |
| `src/auth/jwt-verifier.service.ts` | preverjanje žetona Supabase |
| `src/auth/user-sync.service.ts` | vpis uporabnika v Account |
