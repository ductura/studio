# Nastavak rada na Studiju: što je odgođeno i kojim redom dalje

Zapisano 22. 12. 2026. Daniel je tog dana odlučio: u Studiju se dovršava započeto, zatim slijedi ostatak Ducture, a novi rad na Studiju nastavlja se kad cijela aplikacija bude gotova. Ovaj dokument je polazište za taj nastavak. Odluke vlasnika ostaju u [HANDOFF.md](HANDOFF.md), a pojedinosti stavki P-001 do P-091 u [POBOLJSANJA.md](POBOLJSANJA.md).

## 1. Dovršava se sada (nije dio nastavka)

Grane počinju s `claude/trusting-galileo-6cc3g1-`. Što od ovoga na kraju ne bude spojeno, prelazi u odjeljak 2.

| Red | Što | PR ili grana |
| --- | --- | --- |
| 1 | Rad u dvije kartice bez gubitka | #179 `samo-citanje` |
| 2 | Zadnja upisana vrijednost, sačuvani obrasci, poruka kad se zalijepljeni tekst skrati | `neposredno`, `duljine` |
| 3 | Točni brojevi: decimale u Statistici, decimalni zarez, nultočke, prijelazne pojave | #178, `zarez`, #182, #180 |
| 4 | Dlan na zaslonu; poruka koja ne prekriva sadržaj i jasno „Nije spremljeno” | #176, `poruke` |
| 5 | Sitni popravci u studijima | `sitnice` |
| 6 | Paket 2: bogatiji tekst, „Gdje sam pogriješio”, zvuk uz bilješke | #174 |
| 7 | Brzina i izvoz: reprodukcija, skriveni podaci u izvozu, PDF, pregled listova, izvoz bilježnice s tijekom, čitanje JPEG-a | #181, #184, #185, `galerija`, `izvoz-tijek`, `slike` |
| 8 | Novi studiji: Kemija, Dijagrami, Kodiranje intervjua, Stručni obrasci | `kemija`, `dijagrami`, `kodiranje`, `obrasci` |
| 9 | Tablica, tekst, AI crteži, lakši rad dodirom, provjera postupka u Statici | `tablica`, `tekst-3`, `ai-crtezi-2`, `dodirom`, `koraci-statika` |
| 10 | Pravila izgleda sučelja, na kraju | `ui-pravila` |

Kodiranje i provjera postupka u Statici dobivaju još jedan krug popravaka. Ako pregled ne prođe, grana se ne spaja nego ostaje s popisom onoga što nedostaje.

## 2. Prvi potezi pri nastavku

1. Pročitati HANDOFF.md i ovaj dokument, pregledati otvorene PR-ove i grane iz odjeljka 1.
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
- Zaštita grane `main` na GitHubu: na dan zapisa nije uključena.
- Ostale otvorene odluke popisane su u HANDOFF.md.

## 5. Kako raditi

- Jedan korak po PR-u. Najprije test koji pada na starom kodu, zatim popravak.
- Sve što dira pohranu, račun koji student prepisuje ili `.github/` pregledava netko tko nije pisao kod.
- Spajanje samo uz zelen `ci-ok` na točnom commitu i bez otvorenih niti. Objava ide ručno, workflowom `objava` iz `main`.
- Bolje „ne mogu izračunati” nego kriv broj, i bolje jasna poruka nego tihi gubitak.
- Istodobno držati malo otvorenih grana: 22. 12. ih je bilo toliko da su pregledi i spajanja čekali jedni druge.
