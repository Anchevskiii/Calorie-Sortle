# CalorieSort 🍎🥤

CalorieSort je projekt spletne igre pri predmetu Storitveno usmerjene arhitekture. Igralec razvršča jedi in pijače glede na hranilno vrednost na 100 g, na primer od najmanj do najbolj kalorične.

Projekt razvijamo v TypeScriptu v skupnem npm workspaceu. V repozitoriju so vse zaledne storitve (`api-gateway`, `account`, `leaderboard`, `food-catalog`, `game-engine`, `admin`) ter spletni vmesnik (`frontend` v React + TypeScript + TailwindCSS s Supabase Auth).

## Hiter zagon z Docker Compose

Zaženi Docker Desktop z Linux vsebniki. Za prvi zagon ali po spremembi kode v korenu repozitorija izvedi:

```sh
docker compose up -d --build
```

`--build` pred zagonom zgradi slike aplikacij, `-d` pa pusti vsebnike teči v ozadju. Zaženejo se API Gateway, vseh 5 domenskih storitev z ločenimi bazami PostgreSQL ter Frontend (`http://localhost:5173`). Iz brskalnika je API dosegljiv prek Gatewaya (`http://localhost:3000`). [Preveri delovanje](http://localhost:3000/health) · [Odpri Swagger UI](http://localhost:3000/docs)

| Ukaz | Kdaj ga uporabiš |
|---|---|
| `docker compose build` | Zgradi slike aplikacij. Tekoči vsebniki še naprej uporabljajo dosedanje slike. |
| `docker compose up -d` | Zažene okolje. Ustvari manjkajoče vsebnike in po potrebi zamenja tiste, katerih slika ali konfiguracija se je spremenila. Uporabi ga tudi po `down`. |
| `docker compose ps -a` | Prikaže stanje vseh vsebnikov projekta, tudi ustavljenih. |
| `docker compose logs -f account` | Sproti prikazuje dnevnik storitve Account. S `Ctrl+C` zaključiš spremljanje, storitev teče naprej. |
| `docker compose stop` | Začasno ustavi vsebnike in jih ohrani za naslednji zagon. |
| `docker compose start` | Po `stop` znova zažene iste vsebnike z obstoječo konfiguracijo. |
| `docker compose restart account` | Ponovno zažene obstoječi vsebnik Account. Po spremembi njegove kode uporabi `docker compose up -d --build account`. |
| `docker compose down` | Ustavi in odstrani vsebnike ter omrežje projekta. Poimenovana nosilca obeh baz se ohranita. Dodatek `-v` izbriše tudi nosilca in podatke v njiju. |

## Dokumentacija

- [Lokalni razvoj in nastavitve](docs/lokalno.md)
- [Arhitektura in komunikacija](docs/arhitektura.md)
- [Potek in pravila igre](docs/igra.md)
- [Ciljne storitve, API in vir podatkov](docs/storitve.md) · [Pogodbe za prvo implementacijo](docs/api.md)
- [Dodajanje API-poti v NestJS](docs/nestjs-api.md)
- [Načrt dela](docs/nacrt.md) · [Razdelitev dela](docs/skupina.md) · [Odprta vprašanja](docs/odprta-vprasanja.md)
