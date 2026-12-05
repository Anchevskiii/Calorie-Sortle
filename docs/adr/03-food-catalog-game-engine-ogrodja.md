# Fastify za Food Catalog, NestJS za Game Engine

## Kontekst in problem

Naloga 2 zahteva vsaj tri različna ogrodja v skupini. Skupina je za zaledje izbrala NestJS, za Frontend React z Vite. Vse aplikacije so v skupnem npm workspaceu (TypeScript). Izbrati moramo ogrodje za Food Catalog in Game Engine, ki ustreza njuni nalogi, OpenAPI pa mora biti skladen z implementacijo.

## Obravnavane možnosti

* Obe storitvi v NestJS
* Food Catalog v Fastify, Game Engine v NestJS
* Food Catalog v FastAPI (Python), Game Engine v NestJS
* Express ali Spring Boot

## Odločitev

Izbrana možnost: "Food Catalog v Fastify, Game Engine v NestJS".

**Game Engine: NestJS**, ker ima največ domenske logike in modulov (igre, runde, dnevni izziv, nastavitve, dva klienta, opravilo v ozadju). NestJS kodo razdeli v module, odvisnosti poveže z dependency injection (v testih jih zamenjamo z lažnimi), ima validacijo DTO, guarde za JWT v nalogi 3 in OpenAPI iz dekoratorjev. Je tudi skupinsko ogrodje, zato imamo enake konvencije.

**Food Catalog: Fastify**, ker je storitev pretežno CRUD z enim adapterjem in enim algoritmom. Zadošča lahko in hitro ogrodje. Ena TypeBox shema hkrati validira zahtevo, serializira odgovor, ustvari OpenAPI in da TypeScript tipe. Je tretje ogrodje skupine brez menjave jezika in ostane v skupnem npm workspaceu.

**Zakaj ne ostale:**
- *Obe v NestJS:* pogoj o treh ogrodjih bi bil odvisen samo od Mihe in Jana.
- *FastAPI:* odličen OpenAPI, a Python ne sodi v skupni npm workspace.
- *Express:* brez shem in validacije, OpenAPI se piše ročno in se razide s kodo. NestJS ga uporablja v ozadju, zato ga izvajalec morda ne bi štel kot drugo ogrodje.
- *Spring Boot:* nov jezik, velike slike in velika poraba pomnilnika.

### Posledice

* Dobro, ker je OpenAPI v obeh storitvah ustvarjen iz kode in zato skladen z implementacijo.
* Dobro, ker imata obe storitvi enako zgradbo (route ali controller → service → repository → shema ali DTO).
* Slabo, ker je treba poznati dve ogrodji.
* Slabo, ker je slika NestJS večja: odvisnosti Game Engina ~112 MB, Food Cataloga ~63 MB.
* Ali izvajalec kot ogrodje šteje tudi React, je še [odprto vprašanje](../05-odprta-vprasanja.md).
