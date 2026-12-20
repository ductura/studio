# Plan vala „Platno” (P-048, P-052, uz P-017)

Stanje: plan, bez promjena koda. Osnova: `origin/main` @ `612d0f3` (20. 12. 2026.). Cilj: `studio.js` i `notebook.js` postaju ES moduli (paketi u istom redoslijedu skripti), a `docs/MODULI.md` val 2 „Platno” i P-017 dobivaju korake koji su mali, jedan po jedan zeleni i bez promjene ponašanja.

Ovaj dokument ne mijenja nijednu odluku vlasnika iz `docs/HANDOFF.md`. Pitanja za vlasnika su u odjeljku 7 i jasno su označena.

## 0. Sažetak

- Problem nije samo „puno globala”. Tri su konkretna zapreka: (1) druge skripte **pišu** u `doc`, `redo`, `tool`, `position`, `completed`, `db` i `changed` (17 mjesta); (2) druge skripte **zamjenjuju funkcije** `modal`, `download`, `updateInfo`, `useDoc`, `storeDoc`, `plan`, `timeUI`, `settingsMenu` i `exportNote` (omoti), pa modul koji zove svoju lokalnu funkciju zaobilazi omote; (3) 38 datoteka **čita** 65 imena iz `studio.js` (2.733 reference), od toga nekoliko već pri učitavanju (`$`, `dialog`).
- Odabrani mehanizam (odjeljak 3): **paket na istom mjestu u nizu skripti** (isti `<script>` redak, isti naziv datoteke), uz **čitanja kroz getter bez settera** na `globalThis`, **pisanja kroz izričit objekt `Platno`** i **zamjene funkcija kroz registar `Kuke`**. Tako nijedna klasična skripta ne čita drukčije nego danas, a svako zaboravljeno pisanje pada glasno (`TypeError` u strogom načinu), ne tiho.
- Niz: 14 koraka za module (K1 do K14), svaki do oko 400 promijenjenih redaka, svaki neovisno zelen. Prvih pet (K1 do K5) ne dira oblik isporuke; K6 i K7 su same selidbe; K8 do K14 razdvajaju datoteke radi lijenog učitavanja.
- P-017: sama selidba u module **ne smanjuje** početni JS (procjena +2 do +4 KB). Dobit dolazi iz razdvajanja i odgode. Najveći pojedinačni komad nije u studiju ni bilježnici: `boardOpen` u `board.js` je oko 23,5 KB sažeto i može u lijenu skupinu bez ikakvih modula (odjeljak 5, nalaz za potvrdu).
- Mjereno u ovoj grani (`node scripts/build.mjs`): početni JS u `dist/app` je 352.513 B (150.412 B gzip), 33 skripte. HANDOFF navodi 335 KB; razlika je vjerojatno način mjerenja (naredba je u odjeljku 8). Cilj 250 KB se ne postiže samo valom Platno (procjena vala: do oko 57 KB manje, ostatak traži valove Ljuska i Dijeljenje).

## 1. Kako to danas radi (ograničenja koja oblikuju plan)

1. `src/index.html` učitava 33 klasične skripte redom, bez `defer`. Sve deklaracije `let`, `const` i `class` na vrhu zajednički su **globalni leksički opseg** (nisu svojstva `window`), a `function` i `var` su svojstva `window`.
2. Modul sklopljen esbuildom u IIFE (kao `js/main.js`) vidi sva klasična globalna imena kao slobodne identifikatore i može ih čitati i pisati po imenu (ako postoje u trenutku izvršavanja). Obratno ne vrijedi: klasične skripte vide samo ono što je izričito postavljeno na `globalThis`.
3. Paket se mora izvršiti na mjestu u nizu na kojem je danas izvorna skripta (`studio.js` je 11., `notebook.js` 27.), jer skripte između čitaju `$` i `dialog` pri učitavanju (`hub.js:2`, `shelf.js:38`, `shelf.js:188`, `sheets-ui.js:241` do `244`, `moments.js:186`, `profiles.js:225`, `home11.js:454`), a `ux13.js`, `pristup13.js`, `kartice13.js`, `bilj13.js` i `pwa12.js` pri učitavanju **omataju** funkcije studija. `type="module"` ostaje isključen (odgođeno izvršavanje, vidi HANDOFF „Zamke”).
4. Build već podržava više paketa: `BUNDLES` u `scripts/build.mjs` preslikava izlaznu datoteku u ulaz (`'js/main.js': 'js/main.mjs'`), `serve.mjs` i `sourceText` to koriste generički. Ako se izlazni naziv zadrži (`js/studio.js`, `js/notebook.js`), `index.html`, `src/sw.js` i otisci `?v=` ostaju nepromijenjeni.
5. ESLint računa popis klasičnih globala iz deklaracija na vrhu `src/js/*.js` i iz `MOST`. Imena koja paket izlaže moraju ući u isti popis (iz iste tablice), inače `no-undef` prijavljuje stvarne korisnike. To je ujedno zaštita da esbuild ne ukloni funkciju koju nitko u paketu ne zove, a klasična skripta treba (tablica mosta je njezin jedini korisnik).

## 2. Inventar

### 2.1 Metoda

Skripta `inventar.mjs` (trajna inačica je od K1 u `test/pomocno/inventar.mjs`, snimka u `test/globalna-imena.json`, test `test/globalna-imena.test.mjs`):

1. Svaka datoteka `src/js/*.js` (53 klasične skripte, bez podmapa) parsira se s `espree` (`ecmaVersion: latest`, `sourceType: script`) i analizira s `eslint-scope`.
2. **Deklaracije** su varijable globalnog opsega (`var`, `let`, `const`, `function`, `class`): 403 imena, nijedno nije deklarirano dvaput.
3. **Reference** su sve reference na takvo ime: u istoj datoteci (preko opsega) i nerazriješene (`through`) u drugim datotekama: ukupno 9.261, od toga 7.176 nerazriješenih.
4. **Pisanje** je referenca s `isWrite()` koja nije inicijalizacija deklaracije. Dodatno se `estraverse` prolazom hvataju `window.X = ...` i `globalThis.X = ...` (omoti koje analiza opsega ne vidi).
5. **Čita se pri učitavanju** znači da lanac opsega od reference do globalnog nema funkciju (osim odmah pozvane, IIFE); poziv funkcije koja dalje čita ime nije praćen, pa je to donja granica.
6. Oznaka † uz datoteku znači da je u lijenoj skupini (`#skupine17`): čita ime tek pri pozivu, nakon učitavanja skupine.
7. Rezultat je ručno razvrstan u skupine; skripta prekida rad ako neko ime iz `studio.js` ili `notebook.js` nije razvrstano.

Ograničenja metode: ne vidi pristup imenu kroz niz (`window[ime]`, osim dinamičkih pisanja u `ucitavanje.js` i `ux13.js:117`, koja su popisana niže) ni kroz `eval`; svojstva objekata (`options.light = true`, `sheetView.k *= f`) nisu pisanja imena i ne računaju se, jer očuvanje identiteta objekta ne traži most.

### 2.2 Sažetak nalaza

| Pokazatelj | Vrijednost |
| --- | --- |
| Imena u `studio.js` | 105 (65 koristi druga datoteka, 40 je privatno) |
| Imena u `notebook.js` | 46 (23 koristi druga datoteka, 23 je privatno) |
| Reference na imena iz `studio.js` izvan njega | 2.733 u 38 datoteka |
| Reference na imena iz `notebook.js` izvan njega | 105 |
| Imena iz `studio.js` koja piše druga datoteka (vezanjem) | 7: `doc`, `redo`, `tool`, `position`, `completed`, `db`, `changed` (17 mjesta) |
| Funkcije iz `studio.js` i `notebook.js` koje druga datoteka zamjenjuje (omot) | 9: `modal`, `download`, `updateInfo`, `useDoc`, `storeDoc`, `plan`, `timeUI`, `settingsMenu`, `exportNote` |
| Tuđa imena koja piše `studio.js` ili treća datoteka | 14: `stopDefense8`, `stopMentor9`, `stopPro10`, `stopRevise10` (lijene skupine), `clip`, `freeWidth`, `isolated`, `pigment`, `profileKey`, `paintedID`, `bySheet`, `solo`, `shelfMode`, `shelfSearch` |
| Datoteke koje pri učitavanju čitaju imena iz `studio.js` | `$`: `home11:454`, `hub:2`, `moments:186`, `notebook` (više), `profiles:225`, `sheets-ui:241` do `244`, `shelf:38`; `dialog`: `shelf:188`; `sample`, `doc`, `newDoc`, `useDoc`, `applyTools`, `resize`, `plan`, `seekTo`, `startStudio`: samo `notebook.js` (zadnji dio, 422 do 472) |
| `studio.js` pri učitavanju čita | `example` (`example.js`), `Ink` (`ink.js`), `icon` (`podaci/jezgra.js`); sve tri dostupne prije mjesta 11 |
| Ista DOM svojstva (`$('id').onclick = ...`) postavljena iz dviju datoteka | jedno: `$('settings').onclick` u `studio.js:561` i `ux13.js:84` (kasniji pobjeđuje; redoslijed se ne mijenja ako paket ostane na mjestu 11) |

Provjera u K1 (brojevi iz koda, bez odstupanja): 7 pisanih imena s 17 pisanja, 14 tuđih imena (21 pisanje) i 9 omotanih funkcija stoje. Podjela omota: 8 imena omata se statički (`modal`, `download` dvaput, `updateInfo`, `useDoc`, `storeDoc`, `plan`, `timeUI`, `settingsMenu`), a `exportNote` samo dinamički (`OPENERS` u `ux13.js`). Izvan `studio.js` i `notebook.js` statički je omotan još `hubNav` (`hub.js`, u `ux13.js`).

Zaključak koji vodi dizajn: od 105 + 46 imena za most su potrebna 88 (65 + 23), ali samo **7 imena i 9 funkcija** traže obostrani promet. Sve ostalo je čitanje.


### 2.3 Tablice

Oznake: `fn` funkcija, `let`/`const` vrsta deklaracije, broj je redak deklaracije. Popisi čitatelja navode datoteku (bez `.js`), uz `×n` broj referenci.

#### studio.js

**Stanje platna**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `palette` | const 4 | izvoz12†, notebook, profiles, replay11†×4 | - | - |
| `colorNames` | const 5 | - | - | - |
| `toolNames` | const 6 | ux13 | - | u datoteci ×1 |
| `options` | const 7 | profiles×9, sheets-ui×4, snimke13, ux13×3 | - | u datoteci ×4 |
| `surface` | const 8 | profiles×3 | - | u datoteci ×6 |
| `active` | const 8 | - | - | u datoteci ×1 |
| `paper` | const 8 | - | - | - |
| `wave` | const 8 | - | - | u datoteci ×1 |
| `ctx` | const 10 | profiles×5, snimke13×4 | - | - |
| `live` | const 10 | profiles×12 | - | - |
| `wctx` | const 10 | - | - | - |
| `sample` | const 11 | bilj13, board, connect†×7, defense†, home11×2, hub×2, kartice13×2, mentor†×2, moments×2, notebook×9, pro10, profiles×2, pwa12×2, recovery11†×2, sheets-ui×4, shelf×5, tree11†, ux13 | - | u datoteci ×1; notebook:464 |
| `docs` | const 11 | bilj13×7, board×2, devices×3, home11, hub×3, kartice13×3, recovery11†, shelf×3, sync11†, tree11† | - | - |
| `doc` | let 12 | board×5, bridge10†, connect†×14, defense†, desk†×12, devices, home11×4, hub×13, izvoz12†, kartice13×6, mentor†×2, moments×17, notebook×40, peer10†×2, pro10×3, profiles×26, projects10, pwa12×2, recovery11†, replay11†, share11†, sheets-ui×12, shelf×12, sigurnost12, snimke13×2, sync11†×4, tree11†, ux13×7 | notebook:471, studio:254 | u datoteci ×1; notebook:430 notebook:430 notebook:471 (pisanje) notebook:471 |
| `redo` | let 12 | desk†, profiles | sheets-ui:11 | - |
| `tool` | let 12 | profiles×3, sheets-ui, ux13×6 | profiles:63, profiles:120, profiles:139, sheets-ui:39, studio:74, studio:258, studio:360, studio:412, ux13:354 | - |
| `draft` | let 12 | connect†×2, desk†, kartice13, notebook, profiles×6, pwa12×2, sheets-ui×2, ux13×3 | studio:356, studio:368, studio:385 | - |
| `rate` | let 12 | - | studio:564 | - |
| `repeat` | let 12 | - | studio:403 | - |
| `playing` | let 12 | connect†×2, moments, notebook, profiles, pwa12×2, sheets-ui×2, shelf×2 | studio:207, studio:226 | - |
| `review` | let 12 | connect†×2, desk†, moments×3, notebook×20, pristup13, profiles×6, sheets-ui×18, shelf×2, ux13 | studio:226, studio:234, studio:239, studio:254 | - |
| `position` | let 12 | moments×10, notebook×10, pristup13, sheets-ui, shelf×6 | sheets-ui:45, studio:212, studio:215, studio:216, studio:224, studio:224, studio:234, studio:239, studio:254 | - |
| `frame` | let 12 | - | studio:218, studio:228 | - |
| `last` | let 12 | - | studio:212, studio:226 | - |
| `width` | let 13 | - | studio:96 | - |
| `height` | let 13 | - | studio:96 | - |
| `scale` | let 13 | snimke13 | studio:122, studio:126, studio:128, studio:129 | - |
| `ratio` | let 13 | snimke13 | studio:97 | - |
| `offset` | let 13 | profiles, snimke13 | studio:130 | - |
| `sheetView` | let 13 | snimke13×3 | studio:120, studio:336 | - |
| `timeline` | let 13 | moments×14, notebook×3, pristup13×3, sheets-ui×2, shelf×3 | studio:203 | - |
| `completed` | let 13 | profiles×3 | profiles:234, profiles:242, studio:145, studio:146, studio:149 | - |
| `seekPointer` | let 14 | - | studio:404, studio:408 | - |
| `wasPlaying` | let 14 | - | studio:404 | - |
| `dirtyOverlay` | let 102 | - | studio:105, studio:108, studio:160, studio:300 | - |
| `liveFrame` | let 268 | - | studio:356, studio:379, studio:379, studio:386 | - |
| `incCanvas` | let 268 | - | studio:290 | - |
| `nav` | const 307 | - | - | - |

**Dijalog i pomoćnici**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `$` | const 2 | bilj13, connect†×2, home11, hub, imports×2, moments×5, notebook×25, profiles×10, sheets-ui×14, shelf×2, sync11†×4, ux13×12 | - | u datoteci ×26; home11:454 hub:2 moments:186 moments:186 notebook:2 notebook:2 notebook:2 notebook:2 notebook:154 notebook:154 notebook:178 notebook:179 notebook:185 notebook:186 notebook:193 notebook:359 profiles:225 sheets-ui:241 sheets-ui:242 sheets-ui:243 sheets-ui:244 shelf:38 |
| `dialog` | const 8 | bilj13×4, board×4, bridge10†×2, connect†×3, curate10†×4, defense†×5, devices×4, hub, imports, izvoz12†, kartice13×2, mentor†×2, moments, peer10†×2, profiles, pwa12×3, recovery11†, replay11†×2, share11†×3, sheets-ui, shelf×8, sync11†×4, tree11†, ux13×13 | - | u datoteci ×2; shelf:188 |
| `toast` | fn 29 | bilj13×5, board×2, connect†×5, desk†×2, devices×3, imports, kartice13, notebook×3, pro10×3, profiles×4, recovery11†, share11†, sheets-ui×5, shelf×2, sync11†, tree11†, ucitavanje×6, ux13×7 | - | - |
| `toastTimer` | let 14 | - | studio:31 | - |
| `close` | fn 500 | bilj13×6, board×3, bridge10†, connect†×8, desk†, devices×3, home11×2, hub×5, imports×3, mentor†, moments×4, notebook×7, peer10†, pro10×3, profiles×8, projects10, recovery11†, share11†, sheets-ui×6, shelf×10, tree11†, ux13×7 | - | u datoteci ×1 |
| `endShow8` | fn 499 | - | - | - |
| `modal` | fn 502 | bilj13×6, board, bridge10†, connect†×13, curate10†, defense†×5, desk†, devices×2, home11×4, hub×6, imports×2, izvoz12†, mentor†×4, moments, notebook×5, peer10†, pristup13×2, pro10, profiles×4, projects10×2, pwa12, recovery11†, replay11†, revise†, share11†, sheets-ui×2, shelf×6, sigurnost12×3, sync11†×2, tree11†, ux13×2 | pristup13:67, window.modal=ux13:132 | - |
| `el` | fn 509 | bilj13×34, board×57, bridge10†×46, connect†×65, curate10†×22, defense†×45, desk†×17, devices×27, engineering10†×26, fields10†×40, home11×76, hub×40, imports×7, izvoz12†×23, mentor†×69, moments×38, notebook×32, peer10†×19, pro10×19, profiles×33, projects10×16, pwa12×4, recovery11†×27, replay11†×46, revise†×29, share11†×65, sheets-ui×17, shelf×24, signals10†×21, sigurnost12×33, sync11†×37, tree11†×66, ux13×21, visualarts10†×9 | - | - |
| `btn` | fn 512 | bilj13×19, board×14, bridge10†×16, connect†×33, curate10†×3, defense†×15, desk†×3, devices×11, engineering10†, fields10†, home11×8, hub×23, imports×3, izvoz12†×2, mentor†×3, moments×11, notebook×9, peer10†×13, pro10×11, profiles×20, projects10×5, pwa12, recovery11†×14, replay11†×2, revise†×7, share11†×3, sheets-ui×9, shelf×18, signals10†, sigurnost12×8, sync11†, tree11†×4, ux13×16, visualarts10† | - | - |
| `opt` | fn 515 | bilj13×4, bridge10†, connect†×10, defense†, home11×2, imports×4, mentor†×5, notebook×13, pwa12, shelf×9, sync11†×6 | - | - |
| `toggle` | fn 520 | profiles×2, ux13 | - | - |
| `download` | fn 592 | bilj13×2, board, bridge10†, connect†×3, curate10†, defense†×2, desk†, devices, engineering10†×2, fields10†×7, hub×2, izvoz12†, mentor†, notebook×3, profiles, share11†×3, signals10†×3, visualarts10†×3 | window.download=bilj13:353, window.download=ux13:508 | - |

**Olovka i događaji**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `round2` | const 269 | - | - | - |
| `toPoint` | fn 271 | - | - | - |
| `samplePoint` | fn 279 | - | - | - |
| `startIncremental` | fn 287 | - | - | - |
| `drawLive` | fn 295 | - | - | - |
| `navMeasure` | fn 308 | - | - | - |
| `navStart` | fn 313 | - | - | - |
| `navMove` | fn 320 | - | - | - |
| `navEnd` | fn 332 | - | - | - |
| `scheduleView` | fn 341 | - | - | - |
| `startDraw` | fn 345 | - | - | u datoteci ×1 |
| `move` | fn 372 | - | - | u datoteci ×1 |
| `finish` | fn 381 | notebook, sheets-ui×2 | - | u datoteci ×1 |

**Prikaz i reprodukcija**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `colors` | const 27 | profiles×4 | - | - |
| `speedLabel` | const 28 | - | - | - |
| `displayCount` | fn 33 | moments×2, notebook, profiles, sheets-ui | - | - |
| `updateInfo` | fn 37 | connect†×4, devices×2, profiles | window.updateInfo=kartice13:137 | - |
| `applyTools` | fn 63 | notebook, pro10, profiles×3, sheets-ui, ux13×2 | - | notebook:472 |
| `resizeCanvas` | fn 85 | - | - | - |
| `viewScale` | const 87 | profiles | - | - |
| `originX` | const 87 | profiles | - | - |
| `originY` | const 87 | profiles | - | - |
| `prepare` | fn 88 | profiles | - | - |
| `clear` | fn 91 | profiles | - | - |
| `resize` | fn 94 | board, desk†, notebook×2, pro10, profiles, sheets-ui×3 | - | notebook:472 |
| `resetActive` | fn 103 | profiles | - | - |
| `strokePreview` | fn 107 | profiles | - | - |
| `useScale` | fn 118 | - | - | - |
| `render` | fn 134 | profiles×2 | - | - |
| `paintWave` | fn 165 | - | - | - |
| `displayTime` | fn 190 | defense†×2, moments×7, notebook×2, pristup13×3, shelf×2 | - | - |
| `timeUI` | fn 195 | pristup13×2 | pristup13:134 | - |
| `plan` | fn 202 | board, connect†, desk†, notebook×2, pristup13×2, pro10, profiles, sheets-ui | pristup13:135 | notebook:472 |
| `pause` | fn 206 | moments×2, notebook, sheets-ui×2, shelf | - | - |
| `tick` | fn 210 | - | - | - |
| `play` | fn 220 | moments, sheets-ui×2 | - | u datoteci ×1 |
| `seekTo` | fn 230 | moments×4, notebook, sheets-ui | - | notebook:466 |
| `toEdit` | fn 236 | notebook×2, sheets-ui×4 | - | u datoteci ×1 |
| `newDoc` | fn 243 | bilj13, board×3, bridge10†, connect†×2, defense†, devices, home11×2, hub, imports, mentor†, notebook×4, pro10, profiles×2, recovery11†, revise†, sheets-ui, shelf×4, sync11†, tree11† | - | notebook:464 notebook:464 notebook:471 |
| `useDoc` | fn 250 | board×4, bridge10†, connect†×2, defense†, devices×2, home11×3, hub×3, imports, kartice13, mentor†×2, notebook×3, pro10×3, profiles, projects10, recovery11†, revise†, sheets-ui, shelf×7, sync11†×2, tree11†, ux13×2 | window.useDoc=kartice13:141 | notebook:464 |
| `change` | fn 260 | - | - | - |

**Pohrana**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `db` | let 14 | bilj13×5, devices×2, kartice13×3, sigurnost12×3 | sigurnost12:29, studio:450, studio:451 | - |
| `changed` | let 14 | - | notebook:156, notebook:165, notebook:182, notebook:430, sheets-ui:127, studio:258, studio:433, ux13:403 | notebook:430 (pisanje) |
| `memory` | const 15 | bilj13×3, board, devices×4, home11×2, kartice13×7 | - | - |
| `pending` | const 15 | bilj13×2, devices×8, home11×2, kartice13×6, pwa12×2, recovery11†×2, shelf | - | - |
| `session` | const 15 | bilj13×3, home11×2, notebook×2, recovery11†, sheets-ui×2, sigurnost12×2 | - | u datoteci ×1 |
| `remember` | fn 432 | devices | - | - |
| `storeDoc` | fn 436 | bilj13×2, board×7, bridge10†, connect†×3, defense†×2, desk†, devices, home11×5, hub×3, imports, mentor†×2, notebook, pro10×2, profiles×2, projects10, pwa12×2, recovery11†, revise†×2, sheets-ui, shelf×6, sync11†×2, tree11†×3 | window.storeDoc=pwa12:40 | - |
| `initStorage` | fn 442 | - | - | - |
| `payload` | fn 567 | bilj13×2, board×2, bridge10†×2, connect†×5, defense†, desk†, hub, notebook, pro10, recovery11†, share11†×4, shelf | - | - |

**Izbornici i pokretanje**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `savePreferences` | fn 23 | - | - | - |
| `widthMenu` | fn 526 | - | - | u datoteci ×1 |
| `settingsMenu` | fn 540 | ux13 | window.settingsMenu=ux13:69 | u datoteci ×1 |
| `png` | fn 596 | notebook×3, profiles, sheets-ui | - | - |
| `startStudio` | fn 611 | notebook | - | notebook:422 |

#### notebook.js

**Stanje teksta**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `view` | let 3 | profiles×2, sheets-ui×4 | notebook:17 | - |
| `written` | let 3 | - | notebook:36, notebook:64, notebook:70, notebook:73 | - |
| `idx` | let 3 | - | notebook:36, notebook:64, notebook:70, notebook:73 | - |
| `selection` | let 3 | - | notebook:36, notebook:106 | - |
| `redoWriting` | let 3 | - | notebook:36, notebook:138 | - |
| `undoWriting` | let 3 | - | notebook:36 | - |
| `lastInput` | let 3 | - | notebook:36, notebook:140, notebook:152 | - |
| `composing` | let 3 | - | notebook:160, notebook:161, notebook:162 | - |
| `pasting` | let 3 | - | notebook:165, notebook:165 | - |
| `previousType` | let 3 | - | notebook:140 | - |
| `lastReplay` | let 3 | - | notebook:36, notebook:64, notebook:70, notebook:79 | - |
| `previousDoc` | let 3 | - | notebook:70 | - |
| `app` | const 2 | profiles | - | - |
| `editor` | const 2 | sheets-ui×9 | - | u datoteci ×10 |
| `textFrame` | const 2 | sheets-ui×2 | - | - |
| `scrollText` | const 2 | sheets-ui×3 | - | u datoteci ×1 |
| `viewButtons` | const 4 | - | - | u datoteci ×1 |

**Tekst i uređivač**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `countWords` | const 5 | moments | - | - |
| `textOf` | const 6 | - | - | - |
| `noteSummary` | fn 7 | bilj13, connect†, devices×3, hub×2, projects10, pwa12, recovery11†, shelf×2 | - | - |
| `changeView` | fn 13 | home11×2, projects10, sheets-ui×3, studio | - | - |
| `createNote` | fn 24 | shelf, studio, ux13×2 | - | - |
| `loadWriting` | fn 30 | connect†, studio | - | u datoteci ×1 |
| `showReplayView` | fn 39 | studio×2 | - | - |
| `updateWriting` | fn 51 | connect†, studio | - | - |
| `renderWriting` | fn 62 | studio | - | - |
| `keepRange` | fn 103 | - | - | - |
| `focusAtEnd` | fn 109 | - | - | - |
| `focusSaved` | fn 114 | sheets-ui | - | - |
| `syncFormat` | fn 120 | - | - | - |
| `recordText` | fn 128 | sheets-ui, ux13 | - | - |
| `historyText` | fn 147 | - | - | - |
| `format` | fn 180 | - | - | - |
| `keyboard` | fn 219 | - | - | u datoteci ×3 |

**Skica i kopiranje**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `sketchCanvas` | fn 197 | board×5, curate10†, defense†×3, home11×2, hub×2, imports, izvoz12†×2, mentor†×2, moments×2, profiles×2, recovery11†, revise†, sheets-ui×2, shelf, studio, sync11†, tree11†, ux13 | - | - |
| `refreshArt` | fn 215 | desk†, profiles, sheets-ui, studio×3 | - | - |
| `blocksOf` | fn 228 | - | - | - |
| `selectedParagraphs` | fn 232 | - | - | - |
| `htmlOfBlocks` | fn 249 | - | - | - |
| `copyBlocks` | fn 266 | - | - | - |
| `transfer` | fn 282 | connect†, sheets-ui | - | - |

**Kopija, izvoz, pokretanje**

| Ime | Vrsta, redak | Čitaju (druge datoteke) | Pisanja (osim deklaracije) | Čita se pri učitavanju |
| --- | --- | --- | --- | --- |
| `backup` | fn 360 | connect†×2, sync11† | - | - |
| `plainCopy8` | fn 368 | connect†×2, shelf | - | - |
| `exportNote` | fn 379 | sigurnost12, studio, ux13 | - | - |
| `requestedView` | const 420 | studio | - | u datoteci ×31 |
| `startBoth` | const 421 | studio | - | u datoteci ×1 |

#### Imena drugih datoteka koja se pišu iz tuđe datoteke

| Ime | Deklaracija | Čitaju (druge datoteke) | Pisanja (osim deklaracije) |
| --- | --- | --- | --- |
| `stopDefense8` | defense†:23 (let) | studio×2 | defense†:87, mentor†:359, studio:499 |
| `stopMentor9` | mentor†:91 (let) | studio×2 | mentor†:226, studio:499 |
| `clip` | moments:35 (let) | studio×5 | moments:37, studio:231, studio:237, studio:254 |
| `stopPro10` | pro10:51 (let) | studio×2 | pro10:213, studio:499 |
| `freeWidth` | profiles:5 (let) | - | studio:253 |
| `isolated` | profiles:6 (let) | studio×2 | profiles:9, profiles:151, studio:225, studio:234 |
| `pigment` | profiles:6 (let) | studio×2 | profiles:9, profiles:120, studio:74 |
| `profileKey` | profiles:6 (let) | - | pro10:215, profiles:11, profiles:79 |
| `stopRevise10` | revise†:126 (let) | studio×2 | revise†:280, studio:499 |
| `paintedID` | sheets-ui:3 (let) | studio | pro10:215, sheets-ui:17, studio:99, studio:138 |
| `bySheet` | sheets-ui:3 (let) | studio×2 | sheets-ui:17, studio:204, studio:256 |
| `solo` | sheets-ui:4 (let) | moments×2, notebook, shelf×3, studio×8 | sheets-ui:17, sheets-ui:45, studio:240 |
| `shelfMode` | shelf:2 (let) | - | home11:327, shelf:107, shelf:129 |
| `shelfSearch` | shelf:2 (let) | - | home11:327, shelf:107, shelf:174 |

#### Zamjene kroz `window` (omoti i dopune)

| Datoteka:redak | Što se zamjenjuje |
| --- | --- |
| bilj13:353 | `download` |
| kartice13:137 | `updateInfo` |
| kartice13:141 | `useDoc` |
| pwa12:40 | `storeDoc` |
| ucitavanje:146 | `[ime]` (dinamički) |
| ucitavanje:148 | `[ime]` (dinamički) |
| ucitavanje:149 | `[ime]` (dinamički) |
| ucitavanje:162 | `[ime]` (dinamički) |
| ux13:47 | `hubNav` |
| ux13:69 | `settingsMenu` |
| ux13:117 | `[name]` (dinamički) |
| ux13:132 | `modal` |
| ux13:357 | `aboutApp13` |
| ux13:445 | `searchText13` |
| ux13:452 | `hit13` |
| ux13:460 | `snippet13` |
| ux13:469 | `parseTags13` |
| ux13:477 | `tagList13` |
| ux13:508 | `download` |

Napomene uz tablice:

- Stupac „Pisanja” navodi `datoteka:redak` svakog pisanja koje nije deklaracija (uključujući pisanja u vlastitoj datoteci). `window.X=` je omot kroz svojstvo `window`.
- Dinamički omoti: `ux13.js:117` (`omotaj(name)` za 27 imena iz `OPENERS`, među njima `settingsMenu` i `exportNote`) i `ucitavanje.js:146` do `162` (zamjene lijenih funkcija i objekata; ne tiču se imena iz ovog plana).
- Pisanja bez `window.` koja zamjenjuju funkciju: `pristup13.js:67` (`modal`), `134` (`timeUI`), `135` (`plan`).
- `download` ima dva omota (`bilj13.js:353`, `ux13.js:508`); redoslijed je određen redoslijedom skripti (`bilj13` prije `ux13`), pa svaki paket mora ostati na svom mjestu u nizu.

## 3. Ciljni dizajn

### 3.1 Slojevi i mjesta u nizu skripti

| Sloj | Gdje | Mjesto u nizu | Sadržaj |
| --- | --- | --- | --- |
| Ljuska (pomoćnici) | paket `js/main.js` (`main.mjs`) | 1. | `ljuska/dijalog.js`: `$`, `el`, `btn`, `opt`, `toggle`, `toast`, `modal`, `close`, `endShow8`, izvorni `download`; `ljuska/kuke.js`: registar `Kuke`; `payload` u `podaci/jezgra.js` |
| Platno | paket `js/studio.js` (ulaz `platno.mjs`, moduli `platno/*.js`) | 11. (kao danas) | stanje platna, olovka, prikaz, reprodukcija, pohrana, izbornici; `Platno` (izričiti objekt), most čitanja |
| Bilježnica | paket `js/notebook.js` (ulaz `biljeznica.mjs`, moduli `biljeznica/*.js`) | 27. (kao danas) | stanje teksta, uređivač, kopiranje, izvoz bilješke, `pokreni()` (usmjeravanje po adresi) |

Zašto dva paketa, a ne jedan: skripte od 12. do 26. mjesta (`shelf`, `sheets-ui`, `profiles`, `home11`, `devices`, `bilj13`, `kartice13`...) registriraju slušače i omote između dvaju paketa. Premještanje bilježnice na 11. mjesto promijenilo bi redoslijed `addEventListener` na `document` i omota. Dva paketa dijele stanje preko `globalThis.Platno`, ne preko dvostruko sklopljenog modula (zato druge ulazne točke uvoze samo `platno/pristup.js`, koji izvozi `globalThis.Platno`, nikad `platno/stanje.js`).

### 3.2 Stanje: izričit objekt

Za sada (K4 do K7): `Platno` je tanka fasada s getterima za sva imena koja čitaju druge skripte i setterima samo za 7 imena koja druge skripte pišu:

```js
// K4 (klasična skripta, u studio.js): isti objekt kasnije postaje izvoz modula
const Platno = {
  get doc() { return doc; }, set doc(v) { doc = v; },
  get redo() { return redo; }, set redo(v) { redo = v; },
  get tool() { return tool; }, set tool(v) { tool = v; },
  get position() { return position; }, set position(v) { position = v; },
  get completed() { return completed; }, set completed(v) { completed = v; },
  get db() { return db; }, set db(v) { db = v; },
  get changed() { return changed; }, set changed(v) { changed = v; },
};
```

Svih 17 pisanja izvan `studio.js` (popis u tablici 2.3, redak „Pisanja” za svako od 7 imena) prelaze na `Platno.x = ...`. U K8 postaje stvarno stanje: `platno/stanje.js` izvozi običan objekt `S` s podatkovnim svojstvima (`S.doc`, `S.tool`...), a `Platno` je njegov pogled; moduli koje razdvaja K9 do K12 pišu `S.x`, ne vežu imena.

Cijena `S.` oblika: sažimač ne skraćuje imena svojstava, pa ~480 referenci (`doc`, `review`, `position`...) postaje 4 do 8 bajtova dulje; procjena +2 do +3 KB sažeto (+0,5 do +1 KB gzip). Opcija: `esbuild --mangle-props` samo za svojstva `S` s prefiksom (npr. `S._doc`), uz cijenu manje čitljivih tragova pogrešaka. Ne preporučuje se dok se ne izmjeri.

### 3.3 Mehanizam prijelaza: opcije i izbor

| Opcija | Opis | Prednosti | Mane |
| --- | --- | --- | --- |
| A. Puni most s getterom i setterom | `Object.defineProperty(globalThis, ime, {get, set, configurable: true})` za svih 65 imena | nijedna druga skripta se ne mijenja; svako pisanje i omot radi | pisanja ostaju nevidljiva (tiho, neprovjerljivo); jedan setter više u svakom pisanju; skrivene ovisnosti traju zauvijek; `typeof` i TDZ se mijenjaju bez signala |
| **B. Hibrid (odabrano)** | most čitanja bez settera (`get` za `let`, `value` za `const`/funkcije bez omota); pisanja prepisana na `Platno.x = ...` prije selidbe (K4); omoti kroz `Kuke` (K5) | svako zaboravljeno pisanje je `TypeError` u strogom načinu (sve skripte imaju `'use strict'`); popis pisanja je zatvoren i ima test; selidba je pregledna | dodatna dva koraka prije selidbe (K4 i K5); `Kuke` je novi pojam |
| C. Prepisati sva čitanja | `Platno.doc` umjesto `doc` u svim skriptama | najčišće; ESLint može zabraniti golo ime | 2.733 reference u 38 datoteka, više od 400 redaka po PR-u, i svaka datoteka dobiva novi oblik prije nego postane modul |
| D. Samo `studio.js` ostaje klasičan, ostalo oko njega u module | | bez mosta | ne rješava zapreku: `studio.js` je jezgra koju svi čitaju |

Izbor: **B**. Razlog: B zadržava prednost A (ne dira 38 datoteka čitatelja) i uklanja njegovu glavnu manu (nevidljiva pisanja), a cijena je dva mala klasična koraka koja se mogu spojiti prije ikakve selidbe. Opcija C se događa postupno i samo od sebe: svaka klasična skripta koja postane modul prelazi s golih imena na `import { Platno }` (test `no-restricted-globals` s popisom po modulu), pa most čitanja gubi imena jedno po jedno.

Pojedinosti mosta (K6):

- Tablica `platno/most.js` je jedini izvor: `{ ime: 'cita' | 'vrijednost' | 'kuka' }`. Iz nje se generiraju: `defineProperty` pozivi, popis za ESLint (`globals`) i test „tablica ⊇ imena koja klasične skripte čitaju” (uz inventar iz K1).
- Svojstva su `configurable: true`, `enumerable: false`. Provjera u pregledniku (dio `smoke.mjs` u K6): nijedno ime iz tablice nije već nepromjenjivo svojstvo `window`. Poznat sudar: `close` zamjenjuje `window.close()` kao i danas (klasična `function close` je to već radila); svojstvo je zamjenjivo.
- Imena `const` (`dialog`, `surface`, `ctx`, `live`, `options`, `docs`, `memory`, `pending`, `palette`, `sample`, `session`) izlažu se kao `value` (nepisivo): pisanje u strogom načinu baca `TypeError`, kao i danas pisanje u `const`.
- Čitanje prije mosta (skripte 1 do 10) ne postoji u inventaru; ime koje bi ipak bilo čitano daje `ReferenceError`, kao danas (TDZ).
- Imena `window.ime` s id-evima elemenata (npr. `dialog`, `surface`, `paper`, `wave`, `play`, `seek`): vlastito svojstvo mosta ima prednost nad imenovanim pristupom elementima, kao što danas ima globalna `const`.

### 3.4 Zamjene funkcija: `Kuke`

Problem: `window.modal = function (...) { ... izvorni.apply(...) ... }` (i bez `window.`: `modal = function` u `pristup13.js:67`) mijenja vezanje koje svi pozivi `modal(...)` čitaju pri pozivu. Kad `studio.js` postane modul, njegovi unutarnji pozivi `modal(...)` vežu **lokalnu** funkciju i zaobilaze omote (fokus na naslov iz `pristup13.js`, stog povratka iz `ux13.js`, podsjetnik iz `bilj13.js` za `download`).

Rješenje: registar u paketu `main.js`:

```js
// ljuska/kuke.js
export const Kuke = { modal: null, download: null, updateInfo: null, useDoc: null, storeDoc: null,
                      plan: null, timeUI: null, settingsMenu: null, exportNote: null };
export function omotaj(ime, tvornica) { const izvorni = Kuke[ime]; Kuke[ime] = tvornica(izvorni); }
```

- `Kuke.x` je jedino mjesto na kojem živi „glava lanca”. `globalThis.x` je accessor s getterom i setterom nad `Kuke.x` (jedina imena s setterom), pa klasične skripte (`window.modal = ...`, `modal = ...`, `omotaj` u `ux13.js`) i dalje rade bez izmjene, a nove koriste `Kuke.omotaj(ime, izvorni => function ...)`.
- Svaki poziv tih devet funkcija **unutar paketa** ide kroz `Kuke.x(...)` (oko 50 mjesta: `updateInfo` 6, `useDoc` 6, `storeDoc` 5, `modal` 9, `download` 4, `plan` 8, `timeUI` 4, `settingsMenu` 3, `exportNote` 4). Test u K5 odbija golu uporabu tih imena u datotekama paketa.
- Redoslijed omota se ne mijenja: određuje ga redoslijed izvršavanja skripti, koji je isti (paketi ostaju na svojim mjestima).
- K5 radi sve u klasičnim skriptama (`Kuke.x` je tada getter koji čita golo globalno ime), pa je zamjena u K6 samo promjena mjesta pohrane, ne ponašanja.

### 3.5 Pomoćnici dijaloga: `$`, `el`, `btn`, `opt`, `modal`

- `$`, `el`, `btn`, `opt`, `toggle`, `toast` su čiste funkcije nad DOM-om (`toast` ima vlastiti `toastTimer`): idu u `src/js/ljuska/dijalog.js`, dio paketa `js/main.js` (1. mjesto), uz `payload` (`Papers.pack`) u `podaci/jezgra.js`. To je HANDOFF-ov „mali siguran komad” za `payload` i `$`. Klasične skripte ih i dalje čitaju kao globale (`MOST`), a `Pogreske13` i `Migracije13` ih uvoze izričito pa nestaju iz obratnog mosta (`el`, `btn`, `toast`).
- `modal`, `close`, `endShow8` idu u isti modul. `modal` je jedini s vezom na stanje platna (`if (playing) pause()`); veza postaje registrirana kuka `Dijalog.prijeOtvaranja(fn)` koju `platno/studio.js` registrira (poziva se na istom mjestu u tijelu `modal`, između `classList.remove('finding')` i postavljanja naslova, pa je redoslijed učinaka isti). `endShow8` čita `stopPro10`, `stopRevise10`, `stopMentor9`, `stopDefense8`, `stopReplay11`, `cleanupHome11` kao slobodne identifikatore i piše u prva četiri: to radi iz modula jednako kao danas (vežu se na globalni leksički opseg ili svojstvo koje je postavio `Ucitavanje`), pa K3 ne mijenja tijelo funkcije.
- `modal` i `download` su i u `Kuke` (omoti). `Pogreske13` i `Migracije13` pozivaju `Kuke.modal`.
- `download`: izvorna implementacija (`<a download>`) ide u `ljuska/dijalog.js` kao `preuzmi`; `Kuke.download` je inicijalno `preuzmi`. Omoti ostaju u slijedu: `bilj13.js:353` (podsjetnik na kopiju: briše podsjetnik za `.dkopija`, `.json` i `.ductura`), pa `ux13.js:508` (dijeljenje na dodirnim uređajima). U K5 se oba prepisuju na `Kuke.omotaj('download', ...)` bez promjene tijela; `bilj13.js:351` (`typeof window.download === 'function'`) postaje `Kuke.download`.
- Zašto ne ostaviti `modal` u platnu: obratni most (`Pogreske13`, `Migracije13`) čita `modal`, `el`, `btn`, `toast`; ako su u 1. paketu, moduli koji ih trebaju uvoze iz njega bez ikakvog globala. Samo `modal` mora ostati u `Kuke` dok `pristup13` i `ux13` ne prestanu omatati; kasnije (val Ljuska) omoti postaju izričite točke proširenja (`Dijalog.pri*`), što je izvan ovog plana.

### 3.6 Gradnja, testovi, ESLint

- `BUNDLES` dobiva `'js/studio.js': 'js/platno.mjs'` (K6) i `'js/notebook.js': 'js/biljeznica.mjs'` (K7); `MODULE_SOURCES` dobiva `js/platno.mjs`, `js/platno`, `js/biljeznica.mjs`, `js/biljeznica`, `js/ljuska`. `src/js/studio.js` i `src/js/notebook.js` nestaju (isto kao što `js/main.js` nema datoteku u `src/`).
- Testovi koji čitaju izvorni tekst `studio.js` ili `notebook.js` (`test/kopija.test.mjs:89` kroz `read('notebook.js')`, `test/rich13.test.mjs:32` kroz `src/js/notebook.js`) prelaze na `jsSources()` nad modulima ili na `sourceText`; `test/moduli.test.mjs` dobiva provjere novih paketa (mjesto u nizu, jedinstvenost imena mosta).
- `eslint.config.mjs`: novi blok `sourceType: module` za `src/js/platno*/**`, `src/js/biljeznica*/**`, `src/js/ljuska/**`, s popisom globala = klasična imena + tablica mosta.
- Uputa „Nova JS datoteka mora u `index.html` i `sw.js`” (HANDOFF) ne vrijedi za nove module: oni ulaze samo kroz import iz ulaza. Lijene skupine (P-017) i dalje trebaju zapis u `#skupine17` i `sw.js`.


## 4. Niz PR-ova

Svaki korak je jedan PR, do oko 400 promijenjenih redaka koda, neovisno zelen i bez promjene ponašanja. Brojevi redaka su procjena iz inventara (broj referenci i redaka koje treba dirnuti); selidba datoteke računa se uz otkrivanje preimenovanja (`git diff -M`). Ako recenzent preimenovanje ipak broji kao brisanje i dodavanje, K6 i K7 imaju obrazloženje u opisu (pravilo „veći PR treba obrazloženje” to dopušta).

Dokazni komplet (kratice u tablici):

- **U**: `npm test` (210 testova na ovoj osnovi) i `npm run lint`.
- **E**: `npm run test:e2e` (build, `smoke`, `olovka`, `regresija`, `ucitavanje`, `povijest 6`, `tipkovnica`).
- **P**: `node test/e2e/podaci.mjs` (13 scenarija pohrane, oko 5 minuta).
- **C**: `node test/e2e/csp.mjs`.
- **S**: `npm run snimci` kao usporedba prije i poslije: snimke osnove (`--snimi A`), snimke grane (`--snimi B`), zatim `node test/e2e/snimci.mjs --usporedi A B` uz prag 0 (razlika mora biti 0 na svih četiri širina).
- **T**: `node test/e2e/studiji.mjs dump dist/ductura-studio.html A` na osnovi i `... B` na grani, zatim `diff A B`: mora ispisati „sve slike jednake” (uz platno nema oprosta: razlike koje su vrijedile za P-049 ovdje ne smiju postojati).
- **M**: `node test/e2e/mjerenje.mjs` i zbroj početnog JS-a (naredba u odjeljku 8); upisuje se u opis PR-a.
- **X**: dodatno po koraku, navedeno u redu.

| Korak | Naslov PR-a | Datoteke | ~Redaka | Rizik | Dokaz |
| --- | --- | --- | --- | --- | --- |
| K1 | `test: inventar globalnih imena kao test` | `test/pomocno/inventar.mjs`, `test/globalna-imena.test.mjs`, `test/globalna-imena.json` (snimka: 7 pisanih imena, popis omota, 14 tuđih pisanja), `package.json` (izričito `espree`, `eslint-scope`, `estraverse` kao razvojne ovisnosti), `test/e2e/regresija.mjs` (tok „lanac omota”: fokus na `#modalName` (`pristup13`), `#back13` (`ux13`), izvoz `.dkopija` briše podsjetnik (`bilj13`); dodati samo ako već nije pokriveno u `ux13.mjs` i `pristup.mjs`) | 250 | nizak: samo testovi | U, E. Test pada ako se doda novo pisanje ili omot izvan snimke |
| K2 | `refactor: pomoćnici dijaloga u js/main.js` | `src/js/ljuska/dijalog.js` (`$`, `el`, `btn`, `opt`, `toggle`, `toast`), `podaci/jezgra.js` (`payload`), `podaci/most.js` (+7 imena), `studio.js` (−~45), `podaci/pogreske13.js`, `podaci/migracije13.js` (uvoz `el`, `btn`, `toast`), `docs/MODULI.md` | 150 | nizak: čiste funkcije, isti tekst | U, E, C, S, T. `moduli.test.mjs`: popis mosta |
| K3 | `refactor: modal, close i download u js/main.js, registar Kuke` | `ljuska/dijalog.js` (+`modal`, `close`, `endShow8`, `preuzmi`, `Dijalog.prijeOtvaranja`), `ljuska/kuke.js`, `podaci/most.js`, `studio.js` (−~35, registrira `prijeOtvaranja`), `podaci/pogreske13.js`, `podaci/migracije13.js` (`Kuke.modal`) | 200 | srednji: lanac omota `modal` i `download`; prekid tipa `close` kao svojstva `window` | U, E, C, P, S, T; X: `ux13.mjs`, `pristup.mjs`, `tipkovnica.mjs`, `povijest.mjs 6`, `privatnost.mjs` (dijalozi, povratak, brisanje podataka) |
| K4 | `refactor: Platno kao izričit objekt za pisanja` | `studio.js` (+~12, fasada), prepis 17 pisanja: `notebook.js` (156, 165, 182, 430, 471), `sheets-ui.js` (11, 39, 45, 127), `profiles.js` (63, 120, 139, 234, 242), `ux13.js` (354, 403), `sigurnost12.js` (29); `test/globalna-imena.json` | 90 | nizak: ista vezanja, drugi put | U, E, P (`changed`, `db`), C, S, T. X: `olovka.mjs`, regresija umjetnosti (`completed`, `tool`), `privatnost.mjs` (`db`) |
| K5 | `refactor: omoti kroz Kuke.omotaj` | omoti: `pristup13.js` (67, 134, 135), `ux13.js` (69, 132, 508, `omotaj`), `bilj13.js` (351 do 353), `pwa12.js` (40), `kartice13.js` (137, 141); unutarnji pozivi u `studio.js` i `notebook.js` (oko 50) kroz `Kuke.x(...)` (u klasičnom obliku `Kuke.x` je getter nad golim imenom); test odbija gola imena tih funkcija | 150 | srednji: odgovarajući omoti, samo sintaksa | U, E, P, C, S, T. X: `ux13.mjs`, `pristup.mjs` (fokus, povratak), izvoz datoteka (`regresija.mjs`) |
| K6 | `refactor: studio.js kao paket (P-048)` | `git mv src/js/studio.js src/js/platno/studio.js`; `platno.mjs` (ulaz), `platno/most.js` (tablica), `platno/pristup.js`; `scripts/build.mjs` (`BUNDLES`, `MODULE_SOURCES`); `eslint.config.mjs`; `test/moduli.test.mjs`; `docs/MODULI.md` | preimenovanje + ~180 | **visok**: jedini korak koji mijenja oblik isporuke jezgre | U, E, P, C, S, T, M. X: provjera u pregledniku da nijedno ime mosta nije nepromjenjivo svojstvo `window`; `ucitavanje.mjs` (lijene skupine čitaju `doc`...). Povratak: revert PR-a vraća klasični `studio.js` |
| K7 | `refactor: notebook.js kao paket (P-048)` | `git mv src/js/notebook.js src/js/biljeznica/biljeznica.js`; `biljeznica.mjs`, `biljeznica/most.js` (23 vanjska imena, od toga `requestedView` i `startBoth` kao `value`), zadnji dio (usmjeravanje) u funkciji `pokreni()` koju ulaz zove na kraju; `build.mjs`, `eslint`, `kopija.test.mjs:89`, `rich13.test.mjs:32` | preimenovanje + ~130 | srednji: redoslijed izvršavanja u paketu isti, ali pokretanje je sada pozvano iz IIFE-a | U, E, P, C, S, T, M. X: svi izlazi iz usmjeravanja po adresi (`?prikaz=`, `?primjer=`, `?studio=`) u `smoke.mjs`, `ucitavanje.mjs`, `snimci.mjs` |
| K8 | `refactor: stanje prikaza i reprodukcije u S` | `platno/stanje.js` (`S`), `platno/studio.js` (144 + 136 referenci u ~130 redaka: `width`, `height`, `scale`, `ratio`, `offset`, `sheetView`, `dirtyOverlay`, `rate`, `repeat`, `playing`, `review`, `position`, `frame`, `last`, `timeline`, `completed`, `seekPointer`, `wasPlaying`); `Platno` fasada čita iz `S` | 330 | srednji: mehanička izmjena u vrućim funkcijama (`render`, `tick`) | U, E, S, T, M. X: `olovka.mjs` (latencija poteza), `film.mjs`, `regresija.mjs` (reprodukcija, premotavanje). Kodmod s popisa imena, ne ručno |
| K9 | `refactor: stanje dokumenta i pohrane u S` | `platno/studio.js` (148 + 94 referenci u ~120 redaka: `doc`, `redo`, `tool`, `draft`, `liveFrame`, `incCanvas`, `db`, `changed`, `docs`, `memory`, `pending`, `session`, `sample`, `palette`; `options` ostaje const objekt) | 380 | srednji: `doc` i `draft` su najviše čitana imena | U, E, P, C, S, T. X: `podaci.mjs` je glavni dokaz (više kartica, kvota, migracije) |
| K10 | `refactor: olovka kao modul` | `platno/olovka.js` (`round2` do `finish`, `nav*`, slušači na `surface`, redci 268 do 398, ~130 redaka; uvozi `S`) | 280 | srednji: put poteza; latencija | U, E, S, T. X: `olovka.mjs` (potez mišem, olovkom CDP, dodir), `dodir.mjs`; mjerenje trajanja `move` prije i poslije (isti red veličine) |
| K11 | `refactor: prikaz kao modul` | `platno/prikaz.js` (`applyTools` do `displayTime`, `timeUI`, `plan`: redci 33 do 205, ~170 redaka) | 360 | srednji: `render` i `paintWave` | U, E, S, T, M. X: `rasporedi.mjs`, `dodir.mjs` |
| K12 | `refactor: reprodukcija i dokument kao modul` | `platno/reprodukcija.js` (`pause`, `tick`, `play`, `seekTo`, `toEdit`, `newDoc`, `useDoc`, `change` i rukovatelji kontrola: redci 206 do 267 i 399 do 430) | 200 | nizak do srednji | U, E, P, S, T. X: `tipkovnica.mjs`, `regresija.mjs` |
| K13 | `refactor: izbornici platna kao zasebni modul` | `platno/izbornici.js` (`widthMenu`, `settingsMenu`, brzina, `private`, `png`; redci 526 do 591 i 596 do 610); `startStudio` ostaje | 190 | nizak | U, E, S, T. Priprema L2 (odjeljak 5) |
| K14 | `refactor: stanje teksta bilježnice u T` | `biljeznica/stanje.js` (`T`: `view`, `written`, `idx`, `selection`, `redoWriting`, `undoWriting`, `lastInput`, `composing`, `pasting`, `previousType`, `lastReplay`, `previousDoc`: 86 referenci u 42 retka) | 170 | srednji: unos teksta (IME, `composing`) | U, E, S, T. X: `regresija.mjs` (tekst, oblikovanje, undo), `tipkovnica.mjs`; ručno IME na iOS-u i Androidu (`docs/PROVJERA-UREDAJI.md`) |
| K15 | `refactor: izvoz i kopiranje bilježnice kao modul` | `biljeznica/izvoz.js` (`backup`, `plainCopy8`, `exportNote`, `transfer`, `copyBlocks`, `htmlOfBlocks`, `selectedParagraphs`, `blocksOf`: redci 228 do 418, ~150 redaka) | 320 | nizak: sve se zove iz kontrola | U, E, P (izvoz kopije), S, T. Priprema L3 |
| K16 | `refactor: uređivač teksta kao modul` | `biljeznica/tekst.js` (`renderWriting`, `recordText`, `historyText`, `format`, `keyboard`, rukovatelji uređivača: redci 62 do 218, ~155 redaka) | 380 | **visok**: `renderWriting` zove se iz svakog `render()`; IME i odabir | U, E, S, T. X: ručna provjera IME i `execCommand` zamjene (P-054) na iOS-u i Androidu; priprema L4 |
| K17 | `refactor: pokretanje kao modul` | `biljeznica/pokretanje.js` (`requestedView`, `startBoth`, `pokreni()`: redci 419 do 475) | 140 | nizak | U, E, S, T. X: sva usmjeravanja po adresi |

Napomene:

- K1 do K5 su klasični kod i mogu se spojiti bez ikakve promjene isporuke; svaki korak ima smisla i ako se plan zaustavi tu (jasnija pisanja, manje skrivenih ovisnosti).
- K6 i K7 su jedini koraci koji mijenjaju što preglednik izvršava. Svaki od njih traži Chrome na referentnom računalu i ručnu provjeru po `docs/PROVJERA-UREDAJI.md` (iPad s Apple Pencilom: olovka i premotavanje, jer je to put poteza).
- K10 do K13 i K15 do K17 su selidbe funkcija bez promjene tijela osim zamjene golih imena stanja s `S.x` / `T.x`. Preporučuje se kodmod koji prepisuje samo imena s popisa i ne dira ništa drugo; pregled je tada provjera popisa.
- Nakon K13 `platno/studio.js` ostaje s deklaracijom DOM elemenata, pokretanjem (`startStudio`) i registracijom kuka; to je „jezgra” koja ostaje u početnom učitavanju.


## 5. Očekivana dobit za P-017

Osnova (izmjereno u ovoj grani, `node scripts/build.mjs`, `dist/app/index.html`): 33 skripte, **352.513 B** sažeto (150.412 B gzip). Cilj P-017: ispod 250 KB i DOMContentLoaded ispod 1.000 ms uz 4x usporen CPU (HANDOFF navodi 335 KB i oko 1.400 do 1.600 ms; mjerenje u istoj mapi i na istom računalu prije i poslije obavezno).

Procjene veličina nastale su sažimanjem (`esbuild minify`) pojedinih naredbi i raspona redaka iz `studio.js`, `notebook.js` i `board.js` (skripte u scratchpadu). Svi brojevi su procjene za planiranje, ne obećanja; svaki PR upisuje stvarni zbroj.

### 5.1 Što stoji u početnom učitavanju danas (sažeto)

| Dio | Procjena | Napomena |
| --- | --- | --- |
| `studio.js` ukupno | 29,4 KB (11,0 KB gzip) | prikaz 8,3; olovka 5,3; izbornici 5,0; reprodukcija i dokument 4,3; pohrana 3,0; dijalog 1,7; stanje 1,6 |
| `notebook.js` ukupno | 22,3 KB (8,2 KB gzip) | tekst 6,5; skica i kopiranje 5,7; kopija i izvoz 3,9; pokretanje 3,5; stanje i sažetak 2,7 |
| `board.js` | 31,3 KB (13,3 KB gzip) | `boardOpen` 23,5 KB; `Board` (provjera, vidljivost, olovka) 4,0 KB; `sampleBoard`, `drawBoard`, `boardShot`, `warmBoard`, `addProBoard10`, `boardItem` oko 3,8 KB |
| `rich13.js`, `word.js` | 9,1 KB i 5,3 KB | uređivač teksta i DOCX; trebaju tek za tekst i izvoz |
| `moments.js` | 8,6 KB | `journey` 7,4 KB (opener) |

### 5.2 Dobit po koraku

| Korak | Učinak na početni JS | Što omogućuje |
| --- | --- | --- |
| K1 do K5 | 0 B (testovi, premještaj pomoćnika, isti kod) | jasna pisanja i omoti; `Pogreske13` i `Migracije13` bez obratnog mosta za `el`, `btn`, `toast`, `modal` (13 na 9 imena) |
| K6 | +1,5 do +2,5 KB (tablica mosta s 65 imena, accessori; uštedi se oko 0,3 KB tipskih čuvara) | `studio.js` može uvoziti module izričito |
| K7 | +0,8 do +1,2 KB (23 imena) | isto za bilježnicu |
| K8, K9 | +1,5 do +2,5 KB (`S.` produljuje svojstva; vidi 3.2) | zajedničko stanje dostupno odvojenim modulima |
| K10 do K12 | ±0 (premještaj; uvozne spojnice ~0,2 KB po modulu) | `olovka`, `prikaz`, `reprodukcija` su jezgra i **ostaju** |
| K13 | ±0 | **L2**: izbornici platna (debljina, postavke, brzina, privatnost, `png`) u lijenu skupinu: do **−4,3 KB** |
| K15 | ±0 | **L3**: izvoz i kopiranje bilježnice (`backup`, `plainCopy8`, `exportNote`, `transfer`, `copyBlocks`...) u lijenu skupinu: do **−7 KB** |
| K16 | ±0 | **L4** (samo uz odluku vlasnika, 7.2): uređivač teksta s `rich13.js` i `word.js`: do **−21 KB** (6,5 + 9,1 + 5,3) |
| L1 (neovisno o K) | −23,5 KB (`boardOpen`) uz ostatak `board.js` u početnom učitavanju | vidi 5.3 |

Zbroj: troškovi modula (K6 do K9) +4 do +7 KB; dobit L1 do L4 do −56 KB. Konačno stanje vala Platno je oko **300 KB** (−14 % u odnosu na 352,5 KB), uz L4; bez L4 oko 321 KB. **Cilj od 250 KB vala Platno sam ne dosiže.** Do cilja ostaju valovi Ljuska i Dijeljenje (`ux13.js` 21 KB, `paket12.js` 17 KB, `bilj13.js` 16 KB, `home11.js` s `house11` 5,4 KB, `devices.js` 8 KB, `example.js` 6 KB, `studiji.js` 10 KB, `pro10.js` `openPro10` 6,7 KB) koji zajedno nude oko 80 do 90 KB; `paket12.js` čeka odluku o ugovoru s Connectom.

### 5.3 Nalaz uz `board.js` (za potvrdu, nije dio vala)

Najveća pojedinačna naredba u svim početnim skriptama je `boardOpen` (`board.js:176`, 23,5 KB sažeto), i ona je jedan dugi izbornik koji se zove samo iz kontrola (`home11`, `ux13`, `profiles`, `notebook`, `connect`, `mentor`, `projects10`, `hub`, `devices`, `shelf`, `tree11`), a jedini pozivi pri učitavanju su `notebook.js:440` i `450` (usmjeravanje po adresi, `?primjer=tragovi` i `?primjer=platno`). Ostatak `board.js` (`Board` za `Papers.validate`, `warmBoard`, `boardShot`, `drawBoard`, `boardItem`, `sampleBoard`) zovu sinkrono shell i lijene skupine (`home11.js:57` i `61` `boardItem`, `defense.js:60` `sampleBoard`, `replay11.js:420` i `422` `drawBoard`, `Board.visible`/`Board.pen` u `home11`, `tree11`, `izvoz12`, `curate10`), pa ostaje u početnom učitavanju (oko 8 KB). Razdvajanje na `board.js` (jezgra) i `boardui.js` (`boardOpen`, zamjena tipa `poziv` u `Ucitavanje.GLOBALI`) ne traži ES module ni završetak vala Platno; HANDOFF navodi „čeka module iz P-048” za cijeli `board.js`, ovo je uža tvrdnja. Analiza opsega pokazuje da `boardOpen` iz `board.js` čita samo `Board`, `imageCache7`, `warmBoard`, `drawBoard`, `boardShot`, `boardItem` i `sampleBoard` (sve ostaje u jezgri), pa nema zajedničkog lokalnog stanja. Treba potvrditi: (a) da nijedan od 22 poziva `boardOpen` ne koristi povratnu vrijednost sinkrono; (b) `Ucitavanje.potrebe` ne treba mijenjati jer `Board.check` ostaje u jezgri; (c) `test/e2e/ucitavanje.mjs` proširiti na „platno se otvara pri prvom pozivu”.

### 5.4 Što ostaje u početnom učitavanju (jezgra vala Platno)

`platno/stanje.js`, `prikaz.js`, `olovka.js`, `reprodukcija.js`, `studio.js` (DOM, `startStudio`, kuke), pohrana (`storeDoc`, `initStorage`, `remember`), `ljuska/dijalog.js` i `Kuke` te `biljeznica/stanje.js`, `pokretanje.js` i jezgra bilježnice (`noteSummary`, `changeView`, `createNote`, `loadWriting`, `sketchCanvas`, `refreshArt`): oko 30 do 34 KB sažeto, što je oko 60 % današnjih `studio.js` i `notebook.js` zajedno. Razlog: svaka od njih se zove sinkrono iz `render()`, događaja olovke ili učitavanja dokumenta.

## 6. Rizici

| Rizik | Opis | Ublažavanje |
| --- | --- | --- |
| Zaobiđeni omoti | modul zove vlastitu funkciju umjesto `Kuke.x` | K5 test odbija gola imena u paketima; e2e lanac omota (K1) |
| Redoslijed slušača i omota | premještaj bilježnice ili spajanje paketa mijenja redoslijed `addEventListener` i omota | paketi ostaju na istom mjestu u nizu; spajanje (jedan ulaz) tek u valu Ljuska |
| Ukloni li esbuild ime | funkcija koju koristi samo klasična skripta nije u tablici mosta pa je tree-shaking ukloni | `no-undef` iz iste tablice (K6); test „tablica ⊇ imena koja klasične skripte čitaju” (K1) |
| Pisanje koje sam propustio | novo `ime = ...` izvan `studio.js` | getter bez settera: `TypeError` u strogom načinu; K1 test |
| Vrući put | `doc`, `options` i `ctx` kao accessori u `render()` i `profiles.js` (26 čitanja `doc`) | mjeriti `olovka.mjs` i `mjerenje.mjs`; ako treba, `Snimke13` i `profiles.js` dobiju kontekst kao argument kad postanu moduli |
| Veličina | `S.` produljuje bundle (3.2) | mjeriti u K8 i K9; opcija mangle-props |
| TDZ i `typeof` | `let` postaje svojstvo `globalThis`: čitanje prije mjesta daje `ReferenceError` kao danas, `typeof x` radi | inventar potvrđuje da nijedna skripta prije 11. mjesta ne čita imena |
| Nazivi sudara | `close` mijenja `window.close`, ostalo bez sudara | provjera u pregledniku u K6 (`configurable`) |
| Testovi koji čitaju izvor | `kopija.test.mjs:89`, `rich13.test.mjs:32` čitaju `notebook.js` regexom | prelaze na `jsSources`/`sourceText` u K7; `test/ux13.test.mjs` već čita sve izvore rekurzivno |
| Dijagnostika | pogreške bilježene u `Pogreske13` s nazivom `js/studio.js?v=` i brojem retka | isto kao danas (datoteke su sažete); naziv izlaza se ne mijenja |
| IME i `execCommand` | K14 i K16 dotiču unos teksta | ručna provjera na iOS-u i Androidu (HANDOFF korak 1) prije spajanja |
| Samostalni HTML | paketi se umeću kao ugrađene skripte s CSP otiskom | `build.mjs` već radi isto za `js/main.js` (isti `BUNDLES` put); `csp.mjs` u svakom koraku |
| Lijeni paketi | više izlaznih IIFE-a ne smiju dvaput sklopiti `stanje.js` | lijeni ulazi uvoze samo `platno/pristup.js` (`globalThis.Platno`); test odbija import `stanje.js` izvan `platno.mjs` |
| Dužina niza | 17 koraka, K6 do K9 su gusti | koraci su zasebno korisni; zaustavljanje poslije K5 ili K7 je ispravno stanje |

## 7. Otvorena pitanja

### 7.1 Za vlasnika (Daniel): ODLUKA VLASNIKA

Plan ne odlučuje ništa što HANDOFF vodi kao odluku vlasnika. Ovdje su samo nova pitanja koja iz njega proizlaze:

1. **[ODLUKA VLASNIKA] Kad se mjeri kriterij P-017 (250 KB, DOMContentLoaded ispod 1.000 ms)?** Procjena vala Platno je oko 300 KB (odjeljak 5.2). Prijedlog za potvrdu: kriterij se mjeri nakon valova Ljuska i Dijeljenje, a svaki korak vala Platno izvještava stvarni zbroj. Ako se kriterij mora zadržati po valu, plan treba šire lijeno učitavanje (`ux13`, `bilj13`, `home11`), izvan opsega ovog dokumenta.
2. **[ODLUKA VLASNIKA] Prvo otvaranje uređivača teksta nakon hladnog učitavanja** (L4, oko 21 KB). Uređivač bi se učitavao pri prvom prikazu teksta, uz kratku poruku „Učitavanje…” ako potraje (isti obrazac kao studiji). Je li to prihvatljivo za prvo pisanje na sporom uređaju ili se uređivač ostavlja u početnom učitavanju (L4 se tada ne izvodi, bez gubitka ostalih koraka)?
3. **[ODLUKA VLASNIKA] Obrazloženje za veći PR kod K6 i K7** (preimenovanje 615 i 475 redaka). Pravilo „oko 400 redaka” računa li se uz otkrivanje preimenovanja (`git diff -M`)? Plan pretpostavlja da da; ako ne, K6 i K7 idu uz opis u PR-u.
4. **[ODLUKA VLASNIKA, već otvoreno u HANDOFF-u] `paket12.js`** i ugovor s Connectom ostaju izvan ovog plana. Plan pretpostavlja da `paket12.js` ostaje klasična skripta; ako se ugovor promijeni, dobit od 17 KB pripada valu Dijeljenje.

**Odluke (20. 12. 2026.).** Vlasnik je pitanja 1 do 3 prepustio Claudeu („provjeri što je najbolje, najlogičnije”). Usvojeno:

1. Kriterij P-017 mjeri se nakon valova Ljuska i Dijeljenje, ne po valu. Svaki korak vala Platno u opisu PR-a navodi stvarni početni JS (isti način mjerenja kao #118: sve skripte izvan `#skupine17` u `dist/app`). Sam kriterij (250 KB, DOMContentLoaded ispod 1.000 ms) se ne mijenja.
2. L4 se izvodi, uz dva uvjeta: (a) skupina uređivača učitava se u mirovanju odmah nakon pokretanja (`Ucitavanje.kasnije`), pa je u pravilu spremna prije prvog pisanja; (b) kad početni prikaz odmah otvara tekst (nastavak rada, adresa bilješke), skupina se traži odmah, a „Učitavanje…” je samo rezerva. Ako mjerenje uz 4x usporen CPU pokaže da je prvo pisanje vidljivo sporije (više od oko 100 ms do kursora), L4 se vraća i uređivač ostaje u početnom učitavanju.
3. Pravilo „oko 400 redaka” za K6 i K7 broji se uz otkrivanje preimenovanja (`git diff -M`, sličnost barem 90 %). PR svejedno u opisu navodi broj redaka bez `-M` i kaže da je riječ o preimenovanju, kako traži opće pravilo o većem PR-u.

Pitanje 4 ostaje otvoreno kod vlasnika (HANDOFF); plan i dalje pretpostavlja da `paket12.js` ostaje klasična skripta.

### 7.2 Tehnička pitanja (odlučuje implementator uz review; bez odluke vlasnika)

1. Ostaje li izlazni naziv paketa `js/studio.js` i `js/notebook.js` (plan: da, zbog `index.html`, `sw.js` i otisaka) ili se uvode nova imena (`platno.js`, `biljeznica.js`) uz jednokratno ponovno preuzimanje školjke u PWA-u?
2. Treba li `Kuke` ostati i nakon vala Ljuska ili omoti iz `pristup13` i `ux13` postaju izričite točke proširenja (`Dijalog.pri*`)? Plan ostavlja `Kuke` do tada.
3. Mjesto `prijeOtvaranja` u tijelu `modal` (K3): potvrditi na testovima da pomak `pause()` ne mijenja redoslijed `updateInfo()` u dijalogu koji se otvara tijekom reprodukcije.
4. Koristiti li opciju `mangle-props` za `S` (3.2) tek ako zbroj K8 i K9 prijeđe +3 KB.
5. Lijene skupine novih modula (L2, L3, L4) kao zasebni `BUNDLES` ulazi s uvozom samo `platno/pristup.js`; potvrditi da `Ucitavanje.omotaj` ponovno omata `settingsMenu` i `exportNote` nakon učitavanja skupine (postojeći mehanizam za 27 imena iz `OPENERS`).
6. Zamjena golih imena u modulima (`no-restricted-globals` po modulu): dodati tek nakon K9, kad `Platno` postane stvarni izvoz.

## 8. Dodatak: naredbe za dokaz

Zbroj početnog JS-a (isti izlaz kao u ovom planu; broj skripti i bajtovi u opis PR-a):

```sh
node scripts/build.mjs
node -e "
const fs=require('fs'),z=require('zlib');
const h=fs.readFileSync('dist/app/index.html','utf8');
const n=[...h.matchAll(/<script[^>]* src=\"js\/([^\"?]+)/g)].map(m=>m[1]);
let t=0,g=0;for(const f of n){const b=fs.readFileSync('dist/app/js/'+f);t+=b.length;g+=z.gzipSync(b).length;}
console.log(n.length+' skripti',t+' B',g+' B gzip');"
```

Usporedba prije i poslije (osnova i grana), uz `CHROME=/put/do/chrome` ako treba:

```sh
git checkout origin/main && npm run build && node test/e2e/snimci.mjs --snimi /tmp/A && node test/e2e/studiji.mjs dump dist/ductura-studio.html /tmp/sA
git checkout <grana>      && npm run build && node test/e2e/snimci.mjs --snimi /tmp/B && node test/e2e/studiji.mjs dump dist/ductura-studio.html /tmp/sB
node test/e2e/snimci.mjs --usporedi /tmp/A /tmp/B --prag 0   # očekivano: 0 razlika na 320, 768, 1024, 1366
node test/e2e/studiji.mjs diff /tmp/sA /tmp/sB               # očekivano: "sve slike jednake"
```

Inventar (K1 ga pretvara u test): `node inventar.mjs <korijen-repoa> <putanja/do/node_modules> --json`; ulaz u `tablice.mjs` je njegov izlaz.
