# Game Engine

**Razvija:** Nika Varoščić · **Ogrodje:** NestJS (TypeScript) · **Baza:** PostgreSQL (Prisma)

Pravila igre: ustvarjanje iger in rund, preverjanje oddanega vrstnega reda, točkovanje, življenja (klasični način), čas na strežniku (igra na čas) in dnevni izziv. Živila za runde dobi od **Food Cataloga**, končne rezultate pošlje **Leaderboardu**. Pravila so v [logiki igre](../../docs/02-logika-igre.md), opis storitve v [opisu storitev](../../docs/03-storitve.md#game-engine).

Dokumentacija API: `GET /docs` (Swagger UI) in `GET /openapi.json`.

## Potek igre

```
POST /games ──► zgradi 1. rundo (Food Catalog) ──► shrani igro + rundo ──► igralec dobi rundo BREZ vrednosti
                                                                              │
POST /games/:id/rounds/:n/answer ◄────────────────────────────────────────────┘
  ├─ preveri: igra aktivna, prava runda, še neodgovorjena, čas (+2 s), ista živila
  ├─ točke, življenja, konec igre?  (vse v eni transakciji)
  ├─ ni konec ──► zgradi naslednjo rundo in jo vrne v istem odgovoru
  └─ konec ────► status "finished" ──► rezultat v ozadju na Leaderboard
DELETE /games/:id ──► status "abandoned" (ne šteje)
```

Pravila igre (načini, težavnost, točkovanje, življenja) so opisana v [logiki igre](../../docs/02-logika-igre.md). Tukaj je samo, kje so v kodi.

## Kje so pravila v kodi

| Pravilo | Kje |
|---|---|
| Točkovanje (10 / 2 na pravo mesto, × težavnost) | [`src/rules/scoring.ts`](src/rules/scoring.ts) `scoreRound` |
| Pravilen vrstni red in preverjanje oddaje | [`src/rules/order.ts`](src/rules/order.ts) `correctOrder`, `isValidOrder` |
| Težavnost skozi igro (vsake 3 runde), dnevni izziv lahka → srednja → težka | [`src/rules/difficulty.ts`](src/rules/difficulty.ts) `difficultyForRound`, `dailyDifficulty` |
| Življenja, konec igre, 60 s in 2 s tolerance | [`src/rules/game-state.ts`](src/rules/game-state.ts) |
| Privzete nastavitve (5 živil, 3 življenja, 60 s …) | [`src/rules/settings.ts`](src/rules/settings.ts) |
| Izbira kriterija, menjava kriterija, ko težavnost ni mogoča, brez ponavljanja živil | [`src/games/round-factory.ts`](src/games/round-factory.ts) |
| Potek igre: začetek, oddaja, konec, ena aktivna igra | [`src/games/games.service.ts`](src/games/games.service.ts) |
| Dnevni izziv: nastanek, en poskus na dan, ročna nastavitev | [`src/daily/daily.service.ts`](src/daily/daily.service.ts) |
| Pošiljanje rezultatov in ponovni poskusi | [`src/games/results-reporter.ts`](src/games/results-reporter.ts), [`src/games/game-maintenance.ts`](src/games/game-maintenance.ts) |

Mapa `src/rules` nima baze ne HTTP, zato so pravila preizkušena z enostavnimi unit testi.

## Odločitve v kodi

| Odločitev | Zakaj |
|---|---|
| Runda hrani posnetek živil z vrednostmi | Sprememba v katalogu ne spremeni že prikazane runde |
| Igra ob začetku shrani kopijo nastavitev | Admin s spremembo ne vpliva na igre, ki že tečejo |
| "Končaj igro" igro označi kot opuščeno, ne izbriše | Dnevnega izziva sicer ne bi mogli omejiti na en poskus |
| Oddaja runde v transakciji s pogojem "še neodgovorjena" | Dvojna oddaja se ne more šteti dvakrat |
| Rezultat Leaderboardu asinhrono, s ponovnimi poskusi | Igralec ne čaka, igra deluje tudi, ko Leaderboard ni dosegljiv |
| Vgrajeni `fetch` in `setInterval` | Brez Axiosa in `@nestjs/schedule`, manj odvisnosti in manjša slika |
| Ura (`Clock`) in klienta kot zamenljivi Nest providerji | Testi premikajo čas in uporabljajo lažni Food Catalog in Leaderboard |

## Povezave z drugimi storitvami

| Kliče | Kaj | Kdaj |
|---|---|---|
| Food Catalog `GET /foods/sample` | 5 živil z vrednostmi za rundo izbrane težavnosti | ob vsaki novi rundi in ob nastanku dnevnega izziva |
| Food Catalog `GET /foods?ids=…` | vrednosti živil | ko admin ročno nastavi dnevni izziv |
| Leaderboard `POST /results` | končni rezultat (oblika v [opisu storitev](../../docs/03-storitve.md#leaderboard--stats)) | ob koncu igre, asinhrono |

Če Leaderboard ni dosegljiv, se igra vseeno konča. Rezultat ostane označen kot neposlan in ga opravilo v ozadju (vsakih 30 s) pošlje pozneje. Isto opravilo zaključi tudi igre na čas, katerih čas je potekel, ko brskalnik ni ničesar poslal.

**Igralec:** Game Engine bere glavi `X-User-Id` in `X-User-Name` (URL-kodirano), ki ju nastavi API Gateway po preverjanju žetona Supabase. Neprijavljen igralec je gost z ID-jem `guest-…`. Igralca bere samo `src/common/current-user.ts`, zato je preverjanje žetona v storitvi ([odprta vprašanja](../../docs/05-odprta-vprasanja.md)) sprememba na enem mestu.

### Beleženje
Vsako zahtevo zabeleži v RabbitMQ s [skupno knjižnico](../../packages/logging/README.md), od tam jo prevzame [Logger](../logger/README.md). Vse je v `src/common/logging.ts`.

- **Correlation ID:** če zahteva pride z veljavnim `X-Correlation-ID` (pošlje ga Gateway), ga obdrži, sicer ustvari nov UUID, in ga vrne v glavi odgovora.
- **Posredovanje:** klica Food Cataloga in Leaderboarda pošljeta isti ID (`correlationHeader()`), zato imajo zapisi vseh treh storitev za eno zahtevo isti ID.
- **Opravilo v ozadju** ni del nobene zahteve, zato vsak zagon dobi svoj ID.
- **Zapis:** po vsaki zahtevi metoda, URL brez parametrov, status in trajanje (raven določi knjižnica). Brez `/health`, ki ga Docker kliče vsakih 10 s.

## Zagon v Dockerju

Storitev in njena baza sta v korenskem [`compose.yaml`](../../compose.yaml):

```bash
docker compose up -d --build game-engine
```

Sliko lahko zgradiš tudi posebej, iz korena repozitorija:

```bash
docker build -f services/game-engine/Dockerfile -t calorie-game-engine .
```

Ob zagonu vsebnik izvede migracije, ustvari privzete nastavitve igre (če jih še ni) in zažene strežnik na vratih 3000. Potrebuje delujoč Food Catalog. Dokler Leaderboarda ni, rezultati čakajo in se pošljejo pozneje.

## Lokalni razvoj

```bash
cp .env.example .env        # DATABASE_URL, FOOD_CATALOG_URL (Food Catalog mora teči), RABBITMQ_USER in RABBITMQ_PASSWORD
npm install                 # v korenu repozitorija (skupni npm workspace)
npm run db:migrate          # Prisma: ustvari in uveljavi migracije
npm run dev                 # strežnik z osveževanjem ob spremembah
```

| Skripta | Kaj naredi |
|---|---|
| `npm test` | Vsi testi. Integracijski tečejo samo, če je nastavljen `DATABASE_URL_TEST`. Uporabljajo lažni Food Catalog, Leaderboard in uro. |
| `npm run build` | Skupna knjižnica za beleženje, Prisma klient in prevod v `dist/` |
| `npm run db:deploy` | Uveljavi migracije brez Prisma CLI (enako kot v Dockerju) |

## Zgradba

```
src/
  games/      controller → service (potek igre) → repository (Prisma) + dto; round-factory (nove runde),
              results-reporter (pošiljanje Leaderboardu), game-maintenance (opravilo v ozadju)
  daily/      dnevni izziv (controller, service, repository, dto)
  settings/   nastavitve igre, ki jih spreminja admin
  rules/      čista pravila igre: točkovanje, težavnost, življenja, čas (brez baze in HTTP)
  clients/    klienta za Food Catalog in Leaderboard
  common/     igralec iz glav, ura, datumi, beleženje (logging.ts)
  migrate/, seed/   migracije in privzete nastavitve ob zagonu
prisma/       shema in migracije
```
