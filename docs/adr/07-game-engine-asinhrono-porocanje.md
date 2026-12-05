# Rezultati Leaderboardu asinhrono, s ponovnimi poskusi

## Kontekst in problem

Ob koncu igre Game Engine pošlje rezultat Leaderboardu (`POST /results`). Leaderboard je druga storitev, ki je lahko začasno nedosegljiva ali je med razvojem še ni. Igralec ne sme čakati nanjo, rezultat pa se ne sme izgubiti ali podvojiti.

## Obravnavane možnosti

* Sinhrono: oddaja zadnje runde počaka na Leaderboard; če ne odgovori, napaka
* Sinhrono brez ponovnih poskusov: če Leaderboard ne odgovori, se rezultat izgubi
* Asinhrono: igra se konča takoj, rezultat se pošlje v ozadju in ob napaki znova
* Sporočilno vodilo (npr. RabbitMQ)

## Odločitev

Izbrana možnost: "Asinhrono s ponovnimi poskusi", ker igralec takoj vidi konec igre, rezultat pa se zanesljivo dostavi brez dodatne infrastrukture.

- Ob koncu igre se igra označi kot `finished` z `reported = false`, pošiljanje se začne v ozadju.
- Opravilo v ozadju (`setInterval`, vsakih ~30 s) ponovno pošlje neposlane rezultate. Isto opravilo zaključi igre na čas, katerih čas je potekel, tudi če brskalnik ni ničesar poslal.
- Napaka omrežja ali odgovor 5xx: poskusi znova. Odgovor 4xx (npr. 409, drugačen rezultat za isto igro): zapiše napako (`report_error`) in ne poskuša več.
- Leaderboard je idempotenten po `gameId` ([oblika rezultata](../03-storitve.md#leaderboard--stats)), zato ponovni poskus ne naredi dvojnika.
- Brez nastavljenega `LEADERBOARD_URL` rezultati čakajo in se pošljejo, ko je naslov nastavljen.

### Posledice

* Dobro, ker igra deluje tudi, ko Leaderboard ni dosegljiv, in ker se rezultati ne izgubijo.
* Dobro, ker ni potrebe po sporočilnem vodilu.
* Slabo, ker se rezultat na lestvici lahko pojavi z zamudo (do ~30 s, ali dlje, če Leaderboard dalj časa ne deluje).
* Slabo, ker opravilo v ozadju teče v vsakem vsebniku. Ob več vsebnikih Game Engina bi bilo treba preprečiti hkratno pošiljanje.
