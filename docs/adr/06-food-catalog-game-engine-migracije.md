# Migracije in seed ob zagonu vsebnika, brez Prisma CLI v sliki

## Kontekst in problem

Po dogovoru ([lokalni zagon](../05-lokalni-razvoj.md)) vsebnik ob zagonu počaka na bazo, izvede migracije in seeder, nato zažene strežnik. Običajno to naredi `prisma migrate deploy`, a Prisma CLI s svojimi odvisnostmi (Prisma Studio, razvojni strežnik, TypeScript) sliki doda ~250 MB. Naloga zahteva čim manjše slike.

## Obravnavane možnosti

* Prisma CLI v končni sliki in `prisma migrate deploy` ob zagonu
* Ločen vsebnik samo za migracije
* Kratek lasten skript, ki izvede iste SQL migracije in uporablja Prismino tabelo `_prisma_migrations`

## Odločitev

Izbrana možnost: "Lasten skript", ker ohrani en vsebnik na storitev in majhno sliko.

- `src/migrate` prebere `prisma/migrations/*/migration.sql` po vrstnem redu, vsako izvede v svoji transakciji in jo zapiše v `_prisma_migrations` s kontrolno vsoto SHA-256, enako kot Prisma.
- Zaklep (`pg_advisory_lock`) prepreči, da bi dva vsebnika migrirala hkrati. Če je že uveljavljena migracija spremenjena, se zagon ustavi.
- Preverjeno v obe smeri: bazo, ki jo je migrirala Prisma, skript vidi kot ažurno, Prisma CLI pa za bazo, ki jo je migriral skript, javi "Database schema is up to date". Lokalno zato `prisma migrate dev` deluje kot prej.
- Zagon v vsebniku (`docker-entrypoint.sh`): migracije (do 15 poskusov, če baza še ni pripravljena) → seeder → strežnik. Če korak spodleti, se vsebnik ustavi z napako.
- Končna slika ima samo produkcijske odvisnosti (pri namestitvi so izpuščene `devDependencies` in neobvezne *peer* odvisnosti) in samo pogon Prisme za PostgreSQL.

### Posledice

* Dobro, ker Food Catalog k osnovni sliki doda ~64 MB namesto ~580 MB.
* Dobro, ker je zagon v enem vsebniku preprost za Compose.
* Slabo, ker je skript naša koda, ki jo moramo vzdrževati. Podpira samo navadne SQL migracije (ne `migrate resolve` ali vračanja).
