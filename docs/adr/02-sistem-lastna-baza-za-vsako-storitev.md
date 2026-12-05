# Vsaka storitev ima svojo bazo PostgreSQL, dostop prek Prisme

## Kontekst in problem

Naloga 2 zahteva, da ima vsaka mikrostoritev lastno bazo. Določiti moramo vrsto baze, kako storitve dostopajo do nje in kako se podatki povezujejo med storitvami.

## Obravnavane možnosti

* Ena skupna baza za vse storitve
* Lastna baza za vsako storitev: PostgreSQL v Dockerju
* Lastna baza za vsako storitev: oblačna baza (npr. MongoDB Atlas)

## Odločitev

Izbrana možnost: "Lastna baza PostgreSQL v Dockerju za vsako storitev", ker so naši podatki relacijski (živila in kategorije, igre in runde), ker asistenta sistem poženeta lokalno brez naših gesel in ker skupna baza ne bi bila mikrostoritvena arhitektura.

- Vsaka storitev ima svoj vsebnik `postgres:16-alpine` in poimenovan nosilec podatkov.
- Do baze dostopa **samo lastniška storitev**. Druge storitve podatke dobijo prek njenega API-ja.
- Reference med storitvami so ID-ji brez tujega ključa (npr. `userId` v Game Engineu, `foodId` v Leaderboardu).
- Dostop prek **Prisma 7** z gonilnikom `@prisma/adapter-pg` in omejenim bazenom povezav (`DB_POOL_MAX`, privzeto 5). Account uporablja gonilnik `pg` neposredno in lastne SQL migracije.
- Oblačna baza je možna za produkcijo; koda se ne spremeni, spremeni se samo `DATABASE_URL`.

### Posledice

* Dobro, ker so storitve neodvisne: shemo lahko spremenimo, ne da bi prizadeli druge.
* Dobro, ker ima vsaka storitev svoje migracije in seeder.
* Slabo, ker podatki med storitvami niso v isti transakciji. Zato Game Engine hrani posnetke podatkov drugih storitev ([ADR 05](05-game-engine-posnetek-zivil-in-nastavitev.md)).
* Slabo, ker je več vsebnikov in več porabe pomnilnika kot pri eni bazi.
