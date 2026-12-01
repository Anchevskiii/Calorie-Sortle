# Opis storitev in klicev (API)

Poti v tabelah so poti **znotraj posamezne storitve**. Frontend jih kliče prek API Gatewaya s predpono `/api`, npr. `GET /api/foods/123` → Food Catalog `GET /foods/123`.

Oznake v stolpcu *Dostop*: **javno** (brez prijave), **igralec** (prijavljen uporabnik), **admin** (vloga administratorja), **interno** (samo klici med storitvami, ne prek Gatewaya).

## API Gateway

**Razvija:** `[Član 2]`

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

**Razvija:** `[Član 2]` · **Baza:** Users DB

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

**Razvija:** `[Član 1]` · **Baza:** Food DB · **Zunanji vir:** USDA FoodData Central (prek adapterja)

**Kaj počne:** hrani katalog jedi in pijač z vrednostmi petih kriterijev na 100 g, uvaža podatke iz USDA API-ja in Game Engineu vrača skupine živil, ki ustrezajo želeni težavnosti.

**Podatki:** `foods (id, fdc_id, name, name_sl, category, calories, fiber, water, protein, sugar, image_url, is_active)`

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| GET | `/criteria` | Seznam kriterijev z enotami | javno |
| GET | `/foods` | Seznam živil (iskanje `?q=`, `?category=`, strani) | javno |
| GET | `/foods/{id}` | Podrobnosti enega živila z vsemi vrednostmi | javno |
| GET | `/categories` | Seznam kategorij (sadje, pijače, sladice …) | javno |
| GET | `/foods/sample?count=N&criterion=protein&difficulty=hard` | Vrne `count` (število živil v rundi) naključnih živil z različnimi vrednostmi, ki ustrezajo težavnosti | interno (Game Engine) |
| POST | `/foods/import` | Uvoz živil iz USDA (`{ query, dataType, limit }` ali seznam `fdcId`) | admin / interno |
| PUT | `/foods/{id}` | Ročni popravek (npr. slovensko ime, slika) | admin / interno |
| PATCH | `/foods/{id}` | Skrij / prikaži živilo (`is_active`) | admin / interno |
| DELETE | `/foods/{id}` | Izbris živila | admin / interno |

---

## Game Engine Service

**Razvija:** `[Član 1]` · **Baza:** Game DB

**Kaj počne:** vsebuje pravila igre. Ustvari igro in runde, hrani prave vrednosti, preveri oddani vrstni red, izračuna točke, vodi življenja (klasični način), meri čas (način na čas) in pripravi dnevni izziv.

**Podatki:**

- `games (id, user_id, mode, criterion, score, lives, started_at, ends_at, status)`
- `rounds (id, game_id, number, criterion, difficulty, food_ids, correct_order, submitted_order, points)`
- `daily_challenges (date, rounds_definition)`

| Metoda | Pot | Opis | Dostop |
|---|---|---|---|
| POST | `/games` | Začne novo igro `{ mode: "classic" \| "daily" \| "timed", criterion? }`, vrne `gameId` in prvo rundo | igralec |
| GET | `/games/{gameId}` | Trenutno stanje igre (točke, življenja, preostali čas) | igralec |
| GET | `/games/{gameId}/rounds/current` | Trenutna runda: živila in kriterij, **brez vrednosti** | igralec |
| POST | `/games/{gameId}/rounds/{n}/answer` | Oddaja vrstnega reda `{ order: [foodId, …] }`, vrne pravilen vrstni red, vrednosti, točke in stanje | igralec |
| DELETE | `/games/{gameId}` | Prekinitev oz. odstranitev nedokončane igre | igralec |
| GET | `/games/daily` | Podatki o današnjem izzivu in ali ga je igralec že odigral | igralec |
| PUT | `/games/daily/{date}` | Ročna nastavitev dnevnega izziva za izbrani dan | admin / interno |

**Kliče:** Food Catalog (`GET /foods/sample`), Leaderboard & Stats (`POST /results`).

---

## Leaderboard & Stats Service

**Razvija:** `[Član 2]` · **Baza:** Stats DB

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

**Razvija:** `[Član 3]` · **Baza:** Admin DB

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

**Razvija:** `[Član 3]`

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
- Pri uvozu izločimo živila, ki nimajo vseh petih vrednosti.
