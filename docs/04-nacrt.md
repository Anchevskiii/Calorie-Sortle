# Načrt

Kaj je narejeno in kaj sledi. Oznaka v oklepaju pove, h kateri nalogi korak spada. Ko korak zaključimo, ga prestavimo med narejeno.

## Narejeno

- Zasnova storitev, arhitektura in razdelitev dela (N1).
- Skupni npm workspace in Docker Compose z vsemi storitvami, bazami in Frontendom (N2).
- **Food Catalog**: katalog 150 živil, izbor živil za rundo po težavnosti, iskanje in uvoz iz USDA, ročni vnos (N2).
- **Game Engine**: klasični način, igra na čas, dnevni izziv, nastavitve, asinhrono pošiljanje rezultatov (N2).
- **Account**: registracija, profil, blokada, izbris računa, vabila, vpis uporabnikov iz Supabase (N2, N3).
- **Leaderboard**: sprejem in izbris rezultatov (N2).
- **Admin**: nadzorna plošča, revizijski dnevnik, iskanje po USDA s seznamom kategorij, uvoz in ročni vnos živil, uporabniki, dnevni izziv, izbris rezultata (N2).
- **Gateway**: usmerjanje, CORS, igra gosta, preverjanje žetona Supabase in vloge admin (N2, N3).
- **Frontend**: igra v treh načinih, lestvice, profil, administracija z iskanjem po USDA, prijava z e-pošto ali Googlom, obvestila toast ob napakah (N2, N3).
- **RabbitMQ** v Compose z izmenjevalnikom `caloriesort.logs`, trajno vrsto in povezavo med njima (N4).
- **[Skupna knjižnica za beleženje](../packages/logging/README.md)** s sledenjem zahtevam, objavo prek AMQP in ponovno povezavo (N4).
- **[Logger](../services/logger/README.md)** prenese zapise iz vrste v svojo bazo, jih vrne za izbrane dneve in izbriše (N4).
- **Beleženje v Gatewayu, Food Catalogu in Game Engineu**: vsaka zahteva se zabeleži z `X-Correlation-ID`. Gateway ID ustvari, Game Engine ga posreduje Food Catalogu in Leaderboardu. Ena igra prek Gatewaya da v Loggerju zapise vseh treh storitev z istim ID-jem (N4).
- **Account** ohrani ID zahteve ter beleži klice HTTP in spremembe računov in vabil (N4). Testi Vitest uporabljajo SWC za dekoratorje NestJS.
- **Leaderboard** beleži zahteve HTTP, nove rezultate in izbrise. Vitest uporablja SWC za dekoratorje NestJS (N4).
- **Admin** beleži zahteve in dejanja ter posreduje ID pri internih klicih (N4).

## Sledi

- **Skupinski preizkus beleženja** po [pogodbi](07-belezenje.md#skupinski-preizkus) (N4). Preverimo tudi sledenje od Game Engina in Admina do Leaderboarda.
- **Leaderboard**: lestvice in statistika (`GET /leaderboard`, `/stats/…`). Brez njih lestvice, profil in števci v Adminu ne delujejo (N2).
- **Gostje** lahko gledajo lestvice, njihovi rezultati pa se ne uvrstijo. Kje se izločijo, uskladita Game Engine in Leaderboard (N2).
- **Preverjanje žetona v vsaki storitvi** pri zaščitenih operacijah, če ga zahteva naloga ([odprta vprašanja](05-odprta-vprasanja.md)) (N3).
- **Preizkus naloge 3**: lasten in tuj profil, vloga admin, neveljaven in potekel žeton (N3).

## Način dela in objava

- **Veja `development`** obstaja in vanjo že gredo pull requesti. Potrditi moramo, ali vsi pull requesti gredo v `development`, na `main` pa samo oddaje. Nato posodobimo [navodila](../AGENTS.md), ki še navajajo `main`.
- **Objava (deploy)**: vse storitve in baze na enem ponudniku ali strežniku. Vsaka storitev potrebuje svojo bazo (ne le shemo v skupni bazi), ker lastni migracijski skripti ne berejo parametra `schema` v naslovu baze.
