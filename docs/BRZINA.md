# Studio na slabom telefonu: mjerenje 22. 12. 2026.

**Ovo nije iPhone.** Headless Chrome na računalu s CPU usporenim 6 puta (CDP), profil 390x844, dsf 3, dodir. Crtanje po platnu je softversko, mreža lokalna, memorija je RSS procesa renderera i GPU-a. Brojke služe za usporedbu i pronalaženje uzroka.

Izvor: `origin/main` b6e7a12, `npm ci && npm run build`, `dist/app` s lokalnog poslužitelja. Mjerne skripte bile su privremene i nisu u repou; nazivi u zagradama upućuju na njih. Sintetički potez ima 47 točaka (`synth` iz `test/e2e/podaci-pomocno.mjs`). "Zadatak" je jedan neprekinut blok glavne niti, tijekom kojeg dodir ne reagira.

## Brojke (6x)

| Što | Koraci | Rezultat |
| --- | --- | --- |
| Prvo pokretanje (`a_load`) | medijan od 5, prazan profil | upotrebljivo 1,97 s, DCL 2,5 s, najdulji zadatak 1,15 s; 1x: 0,38 s |
| Ponovljeno pokretanje | isti profil, service worker | 1,98 s, najdulji 1,03 s (predmemorija ne pomaže, trošak je izvršavanje) |
| Bilješka 1k / 5k / 10k poteza (`d_open`) | ponovno učitavanje | list potpuno nacrtan za 6 / 14-18 / 24 s od navigacije, u koracima; najdulji zadatak 1-1,7 s |
| Jedan potez na već nacrtanom listu | 1k / 5k / 10k | oko 0,1-0,2 s; premotavanje do 0,6 s; reprodukcija medijan 17-33 ms po okviru |
| Heap / platna | 1k, 5k, 10k, 20k | 6 / 22 / 42 / 81 MB; platna 20-70 MB |
| Kontrolna kopija Oporavka (`f_scale`, `g_parts`) | 1k / 5k / 10k / 20k | 1,3 / 6 / 13 / 23 s ukupno; pri 5k zadaci od 0,7-0,9 s |
| Šifrirana kopija jednog rada | 1k / 5k / 10k / 20k | 0,5 / 3,4 / 6 / 12 s; pri 5k jedan zadatak od 3 s |
| Izvoz cijele bilježnice (`l_export`) | 10x500, 10x2000, 20x2000 | 3 / 10 / 24 s; blokirano 2 / 8,6 / 21 s; 6 / 24 / 49 MB; bez postotka i prekida |
| Pokretanje s tim radovima | 5k, 20k, 40k poteza ukupno | pohrana spremna 5,6 / 5,2 / 7,3 s; najdulji zadatak do 3,5 s; heap 18 / 65 / 125 MB |
| Tipkanje (`m_text`, `n_key`) | 5k / 20k / 80k znakova povijesti | upis jednog znaka 0,11 / 0,46 / 1,3 s (execCommand + kadar); pravom tipkovnicom pri 20k zadaci 80-220 ms po znaku |
| Spremanje teksta | isto | 66 / 206 / 1114 ms |
| Fotografije na Platnu (`h_photos`) | JPEG 4032x3024, 2,1 MB, jedna po jedna | **stane samo 16** ("nema dovoljno mjesta u kopiji"); svaka 2,6 MB u zapisu; RSS 384 -> 1013 MB; dodavanje 2-4 s; pomak objekta 1,2 s; kopija Oporavka 9,7 s; šifrirana kopija 8,7 s s jednim zadatkom od 7,4 s; ponovno otvaranje 9 s |
| Galerija skica (`k_sheets`) | 30 listova x 200 poteza | 9,1 s, zadaci do 1,9 s |
| List s koracima studija | 50 / 200 / 400 koraka | otvaranje 1,0 / 2,0 / 3,2 s; uz popravak 0,45 / 0,46 / 0,53 s |
| 14 studija, 20x otvori i zatvori (`i_studios`, `j_listen`) | svaki studio | otvaranje 0,2-0,5 s (prvo do 0,9 s); heap, DOM i platna ne rastu (nađeno curenje: nijedno) |

## Uzroci (dokazani mjerenjem ili čitanjem koda)

1. Fotografija se ponovno kodira u PNG do 1400 px (`boardui.js` `addMenu`, `board.js` `boardItem`), a format traži PNG (`board.js` `check`). Cijelo platno sa slikama upisuje se pri svakoj radnji.
2. Kontrolna kopija: `recovery11.js` `snapshot` radi pack+stringify, Blob i otisak bez predaha (pri 5k oko 0,75 s u komadu), zatim gzip. `delay` je pokreće svakih 15 s uz 40 ili više spremanja, inače nakon 90 s.
3. Povijest teksta upisuje se cijela pri svakom spremanju (`pohrana13.js` `write`: segmentiraju se samo potezi). Uz to rad s medijem nije `eligible`, pa se i svaki korak studija sprema kao cijeli rad. Trošak po spremanju linearan, kroz sesiju kvadratan.
4. `connect.js` `sealedNote` i `proof7`: isti se rad serijalizira više puta u jednom zadatku. `bilj13.js` `build` predaje nit samo između radova.
5. Pokretanje: `initStorage` u `platno/studio.js` čita, raspakira i provjerava sve radove odjednom.
6. Galerija skica crta sve minijature sinkrono (`sheets-ui.js` `openSheets`).
7. (Popravljeno) `render` u `platno/studio.js` crtao je svaki korak studija, iako `Ink.compose` pokazuje zadnji.

Kvadratnog rasta u jednoj radnji nisam našao: sve mjereno raste linearno, osim zbroja kroz sesiju (točka 3).

## Prijedlog redoslijeda

| # | Popravak | Korist za studenta | Veličina | Rizik |
| --- | --- | --- | --- | --- |
| 1 | Fotografije spremati kao JPEG | visoka: više slika, manje memorije i zastoja | M | srednji: format i provjere, paket |
| 2 | Oporavak: predah između koraka ili Worker; rjeđe tijekom pisanja | visoka: nestaje zastoj od 1 s dok piše | S-M | srednji: podaci |
| 3 | Povijest teksta u segmentima | visoka za duge radove | M | visok: pohrana |
| 4 | Izvoz i kopija: Worker, postotak, prekid | srednja | M | srednji |
| 5 | Galerija: minijature postupno | srednja | S | nizak |
| 6 | Pokretanje: najprije zadnji rad, ostali poslije | srednja uz mnogo radova | M | srednji |
| 7 | Početni JS i prvi zadatak od 1 s (P-017) | srednja, svima | M | nizak do srednji |

## Što je nakon mjerenja napravljeno

- Otvaranje lista s koracima studija (400 koraka: 3,2 s na 0,5 s): grana `claude/trusting-galileo-6cc3g1-brzina`, commit 4abd374, ide zasebnim PR-om.
- Galerija skica (30 listova x 200 poteza): minijature se crtaju postupno, one na zaslonu najprije. Prva slika za 1,5 s umjesto čekanja od 9,1 s, najdulji zadatak 0,33 s umjesto 1,9 s (isti postupak mjerenja, 6x).
- Fotografije kao JPEG: nije napravljeno. Objavljena aplikacija na Platnu prihvaća samo PNG (`board.js`, `check`), pa bi bilješku s JPEG-om starija inačica stavila u karantenu. Izmjereno za sliku 12 MP smanjenu na 1400x1050: PNG 2,56 MB, JPEG 0,92 = 0,22 MB, JPEG 0,85 = 0,13 MB. Čeka odluku.

## Prijedlog: povijest teksta u segmentima (prihvaćen u načelu, još bez koda)

Problem: `Pohrana13.write` segmentira samo poteze; `edits` se cijeli upisuje pri svakom spremanju (80.000 promjena: 1,1 s po spremanju).

**Format:**
- glava u `pages`: `edits: []`, `_log13: {v: 2, n, t: <broj promjena>}`; `body` ostaje cijel.
- segmenti u postojećem spremištu `strokes13`, s `id = <id rada> + '\u0001t'`, `start` = redni broj, `rows`, `count`, `checksum` (isti postupak kao za poteze; MERGE i SEAL isti).
- samo kad rad ima više od 500 promjena teksta. Manji radovi ostaju točno kao danas (v1).

**Bez nove verzije baze.** Podizanje s 3 na 4 srušilo bi starijoj aplikaciji cijelu pohranu (`VersionError`), pa se ne radi.

**Migracija:** lijena, pri prvom spremanju nakon praga. Glava i segmenti idu u istoj transakciji, pa postoji ili staro ili novo stanje. Povratak ispod praga (ne događa se, povijest samo raste) pisao bi opet v1 i brisao segmente.

**Starija aplikacija:** za `v: 2` javlja "Oštećen lokalni zapis", stavlja rad u karantenu i NE briše izvor ni segmente glave; segmente teksta (drugi `id`) ne vidi i ne dira. Nova aplikacija ga poslije otvara i čisti karantenu (`ready`). Izvozi i kopije (`Papers.pack`) nose cijelu povijest kao danas, pa ih stare inačice uvoze bez promjene.

**Preporuka:** dva izdanja. Prvo samo čitanje v2, zatim pisanje. Tako povratak na prethodno izdanje ne skriva radove.

**Sigurnost pri rušenju:** jedna transakcija za glavu i segmente; kontrolni zbroj po segmentu; `t` u glavi mora biti jednak broju pročitanih promjena, inače karantena (kao `n` za poteze). `remove` i `sweep` moraju brisati i raspon `id + '\u0001t'`.

**Testovi prije koda:** prekid transakcije, brisanje rada, dvije kartice (sukob daje varijantu s vlastitim segmentima), otvaranje u starijoj izgradnji (izgradnja `maina`), uvoz i izvoz bajt po bajt kao danas.

**Ne rješava:** radovi sa studijskim crtežom ili medijem nisu `eligible` i dalje se spremaju cijeli. To je zaseban prijedlog.

**Veličina:** M. **Rizik:** visok (pohrana). Radio bih to tek nakon #179.

## Ostali prijedlozi koji čekaju (odluka vlasnika 22. 12.: dalji rad na Studiju zasad stoji)

- **Provjera novije inačice pri učitavanju.** Danas je nema: rad s višom `schemaVersion` otvara se bez poruke, a rad sa slikom koju starija aplikacija ne zna (JPEG na platnu) ide u karantenu s razlogom "png". Provjera je uvjet za svaku promjenu formata. Rad koji traži noviju inačicu ne smije se staviti u karantenu, migrirati, popravljati ni prepisati; prikazuje se po imenu s porukom "Ovaj rad traži noviju inačicu Studija", ne uređuje se i izvozi se nepromijenjen. Provjeriti pokretanje, drugu karticu, Oporavak, koš, uvoz, paket i staru instaliranu aplikaciju uz novu karticu.
- **Kontrolne kopije u Workeru.** Isti format i razmak od 15 s; samo se računanje seli iz glavne niti, upis ostaje ista transakcija. Testirati crtanje tijekom kopije, Worker koji padne, pun disk i ubijenu stranicu.
- **Drugo izdanje za fotografije (pisanje JPEG-a).** Tek nakon što je čitanje neko vrijeme javno. Uvjeti su u `docs/PAKET.md`.

## Nije mjereno

Pravi iPhone i Safari (P-022), prijenos 40 MB izravnom vezom, reprodukcija Platna s mnogo objekata, spora mreža pri prvom pokretanju, snimanje procesa tijekom nekoliko sati stvarnog rada.
