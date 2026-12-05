# Avtentikacija s Supabase Auth, žeton preveri Gateway

## Kontekst in problem

[Naloga 3](../naloge/naloga-3.md) zahteva preverjanje istovetnosti z žetoni: lastni JWT (možnost A) ali SSO ponudnik z osveževanjem žetona (možnost B). Igra mora delovati tudi brez prijave, administratorske poti pa samo za admina.

## Obravnavane možnosti

* Možnost A: Account izdaja lastne JWT, storitve si delijo skrivnost
* Možnost B: Supabase Auth (e-pošta in geslo, Google), žeton preverimo z javnimi ključi ponudnika (JWKS)
* Možnost B z drugim ponudnikom (npr. Auth0, Okta)

## Odločitev

Izbrana možnost: "Supabase Auth", ker ponuja prijavo z e-pošto in Googlom, knjižnica `supabase-js` sama osvežuje žeton, javni ključi (JWKS) pa omogočijo preverjanje brez deljene skrivnosti.

- Frontend se prijavi pri Supabase in pošilja `Authorization: Bearer <token>`.
- Gateway preveri podpis, izdajatelja in čas veljavnosti (JWKS iz `SUPABASE_URL` ali `SUPABASE_JWT_SECRET`). Neveljaven ali potekel žeton vrne `401`.
- Vloga: `app_metadata.role = admin` pomeni admina, sicer igralca. Ime: `user_metadata.username` (pri Googlu `full_name`), sicer del e-pošte.
- Ob prvem klicu Gateway vpiše uporabnika v Account (`PUT /users/{id}/sync`). Blokiran uporabnik dobi `403`.
- Storitvam Gateway posreduje `X-User-Id`, `X-User-Name` in `X-User-Role`. Iste glave iz brskalnika zavrže.
- Neprijavljen igralec na `/api/games/**` je gost z ID-jem `guest-…` iz glave `X-Guest-Id`.
- Odprto je, ali žeton preverja tudi vsaka storitev ([odprta vprašanja](../05-odprta-vprasanja.md)).

### Posledice

* Dobro, ker gesel in izdaje žetonov ne hranimo sami in ker Google prijava ne potrebuje lastnega strežnika.
* Dobro, ker je preverjanje na enem mestu in storitvam ni treba poznati Supabase.
* Slabo, ker storitve zaupajo glavam Gatewaya: kdor bi do storitve prišel mimo Gatewaya, bi glave lahko ponaredil.
* Slabo, ker projekt Supabase upravlja en račun, zato ostali člani potrebujejo povabilo v organizacijo.
