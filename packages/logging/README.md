# Skupna knjižnica za beleženje

Paket `@caloriesort/logging` omogoča, da Gateway in pet domenskih storitev pošiljajo primerljive zapise v RabbitMQ. Ko začetek igre odpove, lahko po skupnem `correlationId` povežemo zapise Gatewaya, Game Engina in Food Cataloga ter ugotovimo, kje je prišlo do napake.

## Zakaj skupna knjižnica

| Izziv | Kaj uredi knjižnica | Kaj mora urediti aplikacija |
|---|---|---|
| NestJS in Fastify različno obdelujeta zahteve. | Pripravi enotno sporočilo JSON in iz kode HTTP določi raven zapisa. | V svojem ogrodju prestreže zahtevo, izmeri trajanje in pokliče `logger.request`. |
| Zapisi sočasnih zahtev se prepletajo. | `withCorrelation` ohrani ID znotraj asinhrone obdelave ene zahteve. | Prebere vhodno glavo in posreduje isti ID ob vseh nadaljnjih internih klicih. |
| URL lahko vsebuje ključ API. | Iz absolutnega URL-ja obdrži izvor in pot. | Iz poti in besedila sporočila izključi skrivnosti in osebne podatke. |
| RabbitMQ je začasno nedosegljiv. | V ozadju obnavlja povezavo in omeji število čakajočih objav. | Ob zagonu ustvari en primerek `Logger` in ga ob zaustavitvi zapre z `await logger.close()`. |

Razred `Logger` teče v procesu posamezne aplikacije. Ločena **storitev Logger** ob klicu `POST /logs` prevzame zapise iz vrste in jih shrani v svojo bazo. Potrditev objave pri RabbitMQ še ne pomeni, da je zapis v bazi.

Glej [utemeljitev izbire in omejitve](../../docs/adr/09-sistem-skupno-belezenje.md) ter [pogodbo in diagrame](../../docs/07-belezenje.md).

## Gradnja in preizkus

V korenu projekta po `npm ci` izvedi naslednja ukaza.

```sh
npm run build -w @caloriesort/logging
npm run test -w @caloriesort/logging
```

Enotski testi uporabljajo nadomestnega pošiljatelja. Za pravo objavo zaženi `docker compose up -d --wait rabbitmq`. V procesu aplikacije nastavi `RABBITMQ_USER`, `RABBITMQ_PASSWORD` in `RABBITMQ_PORT` iz lokalne datoteke `.env`. Privzeti gostitelj je `localhost`. V Compose uporabi `RABBITMQ_HOST=rabbitmq` in notranja vrata `5672`.

## Primer uporabe

Ob vključitvi v storitev dodaj `@caloriesort/logging` med njene izvajalne odvisnosti. Pred gradnjo storitve zgradi paket. V vsebniku mora biti poleg `node_modules` dostopen tudi cilj povezave npm, torej `packages/logging/package.json` in `packages/logging/dist`.

```ts
import { CORRELATION_HEADER, Logger, withCorrelation } from '@caloriesort/logging';

const logger = new Logger('game-engine');

async function loadFoods(header: string | undefined, catalogUrl: string) {
  return withCorrelation(header, async id => {
    const url = new URL('/foods/sample', catalogUrl).href;
    const start = performance.now();
    const response = await fetch(url, { headers: { [CORRELATION_HEADER]: id } });
    logger.request('Food Catalog response', {
      method: 'GET', url, statusCode: response.status,
      durationMs: performance.now() - start,
    });
    return response;
  });
}
```

V aplikaciji ovij celotno obdelavo vhodne zahteve v `withCorrelation`. Podaj vrednost glave `X-Correlation-ID`, pri novem opravilu pa `undefined`. Za nadaljnje klice znotraj tega obsega je isti ID na voljo prek `currentCorrelationId()`. Zunaj obsega vsak zapis dobi lasten ID.

Metoda `request` za odgovore 4xx izbere `WARN`, za 5xx `ERROR`, sicer `INFO`. Za druge dogodke uporabi `info`, `warn` ali `error`. Če klic ne vrne odgovora, napako zabeleži z `error` brez izmišljene kode HTTP.

## Omejitve dostave

Napačna konfiguracija povezave sproži napako ob ustvarjanju pošiljatelja. Ob nedosegljivem posredniku knjižnica poskusi ponovno povezavo vsaki dve sekundi. Klicatelj ne čaka na potrditev objave. V pomnilniku je lahko največ 1000 čakajočih objav. Po petih sekundah brez potrditve ali ob preseženi omejitvi knjižnica lokalno zabeleži napako. Tak zapis se lahko izgubi.
