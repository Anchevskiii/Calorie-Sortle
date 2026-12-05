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

## Zgradba

| Datoteka | Vsebina |
|---|---|
| `src/proxy/route-table.ts` | seznam dovoljenih poti, storitev in dostop |
| `src/proxy/proxy.controller.ts` | preverjanje dostopa in glave za storitve |
| `src/proxy/proxy.service.ts` | posredovanje zahteve |
| `src/auth/jwt-verifier.service.ts` | preverjanje žetona Supabase |
| `src/auth/user-sync.service.ts` | vpis uporabnika v Account |
