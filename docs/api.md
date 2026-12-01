# Pogodbe za Account, Leaderboard in Gateway

Poti izhajajo iz [ciljne zasnove storitev](storitve.md). V prvi fazi prek Gatewaya odpremo javno registracijo, javni profil in potrjene javne poglede. Osebne in administratorske operacije preverjamo neposredno v lokalnem omrežju Compose. Za nalogo 2 štejemo različne implementirane operacije po metodi in storitvi.

Za razporeditev kode, validacijo in OpenAPI uporabi [vodič za NestJS](nestjs-api.md).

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
    { "criterion": "protein", "correct": true, "shownFoodIds": [12, 18, 24, 30], "misplacedFoodIds": [] }
  ]
}
```

Game Engine določi točke in v dnevnem načinu doda datum izziva `challengeDate` v obliki `YYYY-MM-DD`. `playedAt` vsebuje datum, čas in časovni odmik. Leaderboard shrani posnetek uporabniškega imena, rezultat in oddane runde v eni transakciji. Prvi zapis vrne `201` in telo `{ "id": "<UUID>" }`. Enaka ponovitev, tudi ob sočasni oddaji, vrne `200` z istim ID-jem. Drugačna vsebina za isti `gameId` vrne `409`. Pri primerjanju časa šteje isti trenutek, vrstni red rund in identifikatorjev živil v seznamih pa je del vsebine. Neveljaven način, manjkajoč ali odvečen datum izziva, napačno razvrščeno živilo zunaj prikazanih ali neskladje med `correct` in seznamom napačno razvrščenih živil vrne `400`. Časovna igra brez oddane runde lahko pošlje prazen seznam `rounds`.

Admin za odstranitev rezultata kliče interni `DELETE /results/{id}` z ID-jem rezultata iz odziva Leaderboarda. Uspešen izbris rezultata in njegovih rund vrne `204`, neveljaven UUID `400`, manjkajoč rezultat pa `404`. Pri izračunu statistike uporabimo shranjene rezultate in runde, da se izbris odrazi v agregatih.

Za dnevni izziv uporabimo datum izziva, ki ga pošlje Game Engine. Pravilo za dodelitev datuma, meje obdobij, enota razvrščanja in izenačenja so [odprte odločitve](odprta-vprasanja.md). Primer rezultata zgoraj prikazuje obliko prenosa. Točke izračuna Game Engine po dogovorjenih pravilih.

## Meja Gatewaya

Gateway posreduje metodo, poizvedbo, telo in status odgovora na podlagi izrecnega seznama dovoljenih kombinacij metod in poti. Neznana ali interna pot (npr. `DELETE /api/users/{id}`, `GET /api/foods/sample`) vrne `404`, nedosegljiva storitev `502` in prekoračen čas čakanja `504`.

Glave `X-User-Id`, `X-User-Name` in `X-User-Role` iz brskalnika se vedno zavržejo. Gateway preveri Supabase JWT (`Authorization: Bearer <token>`) prek JWKS (`SUPABASE_URL`) ali `SUPABASE_JWT_SECRET`, ob prvem klicu sinhronizira uporabnika v `Account` (`PUT /users/{id}/sync`, preveri `isBanned`) in storitvam posreduje zaupanja vredne glave. Neprijavljenim igralcem na `/api/games/**` dodeli gostujoče glave (`X-User-Role: guest`, ID iz `X-Guest-Id` ali nov `guest-<uuid>`). Zaščitene poti `/api/admin/**` zahtevajo vlogo `admin`.

## Matrika operacij za nalogo 2

Za vsako domensko storitev sta navedeni po dve operaciji na zahtevano metodo. Poti so relativne glede na posamezno storitev. Oznaka **predlog** pomeni, da morajo lastniki potrditi pot in pripadajoči tok pred migracijami. Zaščitene operacije so v tej fazi namenjene preizkusu v lokalnem omrežju Compose.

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
- **Food Catalog, Admin in Game Engine.** Admin bi klical ročni vnos, nastavitev razpoložljivosti in odstranitev slike. Ročni vnos mora vsebovati vseh pet hranilnih vrednosti na 100 g. Lastniki potrdijo razmerje med novo nastavitvijo razpoložljivosti in obstoječim predlogom `PATCH /foods/{id}` ter obravnavo živil v že ustvarjenih rundah.
- **Game Engine, Frontend in Admin.** Frontend bi shranjeval osnutek za obnovitev runde. Osnutek ne spremeni točk, življenj ali strežniškega roka in ne razkrije pravilnega vrstnega reda. Lastniki določijo, kdaj se igra šteje za opuščeno. Predlagani izbris igre velja le za klasični in časovni način brez rezultata. Admin bi klical umik dnevnega izziva pred prvim začetim poskusom.
- **Admin in Frontend.** Potrdita predlagane administratorske zaslone za prijavo in popravek rezultata ter umik izziva. Admin kliče lastniško storitev in zabeleži izveden poseg v revizijski dnevnik.
