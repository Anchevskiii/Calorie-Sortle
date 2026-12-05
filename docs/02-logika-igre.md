# Logika igre

Podroben opis pravil igre, robnih primerov in odločitev. Povzetek za igralca je v [README](../README.md#igra). Pravila izvaja **Game Engine** ([kje v kodi](../services/game-engine/README.md#kje-so-pravila-v-kodi)), živila za runde izbira **Food Catalog** ([izbor živil](../services/food-catalog/README.md#izbor-živil-za-rundo-get-foodssample)).

Arhitekturne odločitve (ogrodja, baze, povezave med storitvami) so v [ADR-jih](adr/README.md).

---

## 1. Pojmi

| Pojem | Pomen |
|---|---|
| **Kriterij** | Po čem igralec razvršča: kalorije, beljakovine, maščobe, sladkor ali vlaknine. Vse vrednosti so na 100 g. |
| **Kategorija** | Skupina živil (sadje, pijače …). Na igro ne vpliva, uporablja se za prikaz in urejanje kataloga. |
| **Runda** | 5 živil in en kriterij. Igralec živila razvrsti od najmanjše do največje vrednosti. |
| **Igra** | Zaporedje rund v enem načinu (klasični, na čas, dnevni izziv). |
| **Težavnost runde** | Kako blizu so si vrednosti živil v rundi: lahka, srednja ali težka. |
| **Poskus dnevnega izziva** | Vsak igralec lahko dnevni izziv začne enkrat na dan. |

## 2. Potek igre po korakih

| Korak | Kaj vidi oziroma naredi igralec | Kaj naredi strežnik |
|---|---|---|
| Izbira igre | Izbere način. Pri klasičnem načinu in igri na čas po želji odkljuka kriterije. | Game Engine ustvari igro, prejšnjo nedokončano igro igralca opusti (§ 9). Pri dnevnem izzivu preveri, da igralec danes še ni igral. |
| Začetek runde | Vidi 5 živil (slovensko ime in emoji), kriterij z enoto in težavnost. | Game Engine od Food Cataloga dobi živila z vrednostmi, jih shrani in igralcu pošlje rundo **brez vrednosti**. |
| Oddaja | Razvrsti živila in odda vrstni red. Pri igri na čas se ob 0 s odda samodejno. | Game Engine preveri oddajo (§ 7), izračuna točke (§ 8) in življenja. |
| Rezultat runde | Vidi pravilen vrstni red, vrednosti na 100 g in točke. | V istem odgovoru pošlje že naslednjo rundo, zato frontend ne potrebuje dodatne zahteve. |
| Konec igre | Vidi končni rezultat in odpre lestvico. | Ko se igra konča po pravilih, Game Engine v ozadju pošlje rezultat Leaderboardu (§ 9). |

## 3. Načini igre

### 3.1 Klasični način
- Igralec ima **3 življenja** (nastavljivo).
- Vsaka runda, ki **ni v celoti pravilna**, stane eno življenje. Ena napaka pomeni vsaj dve živili na napačnem mestu, ker zamenjava vedno premakne dve.
- Delno pravilna runda vseeno prinese točke (§ 8).
- Igra se konča, ko igralec ostane brez življenj. Časovne omejitve ni.
- Težavnost narašča: runde 1–3 lahke, 4–6 srednje, od 7. naprej težke (§ 6).

### 3.2 Igra na čas
- Igra traja **60 sekund** (nastavljivo). Konec (`endsAt`) določi **strežnik** ob začetku igre, zato ga brskalnik ne more podaljšati. Čas začne teči šele, ko je prva runda pripravljena.
- Ni življenj. Napačna runda prinese manj točk, igra pa teče naprej.
- Točke so vsota rund: več rešenih rund in boljša razvrstitev pomenita več točk. Ker težavnost narašča kot pri klasičnem načinu, so poznejše runde vredne več.
- **Ob izteku časa frontend samodejno odda trenutno razporeditev kartic.** Strežnik sprejme oddajo še **2 s po izteku** (zakasnitev omrežja) in jo točkuje normalno. Nato se igra konča.
- Oddaja, ki pride več kot 2 s po izteku, se zavrne (`409`), igra pa se zaključi.
- Če brskalnik ne pošlje ničesar (npr. igralec zapre zavihek), igro zaključi **opravilo v ozadju** (vsakih ~30 s). Runda, ki je bila takrat odprta, se ne točkuje.
- Preostali čas je v stanju igre (`remainingSeconds`), da ga frontend lahko prikazuje.

### 3.3 Dnevni izziv
- **3 runde**, vsaka z **drugim kriterijem**, težavnost **lahka → srednja → težka**.
- **Enak za vse igralce:** ista živila v istem vrstnem redu prikaza.
- **En poskus na dan.** Poskus se porabi **ob začetku**, ne ob koncu. Tako igralec ne more izziva opustiti in začeti znova z že znanimi odgovori. Poskus ostane porabljen tudi, če igralec igro konča predčasno.
- Brez življenj in brez časovne omejitve: vse tri runde se odigrajo.
- Točke so vsota rund z množitelji težavnosti, največ **10 + 15 + 20 = 45**.
- **Dan** se šteje po časovnem pasu **Europe/Ljubljana** (nastavljivo z `DAILY_TIMEZONE`). Ob 23.30 UTC je v Ljubljani že naslednji dan.
- Rezultat se šteje za dan, ko je igralec izziv **začel** (`challengeDate`), tudi če ga konča po polnoči.

**Kako izziv nastane:**
1. Prvi igralec, ki tisti dan odpre `GET /games/daily` ali začne dnevno igro, sproži nastanek.
2. Game Engine izbere 3 različne kriterije z naključnim generatorjem, ki ima **datum za seme**, zato so kriteriji za isti dan vedno enaki.
3. Za vsako rundo dobi živila od Food Cataloga (lahka, srednja, težka), brez ponavljanja živil med rundami.
4. Celoten izziv (živila, vrednosti, pravilni vrstni redi) shrani v bazo. Vsi naslednji igralci dobijo iste runde iz baze, tudi če se katalog medtem spremeni.

**Admin:**
- Z `PUT /games/daily/{date}` lahko izziv za izbrani dan nastavi ročno (3 runde: kriterij in 5 živil). Težavnost vsake runde se **izračuna iz vrednosti**, zato ni nujno lahka → srednja → težka. Vrednosti v rundi morajo biti različne. Živila se prikažejo v naključnem vrstnem redu.
- Z `DELETE /games/daily/{date}` izziv odstrani. Ob naslednji zahtevi nastane nov.
- Nastavitev in brisanje sta mogoča **samo, dokler izziva še nihče ni začel**. Sicer bi igralci istega dne igrali različne izzive in dnevna lestvica ne bi bila poštena.

## 4. Izbira kriterijev
- Pri klasičnem načinu in igri na čas igralec v seznamu **odkljuka enega ali več kriterijev**. Privzeto so izbrani vsi.
- Kriterij vsake runde se **naključno izbere med odkljukanimi**. Če je odkljukan en sam, je kriterij fiksen.
- Pri dnevnem izzivu so kriteriji vnaprej določeni.
- Vse igre se štejejo na **skupno lestvico** svojega načina, ne glede na izbrane kriterije.

**Zakaj ni vode:** v prvi zasnovi je bila med kriteriji tudi voda. Odstranili smo jo, ker ima večina živil 60–95 g vode. V lahki rundi je lahko samo eno tako živilo, ostala morajo biti iz redkih skupin z malo vode, zato lahkih rund skoraj ni mogoče sestaviti. Namesto nje so med kriteriji maščobe.

## 5. Sestava runde
- Runda ima **5 živil** (nastavljivo, 3–8).
- V rundi **ne smeta biti dve živili z enako vrednostjo**, sicer pravilni vrstni red ne bi bil enoličen.
- V isti igri se **živilo ne ponovi**. Game Engine Food Catalogu pošlje že prikazana živila (`excludeIds`). Če različnih živil zmanjka (npr. v dolgi igri ali če admin skrije večino živil), se ponovitve dovolijo. Šele če tudi to ne zadošča, igralec dobi napako.
- Živila se prikažejo v **naključnem vrstnem redu**.
- Game Engine shrani **posnetek** živil z vrednostmi. Če admin pozneje popravi živilo, se že prikazana runda in njene točke ne spremenijo.
- Vrednosti pozna samo strežnik. Igralec jih vidi šele v odgovoru na oddajo, baza živil pa ni javna (le seznam kriterijev).
- Skrita živila (`isActive = false`) se v igri ne pojavijo.

## 6. Težavnost

### 6.1 Definicija
Živila uredimo po vrednosti in za vsak sosednji par izračunamo **relativno razliko glede na večjo vrednost**:

```
razlika = (večja − manjša) / večja
```

Težavnost določa **najmanjša** takšna razlika, torej najtežji par v rundi.

| Stopnja | Najmanjša razlika | Množitelj točk |
|---|---|---|
| Lahka | ≥ 40 % | ×1 |
| Srednja | 15–40 % | ×1,5 |
| Težka | < 15 % | ×2 |

| Primer (beljakovine, g) | Razlike med sosedi | Najmanjša | Težavnost |
|---|---|---|---|
| 1 · 5 · 12 · 25 · 60 | 80 %, 58 %, 52 %, 58 % | 52 % | lahka |
| 0,3 · 3,4 · 13 · 25 · 31 | 91 %, 74 %, 48 %, 19 % | 19 % | srednja |
| 9 · 20 · 21 · 25 · 31 | 55 %, 5 %, 16 %, 19 % | 5 % | težka |

**Zakaj relativna in ne absolutna razlika:**
- Ljudje razmerja ocenjujemo lažje kot razlike: 1 g in 5 g vlaknin zlahka ločimo (petkrat več), 500 in 504 kcal skoraj ne, čeprav je absolutna razlika pri obeh 4.
- Isto pravilo deluje za vse kriterije: kalorije gredo do ~900, vlaknine do ~30 g.
- Deljenje z **večjo** vrednostjo pomeni, da vrednost 0 (npr. 0 g sladkorja pri mesu) nikoli ne povzroči deljenja z 0.

### 6.2 Potek težavnosti

| Način | Potek |
|---|---|
| Klasični in na čas | runde 1–3 lahke, 4–6 srednje, od 7. naprej težke (stopnja višje vsake 3 runde, nastavljivo) |
| Dnevni izziv | 1. runda lahka, 2. srednja, 3. težka |

### 6.3 Ko zahtevane težavnosti ni mogoče sestaviti
Pri nekaterih kriterijih in naboru živil zahtevane težavnosti ni mogoče doseči. Takrat:
1. Game Engine najprej poskusi **drug odkljukan kriterij**.
2. Če je odkljukan samo en, uporabi **najbližjo težavnost**, ki jo vrne Food Catalog.
3. Igralec vedno vidi in dobi točke za **dejansko** težavnost runde.

Na trenutnem katalogu (150 živil, brez vode) se zahtevana težavnost najde v ~100 % primerov za vse kriterije.

## 7. Oddaja in preverjanje

| Preverjanje | Odgovor ob napaki |
|---|---|
| Igra obstaja in je **igralčeva** (tuja igra se obravnava, kot da ne obstaja) | `404` |
| Igra je še aktivna | `409` |
| Pri igri na čas: oddaja je prišla najkasneje 2 s po izteku | `409`, igra se konča |
| Številka runde je trenutna runda | `409` |
| Runda še ni odgovorjena (dvojna oddaja se ne šteje dvakrat) | `409` |
| Oddani vrstni red vsebuje **natanko živila runde, vsako enkrat** | `400` |

Oddaja runde in posodobitev igre (točke, življenja, številka runde) se shranita v **eni transakciji**, s pogojem, da runda še ni odgovorjena.

## 8. Točkovanje
- V celoti pravilna runda: **10 točk**.
- Delno pravilna runda: **2 točki** za vsako živilo na pravem mestu.
- Točke runde se pomnožijo z **množiteljem težavnosti** in zaokrožijo na celo število.
- **Rezultat igre je vsota točk vseh rund.**

| Rezultat runde (5 živil) | Lahka ×1 | Srednja ×1,5 | Težka ×2 |
|---|---|---|---|
| Vse pravilno | 10 | 15 | 20 |
| 3 na pravem mestu | 6 | 9 | 12 |
| 2 na pravem mestu | 4 | 6 | 8 |
| 1 na pravem mestu | 2 | 3 | 4 |
| Nobeno | 0 | 0 | 0 |

4 od 5 na pravem mestu ni mogoče, ker zamenjava premakne vsaj dve živili.

**Primer klasične igre:** pravilna lahka runda (10), nato tri delno pravilne runde s 3 živili na pravem mestu: lahka (6), lahka (6), srednja (9). Igralec izgubi vsa 3 življenja, rezultat je **31**.

## 9. Konec igre, opuščanje in lestvica
- Igra se **konča po pravilih**: klasična brez življenj, na čas po izteku časa, dnevni izziv po 3. rundi. Samo takšna igra gre na lestvico.
- Igralec ima **največ eno aktivno igro**. Ko začne novo, se prejšnja nedokončana **opusti** in se ne šteje.
- **"Končaj igro":** en gumb s potrditvenim oknom (*"Napredek bo izgubljen, igra se ne bo štela"*). Ob potrditvi frontend pokliče `DELETE /games/{id}`, igra se **opusti** (ne izbriše) in se ne šteje. Zapis ostane, da dnevnega izziva ni mogoče ponoviti.
- Ob koncu igre Game Engine pošlje rezultat Leaderboardu (`POST /results`, [oblika](03-storitve.md#leaderboard--stats)): igralec in **uporabniško ime** (shranjeno ob začetku igre), način, točke, čas, pri dnevnem izzivu datum izziva, in za vsako odgovorjeno rundo kriterij, ali je bila pravilna, prikazana in napačno postavljena živila.
- Pošiljanje je **asinhrono**: igralec konec igre vidi takoj. Če Leaderboard ni dosegljiv, se rezultat pošlje pozneje (opravilo v ozadju). Ponovno pošiljanje iste igre ne ustvari dvojnika.

## 10. Nastavitve igre (admin)
Admin jih spreminja z `PUT /settings`. **Igra ob začetku shrani kopijo nastavitev**, zato sprememba ne vpliva na igre, ki že tečejo.

| Nastavitev | Privzeto | Dovoljeno |
|---|---|---|
| Število živil v rundi | 5 | 3–8 |
| Življenja (klasični način) | 3 | 1–10 |
| Trajanje igre na čas | 60 s | 15–300 s |
| Težavnost višje vsakih … rund | 3 | 1–10 |
| Točke za pravilno rundo | 10 | 1–100 |
| Točke za živilo na pravem mestu | 2 | 0–50 |
| Množitelji lahka / srednja / težka | 1 / 1,5 / 2 | 0,5–5 |

Število rund dnevnega izziva ni nastavljivo: vedno 3, ena za vsako težavnost. Toleranca 2 s pri igri na čas je prav tako stalna.

## 11. Kaj prikaže uporabniški vmesnik
- **Pred igro:** izbira načina s kratkim opisom, pri klasičnem načinu in igri na čas kljukice za kriterije (privzeto vse).
- **Med rundo:** kriterij z enoto, **trenutna težavnost**, številka runde (pri dnevnem izzivu *1/3*), točke, pri klasičnem načinu življenja, pri igri na čas preostali čas. Namesto slike živila emoji.
- **Po oddaji:** pravilen vrstni red, prave vrednosti, točke runde, nato naslednja runda (je že v odgovoru).
- **Igra na čas:** ob 0 s samodejno odda trenutno razporeditev kartic.
- **"Končaj igro":** potrditveno okno, da se igra ne bo štela.
- **Dnevni izziv:** ali je igralec danes že igral (`GET /games/daily`).
- **Napake:** če naslednje runde zaradi nedosegljivega Food Cataloga ni v odgovoru (`nextRound: null` pri aktivni igri), jo frontend pridobi z `GET /games/{id}/rounds/current`.

## 12. Možni dodatki v prihodnje
- Kriterij **voda**, s prilagojenimi pragovi težavnosti ali manj živili v rundi.
- **Izbira dolžine igre na čas** (15 / 30 / 60 s). Zahteva ločene lestvice v Leaderboardu.
- **Izbira začetne težavnosti.** Zahteva ločene lestvice.
- **Ločene lestvice po izbranih kriterijih** (Leaderboard).
- **Časovna omejitev za runde dnevnega izziva**, da je iskanje odgovorov na spletu težje.
- **Prave slike živil** z odprto licenco namesto emojijev.
- **Samodejni prevod imen** pri uvozu iz USDA (DeepL API Free ali LibreTranslate), admin potrdi prevod.
