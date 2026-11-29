# Lokalni razvoj in začetni podatki

## Zagon prvega koraka brez Dockerja

V korenu repozitorija z Node.js 22 in npm izvedi `npm ci` in `npm run build`. Nato odpri tri terminale v korenu in v vsakem zaženi eno aplikacijo.

| Aplikacija | Ukaz | Preizkus v brskalniku |
|---|---|---|
| API Gateway | `npm start -w @caloriesort/api-gateway` | [Health](http://localhost:3000/health) · [OpenAPI](http://localhost:3000/openapi.json) |
| Account | `npm start -w @caloriesort/account` | [Health](http://localhost:3001/health) · [OpenAPI](http://localhost:3001/openapi.json) |
| Leaderboard | `npm start -w @caloriesort/leaderboard` | [Health](http://localhost:3002/health) · [OpenAPI](http://localhost:3002/openapi.json) |

Vsak pregled zdravja vrne `status` z vrednostjo `ok` in ime aplikacije. Na poti `/docs` lahko operacijo preizkusiš v Swagger UI. Spremenljivka okolja `PORT` prepiše privzeta vrata posamezne aplikacije. Po spremembi kode ponovi gradnjo in zagon prizadete aplikacije. Frontend ima za zdaj rezerviran paket v workspaceu. Food Catalog in Game Engine potrebujeta bazo, zato ju najlažje zaženeš s Compose; za zagon brez Dockerja glej njun README.

## Zagon z Docker Compose

V korenu zaženi `docker compose up -d --build` in nato `docker compose ps`. Docker Desktop mora poganjati Linux vsebnike. Compose zažene Gateway, Account, Leaderboard, Food Catalog, Game Engine in njihove baze PostgreSQL. Na gostitelju so objavljena samo vrata Gatewaya na naslovu 127.0.0.1.

Odpri [Gateway health](http://localhost:3000/health) ali [Swagger UI](http://localhost:3000/docs). Če so vrata zasedena, kopiraj `.env.example` v `.env`, spremeni `GATEWAY_PORT` in ponovno zaženi Compose. Privzeti gesli sta namenjeni lokalnemu razvoju. Za lastni gesli uporabi znake, varne za URL, in ju nastavi pred prvo inicializacijo baz.

Gateway v omrežju Compose doseže storitvi na `http://account:3000` in `http://leaderboard:3000`. Povezavi preveriš iz njegovega vsebnika:

```sh
docker compose exec api-gateway node -e "Promise.all([process.env.ACCOUNT_URL, process.env.LEADERBOARD_URL].map(async url => console.log(await (await fetch(url + '/health')).json())))"
```

Account dobi povezavo do `account-db:5432/account`, Leaderboard pa do `leaderboard-db:5432/leaderboard`. Vsaka baza hrani podatke na svojem poimenovanem nosilcu. Okolje ustaviš z `docker compose down`, ki ohrani oba nosilca.

## Načrt za migracije in seeder

Ko dodamo modele Prisma, bo vsaka domenska aplikacija pred zagonom HTTP izvedla `prisma migrate deploy` in svoj seeder. Trenutno aplikaciji ponujata pregled zdravja in OpenAPI.

Vsaka storitev hrani svojo shemo Prisma in migracije SQL. ID igralca pri rezultatu je referenca med storitvama brez tujega ključa čez bazi. Vhod validiramo pred poizvedbo. Pri ročnih poizvedbah uporabimo vezane parametre, stolpce za razvrščanje pa izberemo iz vnaprej določenega seznama.

Account pripravi igralca `ana` in `bor` ter lokalnega administratorja. Vsak ima stabilen testni UUID. Leaderboard pripravi isti referenci igralcev, dve klasični igri (Ana 20 točk, Bor 10) in primer dnevnega izziva s stalnim datumom. Ključi iger in čas zaključka so stalni, zato je rezultat preverljiv tudi pozneje.

Seed teče v transakciji lastne baze. Začetni nabor vstavimo s stalnimi ključi. Poznejše dodatke ali popravke vzorčnih podatkov vodimo kot različice seeda. Popravek spremeni samo prepoznan vzorčni zapis, če ima polje še prejšnjo vzorčno vrednost. Tako ohranimo ročne spremembe, nove igralce in odigrane igre. Dva zaporedna zagona iste različice morata dati enako število zapisov. Ločeno preverimo nadgradnjo starega nabora z ročno spremenjenim vzorcem. Seeder deluje brez USDA in drugih storitev.

## Food Catalog in Game Engine (Nika Varoščić)

Obe storitvi in njuni bazi (`food-catalog-db`, `game-engine-db`) sta v `compose.yaml`. Dockerfila uporabljata skupni zaklep (`npm ci --workspace`), healthcheck pa preveri tudi bazo ([Food Catalog](../services/food-catalog/README.md#zagon-v-dockerju), [Game Engine](../services/game-engine/README.md#zagon-v-dockerju)).

- **Migracije:** vsebnik jih ob zagonu izvede z lastnim kratkim skriptom namesto `prisma migrate deploy`, da Prisma CLI ni v sliki. Uporablja isto tabelo `_prisma_migrations`, zato lokalno `prisma migrate dev` deluje kot prej ([ADR 06](adr/06-food-catalog-game-engine-migracije.md)).
- **Seeder Food Catalog:** 12 kategorij in 150 živil s stalnimi ID-ji iz `prisma/seed-data`. Vsaka različica seeda se uporabi samo enkrat (tabela `seed_versions`), zato se živila, ki jih admin izbriše ali uredi, ne vrnejo. Seeder ne potrebuje USDA.
- **Seeder Game Engine:** privzete nastavitve igre, če jih še ni. Spremenjenih nastavitev ne povozi.

| Spremenljivka | Food Catalog | Game Engine |
|---|---|---|
| `DATABASE_URL` (v Compose nastavljen; geslo iz `FOOD_CATALOG_DB_PASSWORD` oziroma `GAME_ENGINE_DB_PASSWORD`) | ✅ | ✅ |
| `DB_POOL_MAX` (privzeto 5) | ✅ | ✅ |
| `USDA_API_KEY` (v korenskem `.env`) | samo za iskanje in uvoz iz USDA | |
| `FOOD_CATALOG_URL` | | ✅ `http://food-catalog:3000` |
| `LEADERBOARD_URL` | | `http://leaderboard:3000`; prazno = rezultati čakajo in se pošljejo pozneje |
| `DAILY_TIMEZONE` (privzeto Europe/Ljubljana) | | ✅ |

Testi obeh storitev uporabljajo ločeno testno bazo (`DATABASE_URL_TEST`), ki jo praznijo. Brez nje se integracijski testi preskočijo.
