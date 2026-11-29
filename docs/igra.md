# Kaj igralec naredi v eni igri

To je delovni potek iz prve naloge. Številčne vrednosti za število živil, življenja, čas in točke ostajajo v spodnjem predlogu pravil do potrditve pravil.

| Korak | Kaj vidi oziroma naredi igralec | Kdo določi rezultat |
|---|---|---|
| Izbira igre | Izbere klasično igro, igro na čas ali dnevni izziv. | Game Engine ustvari igro. Pri dnevnem izzivu uporabi skupno definicijo izziva za tisti dan. |
| Začetek runde | Vidi slovenska imena živil, kriterij in njegovo enoto. | Game Engine pridobi ustrezna živila iz Food Cataloga. V odziv za rundo vključi samo podatke, ki jih igralec potrebuje za razvrščanje. |
| Oddaja | Živila razvrsti od najmanjše do največje vrednosti in odda vrstni red. | Game Engine preveri oddane identifikatorje ter vrne pravi vrstni red, vrednosti na 100 g in dosežene točke. |
| Nadaljevanje | Vidi stanje igre in naslednjo rundo ali zaključni zaslon. | Game Engine vodi življenja v klasičnem načinu, čas na strežniku pri igri na čas in napredek dnevnega izziva. |
| Zaključek in pregled | Vidi končni rezultat in odpre lestvico. Osebno zgodovino bo lahko odprl po uvedbi prijave. | Game Engine pošlje končni rezultat Leaderboardu prek HTTP. Frontend bere lestvico prek Gatewaya. |

Pred izvedbo točkovanja in lestvic skupina odgovori na [vprašanja o pravilih](odprta-vprasanja.md). Do takrat lahko Account in Gateway razvijamo samostojno, sprejem rezultata pa preverimo s primerom HTTP zahteve.


## Osnovni potek runde

1. Igra prikaže npr. **4 živila** (jedi ali pijače) in **kriterij**, npr. *"Razvrsti po beljakovinah"*.
2. Igralec jih z vlečenjem razvrsti od najmanjše do največje vrednosti.
3. Po oddaji igra prikaže **pravilen vrstni red**, **prave vrednosti** in **točke** za rundo.

Prave vrednosti so do oddaje znane samo strežniku (Game Engine), zato jih igralec ne more prebrati iz odgovora brskalnika.

## Enota in kriteriji

Vse vrednosti so izražene **na 100 g** živila.

| Kriterij | Enota | USDA nutrient ID |
|---|---|---|
| Kalorije (energija) | kcal / 100 g | 1008 |
| Vlaknine | g / 100 g | 1079 |
| Voda | g / 100 g | 1051 |
| Beljakovine | g / 100 g | 1003 |
| Sladkor | g / 100 g | 2000 |

## Načini igre

| Način | Opis |
|---|---|
| **Klasični** | Igralec ima **3 življenja**. Ob napačno razvrščeni rundi izgubi eno življenje. Igra se konča, ko ostane brez življenj. |
| **Dnevni izziv** | **Isti izziv za vse igralce** (ista živila in kriteriji), igra se ga lahko **enkrat na dan**. Ima svojo dnevno lestvico. |
| **Na čas** | Igralec ima **60 sekund**, da razvrsti čim več rund. Čas meri strežnik, ne brskalnik. |

## Težavnost

Težavnost je **večja, ko je razlika med vrednostmi živil v rundi manjša**. Za vsako rundo izračunamo najmanjšo relativno razliko med sosednjima vrednostma (po razvrstitvi):

| Stopnja | Najmanjša relativna razlika med sosednjima živiloma (predlog) |
|---|---|
| Lahka | ≥ 40 % |
| Srednja | 15–40 % |
| Težka | < 15 % |

V rundi ne sme biti dveh živil z enako vrednostjo, sicer pravilni vrstni red ne bi bil enoličen. V klasičnem načinu se težavnost postopno stopnjuje (npr. vsake 3 runde ena stopnja višje).

## Točkovanje (predlog)

- V celoti pravilno razvrščena runda: **10 točk**.
- Delno pravilna runda: **2 točki** za vsako živilo na pravilnem mestu.
- Množitelj glede na težavnost: lahka ×1, srednja ×1,5, težka ×2 (npr. pravilna težka runda = 20 točk).
- Klasični način: runda, ki ni v celoti pravilna, stane eno življenje.
- Način na čas: napačna runda ne odvzame življenja, le prinese manj točk.
