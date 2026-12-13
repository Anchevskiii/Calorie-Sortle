# Dokumentacija CalorieSortle

Pregled projekta, člani, hiter zagon in povzetek igre so v [README v korenu](../README.md). Dokumenti so oštevilčeni v priporočenem vrstnem redu branja.

| Dokument | Vsebina |
|---|---|
| [01 – Arhitektura](01-arhitektura.md) | Storitve in lastniki, npm workspace in Docker, shema, kdo koga kliče |
| [02 – Logika igre](02-logika-igre.md) | Podrobna pravila: načini, težavnost, točkovanje, dnevni izziv, robni primeri, nastavitve, UI, možni dodatki |
| [03 – Storitve](03-storitve.md) | Opis vsake storitve: podatki, poti, dostop, vir podatkov USDA |
| [04 – Načrt](04-nacrt.md) | Kaj je narejeno in kaj sledi |
| [05 – Odprta vprašanja](05-odprta-vprasanja.md) | Vprašanja, na katera še nimamo odgovora |
| [06 – API-poti v NestJS](06-nestjs-api.md) | Vodič za dodajanje poti, validacijo in OpenAPI v storitvah NestJS |
| [07 – Beleženje](07-belezenje.md) | Predlog pogodbe za RabbitMQ, sledenje zahtevam in prevzem logov |
| [ADR](adr/README.md) | Arhitekturne odločitve |
| [Naloge](naloge/) | Besedila nalog ([1](naloge/naloga-1.md), [2](naloge/naloga-2.md), [3](naloge/naloga-3.md), [4](naloge/naloga-4.md)) |
| [Slike](slike/) | [Shema arhitekture](slike/arhitektura.png) |

Tehnični opis storitve (zagon, zgradba kode, odločitve v kodi) je v README v njeni mapi, npr. [Food Catalog](../services/food-catalog/README.md) in [Game Engine](../services/game-engine/README.md).
