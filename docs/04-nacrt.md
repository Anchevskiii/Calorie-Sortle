# Načrt

Kaj je narejeno in kaj sledi. Oznaka v oklepaju pove, h kateri nalogi korak spada. Ko korak zaključimo, ga prestavimo med narejeno.

## Narejeno

- **RabbitMQ** v Compose s trajno vrsto, izmenjevalnikom in povezavo med njima (N4).
- **Gateway** posreduje `X-Correlation-ID` in objavlja zapise o zahtevah HTTP v RabbitMQ (N4).
- **Account** ohrani ID zahteve ter beleži klice HTTP in spremembe računov in vabil (N4). Testi Vitest uporabljajo SWC za dekoratorje NestJS.
- **[Skupna knjižnica za beleženje](../packages/logging/README.md)** s sledenjem zahtevam, objavo prek AMQP in ponovno povezavo (N4).

- Zasnova storitev, arhitektura in razdelitev dela (N1).
- Skupni npm workspace in Docker Compose z vsemi storitvami, bazami in Frontendom (N2).
- **Food Catalog**: katalog 150 živil, izbor živil za rundo po težavnosti, iskanje in uvoz iz USDA, ročni vnos (N2).
- **Game Engine**: klasični način, igra na čas, dnevni izziv, nastavitve, asinhrono pošiljanje rezultatov (N2).
- **Account**: registracija, profil, blokada, izbris računa, vabila, vpis uporabnikov iz Supabase (N2, N3).
- **Leaderboard**: sprejem in izbris rezultatov (N2).
- **Admin**: nadzorna plošča, revizijski dnevnik, uvoz in ročni vnos živil, uporabniki, dnevni izziv, izbris rezultata (N2).
- **Gateway**: usmerjanje, CORS, igra gosta, preverjanje žetona Supabase in vloge admin (N2, N3).
- **Frontend**: igra v treh načinih, lestvice, profil, administracija, prijava z e-pošto ali Googlom, obvestila toast ob napakah (N2, N3).

## Sledi

- **Beleženje (N4)**. Uskladimo [pogodbo](07-belezenje.md) z avtorico Loggerja in lastniki storitev, vključimo knjižnico v Leaderboard, Game Engine, Food Catalog in Admin ter preverimo prenos v Loggerjevo bazo.

- **Leaderboard**: lestvice in statistika (`GET /leaderboard`, `/stats/…`). Brez njih lestvice, profil in števci v Adminu ne delujejo (N2).
- **Gostje** lahko gledajo lestvice, njihovi rezultati pa se ne uvrstijo. Kje se izločijo, uskladita Game Engine in Leaderboard (N2).
- **Iskanje po USDA za admina**: admin vpiše ime živila, vidi zadetke z oznako, ali je živilo že v katalogu, izbere zadetek in vpiše slovensko ime. Food Catalog to že podpira, dodati je treba pot v Adminu in na Gatewayu ter iskalno polje v Frontendu (N2).
- **Testi**: e2e testi Leaderboarda potrebujejo v Vitestu podporo za dekoratorje (SWC), kot jo ima `services/game-engine/vitest.config.ts` (N2).
- **Preverjanje žetona v vsaki storitvi** pri zaščitenih operacijah, če ga zahteva naloga ([odprta vprašanja](05-odprta-vprasanja.md)) (N3).
- **Preizkus naloge 3**: lasten in tuj profil, vloga admin, neveljaven in potekel žeton (N3).

## Način dela in objava

- **Veja `dev`**: vsi pull requesti gredo v `dev`, na `main` samo izdaje. Vejo lahko ustvari kdorkoli, nato posodobimo [navodila](../AGENTS.md).
- **Objava (deploy)**: vse storitve in baze na enem ponudniku ali strežniku. Vsaka storitev potrebuje svojo bazo (ne le shemo v skupni bazi), ker lastni migracijski skripti ne berejo parametra `schema` v naslovu baze.
