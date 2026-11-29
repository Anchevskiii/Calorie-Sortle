# Kako bomo poganjali CalorieSort

V enem repozitoriju uporabimo npm workspaces za `frontend/` in `services/*`. Koren ima zaseben `package.json`, en `package-lock.json` in skupne stroge nastavitve v `tsconfig.base.json`. Vsaka aplikacija ima svoj `package.json`, skripte, odvisnosti, teste in TypeScript konfiguracijo za svoje izvajalno okolje. Docker slike gradimo iz korenskega konteksta z Dockerfilom iz mape aplikacije, da je pri gradnji na voljo skupni zaklep odvisnosti.

Pet domenskih storitev in API Gateway začnemo v NestJS. Vsaka aplikacija posluša na svojem HTTP-strežniku v svojem vsebniku. Frontend ima sedmi aplikacijski vsebnik. React s TypeScriptom uporabimo za uporabniški vmesnik, Vite za razvojni strežnik in gradnjo spletnih datotek. Brskalnik dostopa do podatkov prek Gatewaya.

| Ime v Compose | Lastnik | Odgovornost in povezave |
|---|---|---|
| `api-gateway` | član 2 | Usmerja javne zahteve glede na metodo in pot, odstrani predpono `/api` in nima baze. |
| `account` | član 2 | Upravlja identiteto, profil, blokado in vlogo. Admin člana 3 prek internega API bere in ureja račune. |
| `leaderboard` | član 2 | Sprejema zaključene igre od Game Engina člana 1, računa lestvice in statistiko. |
| `game-engine` | član 1 | Od Food Cataloga pridobi živila in po koncu igre pošlje rezultat Leaderboardu. |
| `food-catalog` | član 1 | Hrani živila in uvaža podatke USDA. Admin člana 3 sproža uvoz. |
| `admin` | član 3 | Kliče interne operacije storitev ter beleži administratorske posege v svojo bazo. |
| `frontend` | član 3 | Brskalnik kliče javne poti prek Gatewaya. |

Za pet domenskih storitev velja zahteva po lastni bazi in operacijah iz [naloge 2](naloge/n2.md). Gateway je dodatna vstopna komponenta. Vsak član opredeli operacije svojih storitev in z drugim članom preveri vsaj en skupni tok.

Game Engine po zaključku igre pokliče interni `POST /results` prek HTTP. Ponovljena zahteva za isto igro ohrani en sam rezultat. Dogovor o podatkih je v [pogodbah API](api.md). Zahtevo glede ogrodij in prihodnjo komunikacijo bomo razčistili v [odprtih vprašanjih](odprta-vprasanja.md).


## Shema arhitekture

```mermaid
flowchart LR
    Browser["Brskalnik"]

    FE["<b>Frontend</b><br/>spletna aplikacija<br/>(igra + admin vmesnik)"]
    GW(("<b>API Gateway</b><br/>REST API<br/>JWT, usmerjanje"))

    Browser -->|HTTP| FE
    FE -->|REST / JSON| GW

    US["<b>Users / Account</b><br/>REST API"]
    FC["<b>Food Catalog</b><br/>REST API"]
    GE["<b>Game Engine</b><br/>REST API"]
    LS["<b>Leaderboard & Stats</b><br/>REST API"]
    AD["<b>Admin</b><br/>REST API"]

    USDB[("Users DB")]
    FCDB[("Food DB")]
    GEDB[("Game DB")]
    LSDB[("Stats DB")]
    ADDB[("Admin DB")]

    USDA[["USDA FoodData Central<br/>(zunanji API)"]]

    GW --> US --> USDB
    GW --> FC --> FCDB
    GW --> GE --> GEDB
    GW --> LS --> LSDB
    GW --> AD --> ADDB

    FC -.->|USDA adapter| USDA
```

**Legenda**

- Krog = vstopna točka (API Gateway), pravokotnik = storitev, valj = baza podatkov.
- Polne puščice = sinhroni REST klici (JSON prek HTTP).
- Črtkana puščica = klic zunanjega API-ja prek adapterja v Food Catalog storitvi.
- Zaradi preglednosti klici med storitvami (npr. Game Engine → Food Catalog) niso narisani v shemi, ampak so navedeni v spodnji tabeli.

### Kdo koga kliče

| Klicatelj | Kliče | Zakaj |
|---|---|---|
| Frontend | API Gateway | vse zahteve uporabnika |
| API Gateway | vse storitve | posreduje zahteve glede na pot (`/api/users/...` → Users …) |
| Game Engine | Food Catalog | dobi živila za rundo |
| Game Engine | Leaderboard & Stats | ob koncu igre pošlje rezultat |
| Admin | Users, Food Catalog, Leaderboard & Stats, Game Engine | administratorska opravila |
| Food Catalog | USDA FoodData Central | uvoz podatkov o živilih |
