# Nastavak rada na Studiju: što je odgođeno i kojim redom dalje

Zapisano 22. 12. 2026. Daniel je tog dana odlučio: u Studiju se dovršava započeto, zatim slijedi ostatak Ducture, a novi rad na Studiju nastavlja se kad cijela aplikacija bude gotova. Ovaj dokument je polazište za taj nastavak. Odluke vlasnika ostaju u [HANDOFF.md](HANDOFF.md), a pojedinosti stavki P-001 do P-091 u [POBOLJSANJA.md](POBOLJSANJA.md).

## 1. Stanje nakon dovršavanja

Spojeno u `main`, zadnje s #179: rad u dvije kartice bez gubitka, točni brojevi i decimalni zarez, jasne poruke u traci dijaloga, dlan na zaslonu, bogatiji tekst, „Gdje sam pogriješio”, zvuk uz bilješke, brži izvoz, provjera postupka u Statici te studiji Dijagrami, Stručni obrasci i Tablica i drugi dio AI crteža.

Daniel je 22. 12. 2026. zatražio da se ostatak zaustavi. Rad je sačuvan na granama koje počinju s `claude/trusting-galileo-6cc3g1-` i nije spojen ni objavljen. Prije nastavka u svaku granu prvo spojiti `main`. Redom:

| Red | Grana i commit | Što donosi | Što nedostaje |
| --- | --- | --- | --- |
| 1 | `neposredno` cb9f9d5 | Zadnja upisana vrijednost ne gubi se pri promjeni kartice | Pregledano i odobreno; spojiti `main`, kratka provjera spajanja |
| 2 | `duljine` 98273a9 | Poruka kad se predug tekst skrati | Spojiti nakon `neposredno`, pregled |
| 3 | `kemija` 19ba1f7 | Studio Kemija, osamnaesti | Odobreno na 0025f44; zadnji commit je nedovršen i neprovjeren (spajanje s Tablicom, test spremanja pri zatvaranju), zatim pregled |
| 4 | `kodiranje` db8bc40 | Studio Kodiranje intervjua | Zadnji commit su neprovjereni popravci: broj studija u `ispis.mjs` i šest sitnica; spojiti nakon Kemije, pregled |
| 5 | `tekst-3` 5767a0c | Treća dorada uređivača teksta | Neprovjereno; ispitati stare i nove zapise, pregled |
| 6 | `dodirom` 5360cfc | Lakši rad dodirom | Pregled |
| 7 | `ui-pravila` 31a7b48 | Pravila izgleda sučelja | Zadnje, nakon svih ostalih |

Grana `sitnice-2` (čitanje CSV-a u SQL-u) je odgođena bez redoslijeda.

Dok `neposredno` nije spojeno, studentima vrijedi savjet: upisani broj potvrditi (Enter ili izlaz iz polja) prije prelaska u drugu karticu.

### Poznati sitni nalazi

Nijedan ne zaustavlja rad. Pri nastavku ih rješavati uz studio kojega se tiču.

- **Dvije kartice:** izmjena studija koja je odbijena jer je rad pun, nakon preuzimanja natrag bez poruke zamijeni noviji zapis iz druge kartice (oko 42 MB; taj zapis ostaje kao korak i vraća ga „Poništi promjenu”). Nakon preuzimanja može ostati netočna poruka da zadnje izmjene nisu spremljene. Uvoz datoteke koji traje dok druga kartica preuzima rad otpada bez poruke. Redak u „Moj postupak” sprema se tek kad polje izgubi fokus; u Chromeu je provjereno da odlazak iz kartice to pokrene, u Firefoxu i Safariju nije.
- **Tablica:** pravo zatvaranje kartice preglednika usred tipkanja u ćeliju gubi nepotvrđen upis; unos dulji od 40.000 znakova pri zatvaranju otpada bez poruke. U WebKitu uvoz ne radi kad je Studio otvoren kao datoteka s diska, a preko weba radi.
- **Dijagrami:** povlačenje unutar 400 ms od upisa naziva prekida se zbog odgođenog spremanja.
- **Matematika:** postupak prihvaća √44 + √7 ≈ 7 + 3 i 2^x = 45 → x ≈ 6; svježe zaokružen cijeli broj iza znaka ≈ može sakriti malu pogrešku. Ponovljen redak koji se sam ne može provjeriti dobiva „Slijedi”.
- **Brojevi:** „1.500” mm čita se kao 1,5; odbijen tekst u polju nestaje kad se ploča ponovno izgradi; na nosačima kraćim od 0,5 m vrijednost na šest decimala može biti odbijena.
- **Crteži:** alat odabran pri podizanju olovke primjenjuje se na cijeli potez; na shemi ostaje prekid žice istog čvora; dlan položen dulje od 0,5 s nakon olovke može pomaknuti oznaku u Anatomiji (provjeriti na iPadu).
- **Fotografije i izvoz:** uz broj 0 fotografija prima se do 43 MB, pa rad ne stane u kopiju; Worker koji stane bez poruke čeka „Prekini”; sličice listova s fotografijom pokazuju čekanje nakon 4 s.
- **Kemija:** pKa2 i pKa3 te odvaga uz količinu 0 nisu u popisu skrivenog.
- **Strujni krugovi:** najveći prijelazni proračun traje do 1,2 s na usporenom računalu.
- **Testovi:** `npm test` je jednom pao dok su istodobno radili preglednici, uzrok nije zabilježen; korak s ffmpegom u `ci.yml` nema vlastito ograničenje; WebKit u CI-ju ne može spremiti `Blob` u IndexedDB, pa `trake.mjs` zatvara upozorenje o kontrolnoj kopiji.

## 2. Prvi potezi pri nastavku

1. Pročitati HANDOFF.md i ovaj dokument, pregledati otvorene PR-ove i grane iz odjeljka 1, pa ih redom dovršiti.
2. Pokrenuti `npm test`, `npm run lint`, `npm run build` i spori workflow `e2e-sporo` na tadašnjem `main`.
3. Skupiti primjedbe studenata i nastavnika iz pilota. One imaju prednost pred redoslijedom u odjeljku 3.
4. Napraviti ručnu provjeru uređaja (odjeljak 4) prije većih zahvata u Platnu.

## 3. Planirani rad, redom

### A. Sigurnost podataka

1. **Provjera novije verzije pri učitavanju.** Uvjet za svaku buduću promjenu zapisa. Danas se pri otvaranju ne provjerava je li bilješka zapisana novijom verzijom, pa bi se neka nova vrsta sadržaja mogla prikazati kao oštećena.
   Gotovo kad: takva bilješka nikad nije u karanteni, ne mijenja se i ne popravlja, vidi se po nazivu uz „Ovaj rad traži noviju inačicu Studija” i može se izvesti nepromijenjena. Provjeriti pokretanje, drugu karticu, Oporavak, koš, uvoz, paket i staru instaliranu aplikaciju uz novu karticu.
2. **Oporavak u Workeru.** Kontrolna kopija danas blokira pisanje i crtanje (izmjereno na računalu usporenom 6 puta: ukupno oko 6 s pri 5.000 poteza). Dizajn je načelno prihvaćen. Dira pohranu, pa traži neovisan pregled.
3. **Povijest teksta u segmentima.** Sada se pri svakom spremanju upisuje cijela povijest teksta, pa trošak raste s duljinom rada. Isto rješenje rabiti za povijest u Kodiranju. Isti uzrok ima i sporije tipkanje u vrlo dugim bilješkama (150 do 210 ms po znaku pri 300.000 znakova, usporeno 6 puta). Usput provjeriti primjenjuje li se ograničenje od 250.000 izmjena već tijekom pisanja. Prije koda: pisani dizajn, prijelaz sa starog zapisa i provjera prekida usred upisa.
4. **Jedan mehanizam za skice obrazaca.** Usporediti skice u uređajima (`devices.js`) s dnevnikom u `localStorage` i zadržati jedan.

### B. Fotografije i brzina

1. **Spremanje fotografija kao JPEG.** Izmjereno na slici od 12 MP smanjenoj na 1400 x 1050: PNG 2,56 MB, JPEG 0,13 do 0,22 MB, dakle znatno više fotografija po bilješci. Uvjeti, svi prije uključivanja:
   - A1 je objavljen i neko vrijeme u uporabi
   - čitači JPEG-a su objavljeni (`slike`)
   - čitač paketa u glavnoj Ducturi prima `image/jpeg`
   - iz fotografije se uklanjaju EXIF podaci, među njima lokacija
   - ispitani su CMYK, progresivni i vrlo veliki JPEG, ispis, PDF i Word
2. **Brže pokretanje.** Prvo prikazati zadnji rad, ostale učitati poslije. Uz to nastavak P-017: početni JS na 250 KB.
3. **Reprodukcija Platna s mnogo objekata i rad kroz nekoliko sati.** Još nije mjereno.

### C. Platno (veliko proširenje)

Plan je u [PLAN-PLATNO.md](PLAN-PLATNO.md). Koraci K1 do K10 i K14 su spojeni. Preostaju, svaki kao zaseban PR:

- K11 prikaz, K12 reprodukcija i dokument, K13 izbornici
- K15 izvoz i kopiranje, K16 uređivač teksta, K17 pokretanje
- zatim odgođeno učitavanje L2 i L3; L4 samo uz Danielovu odluku

Prije K11 napraviti provjeru olovke i reprodukcije na pravom iPadu.

### D. Sigurnost koda

- **Ostatak P-003.** Preostala mjesta s `innerHTML`, `outerHTML` i `insertAdjacentHTML` (na dan zapisa 24 retka u `src/js`, dio su obrazložene iznimke) prepisati na sigurnu gradnju, zatim upozorenje lintera pretvoriti u pogrešku i dodati Trusted Types.

### E. Python u Safariju

Izvršavanje Pythona namjerno je isključeno u preglednicima WebKit (`PYTHON_U_WEBKITU` u `src/js/py-dodaci.js`), jer se testni WebKit na Linuxu pri tome ponekad ruši. Uzrok nije poznat i na pravom Safariju nije ispitano. Prvo probati na iPadu i Macu, pa tek onda odlučiti o uključivanju.

### F. Studiji

- **Točnost prije novih mogućnosti.** Za Matematiku, strujne krugove, Statiku i Statistiku zadržati neovisne provjere s poznatim rješenjima i pokretati ih uz svaku promjenu računa.
- **Elektrotehnika (P-061):** ovisni izvori i stvarna žaruljica.
- **Kemija, drugi dio** i proširenja ostalih studija po potražnji iz pilota.
- **Stručni obrasci:** sadržaj svakog obrasca treba potvrditi nastavnik iz tog područja.

### G. Ostalo iz popisa poboljšanja

P-077 svijetla tema, P-078 drugi jezici, P-086 izjava o pristupačnosti, P-022 mjerenje na iPhoneu, P-087 način za škole. P-082 i P-083 (omot i trgovine) tek nakon pilota.

### H. Veza s glavnom Ducturom

Uvoz paketa `.ductura` i zajednički pilot, zatim gumb „Pošalji u Ducturu” (paket 3b). Opis je u HANDOFF.md, „Paket 3, priprema pilota”. Ovo se može raditi i ranije, zajedno s ostatkom aplikacije.

## 4. Što treba Daniela ili pravi uređaj

- Provjera po [PROVJERA-UREDAJI.md](PROVJERA-UREDAJI.md): iPad s Apple Pencilom, iPhone, Android tablet, stvarni Safari.
- Licenca same aplikacije.
- Pravna provjera teksta o privatnosti i odgovorna osoba (P-084).
- Nastavnici za pregled stručnih obrazaca.
- Licence u paketu za Python (PSF, MIT-CMU) i obavijesti uz ugrađene fontove.
- Postojeća upozorenja CodeQL-a na `main`: pregledati kao zaseban zadatak.
- Zaštita grane `main` na GitHubu: na dan zapisa nije uključena.
- Ostale otvorene odluke popisane su u HANDOFF.md.

## 5. Kako raditi

- Jedan korak po PR-u. Najprije test koji pada na starom kodu, zatim popravak.
- Sve što dira pohranu, račun koji student prepisuje ili `.github/` pregledava netko tko nije pisao kod.
- Spajanje samo uz zelen `ci-ok` na točnom commitu i bez otvorenih niti. Objava ide ručno, workflowom `objava` iz `main`.
- Bolje „ne mogu izračunati” nego kriv broj, i bolje jasna poruka nego tihi gubitak.
- Istodobno držati malo otvorenih grana: 22. 12. ih je bilo toliko da su pregledi i spajanja čekali jedni druge.
