# Lokalno okolje in začetni podatki

## Zagon prvega koraka brez Dockerja

V korenu repozitorija z Node.js 22 in npm izvedi `npm ci`. Posamezno aplikacijo zgradi z `npm run build -w @caloriesort/<ime>` in jo zaženi v svojem terminalu.

| Aplikacija | Ukaz | Preizkus v brskalniku |
|---|---|---|
| API Gateway | `npm start -w @caloriesort/api-gateway` | [Health](http://localhost:3000/health) · [OpenAPI](http://localhost:3000/openapi.json) |
| Account | `npm start -w @caloriesort/account` | [Health](http://localhost:3001/health) · [OpenAPI](http://localhost:3001/openapi.json) |
| Leaderboard | `npm start -w @caloriesort/leaderboard` | [Health](http://localhost:3002/health) · [OpenAPI](http://localhost:3002/openapi.json) |
| Admin | `npm start -w @caloriesort/admin` | [Health](http://localhost:3005/health) · [OpenAPI](http://localhost:3005/openapi.json) |
| Frontend | `npm run dev -w @caloriesort/frontend` | [Aplikacija](http://localhost:5173) |

Vsak pregled zdravja vrne `status` z vrednostjo `ok` in ime aplikacije. Na poti `/docs` lahko operacijo preizkusiš v Swagger UI. Spremenljivka okolja `PORT` prepiše privzeta vrata posamezne aplikacije. Po spremembi kode ponovi gradnjo in zagon prizadete aplikacije. Za Frontend kopiraj `frontend/.env.example` v `frontend/.env` in vpiši `VITE_SUPABASE_URL` ter `VITE_SUPABASE_ANON_KEY`.

Account in Leaderboard za samostojni zagon potrebujeta ločeni bazi PostgreSQL. V `services/account/.env` in `services/leaderboard/.env` nastavi `DATABASE_URL` za pripadajočo bazo in po potrebi `DB_POOL_MAX`. Po gradnji v korenu zaženi `npm run db:deploy -w @caloriesort/account` in `npm run db:deploy -w @caloriesort/leaderboard`. Datoteki `.env` sta prezrti v Gitu. Leaderboard izpostavi interni `POST /results` in `DELETE /results/{id}`. Gateway ima zdravstveni pregled.

## Zagon z Docker Compose

V korenu zaženi `docker compose up -d --build` in nato `docker compose ps`. Docker Desktop mora poganjati Linux vsebnike. Compose zažene Gateway in domenske storitve Account, Leaderboard, Food Catalog, Game Engine in Admin. Vsaka domenska storitev ima ločeno bazo PostgreSQL. Na gostitelju so objavljena samo vrata Gatewaya na naslovu 127.0.0.1.

Odpri [Gateway health](http://localhost:3000/health), [Swagger UI](http://localhost:3000/docs) ali [Frontend](http://localhost:5173). Če so vrata zasedena ali uporabljaš Supabase Auth, kopiraj `.env.example` v `.env`, nastavi `SUPABASE_URL` (za preverjanje prijavljenih žetonov na Gatewayu) ter po potrebi spremeni `GATEWAY_PORT` ali `FRONTEND_PORT`. Privzeta gesla so namenjena lokalnemu razvoju. Za lastna gesla uporabi znake, varne za URL, in jih nastavi pred prvo inicializacijo baz.

Gateway v omrežju Compose doseže storitvi na `http://account:3000` in `http://leaderboard:3000`. Povezavi preveriš iz njegovega vsebnika:

```sh
docker compose exec api-gateway node -e "Promise.all([process.env.ACCOUNT_URL, process.env.LEADERBOARD_URL].map(async url => console.log(await (await fetch(url + '/health')).json())))"
```

Account dobi povezavo do `account-db:5432/account`, Leaderboard pa do `leaderboard-db:5432/leaderboard`. Vsaka baza hrani podatke na svojem poimenovanem nosilcu. Okolje ustaviš z `docker compose down`, ki ohrani nosilce.

## Migracije in seeder

Vsaka domenska aplikacija izvaja migracije izključno nad svojo bazo. Account ob zagonu vsebnika uporabi svoj SQL migracijski zaganjalnik. Leaderboard ob zagonu vsebnika izvede migracije Prisma in v lokalnem Compose naloži vzorčne rezultate. Seed izklopiš z `LEADERBOARD_SEED=false` v korenski `.env`. Po lokalni gradnji in migraciji ga lahko izvedeš z `npm run db:seed -w @caloriesort/leaderboard`.

Vsaka storitev hrani svojo shemo Prisma in migracije SQL. ID igralca pri rezultatu je referenca med storitvama brez tujega ključa čez bazi. Vhod validiramo pred poizvedbo. Pri ročnih poizvedbah uporabimo vezane parametre, stolpce za razvrščanje pa izberemo iz vnaprej določenega seznama.

Leaderboard pripravi dve klasični igri (Ana 20 točk, Bor 10) in rezultat dnevnega izziva z datumom 29. 11. 2026. Posnetka imen `ana` in `bor` imata stalna testna UUID-ja s končnicama `0001` in `0002`. Vzorčni računi v Accountu so načrtovani. Seed ne potrebuje povezave do Accounta ali drugih storitev.

Z `npm run test -w @caloriesort/leaderboard` preveriš validacijo in OpenAPI. Za preizkus vpisa, ponovitev in izbrisa dodaj `DATABASE_URL_TEST` z naslovom ločene baze PostgreSQL, na kateri so izvedene migracije Leaderboarda.

Seed teče v transakciji lastne baze. Začetni nabor vstavimo s stalnimi ključi. Poznejše dodatke ali popravke vzorčnih podatkov vodimo kot različice seeda. Popravek spremeni samo prepoznan vzorčni zapis, če ima polje še prejšnjo vzorčno vrednost. Tako ohranimo ročne spremembe, nove igralce in odigrane igre. Dva zaporedna zagona iste različice morata dati enako število zapisov. Ločeno preverimo nadgradnjo starega nabora z ročno spremenjenim vzorcem. Seeder deluje brez USDA in drugih storitev.
