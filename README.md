# CalorieSortle 🍎🥤

CalorieSortle je spletna igra pri predmetu Storitveno usmerjene arhitekture. Igralec razvršča jedi in pijače po hranilni vrednosti na 100 g, npr. od najmanj do najbolj kalorične, in po oddaji vidi pravilen vrstni red, prave vrednosti in točke.

Sistem sestavlja pet mikrostoritev, API Gateway in Frontend. Storitve komunicirajo prek REST (JSON prek HTTP), vsaka ima svojo bazo PostgreSQL. Podatke o živilih uvozimo iz javnega API-ja USDA FoodData Central.

## Skupina in razdelitev dela

| | |
|---|---|
| **Ime skupine** | `Calorie Sortle` |
| **Število članov** | 3 |

| Član | Storitve, ki jih razvija | Mapa v repozitoriju | Ogrodje |
|---|---|---|---|
| Nika Varoščić | **Food Catalog Service** + **Game Engine Service** (+ Logger) | [`services/food-catalog`](services/food-catalog), [`services/game-engine`](services/game-engine), [`services/logger`](services/logger) | Fastify, NestJS |
| Miha Govedič | **Users / Account Service** + **Leaderboard & Stats Service** (+ API Gateway) | `services/account`, `services/leaderboard`, `services/api-gateway` | NestJS |
| Jan Ančevski | **Frontend** (spletna aplikacija) + **Admin Service** | `frontend`, `services/admin` | React + Vite, NestJS |

Imena map so dogovorjena v [arhitekturi](docs/01-arhitektura.md). Vsaka mapa ima svoj README z navodili za zagon.

### Tehnologije

| Del | Tehnologija |
|---|---|
| Zaledne storitve | TypeScript v skupnem npm workspaceu: **NestJS** in **Fastify** |
| Frontend | **React** + **Vite** (TypeScript) + TailwindCSS |
| Baze | **PostgreSQL 16**, vsaka storitev ima svojo bazo; dostop prek **Prisma 7** (Account: `pg` in SQL migracije) |
| Komunikacija | REST (JSON prek HTTP) |
| Avtentikacija | **Supabase Auth** (JWT, prijava z e-pošto ali Googlom) |
| Pakiranje | Docker (`node:22-alpine`, večstopenjska gradnja), skupni Docker Compose |
| Dokumentacija API | OpenAPI iz kode (`/openapi.json`, Swagger UI na `/docs`) |
| Testi | Vitest |

## Hiter zagon z Docker Compose

Zaženi Docker Desktop z Linux vsebniki. Če še nimaš datoteke `.env`, vanjo kopiraj `.env.example`. Pred zagonom izpolni vse štiri spremenljivke `RABBITMQ_*` iz spodnje tabele. Nato v korenu repozitorija izvedi:

```sh
docker compose up -d --build
```

`--build` pred zagonom zgradi slike aplikacij, `-d` pa pusti vsebnike teči v ozadju. Zaženejo se API Gateway, vseh 5 domenskih storitev z ločenimi bazami PostgreSQL ter Frontend (`http://localhost:5173`). Iz brskalnika je API dosegljiv prek Gatewaya (`http://localhost:3000`). [Preveri delovanje](http://localhost:3000/health) · [Odpri Swagger UI](http://localhost:3000/docs)

Datoteko `.env` Git prezre. V njej nastavi tudi ključe za funkcije, ki jih potrebuješ.

| Spremenljivka | Za kaj | Brez nje |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | prijava v Frontendu in preverjanje žetonov na Gatewayu | deluje samo igra gosta |
| `USDA_API_KEY` | iskanje in uvoz živil iz USDA | iskanje in uvoz vrneta `503`, igra deluje |
| `GATEWAY_PORT`, `FRONTEND_PORT` | vrata na gostitelju | `3000` in `5173` |
| `RABBITMQ_PORT`, `RABBITMQ_MANAGEMENT_PORT` | vrata za AMQP in upravljalni vmesnik na gostitelju | obvezno nastavi, npr. `5672` in `15672` |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | lokalni uporabnik ob prvi inicializaciji nosilca | obvezno izberi uporabniško ime in geslo |

RabbitMQ se zažene s celotnim okoljem ali samostojno z `docker compose up -d --wait rabbitmq`. Vsebniki se povežejo na `rabbitmq:5672`. Pri zgornjem primeru vrat lokalne aplikacije uporabijo `localhost:5672`, [upravljalni vmesnik](http://localhost:15672) pa je na vratih 15672. Sprememba gesla v `.env` ne spremeni gesla že ustvarjenega uporabnika.

Ob zagonu Compose s kavljem `post_start` uvozi [nastavitve za beleženje](rabbitmq/definitions.json). Izmenjevalnik `caloriesort.logs` tipa `fanout` usmeri sporočila v trajno vrsto `caloriesort.logs.queue`. Podatki se ohranijo na nosilcu `rabbitmq-data`.

Zagon posamezne storitve brez Dockerja je opisan v README v njeni mapi.

| Ukaz | Kdaj ga uporabiš |
|---|---|
| `docker compose build` | Zgradi slike aplikacij. Tekoči vsebniki še naprej uporabljajo dosedanje slike. |
| `docker compose up -d` | Zažene okolje. Ustvari manjkajoče vsebnike in po potrebi zamenja tiste, katerih slika ali konfiguracija se je spremenila. Uporabi ga tudi po `down`. |
| `docker compose ps -a` | Prikaže stanje vseh vsebnikov projekta, tudi ustavljenih. |
| `docker compose logs -f account` | Sproti prikazuje dnevnik storitve Account. S `Ctrl+C` zaključiš spremljanje, storitev teče naprej. |
| `docker compose stop` | Začasno ustavi vsebnike in jih ohrani za naslednji zagon. |
| `docker compose start` | Po `stop` znova zažene iste vsebnike z obstoječo konfiguracijo. |
| `docker compose restart account` | Ponovno zažene obstoječi vsebnik Account. Po spremembi njegove kode uporabi `docker compose up -d --build account`. |
| `docker compose down` | Ustavi in odstrani vsebnike ter omrežje projekta. Poimenovani nosilci baz se ohranijo. Dodatek `-v` izbriše tudi nosilce in podatke v njih. |

## Igra

Povzetek za igralca. Podrobna pravila, robni primeri, nastavitve in odločitve so v [logiki igre](docs/02-logika-igre.md).

### Potek runde

1. Igra prikaže **5 živil** (jedi ali pijače), **kriterij** (npr. *"Razvrsti po beljakovinah"*) in **težavnost** runde.
2. Igralec jih z vlečenjem razvrsti od najmanjše do največje vrednosti.
3. Po oddaji igra prikaže **pravilen vrstni red**, **prave vrednosti** in **točke**, nato naslednjo rundo.

Prave vrednosti pozna samo strežnik, zato jih igralec pred oddajo ne more prebrati.

### Kriteriji

Vse vrednosti so izražene **na 100 g** živila.

| Kriterij | Ključ v API | Enota |
|---|---|---|
| Kalorije (energija) | `calories` | kcal |
| Beljakovine | `protein` | g |
| Maščobe | `fat` | g |
| Sladkor | `sugar` | g |
| Vlaknine | `fiber` | g |

### Načini igre

Igralec izbere način. Pri klasičnem načinu in igri na čas lahko s kljukicami izbere tudi, po katerih kriterijih želi razvrščati (privzeto vsi).

| | **Klasični** | **Na čas** | **Dnevni izziv** |
|---|---|---|---|
| Kako poteka | Runde si sledijo, dokler ima igralec življenja | V **60 sekundah** razvrsti čim več rund | **3 runde**, enake za vse igralce |
| Življenja | **3**, runda, ki ni v celoti pravilna, stane eno | brez | brez |
| Konec igre | ko ostane brez življenj | ko poteče čas (trenutna razporeditev se samodejno odda) | po 3. rundi |
| Težavnost | narašča | narašča | lahka → srednja → težka |
| Kriteriji | izbere igralec | izbere igralec | vsaka runda drug, določen za ta dan |
| Točke | vsota rund | vsota rund: več rund in boljša razvrstitev = več točk | vsota rund, največ 45 |
| Posebnost | | čas meri strežnik | igra se ga lahko **enkrat na dan**, ima dnevno lestvico |

**"Končaj igro"** igro predčasno opusti: napredek se izgubi in igra se ne šteje na lestvico.

### Težavnost

Runda je težja, ko so si vrednosti živil bližje. Šteje najbližji par sosednjih živil, ko so urejena po vrednosti.

| Stopnja | Najmanjša razlika med sosednjima živiloma | Množitelj točk |
|---|---|---|
| Lahka | ≥ 40 % | ×1 |
| Srednja | 15–40 % | ×1,5 |
| Težka | < 15 % | ×2 |

V klasičnem načinu in igri na čas so runde 1–3 lahke, 4–6 srednje, od 7. naprej težke.

### Točkovanje

- V celoti pravilno razvrščena runda: **10 točk**, delno pravilna: **2 točki** za vsako živilo na pravem mestu.
- Točke runde se pomnožijo z množiteljem težavnosti. Rezultat igre je vsota rund.

| Rezultat runde (5 živil) | Lahka ×1 | Srednja ×1,5 | Težka ×2 |
|---|---|---|---|
| Vse pravilno | 10 | 15 | 20 |
| 3 na pravem mestu | 6 | 9 | 12 |
| 2 na pravem mestu | 4 | 6 | 8 |
| 1 na pravem mestu | 2 | 3 | 4 |
| Nobeno | 0 | 0 | 0 |

### Kategorije živil

| Kategorija | Emoji | Primeri |
|---|---|---|
| Sadje | 🍎 | jabolko, banana, jagode |
| Zelenjava | 🥦 | korenje, brokoli, paradižnik |
| Stročnice | 🫘 | fižol, leča, čičerika |
| Žita in pekovski izdelki | 🍞 | kruh, riž, testenine |
| Mlečni izdelki in jajca | 🥛 | mleko, jogurt, sir, jajce |
| Meso in ribe | 🍗 | piščanec, govedina, losos |
| Oreški in semena | 🥜 | mandlji, orehi, sončnična semena |
| Olja in maščobe | 🫒 | oljčno olje, maslo |
| Sladice in prigrizki | 🍫 | čokolada, piškoti, čips |
| Jedi | 🍕 | pica, lazanja, hamburger |
| Brezalkoholne pijače | 🧃 | pomarančni sok, kola |
| Alkoholne pijače | 🍺 | pivo, vino |

Vsako živilo ima svoj emoji, ki ga uporabniški vmesnik prikaže namesto slike.

## Dokumentacija

Podrobni dokumenti so v mapi [docs](docs/README.md), tehnični opis posamezne storitve v README v njeni mapi, dokumentacija API pa na `/docs` in `/openapi.json` vsake storitve.

- [01 – Arhitektura](docs/01-arhitektura.md) · [02 – Logika igre](docs/02-logika-igre.md) · [03 – Storitve](docs/03-storitve.md) · [04 – Načrt](docs/04-nacrt.md)
- [05 – Odprta vprašanja](docs/05-odprta-vprasanja.md) · [06 – API-poti v NestJS](docs/06-nestjs-api.md)
- [07 – Beleženje prek RabbitMQ](docs/07-belezenje.md) · [Zakaj skupna knjižnica](docs/adr/09-sistem-skupno-belezenje.md) · [Uporaba paketa](packages/logging/README.md)
- [Arhitekturne odločitve (ADR)](docs/adr/README.md) · [Navodila za agente](AGENTS.md)
