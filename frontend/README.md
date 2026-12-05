# Frontend

Spletna aplikacija v React, TypeScript, Vite in TailwindCSS. Prijava poteka prek Supabase Auth, vse ostale zahteve gredo prek API Gatewaya. Opis je v [opisu storitev](../docs/03-storitve.md#frontend).

## Kako deluje

- Igra v treh načinih, lestvice, profil in administracija (samo za vlogo admin).
- Prijavljen uporabnik pošilja `Authorization: Bearer <token>`, gost pa glavo `X-Guest-Id` (shranjena v brskalniku).
- Napake API prikaže kot obvestila toast. Ob `401` uporabnika odjavi.

## Zagon v Dockerju

```sh
docker compose up -d --build frontend
```

Aplikacija je na `http://localhost:5173` (`FRONTEND_PORT`). Nginx streže zgrajene datoteke in posreduje `/api/` na Gateway. `SUPABASE_URL` in `SUPABASE_ANON_KEY` iz korenskega `.env` se vgradita ob gradnji slike.

## Lokalni razvoj

Kopiraj `frontend/.env.example` v `frontend/.env` in vpiši vrednosti Supabase.

```sh
npm run dev -w @caloriesort/frontend
npm test -w @caloriesort/frontend
```

| Spremenljivka | Pomen |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | projekt Supabase |
| `VITE_API_BASE_URL` | pot do API, privzeto `/api` |
| `VITE_API_PROXY_TARGET` | kam razvojni strežnik posreduje `/api`, privzeto `http://localhost:3000` |

## Zgradba

| Mapa ali datoteka | Vsebina |
|---|---|
| `src/modules/` | zasloni: igra, lestvice, profil, administracija, prijava |
| `src/services/` | klici API (`api.client.ts` doda žeton ali ID gosta) |
| `src/context/AuthContext.tsx` | prijava in seja Supabase |
| `src/interfaces/`, `src/types/` | tipi odgovorov API |
| `nginx.conf` | strežnik v vsebniku |
