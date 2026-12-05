# Game Engine hrani posnetek živil v rundi in nastavitev v igri

## Kontekst in problem

Živila so v bazi Food Cataloga, nastavitve igre pa lahko admin kadar koli spremeni. Igra traja več rund, dnevni izziv pa ves dan. Če bi Game Engine vrednosti in pravila bral sproti, bi admin s popravkom živila ali nastavitve lahko spremenil pravilen odgovor ali točke že prikazane runde in igre, ki že teče. Baze so ločene, zato skupne transakcije ni ([ADR 02](02-sistem-lastna-baza-za-vsako-storitev.md)).

## Obravnavane možnosti

* Game Engine hrani samo ID-je živil in vrednosti vsakič prebere od Food Cataloga
* Game Engine ob nastanku runde shrani posnetek živil z vrednostmi, ob začetku igre pa kopijo nastavitev

## Odločitev

Izbrana možnost: "Posnetek", ker mora biti igra skladna od začetka do konca, ne glede na spremembe v drugi storitvi.

- Runda hrani ime, emoji, sliko in **vrednost** vsakega živila v vrstnem redu prikaza ter pravilen vrstni red.
- Dnevni izziv se ob nastanku shrani v celoti, zato imajo vsi igralci tisti dan iste runde.
- Igra ob začetku shrani **kopijo nastavitev** (število živil, življenja, čas, točke). Sprememba `PUT /settings` velja samo za nove igre.

### Posledice

* Dobro, ker se točke in pravilen odgovor ne morejo spremeniti po prikazu runde.
* Dobro, ker oddaja in preverjanje ne potrebujeta Food Cataloga: deluje tudi, ko ta ni dosegljiv.
* Slabo, ker so podatki podvojeni (nekaj sto bajtov na rundo).
* Slabo, ker popravek napačne vrednosti v katalogu ne popravi že odigranih rund.
