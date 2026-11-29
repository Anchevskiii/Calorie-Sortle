# Komunikacija prek REST in API Gateway kot edina vstopna točka

## Kontekst in problem

Sistem ima pet domenskih storitev, Gateway in Frontend. Določiti moramo, kako se storitve kličejo med seboj in kako do njih dostopa brskalnik, ne da bi Frontend poznal vse storitve in ne da bi bile interne operacije dostopne vsem.

## Obravnavane možnosti

* REST (JSON prek HTTP), Frontend kliče vsako storitev neposredno
* REST, Frontend kliče samo API Gateway, ki zahteve usmerja
* Sporočilno vodilo (dogodki) med storitvami

## Odločitev

Izbrana možnost: "REST, Frontend kliče samo API Gateway", ker je REST preprost, ga podpirajo vsa ogrodja in ga dokumentira OpenAPI, Gateway pa omogoči eno vstopno točko, en CORS in kasneje eno preverjanje žetonov.

- Gateway je **samo usmerjevalnik**: poslovne logike nima. Ta je v storitvi, ki ji podatki pripadajo.
- Gateway objavi samo izrecno naštete javne kombinacije metode in poti ([meja Gatewaya](../04-pogodbe-api.md#meja-gatewaya)). Interne operacije (npr. `/foods/sample`, `/settings`) kličejo samo druge storitve.
- Storitev, ki potrebuje podatke druge storitve, jo pokliče sama (npr. Game Engine → Food Catalog).

### Posledice

* Dobro, ker Frontend pozna en naslov in ker so interne operacije skrite pred brskalnikom.
* Dobro, ker je vsak klic med storitvami dokumentiran v OpenAPI in v [pogodbah API](../04-pogodbe-api.md).
* Slabo, ker sinhroni klici pomenijo, da je klicatelj odvisen od dosegljivosti druge storitve. Kjer to ni sprejemljivo, uporabimo asinhrono pošiljanje s ponovnimi poskusi ([ADR 07](07-game-engine-asinhrono-porocanje.md)).
* Slabo, ker je Gateway ena točka odpovedi.
