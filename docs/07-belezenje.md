# Beleženje prek RabbitMQ

Pogodba za [nalogo 4](naloge/naloga-4.md). [Gateway](../services/api-gateway/README.md#beleženje) prek [skupne knjižnice](../packages/logging/README.md) v [RabbitMQ](../rabbitmq/definitions.json) objavlja zapis ob zagonu in zapise o zahtevah HTTP. Glavo `X-Correlation-ID` posreduje internim storitvam in jo vrne odjemalcu. Enako beležita [Food Catalog](../services/food-catalog/README.md#beleženje) in [Game Engine](../services/game-engine/README.md#beleženje), zapise pa prevzema [Logger](../services/logger/README.md). Tudi Account beleži zahteve HTTP ter spremembe računov in vabil, [Admin](../services/admin/README.md#beleženje) pa zahteve HTTP, administratorska dejanja, opozorila nadzorne plošče in prenos glave `X-Correlation-ID` naprej do internih storitev. [Preizkus z Accountom](../services/account/README.md#preizkus-z-gatewayem) pokaže, kako po istem ID-ju povežemo zapise Gatewaya in Accounta. [Leaderboard](../services/leaderboard/README.md#beleženje) beleži zahteve HTTP ter uspešne vpise in izbrise rezultatov. Klici za igro, vključno s pošiljanjem rezultatov, ostanejo na HTTP.

## Vloga skupne knjižnice

Ko se zapisi več iger prepletajo, jih po `correlationId` povežemo s posamezno zahtevo. [Skupna knjižnica](../packages/logging/README.md) v NestJS in Fastify pripravi enako obliko sporočila in upravlja povezavo z RabbitMQ. Vsaka aplikacija izbere dogodke, ki jih beleži, ter posreduje ID čez meje procesa. [ADR 09](adr/09-sistem-skupno-belezenje.md) pojasnjuje izbiro skupnega paketa in posledice za gradnjo ter dostavo zapisov.

## Povezava in objava

[Shema sporočilnega sistema](01-arhitektura.md#rabbitmq-in-beleženje) prikazuje vseh šest pošiljateljev, izmenjevalnik, vrsto in Logger.

| Nastavitev | Vrednost |
|---|---|
| AMQP v Compose | `RABBITMQ_HOST=rabbitmq`, `RABBITMQ_PORT=5672` |
| AMQP pri lokalnem razvoju | `RABBITMQ_HOST=localhost`, vrata iz `RABBITMQ_PORT` v korenskem `.env` |
| Prijava in virtualni gostitelj | `RABBITMQ_USER`, `RABBITMQ_PASSWORD` iz `.env`, virtualni gostitelj `/` |
| Izmenjevalnik | `caloriesort.logs`, trajni `fanout`, prazen usmerjevalni ključ |
| Vrsta za Logger | `caloriesort.logs.queue`, trajna |
| Sporočilo | En objekt JSON v UTF-8, `contentType=application/json`, `persistent=true` |

Pri vključitvi storitev mora Compose vsaki posebej posredovati nastavitve AMQP. Vrata gostitelja se lahko razlikujejo od notranjih vrat 5672. `RABBITMQ_MANAGEMENT_PORT` je namenjen le upravljanju.

## Sledenje zahtevi

Gost začne klasično igro. V tem primeru Gateway ustvari UUID, ki je na diagramu skrajšan v `C`. Polne puščice prikazujejo klice HTTP, črtkane odgovore, odprte puščice proti RabbitMQ pa asinhrone objave. Vrstni red prihoda sporočil v vrsto se lahko razlikuje.

```mermaid
sequenceDiagram
    participant F as Frontend
    participant G as Gateway
    participant E as Game Engine
    participant K as Food Catalog
    participant R as RabbitMQ
    F->>G: POST /api/games
    Note over G: Ustvari C
    G->>E: POST /games<br/>X-Correlation-ID = C
    E->>K: GET /foods/sample<br/>X-Correlation-ID = C
    K--)R: Izbor živil · C
    K-->>E: Živila za rundo
    E--)R: Ustvarjena igra · C
    E-->>G: Prva runda
    G--)R: Uspešen klic · C
    G-->>F: Prva runda<br/>X-Correlation-ID = C
```

Igralec prejme rundo, tudi če Logger še ni prevzel nobenega zapisa. Trije zapisi imajo isti `correlationId` in tri različne vrednosti `messageId`.

1. Gateway pred preverjanjem prijave prebere glavo `X-Correlation-ID`. Če manjka ali ni en sam veljaven UUID, ustvari UUID v4. Izbrani ID vrne tudi v glavi odgovora ob uspehu ali napaki.
2. Gateway isti ID pošlje ob sinhronizaciji uporabnika z Accountom in ob posredovanju zahteve ciljni storitvi. Admin in Game Engine ga preneseta na vse nadaljnje interne klice. Vsaka storitev ob neposrednem klicu brez veljavnega ID-ja ustvari svojega.
3. Vsi zapisi iste zahteve vsebujejo isti `correlationId` v JSON in v lastnosti sporočila AMQP. Za vsako posamezno sporočilo pošiljatelj ustvari ločen UUID v lastnosti AMQP `messageId`. Ob ponovni objavi istega zapisa ga ohrani.
4. Samostojno opravilo v ozadju brez izvorne zahteve ustvari nov ID in ga prenese na svoje interne klice.

## Oblika zapisa

[Shema JSON](log-entry.schema.json) vsebuje primer veljavnega sporočila v `examples[0]`. Vsak zapis vsebuje čas dogodka `timestamp` v UTC, raven `level`, ime storitve `service`, `correlationId` in kratek opis `message`.

Za HTTP sta obvezna še metoda in URL brez parametrov poizvedbe. Opravila brez zahteve obe polji izpustijo. Ob zaključku zahteve dodamo znano kodo odgovora in trajanje v milisekundah. Uspešne zahteve označimo z `INFO`, napake 4xx z `WARN` in napake 5xx z `ERROR`. Izpustimo gesla, žetone, ključe API, piškotke ter telesa zahtev in odgovorov.

Ob izpadu posrednika storitev zapiše napako lokalno in poskusi ponovno vzpostaviti povezavo. Napaka beleženja ne prekine igre.

## Prevzem v Loggerju

```mermaid
sequenceDiagram
    participant O as Odjemalec
    participant L as Logger
    participant Q as Vrsta RabbitMQ
    participant B as Baza Loggerja
    O->>L: POST /logs
    loop Dokler so v vrsti zapisi
        L->>Q: Zahtevaj naslednji zapis
        Q-->>L: Sporočilo z messageId
        L->>B: Shrani, če messageId še ne obstaja
        alt Zapis je shranjen ali že obstaja
            B-->>L: Potrditev
            L->>Q: ACK
        else Napaka baze
            B-->>L: Zapis ni uspel
            L->>Q: NACK z requeue=true
            break Prekinitev prenosa
                L-->>O: Napaka pri prenosu
            end
        end
    end
    L-->>O: Prenos končan, vrsta je prazna
```

| Klic | Učinek |
|---|---|
| `POST /logs` | Ob klicu prevzema zapise do prazne vrste. Vsak zapis potrdi v RabbitMQ šele po uspešnem zapisu v lastno bazo. |
| `GET /logs/{datumOd}/{datumDo}` | Vrne zapise po času prenosa v bazo (`importedAt`), ki ga Logger hrani poleg izvornega `timestamp`. Datuma sta v obliki `YYYY-MM-DD` (UTC), oba dneva sta vključena. Zapisi so razvrščeni po `timestamp`. |
| `DELETE /logs` | Izbriše samo zapise v Loggerjevi bazi. Čakajoča sporočila ostanejo v vrsti. |

Logger med klici ne prazni vrste. Ob napaki baze vrne nepotrjen zapis v vrsto in prekine prenos. Ob ponovni dostavi že shranjenega `messageId` potrdi prevzem brez podvajanja. Po `correlationId` ne odstranjuje dvojnikov, saj si ga deli več zapisov.

## Skupinski preizkus

V izoliranem okolju s prazno vrsto pošljemo `POST /api/games` z znanim UUID v glavi `X-Correlation-ID` in veljavno glavo gosta. Preverimo isti ID v odgovoru. Pred prevzemom zapisi čakajo v vrsti. Po `POST /logs` z datumskim razponom okoli časa prenosa preverimo zapise Gatewaya, Game Engina in Food Cataloga z istim ID-jem. Ponovni prevzem brez novih dogodkov ne podvoji zapisov.
