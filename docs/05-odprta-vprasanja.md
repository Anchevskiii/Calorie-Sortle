# Odprta vprašanja

Samo vprašanja, na katera še nimamo odgovora. Ko je odgovor znan, ga zapišemo v ustrezni dokument in vprašanje izbrišemo.

- **Tri ogrodja (N2):** ali izvajalec vaj šteje React kot ogrodje? Imamo NestJS, Fastify in React. Če React ne šteje, potrebujemo še eno zaledno ogrodje.
- **Žeton v vsaki storitvi (N3):** ali mora žeton preverjati tudi vsaka storitev, ne le Gateway? Pri predstavitvi naloge je bilo rečeno, da mora imeti vsaka storitev vsaj nekaj operacij, ki zahtevajo JWT. Ali Supabase šteje kot SSO ponudnik iz možnosti B?
- **Javni katalog živil:** ali naj bodo `GET /api/foods`, `/api/foods/{id}` in `/api/categories` javni? Vrednosti razkrijejo rešitev runde, Frontend teh poti ne uporablja. Predlog Food Cataloga: javna ostane samo `/api/criteria`.
- **Lestvica:** ali mesto pomeni najboljšo igro igralca, vsako igro posebej ali vsoto točk? Kako razvrstimo izenačene rezultate? Dnevni izziv ima največ 45 točk, zato bo izenačenj veliko.
- **Obdobje "teden":** koledarski teden ali zadnjih sedem dni? Dan Game Engine šteje po Europe/Ljubljana, Leaderboard naj uporabi enako.
- **Beleženje (N4)**. Ali vsi lastniki storitev sprejmejo [predlog pogodbe](07-belezenje.md)? Z avtorico Loggerja uskladimo še dostop do poti, obliko datumov in ravnanje z neveljavnimi sporočili.
