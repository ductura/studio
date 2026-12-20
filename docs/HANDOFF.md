# Primopredaja: Ductura Studio (iz chata u Claude Code)

Stanje 19. 12. 2026. navečer. Čitaj prvo ovaj dokument, zatim `README.md`, `docs/POBOLJSANJA.md` i plan u `ductura/.github` (`docs/plan/STUDIO-V12-CONNECT.md`).

## Što je Studio

Zasebna lokalna aplikacija (PWA) za skice, rukopis olovkom, tekst i 12 specijaliziranih studija. Sve se sprema na studentovu uređaju, bez prijave i poslužitelja. S glavnom Ducturom spaja se samo kad student izveze paket `.ductura` i uveze ga u svoj rad.

## Što je gotovo

| Gdje | Što |
| --- | --- |
| `ductura/.github` #221, #222, #223 | Plan V12: arhitektura dviju aplikacija, odluke vlasnika, paketi 0 do 8 |
| `ductura/studio` #1 (spojen) | Temelj: PWA i rad bez mreže, trajna pohrana, olovka i tablet, izvoz `.ductura`, šest popravaka V11, CI |
| `ductura/studio` #89 (otvoren) | 59 poboljšanja iz `docs/POBOLJSANJA.md` (sigurnost, podaci, pristupačnost, UX, studiji, testovi i build); zatvara 59 issuea kad se spoji |

## Odluke vlasnika (ne mijenjati bez njega)

- Studio mogu koristiti svi; prvotno je dio Ducture.
- Obični izvozi ostaju (Word, slika, OBJ, MIDI, CSV, IPYNB, WebM). Samo dokazni paket s otiscima i poviješću ide u Ducturu.
- Nikad poslužitelj za Studio: prijenos između uređaja samo šifrirana datoteka, QR ili izravna veza na istoj mreži (bez STUN i TURN).
- `.ductura` je paket za Ducturu; `.dkopija` je šifrirana osobna kopija (DUCTURA8; stari DUCTURA7 se otvara).
- Za sada samo PWA; App Store i Google Play kad krenu piloti.
- Uvoz u Ducturu: ručno datotekom i gumb „Pošalji u Ducturu” s AAI prijavom (paket 3b), samo na klik.
- Praćenje rada u drugim programima samo kroz dodatke unutar programa (Office, Canva, Google) i lokalni MCP za AI alate (zapisi „prijavio alat”). Nikad tipkovnica ni zaslon.
- Povijest u paketu za Ducturu za sada nosi samo vremena i otiske koraka, bez sadržaja izmjena.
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

1. Pregledati i spojiti `ductura/studio` #89 (CI mora biti zelen; posao `e2e` traje nekoliko minuta).
2. Ručna provjera na uređajima po `docs/PROVJERA-UREDAJI.md` (iPad s Apple Pencilom, iPhone, Android tablet, prijenos između uređaja, Excel CSV, zvuk na iOS-u).
3. Val 2, jedan agent i redom, ne paralelno (dira sve datoteke):
   - P-050 je riješen (9 CSS datoteka, tokeni, test `test/css.test.mjs`); preostali `!important` su opravdane iznimke s komentarom,
   - P-048 i P-052 moduli umjesto ~370 globalnih imena,
   - P-049 dupli registri studija (Labs i Pro10),
   - P-017 odgođeno učitavanje studija,
   - P-054 zamjena `document.execCommand`,
   - P-031 svođenje 68 prijeloma na 3 do 4.
4. Preostali zadaci: P-058 (ISO 286, DXF), P-007, P-041, djelomični P-003, P-032, P-061 do P-063.
5. Kasnije: P-077 svijetla tema, P-078 jezici, P-081 PDF podloga, P-086 izjava o pristupačnosti, P-022 mjerenje na iPhoneu. P-082 i P-083 (omot i trgovine) tek nakon pilota.
6. Glavna Ductura: uvoz paketa `.ductura` u `Aplication_front` (paket 3, specifikacija u `docs/PAKET.md`), zatim 3b.

## Naredbe

```sh
npm ci
npm test               # jedinični testovi, oko 2 s
npm run lint           # samo prave greške; upozorenja ne ruše CI
npm run build          # dist/app (PWA) i dist/ductura-studio.html
npm run build:debug    # bez sažimanja
npm run serve          # http://127.0.0.1:5180/  (js/main.js sklapa se u hodu; --dist za dist/app)
npm run test:e2e       # build, smoke, olovka, regresija (treba Chrome; CHROME=/put/do/chrome)
node test/e2e/podaci.mjs   # 13 scenarija pohrane, oko 5 min
node test/e2e/csp.mjs      # povrede CSP-a u svim studijima
```

## Zamke

- Nova JS ili CSS datoteka mora u `src/index.html` i u popis u `src/sw.js` (test to provjerava). `pwa12.js` je zadnja skripta; skripte podataka (`snimke13`, `kartice13`, `bilj13`) moraju biti prije `notebook.js`; `studiji.js` (registar studija) ide odmah nakon `js/main.js`, prije `labs.js`. Pogreške, format, pohranu, migracije i radnika (`src/js/podaci/`, ES moduli) build sklapa u `js/main.js`, koja je PRVA skripta (sinkrona, klasična, ne `type="module"`), pa vrijede prije svega ostalog; imena na `globalThis` postavlja jedino `src/js/podaci/most.js` (docs/MODULI.md). Nova datoteka modula ne ide u `index.html` ni `sw.js`, nego u import iz `main.mjs`. Skripte studija, obrane i mentorstva, veze s uređajima i sinkronizacije, pregleda izbora i izvoza paketa nisu u `<script>` redcima nego u popisu skupina `#skupine17` u `index.html`: učitava ih `src/js/ucitavanje.js` pri prvom otvaranju (P-017); `ucitavanje.js` ide odmah iza `js/main.js`. Ljuska ih zove samo kroz imena iz `GLOBALI` (zamjena učita skupinu pa pozove pravu funkciju); test `test/ucitavanje.test.mjs` ne dopušta novo takvo ime bez zamjene. Zapis rada koji koristi studio, obranu ili mentorstvo mora proći `Ucitavanje.zaDokument(d)` prije `Papers.validate` ili `Ink.validate`.
- CSP: bez inline skripti i `on*` atributa. Samostalni HTML dobiva hashove skripti u buildu; `worker-src blob:` je potreban za uvoz u Workeru.
- Tekstovi sučelja prate `docs/RJECNIK.md` (npr. „Izvezi”, ne „Preuzmi”); test to provjerava, a `test/e2e/regresija.mjs` traži gumbe po tekstu.
- Baza `ductura.skice.v1` je verzija 3. Migracije idu kroz `migracije13.js`; izvorni zapis se ne briše dok nova verzija nije potvrđena.
- U tekstovima sučelja i dokumentaciji nema dugih crtica.
- Povratak u dijalozima (`ux13.js`) ne zove `history.go/pushState` izravno: željeni broj zapisa (1 + stog) daje se `Povijest13` (`src/js/povijest13.js`), koji ne radi `pushState` dok traje vlastiti `go()`, vraća se apsolutno (Navigation API, inače `go(-n)` s `n` <= broju vlastitih zapisa) i čita položaj iz `history.state`. Prije toga je Escape pa odmah novi dijalog slao `go(-n)` u odnosu na pogrešan zapis i izvodio stranicu na `about:blank` (ispao je `test/e2e/ucitavanje.mjs`, "docs is not defined"). Testovi: `test/povijest13.test.mjs`, `test/e2e/povijest.mjs`. `history.replaceState` ostalih skripti čuva oznaku zapisa (omot u `povijest13.js`).
- Postavke GitHub repoa (vidljivost, Dependency graph) mijenja vlasnik ručno; Dependency graph treba uključiti za posao dependency-review.

## Prva poruka za novu sesiju Claude Codea

```
Nastavljamo Ductura Studio. Repo ductura/studio, klon na D:\Ductus\studio (ili kloniraj).
Pročitaj docs/HANDOFF.md, pa README.md i docs/POBOLJSANJA.md.
Prvo: provjeri CI na PR #89 i popravi ako nešto pada, pa mi javi je li spreman za spajanje.
Zatim predloži plan za val 2 (P-050, P-048/052, P-049, P-017, P-054, P-031) kao niz manjih PR-ova,
jedan po jedan, s regresijom nakon svakog. Agente pokreći na Sonnetu, spajanje i provjeru radi sam.
Odluke vlasnika iz HANDOFF.md ne mijenjaj bez mene.
```
