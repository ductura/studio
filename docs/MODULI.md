# Prelazak na ES module (P-048, P-052)

Plan i stanje po valovima. Cilj: umjesto ~370 globalnih imena i ovisnosti o redoslijedu skripti, izričiti `import` i `export`, bez promjene ponašanja i zapisa (baza `ductura.skice.v1` ostaje verzije 3, migracije idu istim putem).

## Kako radi sada (val 1: sloj podataka)

- Ulaz je `src/js/main.mjs`. Build (`scripts/build.mjs`, funkcija `bundle`) sklapa ga esbuildom u jednu klasičnu IIFE skriptu `js/main.js`.
- `js/main.js` je **prva** skripta u `src/index.html` (na mjestu bivše `pogreske13.js`) i izvršava se sinkrono, pa klasične skripte vide module kao globale čak i na vrhu datoteke. Ne koristi se `type="module"` jer su takve skripte odgođene i prekinule bi jamstva iz `docs/HANDOFF.md` (podaci prije `notebook.js`, `pogreske13` i `format13` prije `labs.js`).
- Isti tekst ide u `dist/app/js/main.js` i, umetnut, u `dist/ductura-studio.html`; CSP otisak umetnute skripte računa build kao i za ostale. Nema inline obrađivača, `worker-src blob:` je nepromijenjen. Izvorni `main.mjs` i `podaci/` ne ulaze u `dist/app`.
- Worker za velik uvoz (`Radnik13`) i dalje se izrađuje iz `workerMain.toString()` u Blob URL-u; funkcija je samostalna, pa je sklapanje ne mijenja.
- Razvoj: `npm run serve` sklapa `js/main.js` u hodu pri svakom zahtjevu (nesažeto, s izvornom mapom); ostale datoteke idu nesklopljene, pa je osvježavanje stranice dovoljno. `npm run serve -- --dist` poslužuje gotov izlaz builda.
- Testovi uvoze module izravno (`import { Pohrana13 } from '../src/js/podaci/pohrana13.js'`). Klasične skripte i dalje se učitavaju u `vm` iz `index.html`; `js/main.js` nema datoteku u `src/`, pa pomoćnici (`test/pomocno/izvori.mjs`, `readSrc`) vraćaju sklopljeni tekst.

### Preseljeno u `src/js/podaci/`, `ljuska/`, `platno/` i `biljeznica/`

| Modul | Izvoz | Napomena |
| --- | --- | --- |
| `../biljeznica/oblik.js` | `setupColors`, `syncColors`, `boxOptions` | P-088: traka s bojama i markerom te popis okvira u „Stil odlomka”. Uvozi ga samo `biljeznica.js`; imena boja čita iz `Draft`, a oblikuje kroz `Rich` |
| `../biljeznica/zadaci.js` | `showFormulas`, `editFormula`, `setupTasks`, `currentItem`, `toggleItem` | P-088: formule u tekstu i popisi za označavanje. Raspored formule, čitanje naglas, Office Math i dijalog su u klasičnoj skripti `formula14.js`, u lijenoj skupini `formula` |
| `pogreske13.js` | `Pogreske13` | `install()` zove `main.mjs` kao prvu naredbu |
| `format13.js` | `Format13` | čista logika |
| `pohrana13.js` | `Pohrana13` | čita `IDBKeyRange` (globalno ime preglednika) |
| `migracije13.js` | `Migracije13` | uvozi `Pohrana13` izričito |
| `radnik13.js` | `Radnik13` | |
| `papers.js` | `Papers` | val 2 (bilježnica): čisti zapis rada; čita `Ink`, `Defense8`, `Mentor9`, `Revise10`, `Board`, `Design`, `Media` pri pozivu |
| `draft.js` | `Draft` | val 2: zatvoreni rječnik teksta; uvozi `Papers` (kružni uvoz je siguran jer se koristi tek pri pozivu), čita `Ink` |
| `compact11.js` | `Compact11` | val 2: lokalni kodek zapisa, bez ovisnosti |
| `jezgra.js` | `icon`, `digest`, `payload` | val 2: čiste funkcije izvučene iz `studio.js` (tijela ista; `payload` je `Papers.pack`, Platno K2); `Migracije13` i `Radnik13` uvoze `digest` izričito |
| `../ljuska/dijalog.js` | `$`, `el`, `btn`, `opt`, `toggle`, `toast`, `modal`, `close`, `endShow8`, `preuzmi`, `Dijalog` | Platno K2 i K3: pomoćnici dijaloga izvučeni iz `studio.js` (tijela ista, `toastTimer` je sada u modulu); `Pogreske13` i `Migracije13` uvoze `el`, `btn`, `toast` izričito. `modal` ima kuku `Dijalog.prijeOtvaranja(fn)` umjesto čitanja `playing` (registrira je `studio.js`); `preuzmi` je izvorni `download` |
| `../ljuska/kuke.js` | `Kuke`, `IMENA`, `izlozi` | Platno K3, K5, K6 i K7: registar zamjenjivih funkcija. `IMENA` (`modal`, `download`, `updateInfo`, `useDoc`, `storeDoc`, `plan`, `timeUI`, `settingsMenu`, `strokePreview`, `exportNote`): glava lanca omota je `Kuke.x`, a `globalThis.x` je accessor nad njim (`izlozi`, zove ga `main.mjs`). `modal` i `download` su u `Kuke` od početka; ostale registriraju paketi `js/studio.js` i `js/notebook.js` (`exportNote`) na vrhu (`Object.assign(Kuke, {...})`), do tada su `null`. Popis `KLASICNA` (kuke koje su još bile deklaracije klasične skripte) nestao je s K7: nema više klasične skripte s tim imenima. Svi omoti idu kroz `Kuke.omotaj`; `studio.js` i `notebook.js` zovu kuke samo kao `Kuke.x(...)`. `Pogreske13` zove `Kuke.modal` |
| `../platno/studio.js` | `Platno`, stanje i funkcije platna (popis u `platno/most.js`) | Platno K6: nekadašnja klasična skripta `studio.js` (git preimenovanje, kod isti), ulaz `src/js/platno.mjs`, sklopljen u `js/studio.js` na istom (11.) mjestu u `index.html`; `index.html`, `sw.js` i otisci su isti. Drugi pomoćnici (`$`, `el`, `Kuke`, `Dijalog`, `icon`...) i imena klasičnih skripti (`Ink`, `paperID`, `solo`...) ostaju slobodni identifikatori (globali), kao i prije. Vlastita imena su sada privatna u paketu; ono što druge skripte čitaju izvozi `export { ... }` i postavlja `ugradi` |
| `../platno/most.js` | `MOST_PLATNO`, `ugradi` | Platno K6: jedini izvor popisa imena iz `studio.js` na `globalThis`; čist podatak bez uvoza (čita ga i ESLint). Vrste: `cita` (`let`: getter bez settera, pisanje samo kroz `Platno.x`; od K9 ga koristi samo most bilježnice), `stanje` (K8, K9: svojstvo objekta `S` iz `platno/stanje.js`; getter bez settera koji čita `S.x`; `ugradi(M, S, cilj)`), `vrijednost` (`const`, funkcije i `Platno`: nepisivo svojstvo), `kuka` (accessor nad `Kuke`, preskače se). Svojstva su `configurable: true, enumerable: false` |
| `../platno/stanje.js` | `S` | Platno K8: običan objekt s podatkovnim svojstvima za stanje prikaza i reprodukcije (18 imena, K8) te dokumenta i pohrane (8 imena, K9: `doc`, `redo`, `tool`, `draft`, `liveFrame`, `incCanvas`, `db`, `changed`); sklapa ga samo ulaz `platno.mjs`, ostali moduli ga uvoze iz `platno/stanje.js` unutar istog paketa |
| `../platno/olovka.js` | `finish`, `postaviOlovku` | Platno K10: pero i dodir (potez, `nav*`, `finish`) izvučeni iz `studio.js` (tijela ista). Uvozi `S` i imena iz `studio.js` (kružni uvoz: koristi ih tek pri događaju); slušače na `surface` registrira `postaviOlovku()`, koju `studio.js` zove na starom mjestu u nizu. `studio.js` ponovno izvozi `finish` za most |
| `../platno/pristup.js` | `Platno` | Platno K6: ulaz za buduće lijene pakete (K8 i dalje): izvozi `globalThis.Platno`, nikad `studio.js`, da se stanje ne sklopi dvaput |
| `../biljeznica/biljeznica.js` | stanje i funkcije bilježnice (popis u `biljeznica/most.js`), `pokreni` | Platno K7: nekadašnja klasična skripta `notebook.js` (git preimenovanje, kod isti), ulaz `src/js/biljeznica.mjs`, sklopljen u `js/notebook.js` na istom (27.) mjestu u `index.html`; `index.html`, `sw.js` i otisci su isti. Zadnji dio skripte (`startStudio()` i usmjeravanje po adresi: `?prikaz=`, `?primjer=`, `?studio=`) je funkcija `pokreni()` koju ulaz zove tek nakon mosta (prije toga treba `requestedView` i `startBoth`, koje čita `studio.js`). `exportNote` živi u `Kuke` (`Object.assign(Kuke, {exportNote})` na vrhu). Ostala imena su privatna u paketu |
| `../biljeznica/most.js` | `MOST_BILJEZNICA`, `ugradi` | Platno K7: isti oblik kao `platno/most.js`: 23 imena iz `notebook.js` koja druge skripte čitaju (1 `stanje`: `view`, od K14 svojstvo objekta `T`; 21 `vrijednost`, među njima `requestedView` i `startBoth`; 1 `kuka`: `exportNote`) |
| `../biljeznica/stanje.js` | `T` | Platno K14: običan objekt s podatkovnim svojstvima za stanje teksta bilježnice (12 imena: `view`, `written`, `idx`, `selection`, `redoWriting`, `undoWriting`, `lastInput`, `composing`, `pasting`, `previousType`, `lastReplay`, `previousDoc`); sklapa ga samo ulaz `biljeznica.mjs`, ostali moduli ga uvoze iz `biljeznica/stanje.js`. Most ima vrstu `stanje` i za bilježnicu: `ugradi(B, T, cilj)` |

Testovi (`test/moduli.test.mjs`) učitavaju paket `js/main.js` u isti `vm` kontekst kao klasične skripte (`test/pomocno/moduli.mjs`), pa `Papers`, `Draft` i `Compact11` vide `Ink`, `Board`, `Design`... kao u pregledniku.

Nisu preseljeni, uz razlog:

- `paket12.js`: `docs/PAKET.md` jamči Connectu uvoz u Nodeu kroz `new Function('module', ...)`; ostaje klasična dvonamjenska skripta dok se taj ugovor ne promijeni.
- `snimke13.js`: nije sloj podataka, nego stanje platna (`doc`, `ctx`, `scale`, `sheetView`...); ide s valom platna.
- `studio.js`: preseljen u paket s Platnom K6 (`src/js/platno/studio.js`, vidi gore); u selidbi nije mijenjano ponašanje ni mjesto u nizu skripti. Stanje prikaza i reprodukcije (`width`, `height`, `scale`, `ratio`, `offset`, `sheetView`, `dirtyOverlay`, `rate`, `repeat`, `playing`, `review`, `position`, `frame`, `last`, `timeline`, `completed`, `seekPointer`, `wasPlaying`) je od K8 izričit objekt `S` (`src/js/platno/stanje.js`), a `Platno` ga čita i piše; od K9 su u `S` i stanje dokumenta i pohrane (`doc`, `redo`, `tool`, `draft`, `liveFrame`, `incCanvas`, `db`, `changed`; `Platno` piše `S`), a `docs`, `memory`, `pending`, `session`, `sample`, `palette` ostaju `const` u modulu (nikad se ne pridružuju, pa `S.` ne bi ništa dodalo);
- `notebook.js`: preseljen u paket s Platnom K7 (`src/js/biljeznica/biljeznica.js`, vidi gore); ponašanje i mjesto u nizu skripti nisu mijenjani, a pokretanje je funkcija `pokreni()`;
- `bilj13.js` i `sigurnost12.js`: miješaju podatke i sučelje (34 odnosno 33 poziva `el`, dijalozi `modal`); ideju čistog sloja treba razdvojiti prije selidbe (val ljuske).
- `kartice13.js`: sučelje.

### Popis mosta (jedan izvor: `src/js/podaci/most.js`)

Prijelazno se na `globalThis` postavlja 21 ime iz `MOST` (8 modula, 9 funkcija iz K2 te `close`, `endShow8`, `Dijalog`, `Kuke` iz K3), uz accessore `modal` i `download` nad `Kuke` (to je zadatak za sljedeće valove: kad zadnji klasični korisnik postane modul, ime se briše iz `most.js`):

| Ime | Klasični korisnici |
| --- | --- |
| `Pogreske13` | `sigurnost12.js` |
| `Format13` | `labs.js`, `fields10.js`, `visualarts10.js` |
| `Pohrana13` | `studio.js`, `devices.js`, `bilj13.js`, `kartice13.js` |
| `Migracije13` | `studio.js`, `devices.js` |
| `Radnik13` | `devices.js`, `bilj13.js` |
| `Papers` | `studio.js`, `notebook.js`, `sheets-ui.js`, `devices.js`, `curate10.js`, `izvoz12.js`, `replay11.js`, `tree11.js` i druge klasične skripte |
| `Draft` | `notebook.js`, `sheets-ui.js`, `studio.js`, `desk.js`, `versions.js` i druge |
| `Compact11` | `studio.js`, `devices.js`, `recovery11.js` |
| `icon` (funkcija) | `board`, `home11`, `hub`, `mentor`, `moments`, `notebook`, `pro10`, `profiles`, `recovery11`, `replay11`, `revise`, `share11`, `sheets-ui`, `shelf`, `studiji`, `sync11`, `tree11`, `ux13`, `viewer`, `studio.js` |
| `digest` (funkcija) | `bilj13`, `bridge10`, `connect`, `imports`, `notebook`, `recovery11`, `share11`, `sync11` |
| `payload` (funkcija) | `studio.js`, `bridge10.js` |
| `$`, `el`, `btn`, `opt`, `toggle`, `toast` (funkcije) | gotovo sve klasične skripte (`$` već pri učitavanju: `hub.js`, `shelf.js`, `sheets-ui.js`, `moments.js`, `profiles.js`, `home11.js`); nijedna ih ne zamjenjuje ni ne omata (`test/globalna-imena.json`) |
| `close`, `endShow8` (funkcije) | `close`: gotovo sve klasične skripte (zamjenjuje `window.close`); `endShow8`: `studio.js` |
| `Dijalog`, `Kuke` (objekti) | `studio.js` (`Dijalog.prijeOtvaranja`); `Kuke`: za sada samo paket |
| `modal`, `download` (accessori nad `Kuke`) | gotovo sve klasične skripte; omataju ih `pristup13.js`, `ux13.js`, `bilj13.js` (jedina imena mosta koja se smiju pisati) |

### Most paketa `js/studio.js` (jedan izvor: `src/js/platno/most.js`)

Klasične skripte čitaju 46 imena iz `studio.js` (plus `Platno` i 7 kuka koje postavlja `izlozi`); `MOST_PLATNO` ima 54 stavke (od K9 bez vrste `cita`):

| Vrsta | Imena |
| --- | --- |
| `stanje` (14, getter bez settera nad `S`) | `completed`, `db`, `doc`, `draft`, `offset`, `playing`, `position`, `ratio`, `redo`, `review`, `scale`, `sheetView`, `timeline`, `tool` |
| `vrijednost` (33) | `Platno`, `palette`, `toolNames`, `options`, `surface`, `ctx`, `live`, `sample`, `docs`, `dialog`, `memory`, `pending`, `session`, `colors`, `displayCount`, `applyTools`, `viewScale`, `originX`, `originY`, `prepare`, `clear`, `resize`, `resetActive`, `render`, `displayTime`, `pause`, `play`, `seekTo`, `toEdit`, `newDoc`, `finish`, `remember`, `png`, `startStudio` |
| `kuka` (7, accessor nad `Kuke`) | `updateInfo`, `useDoc`, `storeDoc`, `plan`, `timeUI`, `settingsMenu`, `strokePreview` |

Test `test/moduli.test.mjs` provjerava da je tablica jednaka izvozu `studio.js`, da svako ime koje druga klasična skripta čita (eslint-scope, `through`) u njoj stoji i da u njoj nema imena koje nitko ne čita; `smoke.mjs` u pregledniku provjerava da nijedno ime mosta nije nepromjenjivo svojstvo `window` (poznati sudar: `close`, zamjenjiv kao i prije) i da `stanje` imena nemaju settera. Pisanje u `doc`, `tool`... izvan paketa baca `TypeError` (strogi način), kao i pisanje u `const`. Kad zadnja klasična skripta koja čita ime postane modul, ime se briše iz tablice.

### Most paketa `js/notebook.js` (jedan izvor: `src/js/biljeznica/most.js`)

Druge skripte (klasične i paket `studio.js`) čitaju 23 imena iz `notebook.js`; `MOST_BILJEZNICA` ima 23 stavke (ostalih 23 imena je privatno u paketu):

| Vrsta | Imena |
| --- | --- |
| `stanje` (1, getter bez settera nad `T`) | `view` |
| `vrijednost` (21) | `app`, `editor`, `textFrame`, `scrollText`, `countWords`, `noteSummary`, `changeView`, `createNote`, `loadWriting`, `showReplayView`, `updateWriting`, `renderWriting`, `focusSaved`, `recordText`, `sketchCanvas`, `refreshArt`, `transfer`, `backup`, `plainCopy8`, `requestedView`, `startBoth` |
| `kuka` (1, accessor nad `Kuke`) | `exportNote` |

Isti testovi kao za platno (`test/moduli.test.mjs`, jedna petlja nad oba paketa); `pokreni` je jedini izvoz izvan tablice (zove ga ulaz).

### Obratni most: klasična imena koja moduli još čitaju

Moduli čitaju ova globalna imena (pri pozivu, ne pri učitavanju), pa moraju postojati prije prvog poziva: `db` (`Migracije13`); `verifyProof`, `Ink` (`Radnik13`); `Ink` (`Draft`); `Ink`, `Defense8`, `Mentor9`, `Revise10`, `Board`, `Design`, `Media` (`Papers.validate`). Ukupno 9 različitih imena (`modal` otišao s Platnom K3, `Pogreske13` zove `Kuke.modal`; `el`, `btn`, `toast` otišli s Platnom K2, uvoze se izričito; `digest` otišao s `jezgra.js`; u val 2 otišli `Papers` i `Compact11`, došli `Defense8`, `Mentor9`, `Revise10`, `Board`, `Design`, `Media`); nestaju kad `studio.js`, `ink.js`, `connect.js` i klasični studiji postanu moduli. ESLint ih poznaje iz popisa na vrhu klasičnih skripti. Paket `js/studio.js` čita isto tako mnogo klasičnih imena (`Ink`, `paperID`, `level`, `watcher`...); sedam od njih paket i piše (`bySheet`, `clip`, `freeWidth`, `isolated`, `paintedID`, `pigment`, `solo`); ESLint ih poznaje iz istog popisa, a pisanja su u `test/globalna-imena.json` (pisac `studio.js`).

### Provjere `typeof X === 'function'`

U ovom valu nije uklonjena nijedna: oba preostala čuvara imena iz mosta (`devices.js`: `Migracije13`, `sigurnost12.js`: `Pogreske13`) stoje u klasičnim skriptama koje ime i dalje čitaju kao globalno, a ne uvoze. Brišu se kad se ta skripta pretvori u modul s izričitim `import`.

## Sljedeći valovi

Redoslijed je isti kao u P-052; svaki val ostavlja `npm test`, `npm run lint`, `npm run test:e2e`, `node test/e2e/podaci.mjs` i `node test/e2e/csp.mjs` zelenima, a broj imena u mostu pada.

Plan vala 2 („Platno”: `studio.js`, `notebook.js`, niz malih PR-ova, dobit za P-017): [PLAN-PLATNO.md](PLAN-PLATNO.md).

1. **Bilježnica** (`notebook.js`, `sheets-ui.js`, `shelf.js`, `word.js`, `versions.js`; `draft.js`, `papers.js` i `compact11.js` već su moduli): `papers` i `draft` imaju testove granica; `notebook.js` ovisi o `storeDoc` i `db`, pa se prije njega seli `studio.js` (pohrana: `initStorage`, `storeDoc`, `digest`, `db`) i `bilj13.js`. `papers.js`, `draft.js` i `compact11.js` preseljeni su u val 2 (vidi gore); `digest` i `icon` su izvučeni iz `studio.js` u `podaci/jezgra.js` (nestao je `digest` iz obratnog mosta); `db` ostaje. Koordinirati s poslom oko zamjene `execCommand` i lijenog učitavanja.
2. **Platno** (`ink.js`, `snimke13.js`, `board.js`, `mesh.js`, `design.js`, `media.js`): stanje platna (`doc`, `ctx`, `scale`, `sheetView`) postaje izričit objekt konteksta umjesto globala; `Ink` nestaje iz obratnog mosta.
3. **Reprodukcija i stablo** (`replay11.js`, `tree11.js`, `moments.js`, `versions.js`): ovise o platnu, pa nakon vala 2.
4. **Dijeljenje i sinkronizacija** (`share11.js`, `sync11.js`, `peer10.js`, `curate10.js`, `recovery11.js`, `devices.js`, `connect.js`, `bridge10.js`, `izvoz12.js`, `paket12.js`): `verifyProof` i `connect.js` ovdje; odluka o ugovoru `paket12.js` (Connect u Nodeu) donosi se prije selidbe.
5. **Studiji** (`labs.js`, `fields10.js`, `desk.js`, `signals10.js`, `visualarts10.js`, `engineering10.js`, `pro10.js`): jedan po jedan, uz jedinstveni registar (P-049) i lijeno učitavanje (P-017); `Format13` iz mosta nestaje čim ih sve uvoze izričito.
6. **Ljuska** (`home11.js`, `ux13.js`, `pristup13.js`, `sigurnost12.js`, `pwa12.js`, `profiles.js`, `hub.js`...): zadnje; kad nema klasičnih skripti, `main.mjs` postaje jedini ulaz, a most se briše.

Tek tada vrijedi prijelaz na `type="module"` s odgodom i zamjena statičnog popisa globala u ESLintu (`topLevelNames`) praznim.
