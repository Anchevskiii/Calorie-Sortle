# Pogodbe za Account, Leaderboard in Gateway

Poti izhajajo iz [ciljne zasnove storitev](storitve.md). V prvi fazi prek Gatewaya odpremo javno registracijo, javni profil in potrjene javne poglede. Osebne in administratorske operacije preverjamo neposredno v lokalnem omrežju Compose. Za nalogo 2 štejemo različne implementirane operacije po metodi in storitvi.

| Metoda | Account | Leaderboard |
|---|---|---|
| GET | `/users/{id}` za javni profil in interni `/users` za Admin | `/leaderboard` in `/leaderboard/daily/{date}` po potrditvi pravil |
| POST | `/auth/register` za registracijo. Prijava z izdajo žetona sledi v nalogi 3. | Interni `/results` za zaključeno igro |
| PUT | Interna `/users/{id}/profile` za zamenjavo profila in `/users/{id}/status` za nastavitev blokade | Predlog za Admin je interni `/results/{id}` za popravek rezultata |
| DELETE | Interni `/users/{id}` za izbris računa | Interni `/results/{id}` za odstranitev spornega rezultata |

Za drugo nalogo ostaneta pri Accountu odprti druga POST in druga DELETE operacija. Pri Leaderboardu je treba potrditi popravek in določiti drugo PUT ter še eno POST in DELETE operacijo. Izberemo jih glede na potrjene uporabniške ali administratorske tokove pred migracijami. [Odprta vprašanja](odprta-vprasanja.md)

Account uveljavi enoličnost uporabniškega imena in e-pošte, shrani zgoščeno geslo ter za javni profil vrne samo ID in uporabniško ime. Registracija vedno ustvari igralca. Interni `PATCH /users/{id}` iz ciljne zasnove storitev podpira spremembo vloge ali blokado za Admin.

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

Game Engine določi točke in v dnevnem načinu doda datum izziva `challengeDate`. Leaderboard shrani posnetek uporabniškega imena ter iz rund izračuna statistiko kriterijev in živil. Prvi zapis vrne 201 in ID rezultata, enaka ponovitev 200 z istim ID, drugačna vsebina za isti `gameId` pa 409. Neveljaven način ali prestavljeno živilo zunaj prikazanih vrne 400. Rezultat in podatke rund shranimo v eni transakciji. Popravki in izbrisi se morajo odraziti tudi v statistiki.

Za dnevni izziv uporabimo datum izziva, ki ga pošlje Game Engine. Pravilo za dodelitev datuma, meje obdobij, enota razvrščanja in izenačenja so [odprte odločitve](odprta-vprasanja.md). Primer rezultata zgoraj prikazuje obliko prenosa. Točke izračuna Game Engine po dogovorjenih pravilih.

## Meja Gatewaya

Začnemo z registracijo, javnim profilom in javnimi lestvicami. Gateway posreduje metodo, poizvedbo, telo in status odgovora. Neznana pot vrne 404, nedosegljiva storitev 502 in prekoračen čas čakanja 504. Dovoljene kombinacije metod in poti naštejemo izrecno, da npr. `DELETE /api/users/{id}` ne postane javna operacija. Glavi `X-User-Id` in `X-User-Role` iz brskalnika zavržemo. Prijava, osveževanje žetonov, `/users/me`, osebna statistika in javni vhod za administracijo sledijo v fazi JWT.
