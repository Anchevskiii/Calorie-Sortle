# Food Catalog

**Razvija:** Nika Varoščić · **Ogrodje:** Fastify (TypeScript) · **Baza:** PostgreSQL (Prisma)

Katalog jedi in pijač z vrednostmi petih kriterijev na 100 g (kalorije, beljakovine, maščobe, sladkor, vlaknine). Podatke uvaža iz USDA FoodData Central, Game Engineu pa vrača živila za rundo izbrane težavnosti. Opis storitve je v [opisu storitev](../../docs/03-storitve.md#food-catalog), pravila igre v [logiki igre](../../docs/02-logika-igre.md).

Dokumentacija API: `GET /docs` (Swagger UI) in `GET /openapi.json`.

## Kako deluje

### Izbor živil za rundo (`GET /foods/sample`)
Kliče ga samo Game Engine. Pravilo težavnosti je opisano v [logiki igre](../../docs/02-logika-igre.md#6-težavnost), tukaj je le izvedba ([`src/foods/sampling.ts`](src/foods/sampling.ts)):

1. Iz baze prebere aktivna živila, ki se v igri še niso pojavila (`excludeIds`), samo potrebne stolpce.
2. Naključno izbere 5 živil, jih uredi po vrednosti kriterija in izračuna najmanjšo relativno razliko `(b − a) / b` med sosedoma.
3. Če sta dve vrednosti enaki ali težavnost ne ustreza, poskusi znova (do 200-krat).
4. Če zahtevane težavnosti ni mogoče doseči, vrne najbližjo in `exactMatch: false`. Če živil z različnimi vrednostmi ni dovolj, vrne `422`.

Živila vrne v naključnem vrstnem redu, skupaj z vrednostmi, zato pot ni javna (Gateway je ne objavi).

### Začetni podatki (seed)
```
scripts/seed-sources.json ──► scripts/build-seed.ts ──► USDA ──► prisma/seed-data/foods.json ──► src/seed (ob zagonu) ──► baza
(slovensko ime, emoji,         (enkrat, ročno,                     (150 živil z vrednostmi,          (samo enkrat za vsako
 kategorija, iskalni niz)       potrebuje USDA ključ)                v repozitoriju)                   različico seeda)
```
- Živila brez vseh petih vrednosti so izločena. Vrednost 0 iz USDA je prava ničla, manjkajoča vrednost pa pomeni "ni analizirano".
- Seeder si zapomni uporabljeno različico (tabela `seed_versions`), zato živila, ki jih admin izbriše ali uredi, ob ponovnem zagonu ne pridejo nazaj.

### Dodajanje živil (admin)
1. `GET /usda/search?q=mango`: iskanje po USDA (po angleško). Vsak zadetek pokaže vrednosti, manjkajoče vrednosti in ali je živilo že v katalogu.
2. `POST /foods/import`: admin izbere zadetek in vpiše slovensko ime, kategorijo in emoji. Vrednosti pridejo iz USDA.
3. `POST /foods`: ročni vnos za živila, ki jih v USDA ni.

Dvojnikov ni: isti USDA ID ali isto slovensko ime (ne glede na velike in male črke) vrne `409`.

### Beleženje (naloga 4)
Vsako zahtevo zabeleži v RabbitMQ s [skupno knjižnico](../../packages/logging/README.md), od tam jo prevzame [Logger](../logger/README.md). Vse je v `app.ts` (kljuki `onRequest` in `onResponse`) in `main.ts` (zapis ob zagonu).

- **Correlation ID:** če zahteva pride z veljavnim `X-Correlation-ID` (pošljeta ga Gateway in Game Engine), ga obdrži, sicer ustvari nov UUID. Vrne ga v istoimenski glavi odgovora. Je tudi Fastifyjev `reqId`, zato je viden tudi v izpisu vsebnika.
- **Zapis:** po vsaki zahtevi metoda, URL brez parametrov, status in trajanje. Raven določi knjižnica: `INFO` za 2xx/3xx, `WARN` za 4xx, `ERROR` za 5xx.
- **Brez `/health`:** Docker ga kliče vsakih 10 s, to niso dogodki aplikacije.
- **Izpad RabbitMQ** ne ustavi storitve: knjižnica se poskuša znova povezati, zapis pa se lahko izgubi.

### Odločitve v kodi
| Odločitev | Zakaj |
|---|---|
| Ena TypeBox shema za validacijo, odgovor in OpenAPI | Dokumentacija ne more odstopati od kode |
| Vrednosti kot `Float`, zaokrožene na 1 decimalko | Prisma `Decimal` bi v JSON vrnil niz, večja natančnost za igro nima pomena |
| Enotna oblika napak `{ statusCode, error, message }` | Enako kot Fastifyjeve napake validacije |
| Migracije v Dockerju brez Prisma CLI (`src/migrate`) | Prisma CLI bi sliki dodal ~250 MB; skript uporablja isto tabelo `_prisma_migrations` |
| USDA klient za vmesnikom `UsdaApi` | Testi uporabljajo lažnega in ne kličejo pravega USDA |

## Zagon v Dockerju

Storitev in njena baza sta v korenskem [`compose.yaml`](../../compose.yaml):

```bash
docker compose up -d --build food-catalog
```

Sliko lahko zgradiš tudi posebej, iz korena repozitorija:

```bash
docker build -f services/food-catalog/Dockerfile -t calorie-food-catalog .
```

Ob zagonu vsebnik po vrsti:
1. počaka na bazo in izvede migracije (`prisma/migrations`),
2. naloži začetne podatke (12 kategorij, 150 živil), samo enkrat za vsako različico seeda,
3. zažene strežnik na vratih 3000.

USDA ključ (`USDA_API_KEY` v korenskem `.env`) potrebujeta samo iskanje in uvoz iz USDA. Brez njega vrneta `503`, vse ostalo deluje.

## Lokalni razvoj

```bash
cp .env.example .env        # vpiši DATABASE_URL, RABBITMQ_USER in RABBITMQ_PASSWORD, po želji USDA_API_KEY
npm install                 # v korenu repozitorija (skupni npm workspace)
npm run db:migrate          # Prisma: ustvari in uveljavi migracije
npm run db:seed             # začetni podatki
npm run dev                 # strežnik z osveževanjem ob spremembah
```

| Skripta | Kaj naredi |
|---|---|
| `npm test` | Vsi testi. Integracijski tečejo samo, če je nastavljen `DATABASE_URL_TEST` (ločena baza, ki jo testi praznijo). |
| `npm run build` | Skupna knjižnica za beleženje, Prisma klient in prevod TypeScripta v `dist/` |
| `npm run db:deploy` | Uveljavi migracije brez Prisma CLI (enako kot v Dockerju) |
| `npm run seed:build` | Enkratna gradnja `prisma/seed-data/foods.json` iz USDA (potrebuje `USDA_API_KEY`) |

## Zgradba

```
src/
  app.ts, main.ts          Fastify aplikacija in zagon
  categories/, foods/      routes (controller) → service (logika) → repository (Prisma) + schemas (DTO)
  foods/sampling.ts        izbor živil za rundo glede na težavnost
  usda/                    adapter za USDA FoodData Central
  migrate/, seed/          migracije in začetni podatki ob zagonu
prisma/                    shema, migracije, seed podatki
scripts/build-seed.ts      gradnja seed podatkov iz USDA
```
