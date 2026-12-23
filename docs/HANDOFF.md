# Primopredaja: Ductura Studio (iz chata u Claude Code)

Stanje 23. 12. 2026. Studio je dovršen, objavljen na https://studio.ductura.org i miruje dok glavna Ductura ne bude gotova.

## Počni ovdje

1. Pročitaj ovaj dokument do kraja odjeljka „Odluke vlasnika”.
2. Otvori [NASTAVAK.md](NASTAVAK.md): što je spojeno, što čeka na granama, poznati nalazi i plan za dalje.
3. Prije ijedne izmjene pitaj Daniela je li glavna Ductura gotova. Ako nije, na Studiju se radi samo hitan popravak, npr. gubitak rada ili sigurnost.

Zadaci na GitHubu: [#203](https://github.com/ductura/studio/issues/203) zaustavljene grane, [#204](https://github.com/ductura/studio/issues/204) prevelike slike pri izvozu, [#205](https://github.com/ductura/studio/issues/205) AI upit za nastavnika, [#206](https://github.com/ductura/studio/issues/206) popisi i citati pri uvozu.

Tablica „Što je gotovo” opisuje PR-ove do #129. Što je spojeno poslije piše u NASTAVAK.md, odjeljak 1.

## Što je Studio

Zasebna lokalna aplikacija (PWA) za skice, rukopis olovkom, tekst i 17 specijaliziranih studija. Sve se sprema na studentovu uređaju, bez prijave i poslužitelja. S glavnom Ducturom spaja se samo kad student izveze paket `.ductura` i uveze ga u svoj rad.

## Što je gotovo

| Gdje | Što |
| --- | --- |
| `ductura/.github` #221, #222, #223 | Plan V12: arhitektura dviju aplikacija, odluke vlasnika, paketi 0 do 8 |
| `ductura/studio` #1 (spojen) | Temelj: PWA i rad bez mreže, trajna pohrana, olovka i tablet, izvoz `.ductura`, šest popravaka V11, CI |
| `ductura/studio` #89 (spojen) | 59 poboljšanja iz `docs/POBOLJSANJA.md` (sigurnost, podaci, pristupačnost, UX, studiji, testovi i build) |
| `ductura/studio` #90 do #96 (spojeni) | Val 2: alat za vizualne snimke (`npm run snimci`), P-054, P-049 (1. dio), P-048 (1. dio), P-050, P-017 (djelomično), P-031 |
| `ductura/studio` #98 do #102 i #104 (spojeni) | Popravak testova u CI-ju, P-058 (ISO 286, DXF), P-007 i P-041 (šifrirana kopija zadana), P-049 (2. i 3. dio: svi studiji samo u Pro10), P-032 i povijest dijaloga (`povijest13.js`) |
| `ductura/studio` #105 do #107 (spojeni) | P-048 val 2: `papers`, `draft`, `compact11`, `icon` i `digest` kao ES moduli; P-017 drugi dio: lijene skupine `tijek`, `oporavak`, `primjeri`, `labs` (početni JS 383 KB na 335 KB) |
| `ductura/studio` #109 do #112 i #114 (spojeni) | Plan vala „Platno” (`docs/PLAN-PLATNO.md`, koraci K1 do K17); P-061 (strujni izvor, kondenzator, zavojnica, izvoz SPICE), P-064 (eksponencijalni, logaritamski i kosinusni graf, izvoz `.tex`), P-063 (fontovi ugrađeni u SVG kao base64, CSS ispisa po formatu papira), P-062 (kompenzacija kašnjenja iz `AudioContext`) |
| `ductura/studio` #116 do #118 (spojeni) | P-003 djelomično (zatvoren popis ikona u `icon()`, `hico11` pada na knjigu, upozorenje lintera za `innerHTML`); P-049 dovršen (`krug.c` iz registra `Studiji`, uklonjen `Media.code`); P-017 L1 (`boardOpen` u lijenoj skupini `platno`, početni JS 345 na 322 KB) |
| `ductura/studio` #120 do #129 (spojeni) | Platno K1 (popis globalnih imena kao test, `test/globalna-imena.json`), K2 i K3 (pomoćnici dijaloga, `modal`, `close` i `download` u `js/main.js`, registar `Kuke`), K4 (fasada `Platno` za pisanja); #121 (uvod „Prvi koraci” više ne prekriva zaslon koji je korisnik otvorio, čime je nestao nestabilan test `ucitavanje`); P-058 dovršen (hvatanje točaka, #122); P-061 AC analiza (`solveAC`, Bodeov dijagram, SPICE `.ac`, #124); P-075 pretraga kodnih datoteka (#126); sedam e2e datoteka više u `npm run test:e2e`, ffmpeg u CI-ju, ograničenje e2e posla 25 min (#128); `snimci.mjs` determinističan (#129) |

## Paket 3, uvoz u Ducturu

Ručni uvoz datotekom je ugrađen i spojen: [aplikacija #2540](https://github.com/ductura/Institution_front_web_chrome/pull/2540) i [server #1827](https://github.com/ductura/Institution_server/pull/1827), oba 20. 12. 2026. Od 23. 12. 2026. student prije slanja vidi i podatak o AI alatu ([aplikacija #2926](https://github.com/ductura/Institution_front_web_chrome/pull/2926)). Format je v1, a događaji v12 iz `docs/PAKET.md`.

Provjereno 22. 12. 2026.: paketi početnog prikaza svih 17 studija i jedan s oblikovanim tekstom prolaze čitač i umetanje u uređivač. Slika iz Umjetnosti prevelika je za slanje (#204). Nije provjereno: slanje tih paketa na pravi poslužitelj, cijeli postupak do ponovnog otvaranja rada, prikaz nastavniku i fizički uređaji.

Prije prihvata izvesti samo jedno od dva poglavlja i provjeriti da nema ni vremena ni otiska izmjene drugog poglavlja. Ograničenje datoteke u Studiju ostaje 48.000.000 bajtova. Poslužitelj prima do 2 MiB konačnog odabira. Gumb za izravno slanje iz Studija ostaje zaseban paket 3b.

## Odluke vlasnika (ne mijenjati bez njega)

- Studio mogu koristiti svi; prvotno je dio Ducture.
- Obični izvozi ostaju (Word, slika, OBJ, MIDI, CSV, IPYNB, WebM). Samo dokazni paket s otiscima i poviješću ide u Ducturu.
- Nikad poslužitelj za Studio: prijenos između uređaja samo šifrirana datoteka, QR ili izravna veza na istoj mreži (bez STUN i TURN).
- `.ductura` je paket za Ducturu; `.dkopija` je šifrirana osobna kopija (DUCTURA8; stari DUCTURA7 se otvara).
- Za sada samo PWA; App Store i Google Play kad krenu piloti.
- Uvoz u Ducturu: ručno datotekom i gumb „Pošalji u Ducturu” s AAI prijavom (paket 3b), samo na klik.
- Praćenje rada u drugim programima samo kroz dodatke unutar programa (Office, Canva, Google) i lokalni MCP za AI alate (zapisi „prijavio alat”). Nikad tipkovnica ni zaslon.
- Povijest u paketu za Ducturu za sada nosi samo vremena i otiske koraka, bez sadržaja izmjena.
- Stručni obrasci ostaju kako su izrađeni, a primjeri se zadano ispisuju s oznakom „Izmišljeni primjer” (22. 12. 2026.).
- Prvo ostatak Ducture, a novi rad na Studiju tek kad cijela aplikacija stoji (22. 12. 2026.).
- Agenti na Sonnetu ili Haikuu gdje je moguće; Opus za spajanje i provjeru.

## Otvorene odluke za vlasnika

1. Licenca same aplikacije (sada „sva prava pridržana”, `LICENSE` nedostaje).
2. Pravna provjera teksta Privatnosti i odgovorna osoba za zaštitu podataka (P-084).
3. Alati za fakultet (Obrana, Mentorstvo, Predlošci) u samostalnom Studiju: postavka postoji, zadano uključeno (P-038).
4. Kopija bilježnice s kontrolnim kopijama Oporavka ili bez (sada bez).
5. Pragovi: podsjetnik na kopiju nakon 7 dana, dio kopije do 40 MB, snimke platna do 64 MB.
6. Slika u medicini u zapisu (do 70 KB) ili u IndexedDB; SVG s ugrađenim fontovima ili putanjama; mjerilo kroja 4 mm.
7. Dodatak Connect na računalu (izvan ovog repoa) još sprema stari `.ductura` s 12 znamenki: uskladiti s `.dkopija` i DUCTURA8.

## Sljedeći koraci, redom

Od 22. 12. 2026. dovršava se samo započeto, a novi rad na Studiju čeka da glavna Ductura bude gotova. Redoslijed nastavka je u [NASTAVAK.md](NASTAVAK.md) i ima prednost pred popisom u nastavku.

1. Ručna provjera na uređajima po `docs/PROVJERA-UREDAJI.md` (iPad s Apple Pencilom, iPhone, Android tablet, prijenos između uređaja, Excel CSV, zvuk na iOS-u). Novo uz val 2: prijelomi P-031 na iPadu (Split View, Stage Manager; zapisati model i inačicu iOS-a) i oblikovanje teksta bez `execCommand` (P-054) na iOS Safariju i Androidu, uključujući IME. Uz to virtualna tipkovnica u dijalozima (P-032) na iOS-u i Androidu. Nakon K6 (#133, `studio.js` kao paket) provjera olovke i reprodukcije na iPadu s Apple Pencilom (koraci 1 do 10 za iPad) još nije napravljena jer uređaj nije bio dostupan; K6 je spojen uz zelene automatske provjere, a revert #133 vraća klasični `studio.js`.
2. Nastavak vala 2, jedan PR po koraku, uz `npm run snimci` za promjene izgleda:
   - P-048 i P-052: `studio.js` i `notebook.js` ne mogu u module dok stanje platna nije izričit objekt (druge skripte dodjeljuju `db`, `changed`, `tool`, `redo` ...; vidi „Nisu preseljeni” u `docs/MODULI.md`). Plan vala „Platno” je u `docs/PLAN-PLATNO.md` (#109): koraci K1 do K17 kao mali PR-ovi; pitanja 1 do 3 iz §7.1 odlučena su 20. 12. 2026. (vlasnik ih je prepustio Claudeu; odluke su zapisane u §7.1). K1 do K6 su spojeni (#120, #123, #125, #127, #131, #133; K6: `studio.js` je paket `js/platno.mjs`, most `platno/most.js`), sljedeći su K7 i K8 (`studio.js` i `notebook.js` kao paketi, stanje prikaza u `S`). `boardOpen` je već lijen (#118). `paket12.js` čeka odluku o ugovoru s Connectom,
   - P-017, nastavak: tree11, replay11, recovery11, labs, desk, studies i `boardOpen` su odgođeni (početni JS 322 KB po mjerenju iz #118, cilj 250 KB, mjeri se nakon valova Ljuska i Dijeljenje); ostatak (`studio`, `home11`, `notebook`, `ux13`, `paket12`) čeka module iz P-048; izmjeriti DCL uz 4x usporen CPU na referentnom računalu,
   - P-050 je u praksi gotov: `test/css.test.mjs` čuva da nema nadjačavanja istog svojstva istog selektora u dva pravila i da `!important` ima samo na popisu iznimki. Stanje je 27 `!important` (13 u ispisu i uz smanjeno kretanje, 1 za `[hidden]` i 13 obrazloženih iznimki), pa je prihvat „samo `[hidden]` i smanjeno kretanje” zamijenjen tim popisom,
   - e2e u CI-ju: spori testovi (`csp`, `rasporedi`, `podaci`) i `python.mjs` u WebKitu (dok je Python ondje isključen) nisu u `ci.yml`; vrte se u zasebnom workflowu `.github/workflows/e2e-sporo.yml` svake noći u 02:17 UTC i ručno (`workflow_dispatch`), ne na PR-ovima, s ograničenjem 30 min (`npm run test:e2e` pokriva brze datoteke, posao ima ograničenje 25 min).
3. Riješeno u #102: pad `ucitavanje.mjs` (`docs is not defined`) bio je `history.go(-n)` u `ux13.js` koji je otišao ispod početnog zapisa; povijest sada vodi `povijest13.js`.
4. Preostali zadaci: ostatak P-003 (90 mjesta s `innerHTML`, `insertAdjacentHTML` i `outerHTML` prepisati na sigurnu gradnju, zatim upozorenje lintera u pogrešku; Trusted Types), P-061 (preostaju prijelazne pojave, ovisni izvori i stvarna žaruljica; AC analiza je gotova, #124). P-058 i P-075 su gotovi (#122, #126).
5. Kasnije: P-077 svijetla tema, P-078 jezici, P-081 PDF podloga, P-086 izjava o pristupačnosti, P-022 mjerenje na iPhoneu. P-082 i P-083 (omot i trgovine) tek nakon pilota.
6. Glavna Ductura: ručni uvoz (paket 3) je spojen; ostaju #205, #206 i paket 3b.

## Naredbe

```sh
npm ci
npm test               # jedinični testovi, oko 2 s
npm run lint           # samo prave greške; upozorenja ne ruše CI
npm run build          # dist/app (PWA) i dist/ductura-studio.html
npm run build:debug    # bez sažimanja
npm run serve          # http://127.0.0.1:5180/  (js/main.js sklapa se u hodu; --dist za dist/app)
npm run test:e2e       # build, smoke, olovka, regresija (treba Chrome; CHROME=/put/do/chrome)
node test/e2e/podaci.mjs   # 13 scenarija pohrane, oko 5 min (nije u CI-ju)
node test/e2e/csp.mjs      # povrede CSP-a u svim studijima (nije u CI-ju)
npm run snimci -- --snimi <mapa>   # vizualne snimke; --usporedi <A> <B>
```

## Zamke

- Nova JS ili CSS datoteka mora u `src/index.html` i u popis u `src/sw.js` (test to provjerava). `pwa12.js` je zadnja skripta; skripte podataka (`snimke13`, `kartice13`, `bilj13`) moraju biti prije `notebook.js`; `studiji.js` (registar studija) ide odmah nakon `js/main.js`, prije `labs.js`. Pogreške, format, pohranu, migracije i radnika (`src/js/podaci/`, ES moduli) build sklapa u `js/main.js`, koja je PRVA skripta (sinkrona, klasična, ne `type="module"`), pa vrijede prije svega ostalog; imena na `globalThis` postavlja jedino `src/js/podaci/most.js` (docs/MODULI.md). Nova datoteka modula ne ide u `index.html` ni `sw.js`, nego u import iz `main.mjs`. Skripte studija, obrane i mentorstva, veze s uređajima i sinkronizacije, pregleda izbora i izvoza paketa nisu u `<script>` redcima nego u popisu skupina `#skupine17` u `index.html`: učitava ih `src/js/ucitavanje.js` pri prvom otvaranju (P-017); `ucitavanje.js` ide odmah iza `js/main.js`. Ljuska ih zove samo kroz imena iz `GLOBALI` (zamjena učita skupinu pa pozove pravu funkciju); test `test/ucitavanje.test.mjs` ne dopušta novo takvo ime bez zamjene. Zapis rada koji koristi studio, obranu ili mentorstvo mora proći `Ucitavanje.zaDokument(d)` prije `Papers.validate` ili `Ink.validate`.
- Kod nema mrežnih poziva (test P-084 u `test/sigurnost.test.mjs`). Jedina iznimka je jedan `fetch` u `visualarts10.js`: čita vlastitu datoteku fonta s adrese aplikacije (CSP `connect-src 'self'`) da bi je ugradio u izvezeni SVG (P-063, #112). Novi mrežni poziv ne dodavati.
- CSP: bez inline skripti i `on*` atributa. Samostalni HTML dobiva hashove skripti u buildu; `worker-src blob:` je potreban za uvoz u Workeru.
- Rad otvoren u drugoj kartici ovdje je zamrznut (`kartice13.js`; isti objekt, neupisiva polja, osvježava se na mjestu pa se u `docs` nikad ne zamjenjuje novim): svako pisanje u objekt rada baca `TypeError`, koji postaje poruka „Rad je otvoren u drugoj kartici”. Zato kod koji rad samo prikazuje ne smije pisati u njega (provjera: `Kartice13.frozen(d)`), a ulaz koji prije izmjene mijenja zaslon prvo zove `Kartice13.refuse(d)`. Test: `test/e2e/samo-citanje.mjs`.
- Tekstovi sučelja prate `docs/RJECNIK.md` (npr. „Izvezi”, ne „Preuzmi”); test to provjerava, a `test/e2e/regresija.mjs` traži gumbe po tekstu.
- Baza `ductura.skice.v1` je verzija 3. Migracije idu kroz `migracije13.js`; izvorni zapis se ne briše dok nova verzija nije potvrđena.
- U tekstovima sučelja i dokumentaciji nema dugih crtica.
- Povratak u dijalozima (`ux13.js`) ne zove `history.go/pushState` izravno: željeni broj zapisa (1 + stog) daje se `Povijest13` (`src/js/povijest13.js`), koji ne radi `pushState` dok traje vlastiti `go()`, vraća se apsolutno (Navigation API, inače `go(-n)` s `n` <= broju vlastitih zapisa) i čita položaj iz `history.state`. Prije toga je Escape pa odmah novi dijalog slao `go(-n)` u odnosu na pogrešan zapis i izvodio stranicu na `about:blank` (ispao je `test/e2e/ucitavanje.mjs`, "docs is not defined"). Testovi: `test/povijest13.test.mjs`, `test/e2e/povijest.mjs`. `history.replaceState` ostalih skripti čuva oznaku zapisa (omot u `povijest13.js`).
- Snimke `npm run snimci` od #129 su deterministične (pokretanje preglednika s drugim zastavicama, zamrznut sat, izričit `start` uvoda). Snimke napravljene prije #129 i nakon njega ne uspoređivati međusobno: razlike su šum starog alata, ne promjena izgleda. Prije promjene izgleda snimi `main` i granu novim alatom.
- Postavke GitHub repoa (vidljivost, Dependency graph) mijenja vlasnik ručno; Dependency graph treba uključiti za posao dependency-review.

## Prva poruka za novu sesiju Claude Codea

```
Nastavljamo Ductura Studio, repo ductura/studio.
Pročitaj docs/HANDOFF.md i docs/NASTAVAK.md, pa mi ukratko reci što je stanje.
Kreni od faze 1 u NASTAVAK.md, odjeljak 3: grana neposredno, zatim duljine, jedan PR po grani.
Radi štedljivo: malo otvorenih grana i bez pomoćnih sesija ako nisu nužne.
Odluke vlasnika iz HANDOFF.md ne mijenjaj bez mene.
```
