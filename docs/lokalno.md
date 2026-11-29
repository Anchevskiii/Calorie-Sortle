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

## Načrt za Compose

To je načrt za prihodnji korenski `compose.yaml`. V prvi različici vključimo `api-gateway`, `account`, `leaderboard` in njuni bazi PostgreSQL. Ostali člani dodajo svoje storitve v isto datoteko, ko imajo zagonljiv program. Privzeto omrežje Compose vsem omogoča naslavljanje po imenu storitve.

| Od kod | Cilj | Predlagani naslov |
|---|---|---|
| Brskalnik na računalniku | Gateway | `http://localhost:3000/api` |
| Gateway | Account | `http://account:3000` |
| Gateway ali Game Engine | Leaderboard | `http://leaderboard:3000` |
| Account | njegova baza | `account-db:5432/account` |
| Leaderboard | njegova baza | `leaderboard-db:5432/leaderboard` |

Vsak vsebnik ima svoj omrežni naslov, zato lahko vse aplikacije poslušajo na vratih 3000. Na gostitelja objavimo samo vrata Gatewaya na `127.0.0.1` in pozneje Frontenda. Account in Leaderboard dobita vsak svoj PostgreSQL vsebnik, uporabnika, poimenovan nosilec podatkov in migracije. ID igralca pri rezultatu je referenca med storitvama brez tujega ključa čez bazi.

Vsaka od petih domenskih storitev dobi takšno lastno lokalno bazo in seeder. Za dostop do podatkov izberemo Prisma Client, vsaka storitev pa v svoji mapi hrani shemo Prisma in migracije SQL. Vhod validiramo pred poizvedbo. Pri ročnih poizvedbah uporabimo vezane parametre, dovoljene stolpce za razvrščanje pa izberemo iz vnaprej določenega seznama.

## Predvideni razvojni zagon

1. Razvijalec prekopira prihodnjo `.env.example` v lokalno `.env`. Vzorec našteje vrata Gatewaya, interna naslova aplikacij ter nastavitve obeh baz.
2. `docker compose up -d --build` zgradi slike in zažene storitve. Zagonski ukaz vsake domenske aplikacije ob vsakem zagonu njenega razvojnega vsebnika počaka na pripravljeno bazo, izvede `prisma migrate deploy`, njen seeder in nato zažene HTTP-strežnik. Če migracija ali seed spodleti, se zagon ustavi z napako. Spremenjene vzorce vključimo s ponovno gradnjo slike.
3. `curl.exe "http://localhost:3000/api/leaderboard?mode=classic&period=all"` na Windows vrne lestvico s spodnjima igralcema. Po `docker compose down` in ponovnem zagonu podatki ostanejo na nosilcih.

## Dogovor za seeder

Account pripravi igralca `ana` in `bor` ter lokalnega administratorja. Vsak ima stabilen testni UUID. Leaderboard pripravi isti referenci igralcev, dve klasični igri (Ana 20 točk, Bor 10) in primer dnevnega izziva s stalnim datumom. Ključi iger in čas zaključka so stalni, zato je rezultat preverljiv tudi pozneje.

Seed teče v transakciji lastne baze. Začetni nabor vstavimo s stalnimi ključi. Poznejše dodatke ali popravke vzorčnih podatkov vodimo kot različice seeda. Popravek spremeni samo prepoznan vzorčni zapis, če ima polje še prejšnjo vzorčno vrednost. Tako ohranimo ročne spremembe, nove igralce in odigrane igre. Dva zaporedna zagona iste različice morata dati enako število zapisov. Ločeno preverimo nadgradnjo starega nabora z ročno spremenjenim vzorcem. Seeder deluje brez USDA in drugih storitev.
