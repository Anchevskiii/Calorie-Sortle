# Navodila za delo v repozitoriju CalorieSort

- Od prve spremembe uporabljaj namensko vejo za storitev, funkcionalnost ali skupno infrastrukturo. Privzeta ciljna veja za pull requeste je `development`. Tudi vključitev v `main` poteka prek pull requesta. V eni veji je lahko več majhnih commitov.
- Nove veje poimenuj izključno po vsebini. Za funkcionalnost ali skupno infrastrukturo uporabi `feature/<opis>` (npr. `feature/docker-compose`), za razvoj posamezne storitve `service/<ime>` (npr. `service/account`), za spremembe dokumentacije pa `docs/<opis>` (npr. `docs/restructure`). Uporabi male angleške črke in besede loči z vezajem.
- Imena vej, sporočila commitov ter naslovi in opisi pull requestov naj opisujejo spremembo. Izpusti imena agentov, podpise orodij in samodejne pripise o avtorstvu agentov.
- Projektno dokumentacijo in uporabniku prikazane podatke piši v slovenščini. Kodo, komentarje, tehnične identifikatorje, poti API in sporočila commitov piši v angleščini. Npr. ključ `protein` ima prikazno ime »Beljakovine«.
- Vse aplikacije sodijo v skupni npm workspace s korenskim zaklepom odvisnosti. Ohrani samostojno gradnjo, zagon in vsebnik vsake aplikacije, vključno s frontendom.
- Pred dodajanjem funkcije preveri [potek igre](docs/02-logika-igre.md) in [odprta vprašanja](docs/05-odprta-vprasanja.md). Odprto pravilo najprej uskladi z lastniki prizadetih storitev.

- Pred spremembo preberi [opis igre](docs/02-logika-igre.md), [razdelitev dela](README.md#skupina-in-razdelitev-dela), [načrt](docs/04-nacrt.md) in besedilo ustrezne [naloge](docs/naloge/). Upoštevaj razliko med trenutno fazo in ciljno zasnovo.
- Pri delu Mihe Govediča spreminjaj Gateway, Account, Leaderboard in zanje potrebne skupne nastavitve. Spremembo pogodbe z Game Enginom, Adminom ali Frontendom zapiši v [opis storitev in API](docs/03-storitve.md) in označi, kateri odjemalec jo mora prevzeti.
- Sledi enemu dogovorjenemu koraku naenkrat. Pred spremembami preveri stanje Gita in ohrani obstoječe delo drugih članov. V opis commita vključi zaključeno spremembo.
- Vsaka aplikacija se mora dati zgraditi in zagnati posebej. Domenska logika sodi v lastniško storitev. Med storitvami uporabljaj dokumentirane omrežne pogodbe. Vsaka storitev izvaja migracije in poizvedbe izključno nad svojo bazo.
- Ob spremembi poti posodobi validacijo, odzive in OpenAPI prizadete aplikacije. Na Gateway dodaj le izrecno dogovorjene javne kombinacije metode in poti. JWT uvedi v mejniku za nalogo 3.
- Pri dodajanju API-poti v aplikaciji NestJS uporabi [skupni vodič](docs/06-nestjs-api.md).
- Ob spremembi podatkovnega modela preveri migracijo na prazni in obstoječi bazi ter ponovljivost seederja (README storitve). Lokalne poverilnice hrani v prezrti datoteki okolja.
- Pred zaključkom koraka izvedi njegovo preverjanje iz načrta, gradnjo in ustrezne teste prizadetih aplikacij. Za omrežne spremembe preveri dejanski tok v Compose. Poročaj, katere ukaze si izvedel in katera skupinska integracija še čaka.
