# Kaj igralec naredi v eni igri

To je delovni potek iz prve naloge. Številčne vrednosti za število živil, življenja, čas in točke ostajajo v [idejni zasnovi](../README.md) do potrditve pravil.

| Korak | Kaj vidi oziroma naredi igralec | Kdo določi rezultat |
|---|---|---|
| Izbira igre | Izbere klasično igro, igro na čas ali dnevni izziv. | Game Engine ustvari igro. Pri dnevnem izzivu uporabi skupno definicijo izziva za tisti dan. |
| Začetek runde | Vidi slovenska imena živil, kriterij in njegovo enoto. | Game Engine pridobi ustrezna živila iz Food Cataloga. V odziv za rundo vključi samo podatke, ki jih igralec potrebuje za razvrščanje. |
| Oddaja | Živila razvrsti od najmanjše do največje vrednosti in odda vrstni red. | Game Engine preveri oddane identifikatorje ter vrne pravi vrstni red, vrednosti na 100 g in dosežene točke. |
| Nadaljevanje | Vidi stanje igre in naslednjo rundo ali zaključni zaslon. | Game Engine vodi življenja v klasičnem načinu, čas na strežniku pri igri na čas in napredek dnevnega izziva. |
| Zaključek in pregled | Vidi končni rezultat in odpre lestvico. Osebno zgodovino bo lahko odprl po uvedbi prijave. | Game Engine pošlje končni rezultat Leaderboardu prek HTTP. Frontend bere lestvico prek Gatewaya. |

Pred izvedbo točkovanja in lestvic skupina odgovori na [vprašanja o pravilih](odprta-vprasanja.md). Do takrat lahko Account in Gateway razvijamo samostojno, sprejem rezultata pa preverimo s primerom HTTP zahteve.
