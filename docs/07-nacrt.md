# Izvedba po commitih

[Naloga 1](naloge/naloga-1.md) je zaključena z [zasnovo storitev](03-storitve.md) in [razdelitvijo dela](../README.md#skupina-in-razdelitev-dela). Naslednji koraki pokrivajo [nalogo 2](naloge/naloga-2.md) za Miho Govediča. Vsaka vrstica je predlog enega pregledljivega commita. Če skupinski servis še ni pripravljen, primer zahteve omogoča razvoj, povezava pa ostane odprta do preizkusa s pravim servisom.

| Korak | Vsebina commita | Kako preverimo rezultat |
|---|---|---|
| 1. Osnova NestJS | Korenski npm workspace za frontend in storitve, skupni zaklep odvisnosti ter tri samostojne aplikacije v `services/api-gateway`, `services/account` in `services/leaderboard`, vsaka z lastnim zagonom, `GET /health` in `/openapi.json`. | Vsako zgradimo in zaženemo samostojno. Njena specifikacija vsebuje njen zdravstveni pregled. |
| 2. Docker in Compose | Večstopenjski Dockerfile za vsako aplikacijo, majhna izvajalna slika brez razvojnih odvisnosti, skupni Compose, dve bazi, omejeni bazeni povezav in vzorec okolja. | Izvedemo `docker compose config` in zagon. Iz Gatewaya dosežemo obe aplikaciji po imenu, po ponovnem zagonu ene druga odgovarja. |
| Pred migracijami | Lastniki storitev pregledajo [predlog matrike operacij](04-pogodbe-api.md#matrika-operacij-za-nalogo-2) in potrdijo uporabniške tokove. | Za vsako od petih storitev potrdimo po dve smiselni GET, POST, PUT in DELETE operaciji za nalogo 2. |
| 3. Account | Migracije, osnovni računi, registracija, javni profil, interne operacije iz [pogodb](04-pogodbe-api.md) in OpenAPI z odzivi. | Preizkusimo vse štiri metode, podvojeno registracijo, blokado, izbris računa ter odsotnost zgoščenega gesla v odgovorih. |
| 4. Leaderboard | Migracije Prisma za rezultate in runde, sprejem končane igre, popravek in izbris, lokalni seed. | Isto igro pošljemo dvakrat in dobimo en rezultat. Po popravku ali izbrisu se agregati ujemajo z rundami. Preverimo samodejni seed pri dveh zagonih razvojnih vsebnikov. |
| 5. Lestvice in statistika | Lestvice po načinu in obdobju, dnevni izziv, zgodovina, statistika igralca, najtežja živila ter globalna statistika za Admin. | Po potrditvi pravil preverimo izenačenje, mejo tedna, prazen izbor, dnevni izziv in statistiko po kriteriju. Osebne in interne operacije preverimo v omrežju Compose. |
| 6. Gateway | Javne poti Account in Leaderboard, CORS za lokalni Frontend, omejevanje zahtev in obravnava napak. | Registriramo igralca, preberemo profil in lestvico prek Gatewaya. Poskus javnega vpisa rezultata je zavrnjen. Ustavitev Leaderboarda ne prekine branja profila. |
| 7. Skupinska integracija | Lastniki priključijo svoje aplikacije v isti Compose. Gateway dobi dogovorjene javne poti. Uskladimo specifikacije in primere. | Game Engine zaključi igro, rezultat se pojavi na javni lestvici. Admin prebere račun in spremeni blokado. Preverimo samostojni OpenAPI, po dve operaciji vsake zahtevane metode na domensko storitev ter tri ogrodja skupine. |

## Ločen mejnik za JWT

[Naloga 3, možnost A](naloge/naloga-3.md) sledi po delujoči integraciji. Account doda prijavo, izdajo in osvežitev žetona. JWT vsebuje `sub`, `name`, `iat` in `exp`, za avtorizacijo določimo še vlogo. Frontend pošlje `Authorization: Bearer <token>`. Gateway preveri žeton in ga posreduje naprej. Vsaka storitev preveri podpis in veljavnost pri zaščitenih operacijah ter ustrezno vlogo ali lastništvo vira. Takrat odpremo osebne in administratorske poti. Preizkusimo dostop do lastnega in tujega profila, vlogo admina, neveljaven ter pretečen žeton. Frontend prikaže napako v obvestilu toast.
