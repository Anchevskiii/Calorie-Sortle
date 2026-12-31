# Heartbeat (Nika)

**Razvija:** Nika Varoščić · **Ogrodje:** Fastify (TypeScript) · **Baza:** PostgreSQL

Spremlja, katere storitve delujejo. Storitve ji redno pošiljajo heartbeat (»živa sem«), ona pa ga shrani in iz zadnjega izračuna trenutni status. Namenjena je namestitvi v oblak, zato ni del Docker Compose.

| Pot | Kaj naredi |
|---|---|
| `POST /heartbeats` | Shrani heartbeat storitve. |
| `GET /status` | Trenutni status vseh storitev. |
| `GET /status/{imeStoritve}` | Podrobnosti in zadnji heartbeat ene storitve. |
| `GET /status/{imeStoritve}/history` | Zadnjih 100 heartbeatov ene storitve, najnovejši najprej. |

Swagger UI je na `/docs`. Za storitev, ki se še ni javila, zadnji dve poti vrneta `404`.

Telo za `POST /heartbeats`:

```json
{ "imeStoritve": "food-catalog", "status": "UP", "odzivniCasMs": 42 }
```

Odgovor `GET /status`:

```json
[{ "imeStoritve": "food-catalog", "status": "UP", "zadnjiHeartbeat": "2026-12-30T10:00:00.000Z", "odzivniCasMs": 42 }]
```

## Kdaj je storitev DOWN

- Zadnji heartbeat je starejši od 3 minut (storitve naj ga pošiljajo vsakih 60 s) ali
- storitev je v zadnjem heartbeatu sama sporočila `DOWN`.

Podrobnosti vrnejo tudi `sporoceniStatus`, torej kaj je storitev nazadnje sporočila sama.

## Datoteke

| Datoteka | Vsebina |
|---|---|
| [`src/main.ts`](src/main.ts) | Prebere nastavitve, odpre povezavo na bazo in zažene strežnik. |
| [`src/app.ts`](src/app.ts) | Tabela `heartbeats`, izračun statusa in vse poti. |

## Zagon in testi

Ukaze izvedi v tej mapi. Baza za razvoj:

```bash
docker run -d --name heartbeat-db -p 127.0.0.1:5441:5432 -e POSTGRES_DB=heartbeat -e POSTGRES_USER=heartbeat -e POSTGRES_PASSWORD=dev postgres:16-alpine
```

Kopiraj `.env.example` v `.env` in v `DATABASE_URL` vpiši geslo `dev`. Tabela se ustvari ob prvem zagonu.

```bash
npm run dev      # strežnik na http://localhost:3000
npm test         # testi
```

Testi potrebujejo `DATABASE_URL_TEST`, sicer se preskočijo. To bazo izpraznijo, zato naj bo ločena.

## Docker

Sliko zgradi iz korena repozitorija:

```bash
docker build -f services/heartbeat-nika/Dockerfile -t calorie-heartbeat-nika .
```

Vsebnik potrebuje `DATABASE_URL`, vrata pa lahko ponudnik določi s `PORT` (privzeto 3000).
