# Skupna knjižnica za beleženje v NestJS in Fastify

## Kontekst in problem

Dva igralca hkrati začneta igro. Gateway posreduje obe zahtevi Game Enginu, ta pa za vsako rundo pokliče Food Catalog. Če eden od klicev odpove, se zapisi obeh igralcev časovno prekrivajo. Kako ugotovimo, kateri klic Food Cataloga pripada neuspešni zahtevi na Gatewayu?

[Naloga 4](../naloge/naloga-4.md) zahteva, da vsaka mikrostoritev beleži svoje dogodke in jih pošilja v RabbitMQ. Gateway in pet domenskih storitev uporabljajo dve ogrodji. Vseh šest mora enako označiti povezane dogodke, pripraviti zapise, ki jih Logger razume, in obvladati izpad posrednika.

## Obravnavane možnosti

* **Ločena izvedba v vsaki aplikaciji.** Vsaka ekipa prilagodi beleženje svojemu ogrodju. Ob spremembi oblike zapisa ali popravku ponovnega povezovanja mora preveriti šest izvedb.
* **Skupni modul NestJS.** Poenoti prestrezanje zahtev v NestJS, za Food Catalog v Fastify pa še vedno potrebujemo ločeno rešitev.
* **Skupni paket TypeScript z vključitvijo v posamezno ogrodje.** Obliko sporočila, sledenje in objavo preizkusimo skupaj. Vsaka aplikacija izbere dogodke in mesto, kjer jih zabeleži.

## Odločitev

Izbrali smo [paket `@caloriesort/logging`](../../packages/logging/README.md), ker vse zaledne aplikacije tečejo v Node.js in lahko uporabljajo isti paket brez odvisnosti od NestJS ali Fastify. Vsaka aplikacija ima svoj primerek razreda `Logger` in svojo povezavo z RabbitMQ.

V [primeru začetka igre](../07-belezenje.md#sledenje-zahtevi) dobi vsaka zahteva svoj `correlationId`. Znotraj procesa ga `AsyncLocalStorage` ohrani tudi po `await`, zato sočasna zahteva ne prepiše ID-ja prve. Ob prehodu v drugo storitev mora klicatelj isti ID poslati v glavi `X-Correlation-ID`. Tako lahko pri pregledu zapisov sledimo eni zahtevi skozi vse tri aplikacije.

Vsak zapis dobi še lasten `messageId`. Če Logger po zapisu v bazo izgubi povezavo pred potrditvijo prevzema, lahko ob ponovni dostavi po tem ID-ju prepozna dvojnik. Če bi za to uporabil `correlationId`, bi lahko zavrgel tudi druge dogodke iste zahteve.

### Posledice

* Skupni [testi](../../packages/logging/test/logger.test.ts) preverjajo skladnost zapisov s [shemo JSON](../log-entry.schema.json), ločevanje sočasnih zahtev in odstranjevanje občutljivih delov URL-ja. Vsaka storitev mora posebej preveriti posredovanje glave pri svojih klicih HTTP.
* Igralec ne čaka na potrditev RabbitMQ ali prenos v Loggerjevo bazo. Omejeno število čakajočih objav preprečuje neomejeno rast porabe pomnilnika. Ob daljšem izpadu lahko del zapisov izgubimo.
* Vsaka storitev, ki uporablja paket, ga mora vključiti v svojo gradnjo in sliko Docker. Popravek knjižnice začne veljati po ponovni gradnji in uvedbi posamezne storitve.
