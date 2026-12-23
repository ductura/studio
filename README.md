# Ductura Studio

Lokalna bilježnica za skice: crtanje olovkom i rukopis na tabletu, tekst, modeli i sedamnaest specijaliziranih studija na mobitelu, tabletu i računalu. Sve ostaje na studentovu uređaju. Bez prijave, bez poslužitelja.

S glavnom Ducturom spaja se samo kad student sam izveze paket `.ductura` i uveze ga u svoj rad. Zadatak i arhitektura: [STUDIO-V12-CONNECT.md](https://github.com/ductura/.github/blob/main/docs/plan/STUDIO-V12-CONNECT.md).

## Struktura

| Putanja | Što je |
| --- | --- |
| `src/index.html` | Ulaz aplikacije |
| `src/css/`, `src/js/` | Stilovi i klasične skripte Studija (polazište: Studio 11, razdvojen iz samostalnog HTML-a). Ljuska se učitava odmah, a skupine studija, obrane i mentorstva, veze s uređajima, pregleda izbora i izvoza pri prvom otvaranju (`src/js/ucitavanje.js`, popis `#skupine17` u `index.html`) |
| `src/js/main.mjs`, `src/js/podaci/` | ES moduli (sloj podataka); build ih sklapa u `js/main.js`, prvu skriptu. Plan i popis mosta: [docs/MODULI.md](docs/MODULI.md) |
| `src/css/fonts.css`, `tokens.css` | Fontovi i tokeni (jedino mjesto za boje i zajedničke varijable) |
| `src/css/base.css`, `notebook.css` | Ljuska i osnovne kontrole; bilježnica, polica i skice |
| `src/css/studios.css`, `canvas.css` | Studiji i dijalozi radionice (hub, mentorstvo, obrana, profesionalni studiji); platno |
| `src/css/projects.css`, `data.css`, `access.css` | Projekti, povezivanje i početni zaslon; reprodukcija, razvoj ideja, sinkronizacija, dijeljenje, oporavak, izvoz, privatnost; pristupačnost, ispis i trake |
| `src/fonts/OFL.txt` | Licenca ugrađenog fonta DM Sans |
| `src/fonts/OFL-Literata.txt` | Licenca ugrađenog serifnog fonta Literata (podskup: latinica i hrvatski znakovi) |
| `scripts/build.mjs` | Gradi `dist/app/` (PWA) i `dist/ductura-studio.html` (samostalni HTML) |
| `scripts/serve.mjs` | Lokalni poslužitelj za razvoj (`127.0.0.1`) |
| `docs/MODEL-PODATAKA.md` | Opis lokalnog zapisa projekta |
| `docs/OBJAVA.md` | Objava na studio.ductura.org (GitHub Pages) |
| `baseline/Ductura-Studio-v11.html` | Polazni Studio 11, za usporedbu |
| `test/` | Testovi (`npm test`) i dimni test u pregledniku (`test/e2e/smoke.mjs`) |

## Naredbe

```sh
npm test                 # jedinični testovi, bez ovisnosti
npm run lint             # ESLint: samo prave greške (no-undef, no-dupe-keys...)
npm run build            # dist/app i dist/ductura-studio.html (sažeto, s otiscima datoteka)
npm run build:debug      # isto, ali nesažeto za otklanjanje grešaka
npm run test:e2e         # build, pa smoke, olovka i regresija u pregledniku
npm run serve            # http://127.0.0.1:5180/ (src/ nesklopljen, js/main.js se sklapa u hodu)
node test/e2e/csp.mjs; node test/e2e/rasporedi.mjs; node test/e2e/podaci.mjs # spori e2e (~9 min), u CI-ju noću (.github/workflows/e2e-sporo.yml)
node test/e2e/smoke.mjs  # traži playwright; CHROME=/put/do/chrome za vlastiti preglednik
node test/e2e/olovka.mjs # olovka, tlak, dlan, pomak prstom, reprodukcija (isti zahtjevi)
node test/e2e/mjerenje.mjs [n] # DOMContentLoaded i nestanak zaslona uz 1x i 4x usporen CPU (razvoj, dist/app, samostalni HTML)
```

## Pravila za izmjene

- Novi kôd ide u modul kojem pripada. Ne dodaju se datoteke koje nadjačavaju ranije (`twelve.css` i slično).
- Svaka izmjena prolazi `npm test` i dimni test na mobilnoj i stolnoj veličini.
- Ništa iz Studija ne smije se slati na mrežu bez izričite radnje studenta.

## Pohrana radova

- Rad bez medija sprema se kao glava (store `pages`, polje `_log13`) i segmenti poteza (store `strokes13`, ključ `[id, početak]`). Novi potez zapisuje samo mali segment, točke su bez gubitka u `Uint8Array` (`src/js/pohrana13.js`). U memoriji, izvozu i otiscima rad je isti kao prije. Radovi s medijima i studij `art` i dalje se spremaju kao cijeli zapis, a stari zapisi se čitaju bez izmjena.
- Zapis nosi `schemaVersion` (bez oznake je Studio 11). Koraci migracije su u `src/js/migracije13.js`; izvorni zapis ostaje u `backup13` dok se novi ne potvrdi ponovnim čitanjem. Nečitljivi zapisi idu u `quarantine13` i vide se u Oporavku.
- Baza `ductura.skice.v1` je verzije 3 (pages, strokes13, quarantine13, backup13).
- Kopija cijele bilježnice je šifrirana datoteka `.dkopija` (`Devices8.wrap`, zaglavlje DUCTURA7); `src/js/bilj13.js`.
- Provjere: `npm test`, `node test/e2e/podaci.mjs` (traži `npm run build` i Chrome).
