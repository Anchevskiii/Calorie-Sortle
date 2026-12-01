# Lokalno okolje in začetni podatki

## Zagon prvega koraka brez Dockerja

V korenu repozitorija z Node.js 22 in npm izvedi `npm ci` in `npm run build`. Nato odpri tri terminale v korenu in v vsakem zaženi eno aplikacijo.

| Aplikacija | Ukaz | Preizkus v brskalniku |
|---|---|---|
| API Gateway | `npm start -w @caloriesort/api-gateway` | [Health](http://localhost:3000/health) · [OpenAPI](http://localhost:3000/openapi.json) |
| Account | `npm start -w @caloriesort/account` | [Health](http://localhost:3001/health) · [OpenAPI](http://localhost:3001/openapi.json) |
| Leaderboard | `npm start -w @caloriesort/leaderboard` | [Health](http://localhost:3002/health) · [OpenAPI](http://localhost:3002/openapi.json) |
| Admin | `npm start -w @caloriesort/admin` | [Health](http://localhost:3005/health) · [OpenAPI](http://localhost:3005/openapi.json) |

Vsak pregled zdravja vrne `status` z vrednostjo `ok` in ime aplikacije. Na poti `/docs` lahko operacijo preizkusiš v Swagger UI. Spremenljivka okolja `PORT` prepiše privzeta vrata posamezne aplikacije. Po spremembi kode ponovi gradnjo in zagon prizadete aplikacije. Frontend ima za zdaj rezerviran paket v workspaceu.

Account za samostojni zagon potrebuje PostgreSQL. V `services/account/.env` nastavi `DATABASE_URL` in po potrebi `DB_POOL_MAX`, nato v korenu zaženi `npm run db:deploy -w @caloriesort/account` in `npm start -w @caloriesort/account`. Datoteka `.env` je prezrta v Gitu. Gateway in Leaderboard za zdaj še nimata domenskih poti.

## Zagon z Docker Compose

V korenu zaženi `docker compose up -d --build` in nato `docker compose ps`. Docker Desktop mora poganjati Linux vsebnike. Compose zažene Gateway, Account, Leaderboard in dve bazi PostgreSQL. Na gostitelju so objavljena samo vrata Gatewaya na naslovu 127.0.0.1.

Odpri [Gateway health](http://localhost:3000/health) ali [Swagger UI](http://localhost:3000/docs). Če so vrata zasedena, kopiraj `.env.example` v `.env`, spremeni `GATEWAY_PORT` in ponovno zaženi Compose. Privzeti gesli sta namenjeni lokalnemu razvoju. Za lastni gesli uporabi znake, varne za URL, in ju nastavi pred prvo inicializacijo baz.

Gateway v omrežju Compose doseže storitvi na `http://account:3000` in `http://leaderboard:3000`. Povezavi preveriš iz njegovega vsebnika:

```sh
docker compose exec api-gateway node -e "Promise.all([process.env.ACCOUNT_URL, process.env.LEADERBOARD_URL].map(async url => console.log(await (await fetch(url + '/health')).json())))"
```

Account dobi povezavo do `account-db:5432/account`, Leaderboard pa do `leaderboard-db:5432/leaderboard`. Vsaka baza hrani podatke na svojem poimenovanem nosilcu. Okolje ustaviš z `docker compose down`, ki ohrani oba nosilca.

## Migracije in seeder

Vsaka domenska aplikacija izvaja migracije izključno nad svojo bazo. Account ob zagonu vsebnika uporabi svoj SQL migracijski zaganjalnik; lokalno ga zaženeš z `npm run db:deploy -w @caloriesort/account`. Leaderboard in seeder še sledita načrtu v [načrtu po commitih](nacrt.md).

Vsaka storitev hrani svojo shemo Prisma in migracije SQL. ID igralca pri rezultatu je referenca med storitvama brez tujega ključa čez bazi. Vhod validiramo pred poizvedbo. Pri ročnih poizvedbah uporabimo vezane parametre, stolpce za razvrščanje pa izberemo iz vnaprej določenega seznama.

Account pripravi igralca `ana` in `bor` ter lokalnega administratorja. Vsak ima stabilen testni UUID. Leaderboard pripravi isti referenci igralcev, dve klasični igri (Ana 20 točk, Bor 10) in primer dnevnega izziva s stalnim datumom. Ključi iger in čas zaključka so stalni, zato je rezultat preverljiv tudi pozneje.

Seed teče v transakciji lastne baze. Začetni nabor vstavimo s stalnimi ključi. Poznejše dodatke ali popravke vzorčnih podatkov vodimo kot različice seeda. Popravek spremeni samo prepoznan vzorčni zapis, če ima polje še prejšnjo vzorčno vrednost. Tako ohranimo ročne spremembe, nove igralce in odigrane igre. Dva zaporedna zagona iste različice morata dati enako število zapisov. Ločeno preverimo nadgradnjo starega nabora z ročno spremenjenim vzorcem. Seeder deluje brez USDA in drugih storitev.
