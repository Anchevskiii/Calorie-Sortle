# Pogodbe API med storitvami

Poti izhajajo iz [ciljne zasnove storitev](03-storitve.md). V prvi fazi prek Gatewaya odpremo javno registracijo, javni profil in potrjene javne poglede. Osebne in administratorske operacije preverjamo neposredno v lokalnem omrežju Compose. Za nalogo 2 štejemo različne implementirane operacije po metodi in storitvi.

Za razporeditev kode, validacijo in OpenAPI uporabi [vodič za NestJS](06-nestjs-api.md).

| Metoda | Account | Leaderboard |
|---|---|---|
| GET | `/users/{id}` za javni profil in interni `/users` za Admin | `/leaderboard` in `/leaderboard/daily/{date}` po potrditvi pravil |
| POST | `/auth/register` za registracijo. Prijava z izdajo žetona sledi v nalogi 3. | Interni `/results` za zaključeno igro |
| PUT | Interna `/users/{id}/profile` za zamenjavo profila in `/users/{id}/status` za nastavitev blokade | Predlog za Admin je interni `/results/{id}` za popravek rezultata |
| DELETE | Interni `/users/{id}` za izbris računa | Interni `/results/{id}` za odstranitev spornega rezultata |

Manjkajoče operacije in odjemalci, ki bi jih uporabljali, so navedeni v [matriki za nalogo 2](#matrika-operacij-za-nalogo-2).

Account uveljavi neobčutljivo na velikost črk enoličnost uporabniškega imena in e-pošte, shrani geslo kot scrypt zgoščeno vrednost ter za javni profil vrne samo ID in uporabniško ime. Registracija vedno ustvari igralca; neobvezna koda vabila se porabi samo ob uspešni registraciji in jo je mogoče uporabiti enkrat. Interni `POST /invitations` vrne kodo samo ob ustvarjanju, v bazi se hrani le njen SHA-256 povzetek, `DELETE /invitations/{id}` pa prekliče samo še neporabljeno vabilo. Vabila nimajo roka veljavnosti. Uporabniško ime vsebuje 3–30 znakov, geslo pa 8–128 znakov. `GET /users` vrača `items` in `total` ter podpira `limit` (1–100) in `offset`. `PUT /users/{id}/profile` zamenja uporabniško ime in e-pošto. Interni `PUT /users/{id}/status` spremeni blokado; vloga se spremeni samo po dogovorjeni administratorski operaciji.

## Game Engine → Leaderboard

Primer telesa internega `POST /results` za eno zaključeno igro:

```json
{
  "gameId": "00000000-0000-4000-8000-000000000101",
  "userId": "00000000-0000-4000-8000-000000000001",
  "username": "ana",
  "mode": "classic",
  "score": 10,
  "playedAt": "2026-11-29T12:00:00Z",
  "rounds": [
    { "criterion": "protein", "correct": true, "shownFoodIds": [12, 18, 24, 30, 36], "misplacedFoodIds": [] }
  ]
}
```

Game Engine določi točke in v dnevnem načinu doda datum izziva `challengeDate` v obliki `YYYY-MM-DD` (dan, ko je igralec izziv začel, po Europe/Ljubljana). Runda ima 5 živil. Pošlje samo odgovorjene runde: runda, ki je bila odprta ob izteku časa, se ne šteje. `username` je ime igralca ob začetku igre. Game Engine pošilja asinhrono in ob napaki omrežja ali odgovoru 5xx poskusi znova (vsakih ~30 s); ob odgovoru 4xx (npr. 409) ne poskuša več ([ADR 07](adr/07-game-engine-asinhrono-porocanje.md)). `playedAt` vsebuje datum, čas in časovni odmik. Leaderboard shrani posnetek uporabniškega imena, rezultat in oddane runde v eni transakciji. Prvi zapis vrne `201` in telo `{ "id": "<UUID>" }`. Enaka ponovitev, tudi ob sočasni oddaji, vrne `200` z istim ID-jem. Drugačna vsebina za isti `gameId` vrne `409`. Pri primerjanju časa šteje isti trenutek, vrstni red rund in identifikatorjev živil v seznamih pa je del vsebine. Neveljaven način, manjkajoč ali odvečen datum izziva, napačno razvrščeno živilo zunaj prikazanih ali neskladje med `correct` in seznamom napačno razvrščenih živil vrne `400`. Časovna igra brez oddane runde lahko pošlje prazen seznam `rounds`.

Admin za odstranitev rezultata kliče interni `DELETE /results/{id}` z ID-jem rezultata iz odziva Leaderboarda. Uspešen izbris rezultata in njegovih rund vrne `204`, neveljaven UUID `400`, manjkajoč rezultat pa `404`. Pri izračunu statistike uporabimo shranjene rezultate in runde, da se izbris odrazi v agregatih.

Za dnevni izziv uporabimo datum izziva, ki ga pošlje Game Engine. Pravilo za dodelitev datuma, meje obdobij, enota razvrščanja in izenačenja so [odprte odločitve](08-odprta-vprasanja.md). Primer rezultata zgoraj prikazuje obliko prenosa. Točke izračuna Game Engine po dogovorjenih pravilih.

## Meja Gatewaya

Gateway posreduje metodo, poizvedbo, telo in status odgovora na podlagi izrecnega seznama dovoljenih kombinacij metod in poti. Neznana ali interna pot (npr. `DELETE /api/users/{id}`, `GET /api/foods/sample`) vrne `404`, nedosegljiva storitev `502` in prekoračen čas čakanja `504`.

Glave `X-User-Id`, `X-User-Name` in `X-User-Role` iz brskalnika se vedno zavržejo. Gateway preveri Supabase JWT (`Authorization: Bearer <token>`) prek JWKS (`SUPABASE_URL`) ali `SUPABASE_JWT_SECRET`, ob prvem klicu sinhronizira uporabnika v `Account` (`PUT /users/{id}/sync`, preveri `isBanned`) in storitvam posreduje zaupanja vredne glave. Neprijavljenim igralcem na `/api/games/**` dodeli gostujoče glave (`X-User-Role: guest`, ID iz `X-Guest-Id` ali nov `guest-<uuid>`). Zaščitene poti `/api/admin/**` zahtevajo vlogo `admin`.

### Javne poti za Food Catalog in Game Engine

| Pot na Gatewayu | Storitev | Opomba |
|---|---|---|
| `GET /api/criteria` | Food Catalog `GET /criteria` | edina javna pot Food Cataloga, baza živil ni javna |
| `POST /api/games` | Game Engine `POST /games` | igralec |
| `GET /api/games/daily` | Game Engine `GET /games/daily` | igralec |
| `GET`, `DELETE /api/games/{id}` | Game Engine `GET`, `DELETE /games/{id}` | igralec, samo lastna igra |
| `GET /api/games/{id}/rounds/current` | Game Engine | igralec |
| `POST /api/games/{id}/rounds/{n}/answer` | Game Engine | igralec |

Niso javne: vse ostale poti Food Cataloga (tudi `/foods/sample`, ki vrača vrednosti), `/settings` in `PUT`/`DELETE /games/daily/{date}` Game Engina.

Za igralčeve poti Gateway Game Engineu nastavi glavi **`X-User-Id`** in **`X-User-Name`** (URL-kodirano, ker glava ne sme vsebovati npr. "č"). Brez njiju Game Engine vrne `401`. V nalogi 3 ju nadomesti JWT.

## Game Engine → Food Catalog

Interna klica, ne gresta prek Gatewaya.

**Živila za rundo:** `GET /foods/sample?criterion=sugar&difficulty=medium&count=5&excludeIds=3,7,12`

| Parameter | Pomen |
|---|---|
| `criterion` | `calories`, `protein`, `fat`, `sugar` ali `fiber` |
| `difficulty` | `easy`, `medium` ali `hard` |
| `count` | število živil, 2–10 (privzeto 5) |
| `excludeIds` | živila, ki so se v igri že pojavila |

```json
{
  "criterion": "sugar",
  "requestedDifficulty": "medium",
  "difficulty": "medium",
  "exactMatch": true,
  "minGap": 0.385,
  "foods": [
    { "id": 60, "nameSl": "Mleto goveje meso", "emoji": "🥩", "imageUrl": null, "categoryKey": "meat-fish", "value": 0 },
    { "id": 3, "nameSl": "Pomaranča", "emoji": "🍊", "imageUrl": null, "categoryKey": "fruit", "value": 9.4 }
  ]
}
```

- Živila so v naključnem vrstnem redu in imajo različne vrednosti kriterija.
- `exactMatch: false` pomeni, da zahtevane težavnosti ni bilo mogoče doseči in `difficulty` je najbližja.
- `422`: ni dovolj aktivnih živil z različnimi vrednostmi. Game Engine takrat poskusi brez `excludeIds`.
- Vrednosti so na 100 g, zaokrožene na eno decimalko.

**Vrednosti izbranih živil** (ročni dnevni izziv): `GET /foods?ids=1,2,3&pageSize=100` vrne `{ items, page, pageSize, total }`, vsako živilo z vsemi petimi vrednostmi, kategorijo in `isActive`.

## Admin → Food Catalog in Game Engine

Interni klici Admin storitve (Jan Ančevski). Admin vsak poseg zapiše v svoj revizijski dnevnik.

| Storitev | Klic | Namen |
|---|---|---|
| Food Catalog | `/foods` za pregled kataloga<br>`/foods/sample` za izbor živil v rundi<br>(še `/foods/{id}`, `/categories`, `/criteria`, `/usda/search`) | `/foods/import` za uvoz izbranega zadetka iz USDA<br>`/foods` za ročni vnos živila, ki ga v USDA ni<br>(še `/categories`) | `/foods/{id}` za popravek živila, tudi skrivanje z `isActive`<br>`/categories/{id}` za popravek kategorije | `/foods/{id}` za izbris živila<br>`/categories/{id}` za izbris prazne kategorije |
| Food Catalog | `GET /foods/{id}`, `GET /categories` | podrobnosti, kategorije |
| Food Catalog | `GET /usda/search?q=mango` | iskanje po USDA (po angleško); zadetki z vrednostmi, `importable` in `catalogFood`, če je živilo že v katalogu |
| Food Catalog | `POST /foods/import` `{ fdcId, nameSl, categoryKey, emoji? }` | uvoz izbranega zadetka, živilo je takoj aktivno |
| Food Catalog | `POST /foods` | ročni vnos živila, ki ga v USDA ni |
| Food Catalog | `PUT /foods/{id}` | popravek; `isActive: false` živilo skrije iz iger |
| Food Catalog | `DELETE /foods/{id}` | trajni izbris |
| Food Catalog | `POST`, `PUT`, `DELETE /categories…` | kategorije; neprazne kategorije ni mogoče izbrisati (`409`) |
| Game Engine | `/games/{gameId}` za stanje igre<br>`/games/{gameId}/rounds/current` za trenutno rundo<br>(še `/games/daily`, `/settings`) | `/games` za začetek igre<br>`/games/{gameId}/rounds/{n}/answer` za oddajo vrstnega reda | `/games/daily/{date}` za ročni dnevni izziv<br>`/settings` za nastavitve igre | `/games/{gameId}` za opustitev igre ("Končaj igro")<br>`/games/daily/{date}` za umik izziva, ki ga še nihče ni začel |
| Game Engine | `PUT /games/daily/{date}` `{ rounds: [{ criterion, foodIds }] × 3 }` | ročni dnevni izziv |
| Game Engine | `DELETE /games/daily/{date}` | odstrani izziv, dokler ga nihče ni začel |

Dvojniki živil niso dovoljeni: isti USDA ID ali isto slovensko ime vrne `409` z imenom in ID-jem obstoječega živila.

**Za uskladitev (Jan):** v [opisu storitev](03-storitve.md#admin-service) sta še `POST /admin/foods/import` ("sproži uvoz") in `PATCH /admin/foods/{id}`. Food Catalog ima namesto tega iskanje in uvoz po zadetkih ter `PUT /foods/{id}`.

## Matrika operacij za nalogo 2

Za vsako domensko storitev sta navedeni po dve operaciji na zahtevano metodo. Poti so relativne glede na posamezno storitev. Oznaka **predlog** pomeni, da morajo lastniki potrditi pot in pripadajoči tok pred migracijami. Food Catalog in Game Engine sta implementirana, zato njuni vrstici naštevata dejanske poti. Zaščitene operacije so v tej fazi namenjene preizkusu v lokalnem omrežju Compose.

| Storitev | GET | POST | PUT | DELETE |
|---|---|---|---|---|
| Account | `/users/{id}` za javni profil<br>`/users` za seznam računov | `/auth/register` za registracijo<br>`/invitations` za pripravo enkratnega vabila | `/users/{id}/profile` za zamenjavo profila<br>`/users/{id}/status` za nastavitev blokade | `/users/{id}` za izbris računa<br>`/invitations/{id}` za preklic neporabljenega vabila |
| Leaderboard & Stats | `/leaderboard` za lestvico izbranega načina<br>`/leaderboard/daily/{date}` za dnevno lestvico | `/results` za sprejem končane igre<br>**Predlog** `/results/{id}/reports` za prijavo spornega rezultata | **Predlog** `/results/{id}` za popravek rezultata<br>**Predlog** `/results/{id}/visibility` za nastavitev vidnosti na javnih lestvicah | `/results/{id}` za odstranitev rezultata<br>**Predlog** `/results/{id}/reports/{reportId}` za umik napačne prijave |
| Food Catalog | `/foods` za pregled kataloga<br>`/foods/sample` za izbor živil v rundi | `/foods/import` za uvoz iz USDA<br>**Predlog** `/foods` za ročni vnos živila, ki ga v viru ni | `/foods/{id}` za popravek podatkov živila<br>**Predlog** `/foods/{id}/availability` za nastavitev razpoložljivosti v igri | `/foods/{id}` za izbris živila<br>**Predlog** `/foods/{id}/image` za odstranitev povezave do slike |
| Game Engine | `/games/{gameId}` za stanje igre<br>`/games/{gameId}/rounds/current` za trenutno rundo | `/games` za začetek igre<br>`/games/{gameId}/rounds/{n}/answer` za oddajo vrstnega reda | `/games/daily/{date}` za nastavitev dnevnega izziva<br>**Predlog** `/games/{gameId}/rounds/{n}/draft-order` za shranjevanje vrstnega reda pred oddajo | **Predlog** `/games/{gameId}` za odstranitev opuščene igre brez rezultata<br>**Predlog** `/games/daily/{date}` za umik izziva, ki ga še nihče ni začel |
| Admin | `/admin/dashboard` za pregled sistema<br>`/admin/audit-log` za pregled revizijskega dnevnika | `/admin/foods/import` za zagon uvoza<br>**Predlog** `/admin/results/{id}/reports` za evidentiranje spornega rezultata | `/admin/daily-challenge/{date}` za nastavitev dnevnega izziva<br>**Predlog** `/admin/results/{id}` za popravek rezultata | `/admin/results/{id}` za odstranitev rezultata<br>**Predlog** `/admin/daily-challenge/{date}` za umik še nezačetega izziva |

### Dogovori med lastniki

- **Account, Admin in Frontend.** Poti za pripravo in preklic vabil so potrjene. Registracija je odprta, koda je neobvezna, enkratna in brez roka veljavnosti; porabi se samo ob uspešni registraciji. Vabila ustvarja in prekliče Admin prek internega Account API-ja.
- **Leaderboard, Admin in Frontend.** Admin bi klical interne operacije za prijavo, umik prijave, popravek in vidnost rezultata. Lastniki določijo, ali se skriti rezultat upošteva v osebni in globalni statistiki ter kaj se po skrivanju prikaže na javnih pogledih v Frontendu.
- **Food Catalog, Admin in Game Engine.** Implementirano: iskanje po USDA in uvoz izbranega zadetka, ročni vnos z vsemi petimi vrednostmi na 100 g, skrivanje živila z `isActive` v `PUT /foods/{id}` (namesto ločene razpoložljivosti in `PATCH`). Že ustvarjene runde hranijo posnetek živil, zato jih sprememba v katalogu ne prizadene ([ADR 05](adr/05-game-engine-posnetek-zivil-in-nastavitev.md)).
- **Game Engine, Frontend in Admin.** Implementirano: "Končaj igro" je `DELETE /games/{gameId}`; igra se opusti in se ne šteje, tudi pri dnevnem izzivu. Dnevni izziv je mogoče umakniti ali nastaviti samo, dokler ga nihče ni začel. Osnutka vrstnega reda ni; drugi PUT je `/settings`. Pravila so v [logiki igre](02-logika-igre.md).
- **Admin in Frontend.** Potrdita predlagane administratorske zaslone za prijavo in popravek rezultata ter umik izziva. Admin kliče lastniško storitev in zabeleži izveden poseg v revizijski dnevnik.
