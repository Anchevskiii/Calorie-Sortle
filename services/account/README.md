# Account

Uporabniški profili, vloge, blokade in vabila. Prijavo in žetone ureja Supabase Auth, Account hrani lokalno kopijo uporabnika. Opis in poti so v [opisu storitev](../../docs/03-storitve.md#account).

## Kako deluje

- `PUT /users/{id}/sync`: Gateway ob prvem klicu vpiše uporabnika iz Supabase in preveri blokado.
- Uporabniško ime in e-pošta sta enolična ne glede na velike in male črke.
- Koda vabila je neobvezna in enkratna, v bazi je shranjen samo njen SHA-256 povzetek.
- Baza: `users` in `invitations`, dostop z gonilnikom `pg` in lastnimi SQL migracijami.

## Zagon v Dockerju

```sh
docker compose up -d --build account
```

Vsebnik ob zagonu izvede migracije (do 15 poskusov, dokler baza ni dosegljiva) in nato strežnik.

## Lokalni razvoj

```sh
npm run build -w @caloriesort/account
npm run db:deploy -w @caloriesort/account
npm start -w @caloriesort/account
npm test -w @caloriesort/account
```

| Spremenljivka | Pomen |
|---|---|
| `PORT` | vrata, privzeto `3001` |
| `DATABASE_URL` | baza Accounta (v `services/account/.env`) |
| `DB_POOL_MAX` | največ povezav, privzeto 5 |
| `RABBITMQ_HOST`, `RABBITMQ_PORT` | v Compose `rabbitmq:5672`, lokalno `localhost` in vrata gostitelja |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | prijava v RabbitMQ, v Compose iz korenske datoteke `.env` |

## Beleženje

Compose zažene tudi RabbitMQ. Za lokalni razvoj brez posrednika izpusti vse štiri spremenljivke RabbitMQ. Account bo zapise JSON izpisal na standardni izhod. Gradnja in testi samodejno zgradijo [skupno knjižnico](../../packages/logging/README.md).

Account ohrani `X-Correlation-ID` iz Gatewaya in ga vrne tudi ob napaki. Ob neposrednem klicu z manjkajočim, neveljavnim ali ponovljenim ID-jem ustvari UUID v4. Zapis HTTP vsebuje metodo, predlogo poti, trajanje in status. Za neprepoznane poti uporabi `/unmatched`. Ob predčasni prekinitvi zabeleži opozorilo brez statusa.

Uspešno registracijo, spremembo profila, sinhronizacijo s spremembo podatkov, blokado, odblokado, izbris računa ter ustvarjanje in preklic vabila beleži kot ločene dogodke. Ti imajo isti `correlationId` kot zahteva in vsak svoj `messageId`. V zapisih ni teles zahtev ali odgovorov, poizvedbenih parametrov, gesel, žetonov ali kod vabil.

### Preizkus z Gatewayem

V korenu projekta zaženi `docker compose up -d --build api-gateway account`. Pri privzetih vratih lahko brez prijave preveriš primer neveljavnega ID-ja uporabnika.

```sh
curl -i -H "X-Correlation-ID: 550e8400-e29b-41d4-a716-446655440000" http://localhost:3000/api/users/invalid
```

Pričakuj odgovor `400`. V vrsti `caloriesort.logs.queue` poišči dva zapisa `WARN` z ID-jem iz odgovora, enega za `api-gateway` in enega za `account`. Pri prvem branju profila prijavljenega igralca prek `GET /api/users/me` se isti ID uporabi za sinhronizacijo in branje profila.

## Zgradba

| Datoteka | Vsebina |
|---|---|
| `src/users/users.controller.ts`, `auth.controller.ts`, `invitations.controller.ts` | poti |
| `src/users/users.service.ts`, `invitations.service.ts` | pravila |
| `src/users/users.repository.ts`, `invitations.repository.ts` | poizvedbe SQL |
| `src/users/password-hasher.ts` | zgoščevanje gesel (scrypt) |
| `src/migrate/`, `prisma/migrations/` | zaganjalnik in SQL migracije |
