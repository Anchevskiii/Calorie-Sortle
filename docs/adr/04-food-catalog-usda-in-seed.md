# Podatki iz USDA v lastno bazo, začetni podatki kot seed datoteka

## Kontekst in problem

Igra potrebuje živila z vrednostmi petih kriterijev na 100 g. Vir je javni API USDA FoodData Central, ki zahteva ključ in ima omejitve števila zahtev. Asistenta morata sistem pognati z `docker compose up` brez našega ključa, igra pa mora delovati tudi, ko USDA ni dosegljiv.

## Obravnavane možnosti

* Food Catalog med igro sproti kliče USDA
* Ob zagonu storitve uvoz iz USDA
* Enkratna skripta prenese podatke v seed datoteko v repozitoriju, storitev jo ob zagonu naloži

## Odločitev

Izbrana možnost: "Enkratna skripta in seed datoteka", ker storitev tako ne potrebuje USDA ne ob zagonu ne med igro.

- `scripts/build-seed.ts` za seznam živil (slovensko ime, emoji, kategorija, iskalni niz) poišče zapis v USDA (SR Legacy), prenese vrednosti in zapiše `prisma/seed-data/foods.json` (150 živil). Najdeni USDA ID-ji se zapišejo nazaj, zato je ponovna gradnja ponovljiva.
- **Manjkajoča vrednost** pomeni "ni analizirano" (dokumentacija USDA), zato takšno živilo izločimo. **Vrednost 0** je prava ničla in jo uporabimo. Ničel si ne izmišljujemo.
- Preslikava hranil ima nadomestne ID-je za živila Foundation (energija 2047/2048, sladkor 1063). Ista preslikava se uporablja v skripti in pri uvozu, ko admin doda živilo.
- Seeder ob zagonu naloži kategorije in živila s **stalnimi ID-ji**. Vsaka **različica seeda** se uporabi samo enkrat (tabela `seed_versions`), zato se živila, ki jih admin izbriše ali uredi, ob ponovnem zagonu ne vrnejo.
- Igra dela samo z lastno bazo.

### Posledice

* Dobro, ker sistem deluje brez USDA ključa in brez interneta, igra pa je hitra.
* Dobro, ker so podatki v repozitoriju pregledljivi (ime, USDA opis, vrednosti) in ker so ID-ji stalni (testi, druge storitve).
* Slabo, ker se podatki ne posodabljajo sami. Nova živila doda admin ([dodajanje živil](../../services/food-catalog/README.md#dodajanje-živil-admin)).
* Slabo, ker je 8 znanih živil izpadlo zaradi manjkajočih vrednosti (npr. tofu, salama).
