# Storitve in API

- Frontend kliče samo API Gateway s predpono `/api`. Vse ostale poti so **interne**: kličejo jih samo druge storitve v omrežju Compose.
- Poti v tabelah so poti znotraj storitve. Dostop: **javno**, **gost** (neprijavljen igralec), **igralec**, **admin**, **interno**.
- Vsaka storitev ima še `GET /health`, `GET /openapi.json` in Swagger UI na `/docs`.
- Kdo koga kliče, je v [arhitekturi](01-arhitektura.md).

## Beleženje prek RabbitMQ (N4)

[Pogodba za beleženje](07-belezenje.md) določa glavo `X-Correlation-ID`, [shemo sporočila](log-entry.schema.json) in prevzem iz vrste. Gateway, Account, Leaderboard, Game Engine, Food Catalog in Admin objavljajo zapise v RabbitMQ, Logger jih prevzame na zahtevo. Frontend ne potrebuje povezave AMQP. Logger ni za Gatewayem.

## API Gateway

**Razvija:** Miha Govedič · brez baze

Gateway ob vsaki zahtevi sprejme neobvezno glavo `X-Correlation-ID`. Če manjka, se ponovi ali nima oblike UUID, ustvari UUID v4. Izbrani ID vrne v isti glavi tudi ob napaki. Frontend lahko ID prebere iz odgovora brez sprememb obstoječih klicev.

Gateway pošlje isti ID pri sinhronizaciji uporabnika z Accountom in pri posredovanju zahteve ciljni storitvi. Account ga uporabi za svoje zapise in vrne v odgovoru. Game Engine in Food Catalog ID že beležita. Game Engine ga posreduje tudi Food Catalogu in Leaderboardu. Admin posreduje ID pri nadaljnjih internih klicih. Leaderboard ga ob oddaji in izbrisu rezultata uporabi za zapise in ga vrne v odgovoru. Game Engine in Admin glavo že pošiljata.

- Posreduje samo spodnje kombinacije metode in poti, vse ostale vrnejo `404`. Nedosegljiva storitev vrne `502`, prekoračen čas `504`.
- Preveri žeton Supabase in vlogo admin ([ADR 08](adr/08-sistem-supabase-auth.md)). Ob prvem klicu vpiše uporabnika v Account (`PUT /users/{id}/sync`), blokiran uporabnik dobi `403`.
- Storitvam pošlje `X-User-Id`, `X-User-Name` (URL-kodirano) in `X-User-Role` (`player`, `admin`, `guest`). Iste glave iz brskalnika zavrže.
- Neprijavljen igralec na `/api/games/**` je gost z ID-jem `guest-…` iz glave `X-Guest-Id` in imenom "Gost".

| Pot na Gatewayu | Storitev | Dostop |
|---|---|---|
| `POST /api/auth/register` | Account `POST /auth/register` | javno |
| `GET`, `PUT`, `DELETE /api/users/me` | Account `GET /users/{id}`, `PUT /users/{id}/profile`, `DELETE /users/{id}` (ID iz žetona) | igralec |
| `GET /api/users/{id}` | Account | javno |
| `GET /api/criteria`, `/api/categories` | Food Catalog | javno |
| `GET /api/foods`, `/api/foods/{id}` | Food Catalog | javno ([odprto vprašanje](05-odprta-vprasanja.md)) |
| `POST /api/games`, `GET /api/games/daily`, `GET`/`DELETE /api/games/{id}`, `GET /api/games/{id}/rounds/current`, `POST /api/games/{id}/rounds/{n}/answer` | Game Engine | gost ali igralec, samo lastna igra |
| `GET /api/leaderboard`, `/api/leaderboard/daily/{date}`, `/api/stats/foods/hardest` | Leaderboard | javno |
| `GET /api/stats/users/{id}`, `/api/stats/users/{id}/history` | Leaderboard | igralec (samo svoje) ali admin |
| `/api/admin/…` (poti [Admina](#admin)) | Admin | admin |

## Account

**Razvija:** Miha Govedič · **Baza:** `users (id, username, email, password_hash, role, created_at, is_banned)`, `invitations (id, code_hash, created_at, consumed_at, revoked_at)`

Profili, vloge, blokade in vabila. Prijavo in žetone ureja Supabase Auth, zato Account nima poti za prijavo.

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| POST | `/auth/register` | Registracija (uporabniško ime, e-pošta, geslo, neobvezna koda vabila) | javno |
| GET | `/users/{id}` | Javni profil (ID, uporabniško ime) | javno |
| GET | `/users` | Seznam uporabnikov (`limit`, `offset`) | admin / interno |
| PUT | `/users/{id}/profile` | Zamenjava uporabniškega imena in e-pošte | igralec |
| PUT | `/users/{id}/sync` | Vpis ali posodobitev uporabnika iz Supabase | interno (Gateway) |
| PUT | `/users/{id}/status` | Blokada ali odblokada | admin / interno |
| DELETE | `/users/{id}` | Izbris računa | igralec / admin |
| POST | `/invitations` | Enkratna koda vabila (vrne jo samo ob ustvarjanju) | admin / interno |
| DELETE | `/invitations/{id}` | Preklic neporabljenega vabila | admin / interno |

## Food Catalog

**Razvija:** Nika Varoščić · **Baza:** `categories (id, key, name_sl, emoji)`, `foods (id, fdc_id, name, name_sl, category_id, calories, protein, fat, sugar, fiber, emoji, image_url, source, usda_data_type, is_active, …)`

Katalog živil z vrednostmi petih kriterijev na 100 g. Game Engineu izbere živila za rundo izbrane težavnosti. Baza naj ne bo javna, ker vrednosti razkrijejo rešitev runde.

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| GET | `/criteria` | Kriteriji z enotami | javno |
| GET | `/foods` | Seznam živil (`q`, `category`, `ids`, `active`, strani) | admin / interno |
| GET | `/foods/{id}` | Eno živilo z vsemi vrednostmi | admin / interno |
| GET | `/foods/sample` | Živila za rundo (spodaj) | interno (Game Engine) |
| GET | `/categories` | Kategorije | admin / interno |
| GET | `/usda/search?q=mango` | Iskanje po USDA (angleško) z vrednostmi, `importable` in `catalogFood`, če je živilo že v katalogu | admin / interno |
| POST | `/foods/import` | Uvoz zadetka iz USDA `{ fdcId, nameSl, categoryKey, emoji? }` | admin / interno |
| POST | `/foods` | Ročni vnos živila, ki ga v USDA ni | admin / interno |
| POST | `/categories` | Nova kategorija | admin / interno |
| PUT | `/foods/{id}` | Popravek živila, `isActive: false` ga skrije iz iger | admin / interno |
| PUT | `/categories/{id}` | Popravek kategorije | admin / interno |
| DELETE | `/foods/{id}` | Trajni izbris živila | admin / interno |
| DELETE | `/categories/{id}` | Izbris prazne kategorije (sicer `409`) | admin / interno |

**`GET /foods/sample?criterion=sugar&difficulty=medium&count=5&excludeIds=3,7`**

```json
{
  "criterion": "sugar", "requestedDifficulty": "medium", "difficulty": "medium", "exactMatch": true, "minGap": 0.385,
  "foods": [{ "id": 3, "nameSl": "Pomaranča", "emoji": "🍊", "imageUrl": null, "categoryKey": "fruit", "value": 9.4 }]
}
```

- Živila imajo različne vrednosti in so v naključnem vrstnem redu. `exactMatch: false` pomeni, da je `difficulty` najbližja dosegljiva.
- `422`: premalo živil z različnimi vrednostmi. Game Engine takrat poskusi brez `excludeIds`.

**Podatki iz USDA FoodData Central**

- Začetnih 150 živil je v seed datoteki v repozitoriju, zato storitev ob zagonu ne kliče USDA.
- USDA kličeta samo iskanje in uvoz (ključ `USDA_API_KEY`). Uporabljamo tipa SR Legacy in Foundation (vrednosti na 100 g).
- Živila brez vseh petih vrednosti izločimo. Dvojnik (isti USDA ID ali slovensko ime) vrne `409`.

## Game Engine

**Razvija:** Nika Varoščić · **Baza:** `games`, `rounds` (posnetek živil z vrednostmi), `daily_challenges`, `settings`

Pravila igre ([logika igre](02-logika-igre.md)): igre, runde, točke, življenja, igra na čas in dnevni izziv. V ozadju zaključi potekle igre na čas in ponovno pošlje neposlane rezultate.

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| POST | `/games` | Nova igra `{ mode: "classic" \| "daily" \| "timed", criteria? }`, vrne igro in prvo rundo | gost / igralec |
| GET | `/games/{gameId}` | Stanje igre (točke, življenja, preostali čas) | gost / igralec |
| GET | `/games/{gameId}/rounds/current` | Trenutna runda **brez vrednosti** | gost / igralec |
| POST | `/games/{gameId}/rounds/{n}/answer` | Oddaja `{ order: [foodId, …] }`, vrne pravilen vrstni red, vrednosti, točke in naslednjo rundo | gost / igralec |
| DELETE | `/games/{gameId}` | "Končaj igro": igra se opusti in ne šteje | gost / igralec |
| GET | `/games/daily` | Današnji izziv in ali ga je igralec že igral | gost / igralec |
| PUT | `/games/daily/{date}` | Ročni dnevni izziv `{ rounds: [{ criterion, foodIds }] × 3 }` | admin / interno |
| DELETE | `/games/daily/{date}` | Umik izziva, dokler ga nihče ni začel (sicer `409`) | admin / interno |
| GET | `/settings` | Nastavitve igre | admin / interno |
| PUT | `/settings` | Sprememba nastavitev | admin / interno |

- **Kliče:** Food Catalog (`GET /foods/sample`, `GET /foods?ids=…`), Leaderboard (`POST /results`).
- **Igralec** pride iz glav `X-User-Id` in `X-User-Name`. Brez njiju vrne `401`.

## Leaderboard & Stats

**Razvija:** Miha Govedič · **Baza:** `results (id, game_id, user_id, username, mode, score, played_at, challenge_date, submission_hash)`, `result_rounds (result_id, position, criterion, correct, shown_food_ids, misplaced_food_ids)`

Shranjuje končne rezultate iger in iz njih računa lestvice in statistiko. Gostje lahko gledajo lestvice, njihovi rezultati pa se ne uvrstijo.

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| POST | `/results` | Rezultat končane igre z rundami (spodaj) | interno (Game Engine) |
| DELETE | `/results/{id}` | Odstrani rezultat z rundami | admin / interno |
| GET | `/leaderboard?mode=classic&period=week&limit=10` | *(načrtovano)* Lestvica za način in obdobje | javno |
| GET | `/leaderboard/daily/{date}` | *(načrtovano)* Lestvica dnevnega izziva | javno |
| GET | `/stats/users/{userId}` | *(načrtovano)* Statistika igralca | igralec |
| GET | `/stats/users/{userId}/history` | *(načrtovano)* Zgodovina iger | igralec |
| GET | `/stats/foods/hardest?criterion=sugar` | *(načrtovano)* Najpogosteje napačno razvrščena živila | javno |
| GET | `/stats/global` | *(načrtovano)* Splošna statistika za Admin | admin / interno |

**`POST /results`** (pošlje Game Engine po koncu igre)

```json
{
  "gameId": "00000000-0000-4000-8000-000000000101", "userId": "00000000-0000-4000-8000-000000000001",
  "username": "ana", "mode": "daily", "score": 10, "playedAt": "2026-11-29T12:00:00Z", "challengeDate": "2026-11-29",
  "rounds": [{ "criterion": "protein", "correct": true, "shownFoodIds": [12, 18, 24, 30, 36], "misplacedFoodIds": [] }]
}
```

- `challengeDate` samo pri dnevnem izzivu. Pošljejo se samo odgovorjene runde, časovna igra brez runde pošlje prazen seznam.
- Prvi zapis vrne `201` in `{ "id" }`, enaka ponovitev `200` z istim ID-jem, drugačna vsebina za isti `gameId` `409`, neveljavni podatki `400`.
- Game Engine pošilja asinhrono in ob napaki omrežja ali `5xx` poskusi znova ([ADR 07](adr/07-game-engine-asinhrono-porocanje.md)).

## Admin

**Razvija:** Jan Ančevski · **Baza:** `audit_log (id, admin_id, action, target_service, target_id, payload, created_at)`

Zaledje administratorskega vmesnika. Opravila izvede s klici drugih storitev in vsako zapiše v revizijski dnevnik. Napako `5xx` ciljne storitve vrne kot `502`.

| Metoda | Pot | Opis | Kliče |
|---|---|---|---|
| GET | `/admin/dashboard` | Število uporabnikov, živil in iger | Account `GET /users`, Food Catalog `GET /foods`, Leaderboard `GET /stats/global` |
| GET | `/admin/audit-log` | Revizijski dnevnik | — |
| GET | `/admin/usda/search` | Iskanje živil v USDA | Food Catalog `GET /usda/search` |
| GET | `/admin/categories` | Seznam kategorij živil | Food Catalog `GET /categories` |
| POST | `/admin/foods/import` | Uvoz živila iz USDA | Food Catalog `POST /foods/import` |
| POST | `/admin/foods` | Ročni vnos živila | Food Catalog `POST /foods` |
| PUT | `/admin/users/{id}/status` | Blokada ali odblokada | Account `PUT /users/{id}/status` |
| PUT | `/admin/daily-challenge/{date}` | Ročni dnevni izziv | Game Engine `PUT /games/daily/{date}` |
| DELETE | `/admin/results/{id}` | Odstrani sporen rezultat | Leaderboard `DELETE /results/{id}` |
| DELETE | `/admin/users/{id}` | Izbris računa | Account `DELETE /users/{id}` |

## Logger

**Razvija:** Nika Varoščić · **Ogrodje:** Fastify · **Baza:** `logs (id, message_id, timestamp, level, service, correlation_id, message, method, url, status_code, duration_ms, raw, imported_at)`

Ob klicu prenese zapise vseh storitev iz vrste `caloriesort.logs.queue` v svojo bazo ([naloga 4](naloge/naloga-4.md), [pogodba](07-belezenje.md#prevzem-v-loggerju)). **Ni za Gatewayem:** dosegljiv je v omrežju Compose in na gostitelju na `localhost:3010` (`LOGGER_PORT`). Zapisi vsebujejo notranje URL-je, `DELETE` pa izbriše vse, zato poti ne izpostavimo igralcem.

| Metoda | Pot | Opis | Odgovor |
|---|---|---|---|
| POST | `/logs` | Prevzame vse zapise iz vrste. Vsakega potrdi šele po vpisu v bazo. | `{ transferred }`, `503` ob nedosegljivem RabbitMQ ali napaki baze |
| GET | `/logs/{datumOd}/{datumDo}` | Zapisi, preneseni med dnevoma, npr. `/logs/2026-12-01/2026-12-13`. Datuma sta v UTC, oba dneva sta vključena. Razvrščeni so po času dogodka (`timestamp`). | seznam zapisov, `400` za neobstoječ datum ali `datumOd` po `datumDo` |
| DELETE | `/logs` | Izbriše vse shranjene zapise. Sporočila, ki še čakajo v RabbitMQ, ostanejo v vrsti. | `{ deleted }` |

- **Dvojniki:** `message_id` je enoličen. Če RabbitMQ isto sporočilo dostavi dvakrat, ostane en zapis. Zapisi z istim `correlationId` so pričakovani in ostanejo vsi.
- **Neveljavno sporočilo** (ni JSON, ne ustreza [shemi](log-entry.schema.json) ali se `correlationId` ne ujema z lastnostjo AMQP): shranimo ga v `raw`, ostala polja so prazna. Tako se ne izgubi in ne obtiči v vrsti.
- **Napaka baze:** sporočilo vrnemo v vrsto, prenos prekinemo in vrnemo `503`. Naslednji `POST /logs` ga prevzame znova.

## Frontend

**Razvija:** Jan Ančevski

React, TypeScript in TailwindCSS. Prijava prek Supabase Auth, vse ostale zahteve prek Gatewaya z `Authorization: Bearer <token>` (gost z `X-Guest-Id`).

Zasloni: prijava in registracija, izbira načina in kriterija, igralna plošča z vlečenjem kartic, rezultat runde, lestvice, profil s statistiko, administracija (uvoz in urejanje živil, uporabniki, rezultati, dnevni izziv).
