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

## Zgradba

| Datoteka | Vsebina |
|---|---|
| `src/users/users.controller.ts`, `auth.controller.ts`, `invitations.controller.ts` | poti |
| `src/users/users.service.ts`, `invitations.service.ts` | pravila |
| `src/users/users.repository.ts`, `invitations.repository.ts` | poizvedbe SQL |
| `src/users/password-hasher.ts` | zgoščevanje gesel (scrypt) |
| `src/migrate/`, `prisma/migrations/` | zaganjalnik in SQL migracije |
