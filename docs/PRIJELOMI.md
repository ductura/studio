# Prijelomi rasporeda (P-031)

CSS smije koristiti samo prijelome iz ove tablice. Preslikavanje i provjeru radi `scripts/prijelomi.mjs`; test `test/prijelomi-css.test.mjs` pada ako se u `src/css` pojavi drugi prijelom.

Prije P-031 u CSS-u je bilo 72 različita upita (68 po ranijem brojanju) s 40-ak različitih vrijednosti širine i visine. Podaci su se skupljali oko pet širina i četiri visine; manje ne ide a da se ne pokvari raspored na stvarnim uređajima (provjereno snimkama prije i poslije).

## Kanonski prijelomi

| Os | Prijelom | Uređaji i značenje | Upit (komplement) |
| --- | --- | --- | --- |
| širina | 380 | uski mobitel (320 do 375, iPhone SE i mini) | `max-width:380px` |
| širina | 735 | veliki mobitel, iPad Split View do 694, uspravni mali tablet | `max-width:735px` (`min-width:736px`) |
| širina | 850 | uspravni iPad (744 do 834); ispod toga jedan stupac u studijima | `max-width:850px` (`min-width:851px`) |
| širina | 1050 | iPad vodoravno (981, 1024); iznad toga puni raspored | `max-width:1050px` (`min-width:1051px`) |
| širina | 1280 | uski stolni zaslon (samo zaglavlje bilježnice) | `max-width:1280px` |
| visina | 370 | vrlo niski vodoravni mobitel | `max-height:370px` (`min-height:371px`) |
| visina | 500 | niski vodoravni mobitel | `max-height:500px` (`min-height:501px`) |
| visina | 700 | niski uspravni mobitel | `max-height:700px` (`min-height:701px`) |
| visina | 800 | visoki zaslon (iPad Air 820 spada u visoke) | `min-height:801px`, `max-height:800px` |

Upiti koji nisu mjere (`orientation`, `hover`, `pointer`, `prefers-reduced-motion`, `print`) ostaju kakvi jesu.

## Pragovi preslikavanja

Upit s drugom vrijednošću ide na najbliži prijelom prema pragovima (uključivo). Pragovi su namjerno pomaknuti ondje gdje bi najbliži prijelom pokvario uređaj (npr. 870 ide na 850, ne na 735, jer bi inače iPad uspravno dobio raspored u dva stupca).

| Os | Vrijednost | Ide na |
| --- | --- | --- |
| širina | do 557 | 380 |
| širina | 558 do 792 | 735 |
| širina | 793 do 920 | 850 |
| širina | 921 do 1165 | 1050 |
| širina | iznad 1165 | 1280 |
| visina | do 435 | 370 |
| visina | 436 do 600 | 500 |
| visina | 601 do 760 | 700 |
| visina | iznad 760 | 800 |

`min-X: V` preslikava se kao komplement: prijelom za `V - 1` plus 1 (npr. `min-width:711px` postaje `min-width:736px`, `min-width:851px` ostaje isti), pa `max-width:735px` i `min-width:736px` ostaju točno komplementarni. Prazan raspon nakon preslikavanja (npr. `min-width:1051px` i `max-width:1060px`) skripta javlja kao pogrešku i ne dira.

## Skripta

```
node scripts/prijelomi.mjs              preslikaj src/css (idempotentno) i spoji susjedne iste blokove
node scripts/prijelomi.mjs --provjera   samo izvještaj; izlaz 1 ako postoji nekanonski upit
node scripts/prijelomi.mjs <putanje>    isto nad drugim mapama ili datotekama (npr. nakon spajanja CSS-a, P-050)
```

Spajaju se samo izravno susjedni `@media` blokovi s istim upitom (među njima nema pravila ni komentara), pa se redoslijed kaskade ne mijenja. Pragove i prijelome mijenjaj u `PRAGOVI` i `SIRINE`/`VISINE` na vrhu skripte, ne ručnim uređivanjem CSS-a, pa skriptu ponovno pokreni.

Novi raspored piši uz neki od kanonskih prijeloma. Ako stvarno treba novi, prvo ga dodaj u tablicu i u skriptu uz obrazloženje i snimke na 320 do 1366 px.

## Poznate promjene nakon preslikavanja

- Pravila za 599 do 600 px sada vrijede do 735 px; 711 do 735 px dobiva raspored koji je prije imao samo do 710 px (bilježnica na 735 px više nema preklopljene trake alata).
- Pravila za 940 do 980 px sada vrijede do 1050 px (npr. popis studija na 1024 px ima tri stupca umjesto četiri).
- Pravila za 338 do 365 px sada vrijede do 380 px.
- Visine 360 i 370 ostaju vlastiti prijelom (370), jer bi inače vodoravni mobitel visine 390 izgubio redak statusa.
