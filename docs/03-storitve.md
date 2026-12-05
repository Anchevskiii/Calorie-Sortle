# Opis storitev in klicev (API)

Poti v tabelah so poti **znotraj posamezne storitve**. Frontend jih kliče prek API Gatewaya s predpono `/api`, npr. `GET /api/foods/123` → Food Catalog `GET /foods/123`.

Oznake v stolpcu *Dostop*: **javno** (brez prijave), **igralec** (prijavljen uporabnik), **admin** (vloga administratorja), **interno** (samo klici med storitvami, ne prek Gatewaya).

Vsaka storitev ima poleg naštetih poti še `GET /health` (stanje storitve in baze, za healthcheck v Dockerju), `GET /openapi.json` in Swagger UI na `/docs`.

## API Gateway

**Razvija:** Miha Govedič

**Naloga:** edina vstopna točka za Frontend.

- Usmerja zahteve na prave storitve glede na izrecno dovoljene poti (odstrani predpono `/api`).
- Preveri Supabase JWT žeton (podpis in veljavnost prek JWKS ali `SUPABASE_JWT_SECRET`), sinhronizira uporabnika z `Account` (`PUT /users/{id}/sync`) in storitvam posreduje glavi `X-User-Id`, `X-User-Name` in `X-User-Role`.
- Neprijavljenim igralcem na `/api/games/**` omogoči igro gosta prek glave `X-Guest-Id` (`X-User-Role: guest`).
- Zavrne zahteve brez ustrezne vloge (npr. `/api/admin/**` samo za admina, blokirani uporabniki dobijo `403`).
- Skrbi za CORS (`CORS_ORIGIN`).

| Pot na Gatewayu | Posreduje na |
|---|---|
| `/api/auth/**`, `/api/users/**` | Users / Account |
| `/api/foods/**`, `/api/criteria` | Food Catalog |
| `/api/games/**` | Game Engine |
| `/api/leaderboard/**`, `/api/stats/**` | Leaderboard & Stats |
| `/api/admin/**` | Admin |

---

## Users / Account Service

**Razvija:** Miha Govedič · **Baza:** Users DB

**Kaj počne:** upravljanje uporabniških profilov, vlog (igralec / admin), blokad in vabil; v brskalniku se za prijavo in izdajo žetonov JWT uporablja Supabase Auth (`POST /auth/register` služi domenski registraciji oz. sinhronizaciji računa).

**Podatki:** `users (id, username, email, password_hash, role, created_at, is_banned)`

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| POST | `/auth/register` | Registracija novega uporabnika | javno |
| POST | `/auth/login` | Prijava, vrne JWT žeton | javno |
| POST | `/auth/refresh` | Osveži potekel žeton | igralec |
| GET | `/users/me` | Podatki prijavljenega uporabnika | igralec |
| PUT | `/users/me` | Posodobitev profila (uporabniško ime, geslo) | igralec |
| DELETE | `/users/me` | Izbris računa | igralec |
| GET | `/users/{id}` | Javni profil (uporabniško ime) — npr. za prikaz na lestvici | javno |
| GET | `/users` | Seznam uporabnikov (iskanje, strani) | admin / interno |
| PUT | `/users/{id}/profile` | Zamenjava profilnih podatkov uporabnika | igralec / interno |
| PUT | `/users/{id}/sync` | Sinhronizacija zunanjega uporabnika (Supabase) v lokalno bazo | interno (Gateway) |
| PUT | `/users/{id}/status` | Blokada ali odblokada uporabnika | admin / interno |

---

## Food Catalog Service

**Razvija:** Nika Varoščić · **Baza:** Food DB · **Zunanji vir:** USDA FoodData Central (prek adapterja)

**Kaj počne:** hrani katalog jedi in pijač z vrednostmi petih kriterijev na 100 g, uvaža podatke iz USDA API-ja in Game Engineu vrača skupine živil, ki ustrezajo želeni težavnosti. Baza živil ni javna: prek Gatewaya je dostopen samo seznam kriterijev.

**Podatki:**

- `categories (id, key, name_sl, emoji)`
- `foods (id, fdc_id, name, name_sl, category_id, calories, protein, fat, sugar, fiber, emoji, image_url, source, usda_data_type, is_active, created_at, updated_at)`

Začetna živila (~150) so v datoteki seed, ki je bila enkrat ustvarjena iz USDA. Storitev ob zagonu USDA ne kliče.

**Dodajanje živil (admin):** admin poišče živilo po USDA (po angleško), izbere zadetek ter vpiše slovensko ime, kategorijo in emoji. Živila, ki ga v USDA ni, vnese ročno. Dvojniki niso dovoljeni: živilo z istim USDA ID-jem ali istim slovenskim imenom vrne `409`.

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| GET | `/criteria` | Seznam kriterijev z enotami | javno |
| GET | `/foods` | Seznam živil (iskanje `?q=`, `?category=`, `?ids=`, `?active=`, strani) | admin / interno |
| GET | `/foods/{id}` | Podrobnosti enega živila z vsemi vrednostmi | admin / interno |
| GET | `/categories` | Seznam kategorij živil | admin / interno |
| GET | `/foods/sample?count=5&criterion=protein&difficulty=hard&excludeIds=…` | Naključna živila z različnimi vrednostmi, ki ustrezajo težavnosti. Vrne tudi vrednosti in dejansko težavnost. | interno (Game Engine) |
| GET | `/usda/search?q=mango` | Iskanje po USDA (po angleško) z vrednostmi in oznako, ali je živilo že v katalogu | admin / interno |
| POST | `/foods` | Ročni vnos živila, ki ga v USDA ni | admin / interno |
| POST | `/foods/import` | Uvoz izbranega zadetka iz USDA (`{ fdcId, nameSl, categoryKey, emoji? }`), živilo je takoj aktivno | admin / interno |
| POST | `/categories` | Nova kategorija | admin / interno |
| PUT | `/foods/{id}` | Popravek živila (slovensko ime, kategorija, emoji, vrednosti, `is_active` za skrivanje) | admin / interno |
| PUT | `/categories/{id}` | Popravek kategorije | admin / interno |
| DELETE | `/foods/{id}` | Trajni izbris živila | admin / interno |
| DELETE | `/categories/{id}` | Izbris prazne kategorije (sicer `409`) | admin / interno |

**Več:** zagon, zgradba kode in algoritem izbora živil v [services/food-catalog/README.md](../services/food-catalog/README.md).

---

## Game Engine Service

**Razvija:** Nika Varoščić · **Baza:** Game DB

**Kaj počne:** vsebuje pravila igre ([logika igre](02-logika-igre.md)). Ustvari igro in runde, hrani prave vrednosti, preveri oddani vrstni red, izračuna točke, vodi življenja (klasični način), meri čas (način na čas) in pripravi dnevni izziv. V ozadju zaključi potekle igre na čas in ponovno pošlje rezultate, ki jih Leaderboard ni sprejel.

**Podatki:**

- `games (id, user_id, username, mode, criteria, status, score, lives, current_round, rounds_played, daily_date, settings, started_at, ends_at, finished_at, reported, report_attempts, report_error)`, kjer je `settings` kopija nastavitev ob začetku igre
- `rounds (id, game_id, number, criterion, difficulty, foods, correct_order, submitted_order, points, correct_positions, answered_at)`, kjer je `foods` posnetek živil z vrednostmi
- `daily_challenges (date, rounds, is_manual)`
- `settings (round_size, lives, timed_seconds, difficulty_step, points_fully_correct, points_per_correct_position, multiplier_easy, multiplier_medium, multiplier_hard)`

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| POST | `/games` | Začne novo igro `{ mode: "classic" \| "daily" \| "timed", criteria?: ["protein", …] }`, vrne `gameId` in prvo rundo | igralec |
| GET | `/games/{gameId}` | Trenutno stanje igre (točke, življenja, preostali čas) | igralec |
| GET | `/games/{gameId}/rounds/current` | Trenutna runda: živila, kriterij in težavnost, **brez vrednosti** | igralec |
| POST | `/games/{gameId}/rounds/{n}/answer` | Oddaja vrstnega reda `{ order: [foodId, …] }`, vrne pravilen vrstni red, vrednosti, točke, stanje in naslednjo rundo | igralec |
| DELETE | `/games/{gameId}` | "Končaj igro": igra se opusti in ne šteje | igralec (svojo) |
| GET | `/games/daily` | Podatki o današnjem izzivu in ali ga je igralec že odigral | igralec |
| PUT | `/games/daily/{date}` | Ročna nastavitev dnevnega izziva za izbrani dan | admin / interno |
| DELETE | `/games/daily/{date}` | Odstrani izziv za izbrani dan, dokler ga nihče ni začel (sicer `409`); ob naslednji zahtevi nastane nov | admin / interno |
| GET | `/settings` | Nastavitve igre (število živil, življenja, čas, točke) | admin / interno |
| PUT | `/settings` | Sprememba nastavitev igre | admin / interno |

**Kliče:** Food Catalog (`GET /foods/sample`, `GET /foods?ids=…`), Leaderboard & Stats (`POST /results`).

**Igralec:** v nalogi 2 glavi `X-User-Id` in `X-User-Name`, ki ju nastavi API Gateway; v nalogi 3 JWT.

**Več:** zagon, potek igre in kje v kodi so pravila v [services/game-engine/README.md](../services/game-engine/README.md).

---

## Leaderboard & Stats Service

**Razvija:** Miha Govedič · **Baza:** Stats DB

**Kaj počne:** shranjuje končne rezultate iger, vodi lestvice (po načinu igre in obdobju) in računa statistiko igralcev ter živil (npr. katera živila igralci najpogosteje napačno razvrstijo).

**Podatki:**

- `results (id, game_id, user_id, username, mode, score, rounds_played, rounds_correct, played_at)`
- `food_mistakes (food_id, criterion, times_shown, times_misplaced)`

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| POST | `/results` | Shrani rezultat končane igre (s podatki o rundah) | interno (Game Engine) |
| GET | `/leaderboard?mode=classic&period=week&limit=10` | Lestvica za način igre in obdobje (`day`, `week`, `all`) | javno |
| GET | `/leaderboard/daily/{date}` | Lestvica dnevnega izziva za izbrani dan | javno |
| GET | `/stats/users/{userId}` | Statistika igralca: št. iger, najboljši in povprečni rezultat, natančnost po kriterijih | igralec |
| GET | `/stats/users/{userId}/history` | Zgodovina iger igralca | igralec |
| GET | `/stats/foods/hardest?criterion=sugar` | Živila, ki jih igralci najpogosteje napačno razvrstijo | javno |
| GET | `/stats/global` | Splošna statistika (št. iger, najbolj priljubljen način …) | admin / interno |
| DELETE | `/results/{id}` | Odstrani rezultat (npr. goljufanje) | admin / interno |

---

## Admin Service

**Razvija:** Jan Ančevski · **Baza:** Admin DB

**Kaj počne:** zaledje za administratorski vmesnik. Administratorska opravila izvaja tako, da kliče API-je drugih storitev, in vsako akcijo zapiše v revizijski dnevnik (*audit log*). Ne bere baz drugih storitev.

**Podatki:** `audit_log (id, admin_id, action, target_service, target_id, payload, created_at)`

| Metoda | Pot | Opis | Dostop | Kliče |
|---|---|---|---|---|
| GET | `/admin/dashboard` | Povzetek: št. uporabnikov, iger, živil | admin | Users, Stats, Food Catalog |
| GET | `/admin/audit-log` | Pregled vseh administratorskih akcij | admin | — |
| POST | `/admin/foods/import` | Sproži uvoz živil iz USDA | admin | Food Catalog |
| POST | `/admin/foods` | Ročno dodajanje novega živila | admin | Food Catalog |
| PUT | `/admin/users/{id}/status` | Blokada ali odblokada uporabnika | admin | Users |
| PUT | `/admin/daily-challenge/{date}` | Nastavi dnevni izziv za izbrani dan | admin | Game Engine |
| DELETE | `/admin/results/{id}` | Odstrani sporen rezultat | admin | Leaderboard & Stats |
| DELETE | `/admin/users/{id}` | Izbris uporabniškega računa | admin | Users |

---

## Frontend (spletna aplikacija)

**Razvija:** Jan Ančevski

**Kaj počne:** uporabniški vmesnik v brskalniku (React + TypeScript + TailwindCSS). Prijava in registracija potekata prek **Supabase Auth**, vse ostale zahteve pa gredo prek **API Gatewaya** z glavo `Authorization: Bearer <token>`.

Zasloni:

- prijava / registracija,
- izbira načina igre in kriterija,
- igralna plošča s karticami živil in *drag & drop* razvrščanjem,
- prikaz rezultata runde (pravilen vrstni red, vrednosti, točke, življenja / preostali čas),
- lestvice (klasični, na čas, dnevni izziv),
- profil s statistiko igralca,
- administratorski vmesnik (uvoz in urejanje živil, uporabniki, rezultati, dnevni izziv).

## Vir podatkov: USDA FoodData Central

- API: `https://api.nal.usda.gov/fdc/v1/` (potreben brezplačen API ključ z api.data.gov).
- Uporabljeni klici: `GET /foods/search` (iskanje živil), `GET /food/{fdcId}` in `POST /foods` (podrobnosti enega ali več živil).
- Uporabljamo predvsem podatkovna tipa **SR Legacy** in **Foundation**, ker sta vrednosti hranil podana na 100 g.
- Uvoz izvaja **samo Food Catalog Service** (adapter). Igra med igranjem ne kliče USDA API-ja, temveč dela z lastno bazo, zato je hitra in deluje tudi, če zunanji API ni dosegljiv.
- Preslikava hranil (USDA nutrient ID): kalorije 1008 (nadomestno 2047, 2048), beljakovine 1003, maščobe 1004, sladkor 2000 (nadomestno 1063), vlaknine 1079.
- Pri uvozu izločimo živila, ki nimajo vseh petih vrednosti. Vrednost 0 iz USDA je prava ničla, manjkajoča vrednost pa pomeni "ni analizirano".
- Začetnih 150 živil je bilo enkrat prenesenih s skripto in so shranjena v repozitoriju, zato storitev ob zagonu ne potrebuje USDA ključa.
