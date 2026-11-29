# Arhitektura in meje storitev

V enem repozitoriju uporabimo npm workspaces za `frontend/` in `services/*`. Koren ima zaseben `package.json`, en `package-lock.json` in skupne stroge nastavitve v `tsconfig.base.json`. Vsaka aplikacija ima svoj `package.json`, skripte, odvisnosti, teste in TypeScript konfiguracijo za svoje izvajalno okolje. Docker slike gradimo iz korenskega konteksta z Dockerfilom iz mape aplikacije, da je pri gradnji na voljo skupni zaklep odvisnosti.

Account, Leaderboard, Admin, Game Engine in API Gateway so v NestJS, Food Catalog pa v Fastify, ki je tretje ogrodje skupine ([ADR 03](adr/03-food-catalog-game-engine-ogrodja.md)). Vsaka aplikacija posluša na svojem HTTP-strežniku v svojem vsebniku. Frontend ima sedmi aplikacijski vsebnik. React s TypeScriptom uporabimo za uporabniški vmesnik, Vite za razvojni strežnik in gradnjo spletnih datotek. Brskalnik dostopa do podatkov prek Gatewaya.

| Ime v Compose | Lastnik | Odgovornost in povezave |
|---|---|---|
| `api-gateway` | Miha Govedič | Usmerja javne zahteve glede na metodo in pot, odstrani predpono `/api` in nima baze. |
| `account` | Miha Govedič | Upravlja identiteto, profil, blokado in vlogo. Admin prek internega API bere in ureja račune. |
| `leaderboard` | Miha Govedič | Sprejema zaključene igre od Game Engina, računa lestvice in statistiko. |
| `game-engine` | Nika Varoščić | Pravila igre: igre, runde, točke, življenja, igra na čas in dnevni izziv ([logika igre](02-logika-igre.md)). Od Food Cataloga pridobi živila za runde, po koncu igre asinhrono pošlje rezultat Leaderboardu. Igralec pride iz glav, ki jih nastavi Gateway. Admin ureja nastavitve igre in dnevni izziv. |
| `food-catalog` | Nika Varoščić | Hrani katalog 150+ živil z vrednostmi petih kriterijev in Game Engineu izbira živila za rundo izbrane težavnosti. Baza ni javna, prek Gatewaya je javen samo seznam kriterijev. Admin išče po USDA, uvaža in ureja živila. |
| `admin` | Jan Ančevski | Kliče interne operacije storitev ter beleži administratorske posege v svojo bazo. |
| `frontend` | Jan Ančevski | Brskalnik kliče javne poti prek Gatewaya. |

Za pet domenskih storitev velja zahteva po lastni bazi in operacijah iz [naloge 2](naloge/naloga-2.md). Gateway je dodatna vstopna komponenta. Vsak član opredeli operacije svojih storitev in z drugim članom preveri vsaj en skupni tok.

Game Engine po zaključku igre pokliče interni `POST /results` prek HTTP. Ponovljena zahteva za isto igro ohrani en sam rezultat. Dogovor o podatkih je v [pogodbah API](04-pogodbe-api.md). Prihodnjo komunikacijo z dogodki bomo razčistili v [odprtih vprašanjih](08-odprta-vprasanja.md).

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

## Povezave med storitvami

| Klicatelj | Kliče | Zakaj | Pogodba |
|---|---|---|---|
| Gateway | vse storitve | javne poti brskalnika | [javne poti](04-pogodbe-api.md#meja-gatewaya) |
| Game Engine | Food Catalog | živila za rundo, vrednosti za ročni dnevni izziv | [Game Engine → Food Catalog](04-pogodbe-api.md#game-engine--food-catalog) |
| Game Engine | Leaderboard | končni rezultat igre | [Game Engine → Leaderboard](04-pogodbe-api.md#game-engine--leaderboard) |
| Admin | Food Catalog, Game Engine, Account, Leaderboard | administratorska opravila | [Admin](04-pogodbe-api.md#admin--food-catalog-in-game-engine) |
| Food Catalog | USDA FoodData Central | iskanje in uvoz živil (samo na zahtevo admina) | [ADR 04](adr/04-food-catalog-usda-in-seed.md) |

Arhitekturne odločitve so v mapi [adr](adr/README.md).
