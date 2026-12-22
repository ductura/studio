# Ductura Studio: popis preostalih poboljšanja

Pregled grane v12/pregled (polazište: Studio 11 razdvojen u module, commit 60bc4e5), 19. prosinca 2026. Kôd aplikacije nije mijenjan.

## Sažetak

Ukupno 88 stavki: P0 (prije pilota) 8, P1 (uskoro) 39, P2 (kasnije) 41.

Studio 11 je obrambeno napisan: uvoz se strogo provjerava (Papers.validate, Draft.safe, Ink.validate, granice veličine, ograničeno raspakiravanje DOCX-a), WebRTC koristi samo lokalne kandidate i broj za provjeru iz DTLS otisaka, šifriranje koristi AES-GCM s nasumičnom solju i IV-om, a aplikacija ne šalje ništa na mrežu. Pokušaj XSS-a kroz uvezeni JSON nije uspio, nijedan od 12 studija ni glavnih zaslona nije dao pogrešku u konzoli, a kontrast teksta je dobar.

Najveći rizici za samostalnu aplikaciju i pilot nisu u pojedinim funkcijama nego u temelju:

1. Ekstenzija .ductura već znači šifriranu kopiju, a arhitektura je dodjeljuje paketu za Ducturu.
2. Nema okvira za migracije, a migracija V11 u shemu v12 uvjet je paketa 0.
3. CI ne pokreće testove ni build, a regresijski skup V11 iz plana nije u repou; test zaključavanja polazišta srušit će se na prvom PR-u svih paralelnih paketa.
4. Spremanje cijelog zapisa nakon svakog poteza i crtanje cijele povijesti pri premotavanju ne skaliraju (304 ms i 1.054 ms dugih zadataka na radu s 4.668 poteza, na računalu).
5. Sučelje još govori jezikom prototipa (Studio 11, V7 do V12, "prototip") i nudi funkcije glavne Ducture (obrana, mentorstvo) o kojima treba vlasnička odluka.

Nije ponovljeno ono što paralelno rade drugi agenti: PWA i trajna pohrana (manifest, service worker, storage.persist), paket .ductura i dijalog izvoza, olovka i tablet (tlak, odbacivanje dlana) te popravci "Otvori projekt", serifni font, odrezane oznake u reprodukciji, reprodukcija od početka, natpisi u malim 3D prikazima i MB/MiB. Gdje se stavka nadovezuje na njihov rad, to je navedeno.

### Kako je provjereno

- Statički pregled svih 43 skripte, 24 CSS datoteke i index.html (grep, skripte za analizu CSS-a i globalnih imena).
- npm test (3 testa, prolaze) i npm run build (samostalni HTML 1.004.422 B, gzip 349.842 B).
- Playwright s Google Chromeom (file:// samostalni HTML): vrijeme učitavanja na 390 × 844, 820 × 1180 i 1440 × 900 te uz četverostruko usporen CPU, broj DOM čvorova (642), JS hrpa (7 do 8 MB u mirovanju), prolaz tipkovnicom, veličine dodirnih ciljeva, izračun kontrasta na 12 zaslona, otvaranje svih kartica i studija, XSS kroz uvoz, dvije kartice istog projekta, rad s 4.668 sintetičkih poteza, animacije uz reduced motion, širine 320 px i vodoravni položaj.
- Nije provjereno na fizičkim uređajima (iPhone, iPad s Apple Pencilom, Android, Windows): takve tvrdnje označene su "za provjeru".

Oznake: P0 prije pilota, P1 uskoro, P2 kasnije. Veličina: S do jednog dana, M nekoliko dana, L tjedan ili više.

## Pregled po područjima

| Područje | P0 | P1 | P2 | Ukupno |
| --- | --- | --- | --- | --- |
| Sigurnost i privatnost | 2 | 3 | 2 | 7 |
| Pouzdanost podataka | 1 | 6 | 2 | 9 |
| Performanse | 0 | 5 | 1 | 6 |
| Pristupačnost | 0 | 4 | 4 | 8 |
| Mobitel i tablet | 0 | 3 | 2 | 5 |
| UX i tekstovi | 1 | 4 | 4 | 9 |
| Arhitektura koda i testovi | 3 | 5 | 5 | 13 |
| Studiji | 0 | 1 | 11 | 12 |
| Funkcije samostalne aplikacije | 0 | 6 | 9 | 15 |
| Usklađenost | 1 | 2 | 1 | 4 |
| Ukupno | 8 | 39 | 41 | 88 |

## Sigurnost i privatnost

### P-001 · P0 · Ekstenzija .ductura već je zauzeta šifriranom kopijom

**Problem i dokaz.** Arhitektura (STUDIO-V12-CONNECT.md, 4.5) uvodi paket .ductura kao ZIP za uvoz u Ducturu. Ista ekstenzija već postoji za drugi, nespojiv format: šifrirana kopija sa zaglavljem DUCTURA7 (src/js/devices.js:105 sprema "Ductura-GGGG-MM-DD.ductura"; src/js/connect.js:291 "Odaberi datoteku .ductura"; src/js/sync11.js:363 i 379 "Biljeska.ductura"; src/js/bridge10.js:83 i 114 "Projekt.ductura" iz dodatka Connect). Student koji šifriranu kopiju pokuša uvesti u Ducturu, ili paket za Ducturu otvori u "Otvori šifrirani prijenos", dobit će nejasnu pogrešku.

**Prijedlog.** Odlučiti prije spajanja paketa 0 i 3: paket za Ducturu ostaje .ductura, a šifrirana kopija između uređaja dobiva vlastitu ekstenziju (npr. .ducturakopija) i MIME tip. Čitač prepoznaje vrstu po magičnim bajtovima (DUCTURA7 ili PK\x03\x04), a ne po ekstenziji, i nudi pravi tijek za obje. Uskladiti s dodatkom Connect (Projekt.ductura) i shemom u ductura/.github.

**Prihvat.** Šifrirana kopija i paket imaju različite ekstenzije; stare .ductura šifrirane kopije i dalje se otvaraju; pogrešno odabrana datoteka daje poruku koja kaže što je datoteka i kamo s njom; test pokriva oba magična zaglavlja.

**Veličina.** S

### P-002 · P0 · Aplikacija nema Content-Security-Policy

**Problem i dokaz.** src/index.html (redci 1 do 32) nema CSP ni meta referrer. Aplikacija ne koristi mrežu: grep za fetch, XMLHttpRequest, WebSocket, EventSource i sendBeacon daje 0 pogodaka, a WebRTC koristi iceServers:[] (src/js/peer10.js:267). Zato je stroga politika moguća bez gubitka funkcija, a sprječila bi izvlačenje podataka ako se ikad pojavi XSS. Izvezeni HTML-ovi već imaju CSP (curate10.js:204, share11.js:38, defense.js:18), sama aplikacija nema.

**Prijedlog.** PWA: <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; media-src blob: data:; object-src 'none'; base-uri 'none'; form-action 'none'">. style-src 'unsafe-inline' je potreban zbog <style> u body (index.html:35) i atributa style. Samostalni HTML: scripts/build.mjs računa sha256 svakog umetnutog <script> i upisuje 'sha256-...' u script-src umjesto 'unsafe-inline'. Uz to meta referrer no-referrer.

**Prihvat.** Dimni test na mobilnoj i stolnoj veličini prolazi bez pogrešaka CSP-a; test u test/build.test.mjs provjerava da oba izlaza sadrže CSP; fetch() iz konzole prema vanjskoj adresi blokiran je.

**Veličina.** M

### P-003 · P1 · HTML se slaže iz nizova; sigurnost ovisi o udaljenoj validaciji

**Problem i dokaz.** Ima 76 innerHTML, 4 insertAdjacentHTML i 2 outerHTML. Većina umeće ikone, ali icon(id) spaja id bez provjere (src/js/studio.js:3), a home11.js:252 poziva hico11(d.studio||'book'), gdje d.studio dolazi iz pohrane ili uvoza. Danas je to sigurno samo zato što Papers.validate (src/js/papers.js:33) dopušta poznate studije. Provjereno: uvoz JSON-a s HTML-om u nazivu, projektu, mapi i kolegiju nije izvršio skriptu (Playwright, window.__x ostao 0). Draft.safe (draft.js:28) dobro propušta samo zatvoreni popis oznaka bez atributa.

**Prijedlog.** icon() gradi SVG preko createElementNS i baca pogrešku za id koji ne odgovara /^[A-Za-z0-9]+$/. Lint pravilo (ESLint no-restricted-properties) zabranjuje innerHTML i insertAdjacentHTML osim u jednoj pomoćnoj funkciji. U Chromiumu dodati Trusted Types (require-trusted-types-for 'script') kad CSP bude uveden.

**Prihvat.** Grep innerHTML vraća samo dopuštena mjesta; test s uvezenim zapisom koji ima HTML u svim tekstualnim poljima prolazi bez izvršavanja; icon('"><img>') baca pogrešku.

**Veličina.** S

**Stanje (djelomično).** Riješeno: icon() baca pogrešku za id koji ne odgovara /^[A-Za-z0-9]+$/ i za id izvan zatvorenog popisa ICON_IDS (src/js/podaci/jezgra.js; test provjerava da je popis jednak simbolima sprite-a u index.html i da svaki literalni icon('...') u src/js postoji u popisu); hico11 (home11.js) nepoznat ili neispravan studio iz pohrane ili uvoza zamjenjuje ikonom 'book'; e2e tok u test/e2e/regresija.mjs sa zapisom s HTML-om u nazivu, mapi, kolegiju, studiju i svim poljima projekta ne izvršava skriptu (window.__x ostaje 0); ESLint `no-restricted-properties` upozorava na innerHTML, outerHTML i insertAdjacentHTML u src/js (trenutno 88 upozorenja za to pravilo). Dio D (tree11, replay11, share11, sync11, recovery11): ikone se umeću preko `iconEl` s append i replaceChildren, zvijezda favorita gradi se preko createElementNS; 10 mjesta manje. Dio C (viewer, revise, moments, mentor, boardui): 20 mjesta s innerHTML prepisano na iconEl, replaceChildren i append; viewer.js u izvezenoj obrani nema globala pa ima vlastiti icon() koji gradi SVG preko createElementNS (test/e2e/izvoz-obrana.mjs otvara pravi izvoz). Zakonite iznimke: izvoz12.js (`sections` parsira Draft.safe tijelo, `textHistory` uspoređuje serijalizaciju s izvornikom, izvezeni bajtovi nepromijenjeni) i connect.js (parsira Draft.safe tijelo). Ostaje: icon() i dalje vraća niz za innerHTML (izgradnja preko createElementNS traži izmjenu svih poziva), prepisivanje postojećih mjesta (88 redaka u src/js), pravilo kao pogreška uz jednu pomoćnu funkciju, Trusted Types kad CSP bude uveden.

**Stanje (dio B).** home11.js (`hico11` sada vraća element: vlastiti znakovi se čitaju kao XML preko DOMParsera, ostalo preko `iconEl`; zamjena na 'book' i test ostaju, test uspoređuje `outerHTML`), hub.js, pro10.js, ljuska/dijalog.js i ux13.js (osim ispisa) bez innerHTML, outerHTML i insertAdjacentHTML. Iznimka: ux13.js `buildPrint` umeće `Draft.safe(...)` (pročišćen bogati tekst). rich13.js: `insertHTML` (jedini poziv `Draft.figure(n)` iz broja) i `<p><br></p>` su pouzdan nepromjenjiv niz, nisu mijenjani.

Dio A (sheets-ui.js, shelf.js, profiles.js): 25 mjesta innerHTML, outerHTML i insertAdjacentHTML prepisano na iconEl, replaceChildren, append, prepend i el(); preostaje jedno opravdano mjesto, sheets-ui.js:187 (`Draft.safe(body)` je pročišćeni bogati tekst koji se mora parsirati kao HTML). Ostali dijelovi (B do D) slijede.

### P-004 · P1 · Dva izvezena HTML-a nemaju CSP

**Problem i dokaz.** Portfelj (src/js/hub.js:34, portfolioHtml) nema <head>, CSP ni referrer, a ima CSS za gumb koji ne postoji. "Sve stranice" grafičkog dizajna (src/js/visualarts10.js:327, Graficki-rad.html) također nema CSP. Sadržaj je escapiran (esc7, safe), ali ostali izvozi imaju CSP pa je ovo nedosljedno.

**Prijedlog.** Jedna funkcija za omotnicu izvezenog HTML-a s CSP-om (default-src 'none'; img-src data:; style-src 'unsafe-inline'), meta referrer i lang="hr". Koriste je svi izvozi: portfelj, odabrani radovi, završni rezultat, obrana, grafički rad.

**Prihvat.** Svi izvezeni HTML-ovi prolaze isti test omotnice; otvoreni izvoz nema pogrešaka u konzoli.

**Veličina.** S

### P-005 · P1 · Kod šifrirane kopije ima oko 40 bita; zaglavlje nije vezano uz šifrat

**Problem i dokaz.** Kod je 12 nasumičnih znamenki (src/js/devices.js:4 do 8), oko 40 bita. Ključ se izvodi PBKDF2-SHA-256 s 310.000 iteracija i solju od 16 bajtova, IV od 12 bajtova je nasumičan (devices.js:13 do 16), što je ispravno. Ali kopija sadrži cijelu povijest, obrisane dijelove i privatne komentare, a 40 bita uz PBKDF2 ne štiti dugotrajno od napada izvan mreže s GPU-ima (procjena: mjeseci na jednom GPU-u, dani na većem klasteru; za provjeru). Zaglavlje (DUCTURA7, sol, IV) nije autentificirano kao additionalData, a nema ni polja za verziju parametara, pa se iteracije ne mogu podići bez novog formata.

**Prijedlog.** Novi format zaglavlja s verzijom i parametrima KDF-a, zaglavlje kao additionalData u AES-GCM, kod od 20 znakova base32 u grupama (oko 100 bita) ili zadržati 12 znamenki samo za izravni prijenos uz QR. PBKDF2 podići na 600.000 iteracija (preporuka OWASP za SHA-256). Stari format i dalje se čita.

**Prihvat.** Round-trip test novog i starog formata; izmijenjen bajt u zaglavlju odbija se; vrijeme otključavanja na iPhoneu ispod 2 s (izmjereno na uređaju).

**Veličina.** M

### P-006 · P2 · Neobavezno zaključavanje Studija na dijeljenom uređaju

**Problem i dokaz.** Sve bilješke stoje nešifrirane u IndexedDB-u (baza ductura.skice.v1, src/js/studio.js:362). Aplikacija to iskreno piše ("Svatko s pristupom ovom profilu preglednika može otvoriti spremljene bilješke"), ali na zajedničkom tabletu ili računalu u učionici nema zaštite.

**Prijedlog.** Neobavezna lozinka za Studio: ključ iz lozinke (PBKDF2) šifrira zapise u mirovanju, ključ se drži samo u memoriji sesije. Jasno upozorenje da zaboravljena lozinka znači gubitak podataka.

**Prihvat.** Uz uključeno zaključavanje zapisi u IndexedDB-u nisu čitljivi bez lozinke; isključivanje vraća nešifrirane zapise bez gubitka.

**Veličina.** L

### P-007 · P2 · Nešifrirani JSON kao zadani oblik privatne kopije

**Problem i dokaz.** Izvoz privatne kopije (src/js/notebook.js:366, .json) i "Podijeli nešifrirani JSON" (connect.js:133) daju datoteku s obrisanim dijelovima, nacrtima i privatnim komentarima. Upozorenje postoji, ali šifrirana kopija nije zadana.

**Prijedlog.** Šifrirana kopija postaje zadana za "Sigurnosna kopija"; nešifrirani JSON ostaje pod "Napredno" uz potvrdu.

**Prihvat.** Zadani izvoz je šifriran; nešifrirani traži izričitu potvrdu.

**Veličina.** S

## Pouzdanost podataka

### P-008 · P0 · Nema okvira za migracije formata zapisa

**Problem i dokaz.** Arhitektura (4.4) traži jednosmjernu migraciju zapisa V11 u shemu v12 uz test podudaranja otisaka i broja događaja. U kodu postoje samo verzija baze 2 (studio.js:362), oznaka kodeka ductura-local-11.1 (compact11.js:5) i polja s nastavcima verzija (revision8, lineage11, folder11). Nema popisa migracija, nema kopije prije migracije i nema testa.

**Prijedlog.** Modul migracija: zapis nosi schemaVersion; niz koraka v11 -> v12 koji su idempotentni; prije migracije Recovery11 sprema kontrolnu kopiju; pri pogrešci zapis ostaje u starom obliku i prikazuje se u Oporavku. Testovi na stvarnim V11 zapisima (ogledni projekti i sintetički s 4.668 događaja).

**Prihvat.** Svi ogledni V11 zapisi prolaze migraciju s istim brojem događaja i otiskom sadržaja; ponovno pokretanje migracije ne mijenja ništa; namjerno oštećen zapis ne ruši pokretanje.

**Veličina.** L

### P-009 · P1 · Svaki potez sprema cijeli zapis rada

**Problem i dokaz.** finish() (src/js/studio.js:300 do 310) nakon svakog poteza zove storeDoc(), a commit8 (src/js/devices.js:37 do 81) radi put cijelog zapisa. Izmjereno u Chromeu na računalu bez usporavanja: rad s 4.668 poteza (218.301 točka, 5,19 MB JSON-a) daje dugi zadatak od 304 ms pri spremanju. Na mobitelu je to višestruko dulje (za provjeru na uređaju), a trošak raste sa svakim potezom.

**Prijedlog.** Odvojiti dnevnik događaja: object store events s ključem [projekt, redni broj] u koji se dodaje samo novi potez, uz povremenu snimku stanja. Kao prvi korak: odgoda spremanja 500 do 1.000 ms uz obavezno spremanje na visibilitychange i pagehide.

**Prihvat.** Na radu s 5.000 poteza spremanje jednog poteza traje ispod 16 ms glavne niti; nakon prisilnog zatvaranja kartice usred crtanja izgubljen je najviše zadnji potez.

**Dopuna (utrka pri spremanju).** Potez dodan ili ponovljen dok se prethodno spremanje još upisivalo vrijedio je kao spremljen, a nije bio u bazi. Rad je nakon ponovnog otvaranja završio među nečitljivim zapisima ili je umjesto novog poteza vratio poništeni. Sada se pamti samo ono što je stvarno upisano (`pohrana-utrka.mjs`, `pohrana13.test.mjs`). Već oštećeni zapisi ostaju među nečitljivima i mogu se izvesti.

**Dopuna (sažimanje segmenata).** Rad koji je nakon ponovnog otvaranja dobio još tridesetak poteza mogao je pri sljedećem otvaranju nestati iz popisa i završiti među nečitljivima: sažimanje je obrisalo samo male segmente, a veliki između njih ostao je unutar sažetoga. Sada se sažima samo niz malih segmenata na kraju i pritom se briše sve od njegova početka. Rad oštećen na taj način otvara se sam i potpun: zaostali segment preskače se samo ako su svi njegovi potezi već pročitani i jednaki, a prvo spremanje zapisuje rad iznova. Svako drugo preklapanje i dalje je oštećenje (`pohrana-segmenti.mjs`, `pohrana13.test.mjs`). Ne vraća se rad koji je korisnik već uklonio iz nečitljivih zapisa; izvezeni sirovi zapis sadrži sve poteze, ali ga Studio ne zna uvesti.

**Veličina.** L

### P-010 · P1 · Dvije kartice istog projekta stvaraju neočekivanu varijantu

**Problem i dokaz.** Sukob se otkriva optimistički preko revision8 (devices.js:70 do 76). Provjereno u Playwrightu: kartica A spremi izmjenu, kartica B zatim spremi svoju; B dobiva novi rad "Dvije kartice · druga kartica" i poruku, a A uopće ne vidi B-ove izmjene dok se ne osvježi. Podaci se ne gube, ali nastaju kopije. Nema BroadcastChannela ni Web Locks (grep: 0). S instaliranom PWA i karticom u pregledniku to će biti češće.

**Prijedlog.** BroadcastChannel("ductura-studio") javlja spremanja; kartica bez nespremljenih izmjena tiho učita novu verziju. navigator.locks po projektu: druga kartica otvara projekt samo za čitanje uz gumb "Preuzmi uređivanje".

**Prihvat.** Dvije kartice istog projekta: druga prikazuje stanje "otvoreno drugdje", nakon preuzimanja nema nove varijante; izmjene iz jedne kartice vidljive su u drugoj unutar 1 s.

**Dopuna (brza izmjena radova).** Otvaranje A, B, A u istoj kartici naišlo je na vlastitu bravu, pa je A ostao samo za čitanje. Zauzimanje i oslobađanje istog rada sada idu jedno za drugim (`kartice-utrka.mjs`). Rad ne ostaje samo za čitanje ni kad druga kartica preuzme bravu baš dok je ova otpušta.

**Veličina.** M

### P-011 · P1 · QuotaExceededError i stanje prostora nisu obrađeni

**Problem i dokaz.** Nijedna datoteka ne spominje QuotaExceededError ni navigator.storage.estimate. Kad transakcija padne, korisnik dobiva opću poruku "Spremanje nije dostupno. Izvezi bilješku prije zatvaranja." (devices.js:59). Oporavak ima fiksnu granicu 128 MiB (recovery11.js:6) bez obzira na stvarnu kvotu. U testnom Chromeu kvota je 10.240 MB, na iPhoneu je znatno manja (za provjeru).

**Prijedlog.** Prepoznati QuotaExceededError (tx.error.name), prikazati zauzeće (estimate) po projektu, ponuditi brisanje starih kontrolnih kopija, pražnjenje koša i izvoz. Granicu Oporavka vezati uz dostupnu kvotu.

**Prihvat.** U testu s CDP Storage.overrideQuotaForOrigin pun disk daje točnu poruku, rad ostaje u memoriji i može se izvesti; nakon oslobađanja prostora sprema se bez ponovnog pokretanja.

**Veličina.** M

### P-012 · P1 · Zatvaranje kartice ne upozorava na nespremljeni rad

**Problem i dokaz.** Kad spremanje ne uspije, rad ostaje u skupu memory (studio.js:15 i 43, devices.js:59) i prikazuje se "Samo u ovoj kartici". beforeunload postoji samo u viewer.js:208, ne u glavnom editoru, pa zatvaranje kartice briše rad bez pitanja.

**Prijedlog.** beforeunload kad je memory.size ili pending.size veći od nule; uz to trajno vidljiva oznaka u traci stanja.

**Prihvat.** Kad je pohrana isključena, pokušaj zatvaranja kartice traži potvrdu; kad je sve spremljeno, ne traži.

**Veličina.** S

### P-013 · P1 · Nečitljivi zapisi pri pokretanju samo se broje

**Problem i dokaz.** Pri učitavanju (studio.js:369 do 377) zapis koji ne prođe Compact11.unpack ili osnovnu provjeru samo povećava storage11.failed. Korisnik ne može doći do tih podataka ni izvesti ih. Učitani zapisi se ne provjeravaju Papers.validate, za razliku od uvoza.

**Prijedlog.** Nečitljive zapise premjestiti u karantenu (zaseban store) i prikazati u Oporavku s mogućnošću izvoza sirovog zapisa. Lijena provjera Papers.validate pri otvaranju rada.

**Prihvat.** Ručno oštećen zapis pojavljuje se u Oporavku s izvozom; ostali radovi otvaraju se normalno.

**Veličina.** M

### P-014 · P1 · Prijelaz sa samostalnog HTML-a na instaliranu aplikaciju gubi radove

**Problem i dokaz.** Samostalni HTML (file://) i PWA imaju različita ishodišta, pa i različite pohrane. Plan to sam navodi ("Privatna stranica i preuzeta datoteka mogu koristiti različite lokalne pohrane"). Student koji je radio u ductura-studio.html neće vidjeti radove u instaliranoj aplikaciji.

**Prijedlog.** Čarobnjak "Prenesi radove": u izvoru jedna šifrirana arhiva svih radova (vidi stavku o izvozu cijele bilježnice), u odredištu uvoz uz pregled. Na prvom pokretanju PWA pitanje "Imaš li radove u samostalnoj datoteci?".

**Prihvat.** Radovi iz samostalnog HTML-a prenose se u PWA u tri koraka bez gubitka povijesti; broj događaja i otisci se podudaraju.

**Veličina.** M

### P-015 · P2 · Brisanje projekta i njegovih kopija nije atomarno

**Problem i dokaz.** Trajno brisanje briše zapis u bazi stranica (shelf.js:88 do 91), a kontrolne kopije su u zasebnoj bazi Oporavka (recovery11.js). Prekid između dvaju koraka može ostaviti kopije bez projekta (za provjeru).

**Prijedlog.** Brisanje kopija prvo označiti u Oporavku, zatim obrisati projekt, a pri pokretanju počistiti siročad.

**Prihvat.** Test s prekidom nakon prvog koraka: nakon ponovnog pokretanja nema kopija bez projekta.

**Veličina.** S

### P-016 · P2 · Nema podsjetnika na kopiju izvan uređaja

**Problem i dokaz.** Gubitak uređaja ili brisanje podataka preglednika briše sve. Aplikacija to piše, ali ne pomaže redovitom navikom.

**Prijedlog.** Nenametljiv podsjetnik nakon 7 dana rada bez izvezene kopije, s gumbom za šifriranu arhivu svih radova.

**Prihvat.** Podsjetnik se pojavljuje jednom tjedno dok nema kopije i nestaje nakon izvoza.

**Veličina.** S

## Performanse

### P-017 · P1 · Sve skripte i stilovi učitavaju se odmah

**Problem i dokaz.** index.html učitava 24 CSS datoteke (redci 9 do 32) i 43 skripte bez defer (redak 219): 670 KB JS-a (237 KB gzip) i 310 KB CSS-a. Samostalni HTML ima 1.004.422 B (349.842 B gzip). Izmjereno (file://, Playwright): DOMContentLoaded 437 ms na računalu, 774 ms u emulaciji mobitela, 1.827 ms uz četverostruko usporen CPU; zaslon "Ductura" nestaje nakon 2.116 ms. Svih 12 studija, obrana, mentorstvo, portfelj, Connect i sinkronizacija parsiraju se i kad se ne koriste.

**Prijedlog.** Ljuska (projekti, bilježnica, platno, pohrana) učitava se odmah; studiji (engineering10, visualarts10, signals10, fields10, labs, desk), Connect (bridge10, connect), dijeljenje (share11, curate10, peer10, sync11), obrana, mentorstvo i dorada učitavaju se pri prvom otvaranju. U samostalnom HTML-u moduli ostaju umetnuti, ali se izvršavaju lijeno.

**Prihvat.** Uz četverostruko usporen CPU DOMContentLoaded ispod 1.000 ms; početni JS ispod 250 KB; svaki studio otvara se bez pogreške pri prvom pozivu.

**Veličina.** L

### P-018 · P1 · Font je ugrađen kao TTF base64

**Problem i dokaz.** src/css/fonts.css ima 150.336 B: dvije težine DM Sans (400 i 700) kao data:font/ttf. CSS traži i težine 500, 600 i 650 (26 pravila), koje preglednik umjetno izvodi. U PWA-u base64 dodaje oko trećine veličine i ne može se zasebno spremiti u predmemoriju.

**Prijedlog.** WOFF2 s podskupom Latin i Latin Extended-A (hrvatski znakovi), po mogućnosti varijabilni DM Sans. U PWA-u zasebna datoteka u predmemoriji service workera, u samostalnom HTML-u base64 WOFF2. Isto primijeniti na serifni font koji se upravo dodaje.

**Prihvat.** fonts.css ispod 70 KB (za provjeru nakon podskupa); č, ć, đ, š, ž ispravno se prikazuju u svim težinama.

**Veličina.** S

### P-019 · P1 · Premotavanje unatrag crta sve poteze od početka

**Problem i dokaz.** render() (src/js/studio.js:129 do 150) kod pomaka unatrag briše platno i ponovno crta sve poteze. Izmjereno na radu s 4.668 poteza: useDoc 560 ms, pomak na sredinu i crtanje 482 ms, skok na početak pa na kraj jedan dugi zadatak od 1.054 ms (računalo, bez usporavanja).

**Prijedlog.** Ključne sličice (ImageBitmap) svakih N poteza po skici; pomak crta od najbliže sličice. Dulje crtanje razbiti po rAF-u, a u podržanim preglednicima prebaciti na OffscreenCanvas u Workeru.

**Prihvat.** Na radu s 5.000 poteza pomak klizača ne stvara zadatak dulji od 50 ms; slika nakon pomaka podudara se s crtanjem od početka (usporedba piksela).

**Veličina.** M

### P-020 · P1 · Točke rukopisa spremaju se kao JSON brojevi

**Problem i dokaz.** Compact11 sažima snimke studija, ali ne poteze: na radu s 4.668 poteza pack daje 5.444.473 B prema 5.444.392 B bez sažimanja. Smanjenje s 30,7 MB na 673 KB iz plana odnosi se na snimke studija, ne na rukopis.

**Prijedlog.** Kodirati točke delta zapisom i kvantizirati (npr. Int16 u desetinama piksela) u Uint8Array koji IndexedDB sprema binarno. Izvoz i otisci i dalje koriste prošireni oblik.

**Prihvat.** Zapis s 5.000 poteza u pohrani je barem 4 puta manji (za provjeru); round-trip daje iste točke unutar kvantizacije i isti otisak izvoza.

**Veličina.** M

### P-021 · P1 · Velik uvoz parsira se na glavnoj niti

**Problem i dokaz.** inspectCopy8 (devices.js:116) radi JSON.parse, Ink.validate, Papers.validate i Draft.validate na glavnoj niti za datoteke do 48 MB. Na radu od 5,19 MB samo JSON.stringify traje 39 ms, a Ink.validate 11 ms; za 48 MB i mobitel to je više sekundi blokiranog sučelja (za provjeru).

**Prijedlog.** Parsiranje i provjeru prebaciti u Worker (moduli Draft, Papers i Ink već nemaju DOM ovisnosti) uz traku napretka.

**Prihvat.** Uvoz datoteke od 40 MB ne blokira glavnu nit dulje od 100 ms; pogreška u Workeru daje istu poruku kao danas.

**Veličina.** M

### P-022 · P2 · Potrošnja memorije na iPhoneu nije izmjerena

**Problem i dokaz.** Na računalu je nakon rada s 4.668 poteza zauzeto 48,1 MB JS hrpe. Prijem izravnom vezom alocira cijeli Uint8Array do 48 MB (peer10.js:31), a uvoz drži cijelu datoteku i njezin JSON istodobno. iOS Safari ruši kartice pri manjem zauzeću (za provjeru).

**Prijedlog.** Mjerenje na iPhoneu i iPadu (Safari Web Inspector) za velik rad, prijem 40 MB i reprodukciju; po potrebi strujanje prijema u Blob dijelove.

**Prihvat.** Zapis mjerenja s modelom uređaja i verzijom iOS-a; nema rušenja kartice u tri scenarija.

**Veličina.** S

## Pristupačnost

### P-023 · P1 · Dodirni ciljevi manji od 44 px

**Problem i dokaz.** Izmjereno na 390 × 844: od 46 vidljivih kontrola na početnoj i u editoru 31 je uža ili niža od 44 px, npr. Navigacija 36 × 38, Zakreni ulijevo i udesno 35 × 33, Varijante 90 × 30, Svih 12 studija 86 × 30, reprodukcija na karticama 29 × 29, Tekst, Skica i Oboje 115 × 32, Nova bilješka 36 × 36, boje 34 × 44, Otvori platno 35 × 34. U dijalogu Studiji 41 od 54 kontrole je ispod 44 px.

**Prijedlog.** Token --hit: 44px; u @media (pointer: coarse) min-width i min-height za sve gumbe, a ikonama proširiti područje dodira preko ::before bez promjene izgleda.

**Prihvat.** Skripta iz dimnog testa na 390 × 844 i 820 × 1180 ne nalazi vidljivu kontrolu ispod 44 × 44 px (iznimke popisane i obrazložene).

**Veličina.** M

### P-024 · P1 · Fokus pri zamjeni sadržaja dijaloga

**Problem i dokaz.** Jedan <dialog> služi za sve (modal(), studio.js:402 do 407). Pri prvom otvaranju fokus ide na Zatvori, a nakon zatvaranja vraća se na pokretač (provjereno). Kad se sadržaj zamijeni unutar otvorenog dijaloga (replaceChildren), fokusirani element nestaje i fokus pada na body (za provjeru čitačem zaslona). Čitač ne najavljuje novi naslov.

**Prijedlog.** Nakon svake zamjene sadržaja fokus na naslov (tabindex=-1) ili prvu glavnu radnju; naslov u aria-live=polite; stog povratka fokusa.

**Prihvat.** Tipkovnicom: Studiji, zatim Connect, zatim Moji uređaji: fokus je uvijek unutar dijaloga i čitač najavljuje naslov svakog koraka.

**Veličina.** S

### P-025 · P1 · Vidljiv fokus nije dosljedan

**Problem i dokaz.** U 24 CSS datoteke :focus-visible se pojavljuje 6 puta, outline: 0 ili none 6 puta. Pri prolazu tipkovnicom polje "Pretraži projekte" nema ni outline ni box-shadow (izmjereno, vizualno za provjeru).

**Prijedlog.** Jedan globalni :focus-visible prsten (token boje i debljine) u temeljnom CSS-u; ukloniti lokalna outline: none.

**Prihvat.** Svaka kontrola dostupna tipkovnicom ima vidljiv fokus kontrasta barem 3:1 prema pozadini.

**Veličina.** S

### P-026 · P1 · Platno i studiji ne mogu se koristiti tipkovnicom

**Problem i dokaz.** board.js obrađuje tipkovnicu samo za Escape u uređivanju teksta (board.js:387). Kanvasi studija imaju samo aria-label "… · pregled" (npr. "Graf i geometrija · pregled"), bez tekstualnog ekvivalenta. Odabir, pomak, rotacija i brisanje objekata na platnu traže pokazivač.

**Prijedlog.** Platno: Tab kroz objekte, strelice pomiču, Shift i strelice mijenjaju veličinu, R rotira, Delete briše, uz najavu u aria-live. Studiji: svaka radnja na kanvasu ima ekvivalent u obrascu (dio već postoji u matematici i ekonomiji), a pregled ima tekstualni opis ili tablicu.

**Prihvat.** Cijeli tijek "dodaj tekst na platno, pomakni ga, obriši ga" moguć je samo tipkovnicom; čitač zaslona čita sadržaj grafa u ekonomiji kao tablicu.

**Dopuna.** Studio svoj opis slike (`describe`) daje kao rečenicu ili kao tablicu; `ispis.mjs` provjerava svaki studio koji ga ima.

**Veličina.** L

### P-027 · P2 · Reprodukcija nema tekstualni ekvivalent

**Problem i dokaz.** Povijest je kanvas s valnim prikazom (studio.js paintWave) i klizač s oznakom "Položaj u reprodukciji". Čitač zaslona ne zna što se dogodilo u kojem trenutku.

**Prijedlog.** Popis događaja (vrijeme, vrsta, skica) kao <ol> uz klizač; aria-valuetext na klizaču s vremenom i vrstom događaja.

**Prihvat.** Čitač zaslona na klizaču čita npr. "00:12, potez olovkom, skica 1".

**Veličina.** M

### P-028 · P2 · prefers-reduced-motion pokriva samo prijelaze

**Problem i dokaz.** studio.css:170 gasi transition, ali ne i animation; ostala pravila su lokalna (home11.css:211, sheets.css:28). U mirovanju aplikacija ne troši animacijske sličice (izmjereno: 0 rAF u sekundi na početnoj i u editoru).

**Prijedlog.** Globalno pravilo za animation-duration i animation-iteration-count u reduce, i provjera da se pregledi studija ne pokreću sami.

**Prihvat.** Uz reduce nema pokrenutih CSS animacija (document.getAnimations() prazan) ni samopokretnih pregleda.

**Veličina.** S

### P-029 · P2 · Sitan tekst u karticama studija i na kanvasima

**Problem i dokaz.** Na 1280 × 800 dijalog Studiji ima 12 tekstualnih elemenata ispod 12 px, Reprodukcija 10 (dio pokriva popravak odrezanih oznaka). Studiji crtaju na 600 × 360 pa skaliraju: na mobitelu je tekst osi u matematici oko 55 % izvorne veličine (snimka na 390 px).

**Prijedlog.** Najmanje 12 px u CSS-u; tekst na kanvasu crtati s minimalnom veličinom u CSS pikselima neovisno o skaliranju.

**Prihvat.** Nijedan tekst sučelja ispod 12 px; oznake osi čitljive na 390 px.

**Veličina.** S

### P-030 · P2 · Kontrast je dobar, osim razdjelnika

**Problem i dokaz.** Izračun kontrasta na 12 zaslona (početna, studiji, Connect, privatnost, uređaji, oporavak, reprodukcija, stablo, plan, postavke, editor, platno) nalazi samo znak "/" u vremenu reprodukcije s 3,44:1 (14 px).

**Prijedlog.** Razdjelnik označiti aria-hidden i posvijetliti; izračun kontrasta dodati u dimni test.

**Prihvat.** Dimni test ne nalazi tekst ispod 4,5:1 (ili 3:1 za velik tekst).

**Veličina.** S

## Mobitel i tablet

### P-031 · P1 · 68 različitih prijeloma rasporeda

**Problem i dokaz.** CSS ima 68 različitih @media upita (najčešći max-width: 735, 710, 380 px, uz 740, 730, 680, 600, 500, 360…). Rasporedi su ugođeni na pojedine uređaje, pa iPad Split View, Slide Over i Stage Manager daju neprovjerene širine. Na 320 px nema vodoravnog prelijevanja (izmjereno).

**Prijedlog.** Svesti na 3 do 4 prijeloma uz container queries za ploče; dimni test na 320, 375, 390, 507, 694, 768, 820, 1024, 1180 i 1440 px u obje orijentacije.

**Prihvat.** Nema vodoravnog prelijevanja ni preklapanja na svim širinama iz popisa; provjera na stvarnom iPadu u Split Viewu i Stage Manageru zapisana s modelom i verzijom.

**Veličina.** M

### P-032 · P1 · Virtualna tipkovnica obrađena samo u editoru teksta

**Problem i dokaz.** notebook.js:219 do 227 prati visualViewport samo za editor (klasa keyboard). Polja u dijalozima (naziv rada, mapa, pretraga, brojevi u studijima, kod prijenosa) nemaju prilagodbu, a viewport meta nema interactive-widget.

**Prijedlog.** interactive-widget=resizes-content u viewport meta (Chrome Android), dijalozi visine 100dvh s pomakom aktivnog polja u vidljivi dio, iste provjere na iOS-u.

**Prihvat.** Na iPhoneu i Android mobitelu aktivno polje u svakom dijalogu ostaje vidljivo iznad tipkovnice (zapis s uređaja).

**Veličina.** M

**Stanje.** Riješeno u kodu, čeka zapis s uređaja. `Tipkovnica13` (`src/js/pristup13.js`) prati `visualViewport` za svako polje u svakom otvorenom dijalogu, uključujući paletu naredbi: dok je tipkovnica otvorena dijalog zauzima samo vidljivi dio (`html.kbd13`, `--vvh13`), a polje se dovodi u sredinu; ako se raspored smanjuje sam (`interactive-widget=resizes-content` u viewport meti, Chrome na Androidu), polje se uz `scroll-margin` dovodi u vidljivi dio. Test `test/e2e/tipkovnica.mjs` oponaša oba načina (lažni `visualViewport`, smanjeni prozor) za pretragu projekata, naziv rada, mapu, oznake, brojeve u studiju (prvo i zadnje polje), kod prijenosa i paletu, uspravno i vodoravno. Ručne provjere na iOS Safariju i Androidu: `docs/PROVJERA-UREDAJI.md`, odjeljak "Virtualna tipkovnica".

### P-033 · P1 · Platno i studiji na mobitelu otvaraju se kao kartica s rubovima

**Problem i dokaz.** Na 390 × 844 Platno je kartica u dijalogu s kanvasom od oko 334 × 684 px (snimka), studiji isto. Na malom zaslonu rubovi i zaglavlje kartice uzimaju površinu za crtanje.

**Prijedlog.** Na uskim zaslonima prikaz preko cijelog zaslona (sheet) uz safe-area umetke; zaglavlje se skuplja tijekom crtanja.

**Prihvat.** Na 390 px površina za crtanje na Platnu barem 95 % širine; ništa nije ispod ureza ni trake za početni zaslon.

**Veličina.** M

### P-034 · P2 · Vodoravna orijentacija na mobitelu

**Problem i dokaz.** Na 844 × 390 radi bez prelijevanja (snimka), ali traka reprodukcije i alati uzimaju oko polovice visine.

**Prijedlog.** U vodoravnom položaju na niskim zaslonima sakriti traku reprodukcije dok se crta i prikazati je dodirom.

**Prihvat.** Na 844 × 390 površina za crtanje ima barem 60 % visine.

**Veličina.** S

### P-035 · P2 · Geste za poništavanje

**Problem i dokaz.** Poništavanje i ponavljanje dostupni su gumbima i Ctrl+Z (studio.js:343), ali ne i gestama koje studenti poznaju iz aplikacija za bilješke na tabletu.

**Prijedlog.** Dodir s dva prsta poništava, s tri ponavlja (samo kad olovka nije aktivna), uz isključivanje u postavkama. Uskladiti s paketom olovke i odbacivanja dlana.

**Prihvat.** Na iPadu dodir s dva prsta poništava zadnji potez i ne pomiče platno.

**Veličina.** S

## UX i tekstovi

### P-036 · P0 · U sučelju su interni nazivi verzija i riječ "prototip"

**Problem i dokaz.** Naslov kartice "Ductura Studio 11 · Projekti" (index.html:7), oznaka "Studio 11" u bočnoj traci (home11.js:300), naslovi dijaloga "Ductura Studio 11" (home11.js:279, profiles.js:33), "Plan razvoja Studija" s karticama V7 do V12 i tekstom "Radni prototip V11" (projects10.js:41 do 56), "Prototip ih ne šalje nastavniku" (studio.js, privatnost) i "Prototip ne šalje sadržaj" (connect.js).

**Prijedlog.** Naziv "Ductura Studio" bez broja; verzija samo u "O aplikaciji". "Plan razvoja" pretvoriti u "Vodič" bez oznaka verzija ili ukloniti. Rečenice s "prototip" zamijeniti stvarnim tvrdnjama ("Studio ne šalje ništa bez tvoje radnje").

**Prihvat.** Grep za "Studio 11", "V7" do "V12" i "rototip" u src/js i src/index.html ne nalazi tekst u sučelju.

**Veličina.** S

### P-037 · P1 · Isti pojam ima više naziva

**Problem i dokaz.** "Nova bilješka" (zaglavlje, 7 puta), "Novi projekt" (početna, 3), "Novi rad" (studiji, 2), "Prazna bilješka" (2); "Moja bilježnica" i "Moji projekti"; "Uvezi kopiju", "Uvezi bilješku", "Otvori kopiju s uređaja", "Privatna kopija bilježnice"; "Preuzmi" (33) i "Izvezi" (10) za istu radnju.

**Prijedlog.** Pojmovnik u docs/ (projekt, bilješka, skica, varijanta, kopija, paket) i zamjena u svim tekstovima; jedna riječ po radnji (npr. "Izvezi" za datoteku, "Preuzmi" samo kad se nešto skida).

**Prihvat.** Pojmovnik postoji; provjera teksta (skripta) ne nalazi zabranjene inačice.

**Veličina.** M

### P-038 · P1 · Funkcije glavne Ducture u samostalnom Studiju

**Problem i dokaz.** Studio i dalje nudi Obranu (defense.js), Mentorstvo s oglednim komentarima (mentor.js), Pristup nastavnika i Predloške za nastavnike, a traka dijaloga Studiji ima 8 kartica (Projekti, Studiji, Platno, Obrana, Mentorstvo, Portfelj, Predlošci, Connect). Arhitektura (2.2 i 2.3) kaže da mentor vidi samo ono što student uveze u Ducturu.

**Prijedlog.** Vlasnička odluka: što ostaje u Studiju (skice, varijante, reprodukcija, dijeljenje uz suglasnost), što se seli u Ducturu (obrana, mentorski uvid), što se skriva iza "Više". Zatim pojednostaviti navigaciju na Projekti, Studiji, Platno i Više.

**Prihvat.** Odluka zapisana u DECISIONS.md; navigacija ima najviše 4 glavne stavke; nijedan tekst ne obećava mentorski uvid izvan Ducture.

**Veličina.** M

### P-039 · P1 · Nema vođenja za novog korisnika

**Problem i dokaz.** Pri prvom otvaranju korisnik vidi dijalog s oglednom "Kućom na obali" i ispod njega editor s primjerom "Prva skica" (snimke na 390 i 1440 px). Nigdje se ne objašnjava da sve ostaje na uređaju, da treba dopustiti trajnu pohranu i raditi kopije, ni kako instalirati aplikaciju.

**Prijedlog.** Tri koraka pri prvom pokretanju, uz preskakanje: (1) što je Studio, (2) sve ostaje ovdje, trajna pohrana i kopije, (3) odaberi studio ili praznu bilješku. Zastavica u localStorage; ponovno dostupno iz "O aplikaciji".

**Prihvat.** Novi korisnik u najviše tri dodira od prvog otvaranja crta u praznoj bilješci (izmjereno u testu); vodič se ne prikazuje drugi put.

**Veličina.** M

### P-040 · P1 · Jedan dijalog bez povratka i bez tipke Natrag

**Problem i dokaz.** modal() zamjenjuje sadržaj istog dijaloga (studio.js:402 do 407). Dublji tijekovi (Connect, Moji uređaji, Šifrirana kopija) nemaju stog povratka, Escape zatvara sve, a tipka Natrag na Androidu i gesta na iOS-u nisu povezane s dijalogom (za provjeru u instaliranoj PWA).

**Prijedlog.** Stog prikaza u dijalogu s gumbom "Natrag" i history.pushState po koraku, tako da Natrag na Androidu vraća korak, a ne izlazi iz aplikacije.

**Prihvat.** Na Androidu u instaliranoj PWA Natrag u trećem koraku Connecta vraća na drugi korak; Escape zatvara samo dijalog.

**Veličina.** M

### P-041 · P2 · Poruke pogrešaka pri otključavanju su opće

**Problem i dokaz.** Otključavanje šifrirane kopije za svaku pogrešku piše "Provjeri kod i datoteku te koristi sigurnu stranicu ili lokalnu verziju." (connect.js:304). Uvoz JSON-a ima razlikovane poruke (devices.js:160), što je dobro.

**Prijedlog.** Razlikovati pogrešan kod (AES-GCM ne prolazi), pogrešnu vrstu datoteke (magični bajtovi), preveliku datoteku i nedostupan WebCrypto.

**Prihvat.** Svaki od četiri slučaja ima vlastitu poruku i sljedeći korak.

**Veličina.** S

### P-042 · P2 · Prazno stanje kad student nema vlastitih projekata

**Problem i dokaz.** "Moji projekti" bez vlastitih radova prikazuje ogledne projekte kao glavni sadržaj (home11.js:335 do 337), pa nije jasno da korisnik još nema ništa svoje.

**Prijedlog.** Jasna kartica "Još nemaš projekata" s gumbima Prazna bilješka i Odaberi studio, a ogledni projekti ispod pod naslovom "Primjeri".

**Prihvat.** Novi profil preglednika prikazuje prazno stanje s dvije radnje.

**Veličina.** S

### P-043 · P2 · Provjera pravopisa isključena u editoru

**Problem i dokaz.** Editor ima spellcheck="false" i autocorrect="off" (index.html, #editor), vjerojatno zbog čistoće zapisa povijesti. Student koji piše bilješke ne dobiva provjeru hrvatskog pravopisa.

**Prijedlog.** Postavka "Provjera pravopisa" (zadano uključeno), uz napomenu da ispravci preglednika ulaze u povijest kao obične izmjene.

**Prihvat.** Uključena postavka podcrtava pogreške; povijest ispravno reproducira ispravke.

**Veličina.** S

### P-044 · P2 · Otkrivanje funkcija

**Problem i dokaz.** Mnoge radnje dostupne su samo kroz dijalog Studiji i njegove kartice ili kroz "Plan razvoja". Nema pretrage radnji.

**Prijedlog.** Paleta naredbi (Ctrl+K i gumb na tabletu) s pretragom radnji i studija.

**Prihvat.** Svaka glavna radnja dostupna je iz palete; test otvara tri radnje kroz paletu.

**Veličina.** M

## Arhitektura koda i testovi

### P-045 · P0 · CI ne pokreće ni testove ni build

**Problem i dokaz.** .github/workflows/ci.yml ima samo secret-scan, dependency-review i ci-ok. npm test, npm run build i test/e2e/smoke.mjs pokreću se samo ručno, pa paralelni PR-ovi mogu pokvariti aplikaciju bez crvenog CI-ja.

**Prijedlog.** Novi posao: npm ci, npm test, npm run build, npx playwright install --with-deps chromium, node test/e2e/smoke.mjs; snimke kao artefakt; neuspjeh na svaku pogrešku u konzoli. Dodati ga u needs posla ci-ok.

**Prihvat.** PR s namjernom pogreškom u JS-u pada na CI-ju; snimke mob i desk dostupne kao artefakt.

**Veličina.** S

### P-046 · P0 · Test zaključavanja polazišta pada pri prvoj izmjeni koda

**Problem i dokaz.** test/build.test.mjs:27 do 33 traži da build bude jednak baseline/Ductura-Studio-v11.html. Prvi PR koji mijenja kôd mora ga ukloniti, a usporedni paketi (PWA, paket, olovka, popravci) sudarit će se na tom testu.

**Prijedlog.** Jedan mali PR koji uklanja test zaključavanja i istodobno uvodi regresijski skup V11 (sljedeća stavka); ostali paketi se na njega nadograđuju.

**Prihvat.** Test zaključavanja uklonjen u jednom PR-u; svi paketi prolaze npm test bez lokalnog brisanja testova.

**Veličina.** S

### P-047 · P0 · Regresijski skup V11 nije u repou

**Problem i dokaz.** Repo ima 3 testa, svi za build. Plan navodi programske provjere V10 i V11 (15.001 promjena sinkronizacije, 5.000 radnji na platnu, kompakcija 4.668 događaja, otisci, 3D izvoz, krugovi, višeglasje), a arhitektura (3.4) traži "cijeli regresijski skup V11" nakon svakog spajanja. 28 modula već se izvozi za Node (module.exports: board, bridge10, compact11, curate10, defense, design, devices, draft, engineering10, ink, labs, media, mentor, mesh, moments, papers, peer10, pro10, recovery11, replay11, revise, share11, signals10, sync11, tree11, versions, viewer, word).

**Prijedlog.** node:test skupovi: Draft.safe i validate, Papers.validate, Compact11 round-trip, Devices8.wrap i decrypt7, Peer10.signal i receive, Mesh.read granice, docxXML7 (zip bomba), Pro10.valid po studiju, Recovery11, sync11 s 15.001 promjenom. Dimni test proširiti na otvaranje svih 12 studija.

**Prihvat.** npm test pokriva barem navedene module; svaki ima test granica i odbijanja; vrijeme izvođenja ispod 60 s.

**Veličina.** L

### P-048 · P1 · Oko 370 globalnih imena i ovisnost o redoslijedu skripti

**Problem i dokaz.** Na vrhu 43 skripte deklarirano je oko 370 imena; 119 nosi nastavak verzije (7: 28, 8: 15, 9: 6, 10: 25, 11: 45), npr. commit8, privacy7, home11. Redoslijed iz index.html:219 je ugovor, a 60 provjera typeof X==='function' prikriva ovisnosti (npr. storeDoc zove syncChanged11 samo ako postoji, studio.js:356). Mrtvih funkcija po imenu nije nađeno.

**Prijedlog.** Prelazak na ES module u valovima (vidi stavku o planu objedinjavanja) uz popis globalnih imena u ESLint konfiguraciji kao prijelazni korak, tako da no-undef otkrije skrivene ovisnosti.

**Prihvat.** ESLint s popisom globala prolazi bez no-undef; broj globalnih imena pada po valu.

**Veličina.** L

### P-049 · P1 · Ista vrsta studija implementirana dvaput

**Problem i dokaz.** Matematika, programiranje, film, moda, medicina i ekonomija postoje i u Labs (labs.js, Labs.kinds) i kao Pro10 registracije u fields10.js. Krug, glazba i grafika imaju specialistFields (desk.js) i Pro10 (signals10.js, visualarts10.js). Postoje četiri registra: Design.modes, Media.fields, Labs.fields i Pro10. Dva CSV izvoza ekonomije: labs.js:213 (Scenariji.csv) i fields10.js:430.

**Prijedlog.** Jedno sučelje studija {id, naslov, initial, validate, paint, mount, export, migrate} i jedan registar; studije prebacivati jedan po jedan, uz migraciju spremljenih stanja.

**Prihvat.** Jedan registar; svaki od 12 studija ima jednu implementaciju; stari zapisi oba oblika otvaraju se.

**Veličina.** L

### P-050 · P1 · CSS: 24 sloja koji se nadjačavaju

**Problem i dokaz.** Mjerenje točnih selektora: 57 svojstava nadjačano je u kasnijoj datoteci, najviše workshop.css -> campus.css (30), studio.css -> notebook.css (13), workshop.css -> seven.css (7). Primjeri: #dialog[data-page=studios] width u campus.css pa seven.css, background u workshop.css pa seven.css; @media(max-width:735px) #app #studios padding, min-width i font-size u workshop.css pa seven.css; .studioCards max-height u seven.css pa eight.css; #contents .showExample padding u seven.css pa ten.css. ten.css ima 7 od 13 !important u projektu (npr. min-height:46px!important;font-size:16px!important i max-width:37%;font-size:12px!important). #contents se stilizira u 24 datoteke, #dialog u 18. Ukupno 361 različita heksadecimalna boja i samo 32 CSS varijable.

**Prijedlog.** Tokeni (boje, razmaci, radijusi, veličina dodira, tipografija) u jednoj datoteci; @layer base, components, studios kao prijelaz; zatim spajanje seven do ten u module kojima pripadaju (dialog, studios, editor), uz snimke prije i poslije.

**Prihvat.** Nema !important osim za [hidden] i reduce; nijedno svojstvo istog selektora nije definirano u dvije datoteke (skripta iz analize u CI-ju); vizualna regresija bez razlike.

**Veličina.** L

### P-051 · P1 · Lint i pravila koda

**Problem i dokaz.** Nema ESLinta ni formatera; kôd je zbijen (jednoslovna imena, više naredbi u retku), što otežava pregled PR-ova i sigurnosnu provjeru innerHTML-a.

**Prijedlog.** ESLint (flat config) s no-undef uz popis globala, no-restricted-properties za innerHTML, eqeqeq, no-implicit-globals; formatiranje novih modula.

**Prihvat.** npm run lint prolazi u CI-ju; novi kôd formatiran.

**Veličina.** S

### P-052 · P1 · Plan objedinjavanja u module

**Problem i dokaz.** Arhitektura (4.1) traži module home, notebook, canvas, replay, tree, share, sync, recovery i studios/*. Inline obrađivača događaja u HTML-u nema (0), što olakšava prelazak; rizik su skrivene veze preko globala i typeof provjera.

**Prijedlog.** Valovi: (1) čisti moduli bez DOM-a: draft, papers, ink, mesh, versions, compact11, peer10, kripto iz devices, uz testove; (2) sloj pohrane: initStorage i storeDoc iz studio.js, commit8 iz devices.js, recovery11, migracije; (3) ljuska: studio, notebook, sheets-ui, shelf, home11; (4) studiji jedan po jedan uz lijeno učitavanje; (5) dijeljenje, sinkronizacija i Connect. Build sklapa ES module u jedan samostalni HTML (esbuild kao razvojna ovisnost ili vlastiti mali sklapač).

**Prihvat.** Nakon svakog vala npm test, dimni test i regresija V11 prolaze; samostalni HTML i PWA rade iz istih izvora.

**Veličina.** L

### P-053 · P2 · Udvostručeni SVG id-ovi u index.html

**Problem i dokaz.** <symbol id="i-arrow10"> pojavljuje se 4 puta: jednom u glavnom spremniku ikona i po jednom unutar <defs> olovke, markera i gumice (index.html, alati). Gumica koristi gradijent url(#barrel) iz SVG-a markera. To je ostatak ranijeg krpanja.

**Prijedlog.** Ukloniti tri suvišna simbola i premjestiti gradijente u zajednički <defs>.

**Prihvat.** Nema udvostručenih id-ova u dokumentu (provjera u testu).

**Veličina.** S

### P-054 · P2 · document.execCommand u editoru

**Problem i dokaz.** notebook.js (4 puta) i sheets-ui.js (1) koriste zastarjeli document.execCommand za oblikovanje teksta.

**Prijedlog.** Dugoročno vlastiti model teksta preko beforeinput; kratkoročno izolirati sve pozive u jednu funkciju.

**Prihvat.** Svi pozivi kroz jednu funkciju; test oblikovanja (podebljano, popis, citat) prolazi.

**Veličina.** L

### P-055 · P2 · Build bez sažimanja i bez otisaka datoteka

**Problem i dokaz.** scripts/build.mjs samo kopira i umeće; nema sažimanja ni otisaka u nazivima, a verzija je ručni ?v=12 na svakoj poveznici (index.html). Za service worker i ažuriranja potrebni su nazivi s otiskom ili popis za predmemoriju.

**Prijedlog.** Build računa sha256 svake datoteke, upisuje ga u popis za service worker (kad paket PWA bude spojen) i po želji sažima JS i CSS.

**Prihvat.** Dva builda daju iste bajtove; izmjena jedne datoteke mijenja samo njezin otisak.

**Veličina.** M

### P-056 · P2 · Lokalni zapis pogrešaka

**Problem i dokaz.** Nema window.onerror ni unhandledrejection. Kad se nešto pokvari na studentovu uređaju, ne postoji trag koji bi on mogao poslati.

**Prijedlog.** Lokalni prsten zadnjih 50 pogrešaka (bez sadržaja rada) i gumb "Kopiraj izvještaj o pogrešci" u "O aplikaciji". Ništa se ne šalje automatski.

**Prihvat.** Namjerna pogreška pojavljuje se u izvještaju; izvještaj ne sadrži tekst ni poteze.

**Veličina.** S

### P-057 · P2 · Dokumentacija modela podataka

**Problem i dokaz.** Polja zapisa (revision8, lineage11, folder11, course11, exampleOrigin11, retakes, editions, mentoring, audit, links…) definirana su samo u Papers.validate i pack (papers.js:13 do 46).

**Prijedlog.** Dokument modela podataka uz JSON shemu lokalnog zapisa, povezan sa shemom v12 u ductura/.github.

**Prihvat.** Svako polje iz Papers.pack ima opis, vrstu i granice.

**Veličina.** S

## Studiji

### P-058 · P2 · Tehničko crtanje: tri dijela i ručne tolerancije

**Problem i dokaz.** Granica iz plana: parametarski primjer s tri dijela i ručnim tolerancijama; alati free, line, rect, circle, measure (profiles.js:3); izvoz OBJ i SVG u milimetrima (notebook.js:383).

**Prijedlog.** Tablice dosjeda ISO 286 umjesto ručnog unosa, hvatanje na krajeve i sjecišta, izvoz DXF za AutoCAD.

**Prihvat.** Odabir dosjeda H7/g6 daje granice iz tablice; DXF se otvara u besplatnom pregledniku DXF-a.

**Stanje (v13, djelomično).** `src/js/engineering10.js`: `iso(nazivna, razred)` računa granična odstupanja po ISO 286-1 iz tablica (nazivne mjere 1 do 500 mm, IT5 do IT12; osovine d, e, f, g, h, js, k, m, n, p; provrti D, E, F, G, H, JS), a odabir u izborniku „Dosjed provrta i osovine” (H7/g6, H7/h6, H7/k6, H7/p6, H8/f7, H7/f7, H7/n6, H9/d9) zamjenjuje ručni unos; „Ručno” ostaje. Uz čahuru i osovinu mogu se dodati do 6 dodatnih prstenova s razredom provrta H7, H8, H9 ili H11, a sučelje ispisuje vrstu dosjeda i najmanju i najveću razliku promjera za svaki par. „Izvezi DXF” piše R12 ASCII u milimetrima (LINE, CIRCLE, ARC, TEXT; sloj po dijelu): osni presjek, čeoni pogled i natpisi s dosjedima. Stari zapisi (bez `fit` i `more`) vrijede i crtaju se bajt po bajt jednako. Provjera: `test/tehnicko.test.mjs` (referentne vrijednosti, npr. 25 H7 = +21/0, 25 g6 = -7/-20; DXF čitljiv, brojevi entiteta i povrat koordinata; DXF je dodatno otvoren u ezdxf bez pogrešaka). Preostalo: rupe K, M, N, P, R, S i osovine r, s, t, u, DXF bez šrafura i kota u normiranom obliku.

**Stanje (hvatanje, v13).** U tehničkom studiju alati Pravac, Pravokutnik, Kružnica i Kota hvataju pokazivač na postojeće krajeve pravaca i kota, kutove pravokutnika, središta i četiri točke na obodu kružnica te sjecišta pravaca i stranica pravokutnika, unutar polumjera od 10 CSS px (olovka 12, prst 18; računa se u zaslonskim pikselima, pa ne ovisi o zumu). Pogodak ima prednost pred hvatanjem za mrežu i pred poravnanjem kuta; marker (kvadrat za kraj, kružnica s križićem za središte, X za sjecište) crta se na živom platnu i nikad se ne sprema. Isključivanje: držanje tipke Alt ili gumb „Hvatanje za krajeve i sjecišta” u traci alata (za dodir). Format zapisa se ne mijenja: hvatanje samo mijenja koordinate koje se spremaju. Geometrija je u čistom bloku `Hvatanje` u `src/js/profiles.js` (`keyPoints`, `segments`, `intersect`, `candidates`, `nearest`, `radius`); pokriva je `test/hvatanje.test.mjs`, a `test/e2e/regresija.mjs` crta crtu čiji se kraj hvata na kraj prve (i provjerava Alt i gumb). Kružnice se hvataju samo kao točke, ne kao crte (sjecišta pravca i kružnice nisu u ovom koraku); arhitektonski studio nije obuhvaćen.

**Stanje (vlastiti crtež u DXF-u, v13).** Crtež iz tehničkog i arhitektonskog studija izvozi se kao DXF iz izbornika izvoza („Nacrt za CAD (.dxf)”) i iz prozora „Mjere i mjerilo”. `src/js/dxf.js` (skupina `nacrt`, učitava se na zahtjev) piše tekstualni DXF R2007 (UTF-8) u stvarnim milimetrima, os Y prema gore, `$INSUNITS` 4. Pravac je LINE, kružnica CIRCLE, pravokutnik i prostorija zatvorena LWPOLYLINE, zid LWPOLYLINE sa stvarnom debljinom po osi, vrata LINE i ARC, kota pravi DIMENSION s blokom i vlastitim stilom (u arhitekturi mjeri u mm, a ispisuje u m), rukopis otvorena LWPOLYLINE, površina i naziv rada TEXT. Slojevi: KONTURE, KOTE, OSI, ZIDOVI, PROSTORIJE, VRATA, RUKOPIS, NASLOV. Mjerilo (1 : 20 do 1 : 200) mijenja samo visinu natpisa i oznaka, pa je nacrt uvijek u prirodnoj veličini. Nakon gumice izvoz nije ponuđen, kao ni SVG. Provjera: `test/dxf.test.mjs` (mjere izračunate ručno) i `test/e2e/cad.mjs` (crtanje i izvoz na 390 i 1280 px); datoteke iz preglednika otvorene su u ezdxf 1.4.5 (provjera bez pogrešaka, duljine i položaji jednaki crtežu) i u LibreCAD-u 2.2.0. U AutoCAD-u nije isprobano. Poznato: slova koja LibreCAD uzima za ovaj zapis nemaju đ, pa ga ondje crta kao znak koji nedostaje (tekst u datoteci je ispravan); debljina poteza rukopisa ne prenosi se.

**Stanje (STL, v13).** 3D prikaz uvozi STL (binarni i tekstualni) uz OBJ i izvozi svaki svoj model kao binarni STL u milimetrima: iz alata 3D model („Izvezi STL”), iz izbornika izvoza („Model za 3D ispis (.stl)”) te iz naprednog sklopa i ogledne kuće. `src/js/stl.js` (skupina `stl`, na zahtjev) spaja jednake vrhove, dijeli i udubljene plohe na trokute i okreće plohe prema van. Zidovi izlaze u mjerilu rada (može se promijeniti), kuća u 1 : 100. Granice uvoza: 12 MB, 32.000 trokuta, 40.000 vrhova; prekinuta datoteka, neispravna koordinata, prazan ili nedovršen zapis dobivaju poruku što nije u redu. Otvoren model (brid bez susjeda) ili krivo okrenute plohe daju upozorenje pri uvozu i izvozu. Provjera: `test/stl.test.mjs` (obujmi izračunati formulom), `test/e2e/cad.mjs`; iste datoteke pročitao je trimesh 5.2.6 (zatvorenost, smjer ploha, obujam). Ogledna kuća ima kutije koje se dodiruju po bridu, pa je trimesh ne smatra jednim zatvorenim tijelom; sučelje to napominje. Izvučeni likovi ostaju puni (krug unutar pravokutnika nije rupa). Nije isprobano u programu za pripremu 3D ispisa ni na pisaču.

**Stanje (uvoz DXF-a, v13).** Uvoz čita tekstualni DXF („Nacrt iz CAD programa”) i otvara ga kao novi crtež koji se može nastaviti u tehničkom crtanju ili arhitekturi. `src/js/dxfuvoz.js` (skupina `nacrt`, na zahtjev) prenosi LINE, CIRCLE, ARC, LWPOLYLINE, POLYLINE, TEXT te linearne i poravnate kote u stvarnoj veličini; jedinica se čita iz datoteke, a bez nje vrijede milimetri. Luk postaje izlomljena crta, a natpis slova od jedne crte jer zapis crteža nema tekst; zapis `ductura.skice.v1` nije promijenjen. Slojevi i boje se ne prenose. Sve ostalo (blokovi, elipse, šrafure, MTEXT, papirni prostor) broji se po vrsti i prikazuje prije uvoza. Granice: 8 MB, 6.000 poteza, 4 km; binarna, prekinuta ili oštećena datoteka dobiva poruku. Provjera: `test/dxfuvoz.test.mjs` (datoteku je napisao ezdxf 1.4.5), `test/e2e/cad.mjs`. Datoteka iz AutoCAD-a nije isprobana.

**Veličina.** M

### P-059 · P2 · Arhitektura: obilazak prolazi kroz zidove

**Problem i dokaz.** Granica iz plana: obilazak dopušta prolaz kroz zidove; najviše 4 etaže i 16 komada namještaja po etaži (engineering10.js:350).

**Prijedlog.** Sudar s zidovima u načinu obilaska (vrata ostaju prolazna), izvoz tlocrta u mjerilu kao PDF kroz ispis, izvoz OBJ cijele kuće.

**Prihvat.** U obilasku se ne može proći kroz zid, a kroz vrata može; test s oglednom kućom.

**Veličina.** M

### P-060 · P2 · Likovna umjetnost: RGB miješanje i tri sloja

**Problem i dokaz.** Granica iz plana: miješanje boja koristi RGB, pa plava i žuta ne daju zelenu kao boje. Tri sloja: Podloga, Motiv, Detalji (profiles.js:9).

**Prijedlog.** Suptraktivno miješanje (aproksimacija Kubelka-Munk ili vlastiti model; pripaziti na licence gotovih biblioteka), dodavanje slojeva, izvoz PNG-a po slojevima.

**Prihvat.** Plava i žuta daju zelenkast ton; moguće je barem 8 slojeva.

**Veličina.** M

### P-061 · P2 · Elektrotehnika: jedan idealni izvor i DC

**Problem i dokaz.** Granica iz plana: jedan idealni izvor, linearni otpori, pojednostavljena žaruljica (signals10.js, solve).

**Prijedlog.** Više izvora, kondenzator i zavojnica u ustaljenom stanju, kasnije AC; izvoz netliste SPICE.

**Prihvat.** Krug s dva izvora daje struje kao referentni proračun (test u Node-u).

**Stanje (v13, djelomično).** `solve` u `src/js/signals10.js` je modificirana analiza čvorova (Gaussova eliminacija s djelomičnim izborom stožera) s više naponskih izvora i strujnim izvorima; prvi izvor određuje masu. U istosmjernom ustaljenom stanju kondenzator je prekid (struja 0, napon se čita), a zavojnica kratki spoj (izvor od 0 V čija se struja računa; paralelno s izvorom daje kratki spoj kao i prije). Strujni izvor tjera zadanu struju iz plus priključka u krug. U paleti su novi elementi „+ Strujni izvor”, „+ Kondenzator” (1 nF do 1 F) i „+ Zavojnica” (1 nH do 1 kH); stari zapisi (V, R, L, S) rješavaju se i crtaju jednako, a u `validDC` se vrijednosti provjeravaju po tablici `spec`. SPICE (`Krug.cir`) ide kroz `Studiji.exporter('circuit-spice')` i sadrži I, C i L elemente; C program (`Krug.c`) uključuje strujne izvore i zavojnice, a kondenzator izostavlja. Provjera: `test/studiji13.test.mjs` (dva izvora, strujni izvor, kondenzator i zavojnica prema ručno izračunatim vrijednostima, a ako postoji `cc`, C program daje iste vrijednosti) i `node test/e2e/studiji.mjs dump/paint/diff` (stari i novi izgradnja: bez razlike). **Stanje (AC analiza).** Uz zadani DC krug sada postoji izmjenično ustaljeno stanje: izborna polja `s.ac={f}` (frekvencija 0,1 Hz do 1 GHz) i `ph` (faza u stupnjevima, samo za naponski i strujni izvor); stari zapisi bez njih rješavaju se i crtaju jednako kao prije. `solveAC(s,f)` u `src/js/signals10.js` je ista modificirana analiza čvorova u kompleksnoj aritmetici (R kao 1/R, kondenzator jωC, zavojnica kao grana s naponom jωL·I, izvori s amplitudom i fazom) i vraća amplitude i faze napona čvorova, napona i struja po elementu te srednju snagu; `sweepAC` daje frekvencijski odziv (80 točaka, tri dekade oko odabrane frekvencije) i crta se kao mali Bodeov dijagram amplitude u dB za odabrani element u ploči. Prekidač „Analiza: DC / AC”, polje frekvencije i faze izvora su u ploči kruga. SPICE izvoz dodaje `AC amplituda faza` izvorima i redak `.ac dec 20` samo kad je odabran AC; C program ostaje istosmjeran. Provjera: `test/studiji-ac.test.mjs` (RC niski propust na 1/(2πRC) daje -3 dB i -45°, serijski RLC na 1/(2π√LC) daje struju V/R u fazi i napon na C jednak Q·V, strujni izvor s fazom, validacija i netlista) te `node test/e2e/studiji.mjs dump/paint/diff`. **Stanje (prijelazna pojava).** Izborno polje `s.tran={t}` (trajanje 1 µs do 100 s; stari zapisi bez njega rješavaju se i crtaju jednako) uključuje prijelaznu pojavu, neovisno o DC/AC. `solveTransient(s,{tEnd,steps})` u `src/js/signals10.js` je ista modificirana analiza čvorova s fiksnim korakom h=tEnd/steps (najviše 2000 koraka): trapezna metoda, a prvi korak unazadni Euler jer trapezna metoda titra na skoku izvora. Kondenzator i zavojnica su vodljivost i strujni izvor (matrica je stalna, invertira se jednom po vrsti koraka). Početni uvjeti su nula (izvori se uključuju u t=0); V, A, R, žaruljica (kao otpor), C, H i S su obuhvaćeni. Kratki spoj izvora, singularan krug (npr. dva različita naponska izvora paralelno) i nedopušteni parametri vraćaju `error` s porukom, ne izuzetak. U ploči kruga gumb „Prijelazna pojava” uključuje odjeljak s poljem „Trajanje u s” i dva SVG grafa (napon i struja odabranog elementa kroz vrijeme, osi s oznakama i jedinicama) te tekstualnim opisom (najveća, najmanja i završna vrijednost). SPICE dodaje redak `.tran korak trajanje UIC` (UIC: nulti početni uvjeti, kao ovdje). Provjera: `test/studiji-tran.test.mjs` (RC punjenje i RL porast struje unutar 0,2 % od V odnosno I, serijski RLC pod- i nadkritično unutar 0,5 % od V, završna vrijednost jednaka DC rješenju, singularni slučajevi, validacija i netlista). Preostalo: ovisni izvori, stvarna žaruljica (otpor ovisan o temperaturi), izvor koji se mijenja u vremenu i početni uvjeti različiti od nule; izvan opsega AC analize ostaju i fazni dijagram (Bode faze), efektivne vrijednosti i C program za AC.

**Veličina.** L

### P-062 · P2 · Glazba: sintetizirani zvuk i četiri instrumenta

**Problem i dokaz.** Granica iz plana: snimaju se odsvirane note, reprodukcija koristi sintetizirani zvuk; izvoz MIDI (signals10.js, toMidi). Na iOS-u AudioContext traži dodir korisnika (za provjeru).

**Prijedlog.** Metronom i kvantizacija, uvoz MIDI-ja, kompenzacija kašnjenja pri snimanju.

**Prihvat.** Snimka uz metronom poravnava note na mrežu; uvezeni MIDI se reproducira.

**Stanje (v13, riješeno).** `src/js/signals10.js`: metronom (potvrdni okvir, naglasak na prvoj dobi takta, zvuk kroz Web Audio uz tempo u BPM) radi i tijekom snimanja, a snimanje uz metronom počinje s prvim otkucajem. Poravnanje je čista funkcija `quantize(notes, grid)` (mreža: šesnaestinka, osminka, četvrtina; trajanje najmanje jedna mrežna jedinica) i primjenjuje se na nove note pri snimanju ili gumbom „Poravnaj sve note”. Uvoz MIDI-ja je čista funkcija `parseMidi` (format 0 i 1, PPQ, uključivanje i isključivanje note, tempo iz meta događaja, running status, VLQ; note se slažu u raspon glazbenog studija), a datoteka se bira gumbom „Uvezi MIDI” (skriveno polje datoteke, kao drugdje u aplikaciji). Kompenzacija kašnjenja: postavka „Kašnjenje zvuka u ms” (`localStorage`, bez promjene sheme baze) i, kad ih preglednik javlja, `AudioContext.outputLatency` i `baseLatency` (ograničeno na 0,5 s) oduzimaju se od vremena snimljene note kroz čistu funkciju `compensate`. `AudioContext` se stvara i pokreće tek iz dodira ili tipke (`init()` u rukovatelju, zahtjev iOS-a). Provjera: `test/studiji13.test.mjs` (poravnanje, povratni put `toMidi` i `parseMidi`, format 1 s running statusom i VLQ razmakom, kompenzacija). Za provjeru na uređaju: stvarno kašnjenje na iOS-u i Androidu.

**Veličina.** M

### P-063 · P2 · Grafički dizajn: format 5:3 i sistemski fontovi

**Problem i dokaz.** Platno je 600 × 360 (visualarts10.js:266), a fontovi su Arial, Georgia i monospace (visualarts10.js:242). Izvezeni SVG ovisi o fontovima primatelja pa izgleda drukčije na drugom računalu.

**Prijedlog.** Formati A4, A3, kvadrat i 16:9; tekst u SVG-u pretvoriti u putanje ili ugraditi font; ispis u PDF kroz pregled ispisa.

**Prihvat.** SVG izgleda jednako na računalu bez DM Sansa; A4 ispis u mjerilu.

**Veličina.** M

Izvedeno: formati zadano 5:3 (stari zapisi bez ključa `format`), A4 i A3 uspravno i vodoravno, kvadrat i 16:9 (`formats`, `board` u `visualarts10.js`); papir je pravokutnik tog omjera u platnu 600 × 360, pa se stara stanja crtaju istim pikselima. Izvezeni SVG nosi mjeru u mm za A4 i A3, a za kvadrat 1080 × 1080 i za 16:9 1920 × 1080. Fontovi: odabrano je ugrađivanje, ne pretvaranje u putanje, jer tekst ostaje tekst (pretraživ, uređiv, oštar na svakom mjerilu), a datoteke fontova već su podskupovi (latinica i hrvatski znakovi). `embedCss` čita pravilo `@font-face` korištenih fontova (DM Sans 700, Literata 700) i svaki `url(...)` pretvara u base64 `data:` URI (datoteka dolazi iz predmemorije aplikacije; u samostalnoj HTML datoteci već jest `data:`), pa SVG nema vanjskih poveznica. Sistemski fontovi (Arial, Georgia, jednaka širina) ne ugrađuju se. Veličina izvezene stranice mjerena u Chromeu: 2,6 KB bez ugrađenih fontova, oko 28 KB uz jedan font, oko 52 KB uz oba. Izvoz „Sve stranice” ugrađuje fontove jednom (u prvu stranicu) i HTML ima `font-src data:`. Ispis u PDF: „Sve stranice” sprema HTML u kojem `@page` ima veličinu papira (`printCss`: A4 210 × 297 mm, A3 297 × 420 mm, vodoravno obrnuto, kvadrat 210 × 210 mm, 16:9 297 × 167 mm) bez margina i svaka stranica je jedan list u mjerilu 1:1; u pregledniku Ispis, odredište „Spremi kao PDF”, mjerilo 100 % (bez „Prilagodi”), margine „Nema”. Testovi: `test/studiji13.test.mjs` (računanje formata, `printCss`, ugrađeni font). Preostalo: provjera stvarnog PDF-a na iOS-u (za provjeru), a izbor formata u izvezenom HTML-u nema zaslonski pregled u mm.

### P-064 · P2 · Matematika: neuređen zapis jednadžbe

**Problem i dokaz.** Snimka na 390 px pokazuje "y = 1x² + 0x − 2" umjesto "y = x² − 2". Koeficijenti su ograničeni na -10 do 10 (fields10.js:96), a rukopis ostaje crtež.

**Prijedlog.** Uredno oblikovanje (bez 1x, bez + 0x, minus umjesto + -), više funkcija (eksponencijalna, logaritamska, trigonometrijske), izvoz u LaTeX.

**Prihvat.** Za a=1, b=0, c=-2 prikaz je "y = x² − 2"; test oblikovanja za 20 slučajeva.

**Veličina.** S

**Stanje (v13, riješeno).** Oblikovanje je čista funkcija u `Format13` (`src/js/podaci/format13.js`): bez "1x" i "+ 0x", pravi minus "−" umjesto "+ -", decimalni zarez, a za a=1, b=0, c=-2 prikaz je "y = x² − 2". Isto oblikovanje koristi platno studija i LaTeX izvoz. Dodano: eksponencijalna (`a e^(bx) + c`), logaritamska (`a ln(x + b) + c`, definirana za x > −b; izvan područja graf ima prekid, a očitanje piše "nije definirano") i kosinusoida (`a cos(bx) + c`) kao vrijednosti `fn` 4, 5 i 6; stari zapisi (`fn` 0 do 3) vrijede i crtaju se bajt po bajt jednako (`node test/e2e/studiji.mjs dump/paint/diff`: sve slike jednake). Izvoz: "Kopiraj LaTeX" i novi "Spremi .tex" (`Jednadzba.tex`, okruženje `equation`). Tekstualni ekvivalent grafa (`pristup13.js`) poznaje nove vrste. Provjera: `test/studiji13.test.mjs` (tablica zapisa, vrijednosti i područje definicije, LaTeX, stare vrijednosti nepromijenjene).

**Nastavak (prvi dio: računski stroj).** Tri čiste skripte u skupini `polja`, bez DOM-a: `izraz14.js` (parser vlastitih funkcija bez `eval`, decimalni zarez i točka, množenje bez znaka, hrvatski nazivi `tg`, `ctg`, `arctg`, `sh`, po dijelovima zadane funkcije `ako(x<0; -x; x)`, poruke o pogrešci s mjestom, simbolička derivacija s pojednostavljenjem, Taylorov polinom s točnim razlomcima, LaTeX), `analiza14.js` (nultočke, ekstremi, infleksije, polovi, rupe, skokovi i rubovi domene, limesi, asimptote, integral s ocjenom pogreške, uzorkovanje krivulje) i `matrice14.js` (točni razlomci `BigInt`, determinanta, inverz, rang, eliminacija s koracima, linearni sustavi). Sve se traži samo na zadanom intervalu; limes, integral i popis koji se ne mogu pouzdano utvrditi javljaju se kao takvi, bez brojke. Provjera: `test/matematika14.test.mjs` uspoređuje s vrijednostima iz SymPyja i mpmatha (`test/pomocno/matematika14.py` ispisuje `test/fixtures/matematika14.json`). Sučelje je u drugom dijelu.

**Nastavak (drugi dio: sučelje).** `racun14.js` (stanje `racun` unutar zapisa studija, računi pojedinih alata, slika na platnu) i `matematika14.js` (upravljanje). Do šest zapisa odjednom: y = f(x), jednadžba, parametarska i polarna krivulja; slova postaju klizači, g može pozvati f(x) i f'(x). Prst ili miš pomiče graf i točku, dva prsta i kotačić mijenjaju mjerilo, olovka piše. Alati: točka s tangentom i normalom, ispitivanje funkcije, određeni integral i površina između krivulja (s primitivnom funkcijom kad je pravila daju, provjerenom derivacijom), Taylorov polinom, limes, sjecišta, tablica vrijednosti s CSV-om. Matrice do 5 × 5 u točnim razlomcima sa svakim korakom eliminacije. Izlaz: PNG, LaTeX, .tex, bilježnica i platno. Zapisi prve inačice (`a`, `b`, `c`, `fn`, `x`, `ink`) otvaraju se u starom sučelju i crtaju istim kodom; gumb „Otvori u novom računu” ih pretvara, a poništavanje vraća. Na mobitelu graf ostaje vidljiv dok se mijenjaju klizači. Granice, ispisane i u sučelju: pretražuje se samo prikazani raspon osi x, limes je brojčana procjena, nepravi integral se ne računa. Nije izvedeno: 3D plohe. Provjera: `test/racun14.test.mjs`, `test/e2e/matematika.mjs` (1280, 390 i 320 px).

Poznata granica nultočki: razvijen polinom 8. do 10. stupnja s više bliskih višestrukih nultočki i velikim koeficijentima može izgubiti nultočku, jer je vrijednost ondje ispod pogreške zaokruživanja. Od 500 slučajnih polinoma to se dogodilo u 7; u 6 se ispisuje upozorenje, u jednom ne: `136448296875x^10+3655270698750x^9+...` s nultočkama −40/9 i −48/11. Isto se dogodi kad su dvije nultočke unutar jednog koraka mreže (širina prikaza podijeljena s 1200), na primjer −7/5 i −√2 na prikazu širine 40. Točno rješenje bilo bi rastavljanje polinoma cjelobrojnom aritmetikom.

### P-065 · P2 · Programiranje: kôd se ne izvršava, pregled reže retke

**Problem i dokaz.** Granica iz plana: kôd se ne izvršava. Pregled crta samo 11 redaka i najviše 56 znakova po retku (fields10.js:138 do 147); do 12 datoteka (fields10.js:131).

**Prijedlog.** Pregled s pomicanjem i prelamanjem; neobavezno izvršavanje JavaScripta u izoliranom Workeru bez mreže; Python kroz Pyodide samo kao dodatak koji se preuzima na zahtjev (velik paket).

**Prihvat.** Datoteka od 200 redaka i 120 znakova vidljiva je u pregledu; tekst "ne izvršava se" ostaje točan dok izvršavanje nije uključeno.

**Veličina.** L

**Stanje (djelomično).** JavaScript se izvršava u Blob radniku iz kojeg se prije koda ukloni sve osim popisa dopuštenog (`src/js/py-pokretac.js`, sučelje `src/js/py-sucelje.js`): Pokreni (Ctrl+Enter) i Zaustavi, ispis i `console.table`, `prompt()`, `readFile()` za datoteke projekta, pogreška s retkom i kratkim objašnjenjem, tri zadatka za vježbu. Ispis zadnjeg pokretanja sprema se skraćen uz kod i crta u okviru; stara stanja vrijede bez promjene. Otvaranje datoteke nikad ne pokreće kod. Odluka, mjerenja i dokaz izolacije: `docs/IZVRSAVANJE.md`. Provjera: `test/py-pokretac.test.mjs`, `test/e2e/pokretanje.mjs`. SQL (SQLite u WebAssemblyju) je dodatak od 0,75 MB koji se preuzima na klik s vlastite adrese, provjerava otiskom, radi bez mreže i može se ukloniti; datoteke `.csv` postaju tablice. Zbog njega CSP dopušta `'wasm-unsafe-eval'`. Python (Pyodide, 13,4 MB) i paketi numpy, pandas i matplotlib (17,1 MB) dodaci su na isti način: `input()`, pogreška s retkom i objašnjenjem, grafikoni u bilježnicu, otvaranje IPYNB-a. Preostaje: provjera na stvarnom iPhoneu i iPadu.

**Python i WebKit (mjereno 22. 12. 2026., uzrok nije utvrđen).** Python se u WebKitu ne nudi. Mjereno u CI-ju (ubuntu-24.04, Playwright WebKit 26.0, izgradnja 2227, `WEBKIT_SKIA_ENABLE_CPU_RENDERING=1`), ponavljanjem `test/e2e/python.mjs`. To nije stvarni Safari: na Macu, iPhoneu ni iPadu ništa nije mjereno.

| Postavka (cijeli python.mjs) | Izgubljena stranica / prolazi |
| --- | --- |
| bez izmjena, prvi krug | 3 / 28 (uz to jedan prekid Pyodidea, `Unreachable code`) |
| bez izmjena, drugi krug | 2 / 5 |
| `JSC_useDFGJIT=false JSC_useFTLJIT=false` | 6 / 13 |
| `JSC_useOMGJIT=false` | 2 / 10 |
| `JSC_useBBQJIT=false` | nije mjerljivo: svaki prolaz prešao je 600 s |

- Pad je najčešće u dijelu s unosom na širokom prikazu, a viđen je i na drugim koracima. U svakoj pročitanoj jezgrenoj datoteci pala je nit Web Workera (`WebCore: Worker`) u web procesu: 8 puta SIGABRT, 2 puta SIGSEGV (u `libWPEWebKit`, oba bez DFG i FTL razina). Knjižnica nema simbole, pa se funkcija ne vidi.
- Samo prvi dio s unosom (mobilni prikaz): 0 padova u oko 290 prolaza, uključujući prolaze bez DFG i FTL razina i bez softverskog iscrtavanja.
- Isključeno kao nužan uvjet: DFG i FTL razine (pada i bez njih); pad se javlja i uz softversko iscrtavanje, koje je uklonilo raniji grafički pad. Nije isključeno: BBQ i OMG razine, količina memorije (vrh web procesa 0,7 do 1,4 GB; pad je viđen i pri 0,7 GB), greška u JavaScriptCoreu ili u Pyodideu. Nema zapisa jezgre Linuxa o manjku memorije.
- Raniji pad testa (`0 !== 2` nakon uvoza pandasa) bio je test koji nije provjeravao stanje pokretanja; poruka `null reference` iz Pyodidea pripada mu po pretpostavci, ne po zapisu.
- Ponavljanje: privremeni tijek i skripte su u povijesti grane `claude/admiring-edison-0sgkqj` (`.github/workflows/istraga.yml`, `test/istraga/py.mjs`; petlja po 22 minute, zapis memorije svakih 200 ms, gdb nad jezgrom).
- Sigurnost koda kad proces stranice nestane (provjereno samo u Chromiumu, 16 slučajeva, `Page.crash`, datoteka `.js`): kod je ostao u svih 8 slučajeva nakon Pokreni (i usred beskonačne petlje) i u sva 4 slučaja 400 ms ili kasnije nakon tipkanja. Unutar otprilike 350 ms od zadnje izmjene ta se izmjena gubi (spremanje s odgodom). U WebKitu nije izmjereno.
- Prije nego što se Python vrati u WebKit: prolaz na stvarnom iPhoneu i iPadu.

### P-066 · P2 · Film i animacija: bez zvuka i izvoza videa

**Problem i dokaz.** Kadrovi, redoslijed i trajanje postoje (fields10.js:216), ali sekvenca se ne može izvesti kao video ni uz zvuk.

**Prijedlog.** Izvoz animatika u WebM preko canvas.captureStream i MediaRecorder; dodavanje zvučne podloge.

**Prihvat.** Sekvenca od tri kadra izvozi se kao WebM jednakog trajanja.

**Veličina.** M

### P-067 · P2 · Modni dizajn: kroj nije u mjerilu

**Problem i dokaz.** Do 12 komada s cjelobrojnim parametrima (fields10.js:273); kroj se prikazuje kao ilustracija, ne kao krojni arak.

**Prijedlog.** Izvoz krojnog arka u stvarnom mjerilu (SVG u milimetrima, ispis A4 s oznakama spajanja).

**Prihvat.** Ispisan kontrolni kvadrat od 10 cm mjeri 10 cm.

**Veličina.** M

### P-068 · P2 · Medicina: 14 oznaka na jednoj shemi

**Problem i dokaz.** Najviše 14 oznaka (fields10.js:324) na obrazovnoj shemi tijela; postoji prikaz bez oznaka.

**Prijedlog.** Način provjere znanja (skrivene oznake, upiši naziv), vlastita slika kao podloga, jasna napomena da nije za kliničku uporabu.

**Prihvat.** Kviz s 10 oznaka broji točne odgovore; vlastita slika može se označiti.

**Veličina.** M

### P-069 · P1 · Ekonomija: CSV se u hrvatskom Excelu otvara u jednom stupcu

**Problem i dokaz.** Oba izvoza (fields10.js:430 i labs.js:213) koriste zarez kao razdjelnik i točku kao decimalni znak. Hrvatske postavke Excela očekuju točku sa zarezom i decimalni zarez. Granica iz plana: do 12 razdoblja.

**Prijedlog.** Razdjelnik ; i decimalni zarez (ili izbor pri izvozu), jedan izvoz umjesto dva, više od 12 razdoblja.

**Prihvat.** CSV se u Excelu s hrvatskim postavkama otvara u ispravnim stupcima s brojevima (provjera na računalu s Excelom).

**Veličina.** S

## Funkcije samostalne aplikacije

### P-070 · P1 · Izvoz i uvoz cijele bilježnice

**Problem i dokaz.** Šifrirana kopija radi po radu (lockedCopy8, devices.js:83 i dalje). Nema jedne arhive svih radova, mapa, postavki i kontrolnih kopija, a bez nje promjena uređaja ili prelazak s HTML-a na PWA traži desetke koraka.

**Prijedlog.** Šifrirana arhiva cijele bilježnice (svi radovi, mape, prikvačeno, postavke; kontrolne kopije neobavezno), uvoz s pregledom i spajanjem po otiscima (Devices8.match već postoji).

**Prihvat.** Izvoz i uvoz 20 radova daje iste radove, otiske i broj događaja; ponovni uvoz ne stvara duplikate.

**Veličina.** M

### P-071 · P1 · Ažuriranja aplikacije i verzija

**Problem i dokaz.** Aplikacija nema vidljivu verziju osim "Studio 11" u nazivu, ni zapis promjena. Kad service worker bude spojen, nova verzija može se učitati usred crtanja.

**Prijedlog.** Na service worker (paket PWA) dodati: obavijest "Nova verzija je spremna" s osvježavanjem tek na potvrdu i nikad tijekom crtanja ili reprodukcije, pokretanje migracija prije prvog prikaza, verziju i kratke bilješke o izdanju u "O aplikaciji".

**Prihvat.** Nova verzija ne osvježava stranicu bez potvrde; nakon osvježavanja migracija prolazi i rad je netaknut.

**Veličina.** M

### P-072 · P1 · Otvaranje datoteka i primanje dijeljenja

**Problem i dokaz.** Paket PWA dodaje manifest, ali Studio ne može otvoriti .ductura ili .json dvoklikom niti primiti sliku iz sustavnog izbornika "Podijeli".

**Prijedlog.** U manifest dodati file_handlers (Chromium na računalu) i launch_handler, a za Android share_target za slike i tekst u novu bilješku. Na iOS-u to nije podržano, pa ostaje "Uvezi datoteku"; to napisati u pomoći.

**Prihvat.** Na Windowsima dvoklik na šifriranu kopiju otvara Studio s pregledom uvoza; na Androidu slika iz galerije stiže u novu bilješku.

**Veličina.** M

### P-073 · P1 · Web Share API za sve izvoze

**Problem i dokaz.** navigator.share koristi se samo za šifriranu datoteku i nešifrirani JSON (connect.js:133, devices.js:107). PNG, SVG, PDF, CSV, MIDI, IPYNB i paket za Ducturu samo se preuzimaju, što je na iPhoneu nespretno.

**Prijedlog.** Jedna funkcija izvoza: ako je canShare({files}) istinit, ponuditi "Podijeli" i "Spremi", inače preuzimanje.

**Prihvat.** Na iPhoneu svaki izvoz nudi sustavni izbornik dijeljenja.

**Veličina.** S

### P-074 · P1 · Brisanje svih podataka

**Problem i dokaz.** Nema radnje koja briše sve lokalne podatke Studija (grep deleteDatabase i localStorage.clear: 0). Za privatnost i predaju uređaja to je potrebno.

**Prijedlog.** "Obriši sve podatke Studija" u postavkama: dvostruka potvrda, ponuda izvoza prije brisanja, brisanje obje baze, ključeva u localStorage i predmemorije service workera.

**Prihvat.** Nakon brisanja IndexedDB i localStorage ishodišta su prazni, a aplikacija se otvara kao nova.

**Veličina.** S

### P-075 · P2 · Pretraga sadržaja studija i platna

**Problem i dokaz.** Pretraga projekata pretražuje naziv, kolegij, mapu, studio i tekst bilješke (home11.js:339), ali ne tekst na platnu, nazive kadrova, oznake u medicini ni kôd.

**Prijedlog.** Indeks teksta po projektu koji uključuje platno i stanja studija; isticanje pogotka i skok na mjesto.

**Prihvat.** Pretraga za riječ iz koda u studiju programiranja nalazi projekt i otvara datoteku.

**Stanje.** Pretraga za kôd u studiju programiranja opet navodi datoteku („Kod · mjerenja.py”) i otvara je. Nakon P-049 (#104, #117) studio programiranja sprema `{kind:'pro10',mode:'code',state:{i,files}}`, a `sources13` je poznavao samo stari oblik `kind:'code'`, pa je pogodak završio u općenitom „Studio” izvoru bez skoka na datoteku. `test/e2e/ux13.mjs` (sada u `npm run test:e2e`, traje oko 45 s) to je uhvatio; skok sada provjerava `state.i`.

**Veličina.** M

### P-076 · P2 · Oznake uz mape

**Problem i dokaz.** Projekt može biti u jednoj mapi (folder11, najviše 100 znakova, papers.js:28).

**Prijedlog.** Više oznaka po projektu i filtriranje po oznaci na početnoj.

**Prihvat.** Projekt s dvije oznake pojavljuje se pod obje.

**Veličina.** M

### P-077 · P2 · Svijetla tema

**Problem i dokaz.** Sučelje je samo tamno; "Svijetli papir" mijenja samo papir (studio.js:449). Nema prefers-color-scheme.

**Prijedlog.** Nakon uvođenja tokena (stavka o CSS-u) svijetla tema i praćenje sustavne postavke.

**Prihvat.** Obje teme prolaze provjeru kontrasta u dimnom testu.

**Veličina.** L

### P-078 · P2 · Drugi jezici

**Problem i dokaz.** Tekst sučelja zapisan je izravno u kodu (više od 500 poziva el, btn, opt i toast s tekstom), a datumi koriste hr-HR na 30 mjesta.

**Prijedlog.** Rječnik tekstova i pomoćna funkcija t(); engleski kao drugi jezik za studente na razmjeni.

**Prihvat.** Prebacivanje na engleski ne ostavlja hrvatski tekst u glavnim tijekovima.

**Veličina.** L

### P-079 · P2 · Ispis bilješke

**Problem i dokaz.** Glavna aplikacija nema @media print (postoji samo u izvezenim HTML-ovima), pa ispis daje snimku tamnog sučelja.

**Prijedlog.** Stil ispisa: tekst bilješke i umetnute skice na bijeloj podlozi, bez alata.

**Prihvat.** Ispis bilješke s dvije skice daje čitljiv dokument bez elemenata sučelja.

**Dopuna.** Crteži studija ispisuju se kao slike (do 1.900 px) na svom mjestu u tekstu ili pod „Skice”, s naslovom i oznakom „navedeno: iz AI alata” gdje vrijedi. Upit i podaci iz kojih je slika nastala ne idu u ispis. Naredba „Ispiši bilješku” prije ispisa učita potrebne studije; ako ih ispis iz preglednika ne dočeka, na mjestu slike to piše. Crteži na platnu nisu dio ispisa bilješke.

**Veličina.** M

### P-080 · P2 · Prečaci na tipkovnici

**Problem i dokaz.** Postoje Ctrl+Z, razmak, strelice i Escape (studio.js:337 do 348).

**Prijedlog.** Ctrl+Shift+Z ponovi, Ctrl+N nova bilješka, P, M i E za alate, [ i ] za debljinu, ? za popis prečaca.

**Prihvat.** Popis prečaca otvara se tipkom ?; svi rade izvan polja za unos.

**Veličina.** S

### P-081 · P2 · PDF kao podloga za bilješke

**Problem i dokaz.** Uvoz prihvaća PNG, JPEG, WebP, OBJ i tekst (imports.js:8 do 12). Studenti na tabletu najčešće pišu po slajdovima predavanja u PDF-u.

**Prijedlog.** Uvoz PDF-a kao niza podloga (lokalno, npr. pdf.js uz provjeru licence Apache 2.0 i veličine), po stranicu jedna skica.

**Prihvat.** PDF od 20 stranica uvozi se kao 20 skica po kojima se može pisati olovkom.

**Veličina.** L

**Stanje (riješeno u kodu, čeka probu na iPadu).** Uvezi datoteku, PDF predavanja: svaka stranica postaje list na kojem piše olovka, prst ili miš, najviše 100 stranica po bilješci (raspon se bira). Stranica je podloga: gumica i poništavanje diraju samo rukopis, a PDF rad uvijek ima svijetli papir. Izvoz: PDF s bilješkama, PNG po listu, ispis, paket `.ductura` (blok Slika po stranici) i šifrirana kopija.

- *Pogled.* Uspravna stranica otvara se po širini (na računalu najviše 860 px) od vrha; vodoravni slajd ostaje cijeli ako je i tako dovoljno velik. Pomiču je dva prsta, kotačić, strelice gore i dolje te Page Up i Page Down. Traka na papiru ima prethodnu i sljedeću stranicu te prekidač cijela stranica ili širina, a povlačenje s dva prsta preko ruba okreće list. Zum ostaje na sljedećoj stranici. Obične skice otvaraju se kao i prije.
- *Biblioteka.* pdf.js 6.5.438 (Apache 2.0, točna inačica u `package.json`, licence u THIRD-PARTY-NOTICES.md, u "O aplikaciji" i na početku `js/pdfjs.js`). Radi pod nepromijenjenim CSP-om: bez evala i bez wasma (JPEG 2000 i JBIG2 rade JS inačicama), Worker iz Blob URL-a, bez dohvata s mreže. Datoteka ima 2,34 MB (742 kB gzip), učitava se tek uz prvi PDF, a service worker je sprema pri instalaciji pa uvoz radi i bez mreže. Samostalni HTML je zato veći za 2,4 MB.
- *Slike umjesto izvornog PDF-a.* Bilješka čuva sliku stranice (2.200 px po duljoj strani), ne PDF. Izmjereno na izmišljenim predavanjima od 20 stranica: tekst A4 135 kB, slajdovi sa slikama 117 kB po stranici, 100 stranica 18 MB. Izvorni PDF je manji (75 kB i 1,8 MB), ali bi svako otvaranje, sličica, kopija i izvoz tražili biblioteku od 2,3 MB, a paket i starije kopije ne bi se mogli prikazati bez nje. Tekst od 7 točaka čitljiv je na zumu 2x.
- *Pohrana.* Baza ostaje v3. Svaka stranica je zaseban segment dnevnika poteza, pa novi potez i poništavanje ne prepisuju slike. Kontrolne kopije Oporavka dijele jedan skup slika po radu. Slike jedne bilješke su ograničene na 28 MB da stanu u kopiju bilježnice (40 MB po radu) i u šifriranu kopiju (48 MB); ostatak PDF-a korisnik na upit uvozi kao drugu bilješku.
- *Nepouzdan ulaz.* Skripte, privici, poveznice i XFA obrasci se ne čitaju, tekst iz PDF-a ne ulazi u DOM. Granice: 50 MB, 100 stranica, 20.000 točaka po strani, 30 s po stranici. Zaključan PDF traži lozinku (ne sprema se), oštećen daje poruku.
- *Granice.* Tekst stranice nije moguće pretraživati ni označiti, poveznice ne rade, a kineski, japanski i korejski tekst bez ugrađenog fonta može nedostajati.

### P-082 · P2 · Omot za računalo (Tauri ili Electron)

**Problem i dokaz.** Connect za računalo trenutačno se pokreće skriptama Projekt.cmd i Projekt.command (bridge10.js:155).

**Prijedlog.** Odluka: Tauri (manji, sustavni WebView) koji objedinjuje Studio i Connect u jednu aplikaciju za Windows i macOS, ili zadržati PWA uz zaseban Connect. Zapis odluke s veličinom, potpisivanjem koda i ažuriranjem.

**Prihvat.** Zapis odluke u DECISIONS.md s usporedbom veličine, potpisivanja i ažuriranja.

**Veličina.** L

### P-083 · P2 · Trgovine aplikacija (Capacitor ili TWA)

**Problem i dokaz.** Arhitektura spominje omot za trgovine kao kasniju mogućnost.

**Prijedlog.** Procjena: Android preko TWA (Bubblewrap) uz postojeću PWA; iOS preko Capacitora uz rizik smjernice 4.2 o minimalnoj funkcionalnosti, oznake privatnosti i trajnost pohrane u WKWebViewu.

**Prihvat.** Procjena s troškom, rizicima i preporukom zapisana prije bilo kakvog razvoja.

**Veličina.** M

## Usklađenost

### P-084 · P0 · Izjava o privatnosti i popis lokalno spremljenih podataka

**Problem i dokaz.** Studio obrađuje podatke samo na uređaju, ali izvozi mogu sadržavati osobne podatke: imena u komentarima i mentorstvu, nazive vanjskih datoteka (links[].name, papers.js:15), otiske izvornih datoteka i obrisane dijelove. Za pilot s fakultetom treba kratka izjava što se sprema, gdje, što ide u koji izvoz i kako se sve briše.

**Prijedlog.** Stranica "Privatnost" u aplikaciji i u repou: nema telemetrije ni mreže, popis pohrana (IndexedDB ductura.skice.v1, baza Oporavka, ključevi u localStorage), sadržaj svake vrste izvoza, brisanje (stavka "Brisanje svih podataka"). Pravna provjera teksta.

**Prihvat.** Izjava dostupna iz "O aplikaciji"; za svaki izvoz popisano što sadrži; pregledao odgovorni za zaštitu podataka (zapis).

**Veličina.** S

### P-085 · P1 · Licence i "O aplikaciji"

**Problem i dokaz.** DM Sans je pod OFL-om i licenca se umeće u samostalni HTML (scripts/build.mjs:16 do 19, src/fonts/OFL.txt). Repo nema LICENSE za samu aplikaciju, nema popisa komponenti trećih strana, a u sučelju nema prikaza licenci. Serifni font koji se dodaje također traži svoju licencu.

**Prijedlog.** LICENSE (odluka vlasnika), THIRD-PARTY-NOTICES s fontovima i svakom budućom bibliotekom, prikaz u "O aplikaciji"; test da build uključuje sve licence.

**Prihvat.** Svaka ugrađena komponenta ima licencu u buildu i u sučelju.

**Veličina.** S

### P-086 · P1 · Zakonska pristupačnost za javna sveučilišta

**Problem i dokaz.** Ako Studio nudi javno sveučilište, vjerojatno se primjenjuje Zakon o pristupačnosti mrežnih stranica i programskih rješenja za pokretne uređaje tijela javnog sektora (NN 17/19), tj. WCAG 2.1 AA prema EN 301 549, uz izjavu o pristupačnosti (pravna primjenjivost za provjeru).

**Prijedlog.** Pravna provjera; ako vrijedi, popraviti stavke iz područja Pristupačnost do razine AA i objaviti izjavu o pristupačnosti s poznatim ograničenjima (crtanje na kanvasu).

**Prihvat.** Zapis pravne provjere; izjava o pristupačnosti objavljena prije šireg uvođenja.

**Veličina.** M

### P-087 · P2 · Način za škole i maloljetne korisnike

**Problem i dokaz.** Plan spominje kasnije uvođenje u škole. Tijekovi dijeljenja (Pristup nastavnika, puna reprodukcija, portfelj) za maloljetnike traže strože zadane postavke.

**Prijedlog.** Način "škola": dijeljenje isključeno ili samo prema nastavniku, bez vanjskih poveznica, jednostavniji tekstovi; procjena prema GDPR-u (čl. 8) prije uvođenja.

**Prihvat.** Način "škola" uključuje se jednom postavkom i skriva sve vanjsko dijeljenje.

**Veličina.** M

### P-088 · P1 · Bogatiji tekst bilješke

**Problem i dokaz.** Tekst ima samo naslove, podebljano, kurziv, podcrtano, popise i citat. Student ne može istaknuti definiciju ni pojam, složiti tablicu, upisati formulu ni staviti sliku uz tekst.

**Prijedlog.** Mala stalna paleta boja i markera, okviri (Definicija, Važno za ispit, Primjer, Napomena, Pitanje), tablice, formule, popis za označavanje, slika uz tekst i predlošci bilješki. Bilježnica, ne obrada teksta: bez popisa fontova i prijeloma stranice. Rječnik ostaje zatvoren.

**Prihvat.** Nove oznake prolaze uvoz, povijest, reprodukciju, ispis, Word, paket i kopije; stara bilješka otvara se nepromijenjena, a starija inačica novu ne prepisuje; tipkanje u dugoj bilješci nije sporije.

**Veličina.** L

Stanje, dio 1 (boje, marker, okviri): u bilješku se spremaju samo imena s popisa u `Draft`, a boje su u `tokens.css` s izračunatim kontrastom od najmanje 4,5 : 1 na svakoj podlozi, u tamnom i svijetlom prikazu i u ispisu (`test/tekst14.test.mjs`). Bilješka s novim oznakama nosi inačicu rječnika 13, pa je starija aplikacija ostavlja netaknutu ([MODEL-PODATAKA.md](MODEL-PODATAKA.md), 4.1). U paketu .ductura ostaje samo tekst, a naslov okvira je zaseban odlomak; prikaz boja u Ducturi tražio bi promjenu na strani primatelja. Tijek kroz cijelu aplikaciju provjerava `test/e2e/tekst.mjs`.

Stanje, dio 2 (tablice): umetanje iz ploče „Umetni”, redci i stupci, zaglavlje, kretanje tipkom Tab i lijepljenje iz Excela i Worda (najviše 200 redaka i 20 stupaca; spojene ćelije se razdvajaju). Lijepi se samo ono što prođe `Draft.clean`. Inačica rječnika je 14. U Wordu je prava tablica, a u paketu svaki redak jedan odlomak. Formule, popis za označavanje, slika uz tekst i predlošci dolaze u sljedećim dijelovima.

Mobitel na boku: ploče „Boja i marker”, „Umetni” i „Uredi tablicu” otvaraju se uz stupac alata i ne prelaze zaslon (`test/e2e/trake.mjs --lezece`, svijetli i tamni papir). Rad koji uz tablicu i boje ima Statistiku i crtež uz AI alat i dalje izlazi bez podataka i s oznakom podrijetla (`test/e2e/tekst.mjs`, tijek „zajedno”).

### P-089 · P1 · Zvuk uz bilješke

**Problem i dokaz.** Na predavanju student ne stigne zapisati sve, a poslije ne zna što je predavač govorio dok je nastajala pojedina rečenica ili skica. Potezi i izmjene teksta već imaju vrijeme nastanka, pa ih je moguće povezati sa zvukom.

**Prijedlog.** Snimanje zvuka na uređaju dok student piše ili crta; dodir na rečenicu ili potez pušta zvuk iz tog trenutka, a pri slušanju su istaknute bilješke nastale tada.

**Prihvat.** Snimanje kreće samo na dodir, vidi se cijelo vrijeme i staje jednim dodirom. Pad, zatvorena kartica i puna pohrana ne gube snimljeno. Veza nikad ne pokazuje na krivi trenutak: ako se ne zna, kaže da nema zvuka. Zvuk ne napušta uređaj osim ručnim izvozom.

**Veličina.** L

**Stanje.** Napravljeno: odgođena skupina `zvuk`, vlastita baza (`docs/MODEL-PODATAKA.md`, 9.1), snimanje sa stankom, oporavak nakon pada, rad pri punoj pohrani, slušanje sa skokom, izvoz i brisanje samo zvuka. Zvuk nije u paketu, kopijama ni prijenosu, i dijalozi to kažu. Na mobitelu na boku Zvuk je u ladici s tri točke, a traka snimanja je prvi redak i skraćuje rad umjesto da ga prekrije. Zatvaranje kartice pita kad god je dio zvuka samo u memoriji, i u stanci. Snimanje je automatski provjereno u Chromiumu i Firefoxu, a u WebKitu sve osim snimanja.

Dok se sluša, dodir na riječ ili potez pušta zvuk od dvije sekunde prije nego što je nastao, istaknuto je ono što se tada pisalo i crtalo, a gumbi vode na prethodnu i sljedeću bilješku. Vrijeme riječi čita se iz povijesti izmjena (`zvukkarta.js`): oblikovanje, novi odlomak, izrezivanje i lijepljenje te poništavanje ne mijenjaju vrijeme nastanka. Zapisano prije, u stanci ili poslije, uvezeno i obrisano gumicom nema vezu.

Isto vrijedi za bogati tekst (P-088): boja, marker, okvir te dodavanje i brisanje redaka i stupaca ne sele vrijeme na drugu riječ. Svaka ćelija je zasebna riječ, a pri lijepljenju u više ćelija netaknute ćelije između zadržavaju vrijeme. Riječ ima vrijeme kad je napisana većina njezinih znakova, pa ispravak slova ne mijenja vrijeme, a riječ napisana preko druge ne nasljeđuje ga; kad se ne zna, veze nema. Zalijepljena vrijednost ima vrijeme lijepljenja u cijelosti, i kad dijeli znamenke sa starom (1200 u 1250). Ako su obrisani i ostavljeni redak ili stupac isti, ne zna se koji je ostao, pa ta ćelija nema vezu. Dok se sluša, traka za tekst i poništavanje miruju. Provjera: `test/zvuk-karta.test.mjs` i `test/e2e/zvuk-tekst.mjs`.

Poznate granice: izvezeni zvuk ne može se vratiti uz bilješku na drugom uređaju; varijanta bilješke ne vidi snimke izvornika; crteži iz studija (`stroke.media`) i objekti platna nisu povezani; dok se sluša, skica se ne može povećati ni pomaknuti; ako je rad pisan na drugom uređaju, veza je točna koliko i satovi oba uređaja. Provjera na pravom iPhoneu čeka (`docs/PROVJERA-UREDAJI.md`).

### P-090 · P1 · "Gdje sam pogriješio?": provjera vlastitog postupka

**Problem i dokaz.** Računalo pokaže rezultat ili cijeli postupak, ali studentu koji je račun napravio sam ne kaže u kojem je retku skrenuo.

**Prijedlog.** Student upisuje svoj postupak redak po redak, a Studio računom, bez umjetne inteligencije i bez mreže, pokazuje prvi redak koji ne slijedi iz prethodnog.

**Prihvat.** Svaki redak ima jednu od tri presude: slijedi, ne slijedi, ne može se provjeriti. Ispravan korak nikad nije proglašen pogrešnim, a pogrešan ispravnim, na skupu iz SymPyja i na ručno pisanim postupcima.

**Veličina.** L

**Stanje (prvi dio: računski stroj).** Dvije čiste skripte u odgođenoj skupini `koraci`, bez DOM-a: `rjesenja14.js` (skup rješenja jednadžbe ili nejednadžbe: za polinome i razlomke točno, Sturmovim nizom i razlomcima `BigInt`, inače brojčano) i `koraci14.js` (čitanje redaka i presude). Vrste: izrazi, jednadžbe i nejednadžbe, sustavi linearnih jednadžbi, derivacije, neodređeni i određeni integrali, limesi, eliminacija na matrici. Uz presudu piše na čemu počiva: točni razlomci, simbolički račun ili brojčana provjera, koja nije dokaz. Posebno se javljaju izgubljena i dodana rješenja, promjena područja definicije, zaokruživanje, nedovršen odgovor i izostavljena konstanta integracije. Redak iza pogreške uspoređuje se sa svojim prethodnim, pa se ista pogreška ne javlja dvaput. Uz prvi pogrešan redak ide protuprimjer koji, kad je moguće, ne otkriva rješenje, a vrsta pogreške samo kad točno jedno poznato krivo pravilo daje upravo taj redak. Slova koja zadatak nema (a, b, c i D u kvadratnoj formuli) dobivaju vrijednost iz studentovih redaka, a ako je nema, iz koeficijenata jednadžbe; slovo bez vrijednosti znači da se redak ne može provjeriti, nikad da je pogrešan. Unos je ograničen na 40 redaka po 400 znakova i oko 4 sekunde računa; bez `eval`.

Granice: sustavi samo linearni s racionalnim koeficijentima; determinanta i nepravi integral se ne provjeravaju; rješenja koja nisu polinomna traže se za |x| do 150 (funkcije bez perioda i dalje), a periodična se uspoređuju kroz cijeli zajednički period; jednakost izraza s funkcijama provjerava se u točkama, i to u svakom intervalu između mjesta na kojima apsolutna vrijednost, korijen ili slučaj mijenja oblik. Kad se ta mjesta ne mogu sva naći, presuda je „ne može se provjeriti”. Provjera: `test/koraci14.test.mjs` s koracima iz SymPyja (`test/pomocno/koraci14.py` ispisuje `test/fixtures/koraci14.json`) i ručno pisanim postupcima (`test/fixtures/koraci14-rucno.json`). Sučelje je u drugom dijelu.

**Nastavak (drugi dio: sučelje).** Treći dio studija Matematika, "Moj postupak" (`postupak14.js` u skupini `koraci`, stanje `racun.steps`). Student bira vrstu zadatka, upisuje zadatak i retke te sam pokreće provjeru. Enter otvara novi redak, Ctrl+Enter provjerava, a zalijepljeni tekst dijeli se na retke. Uz prvi redak koji ne slijedi najprije je protuprimjer, a uputa i pravilo otvaraju se jedno po jedno; protuprimjer koji otkriva rješenje otvara se samo na zahtjev. Promjena retka uklanja stare presude. Spremaju se i crtaju samo upisani reci, a presude nikad, pa ih nema ni u izvozu ni u podijeljenom radu. Stari zapisi vrijede nepromijenjeni. Provjera: `test/racun14.test.mjs` i `test/e2e/postupak.mjs` (1280, 390, 320 i 740 × 330 px, a put na mobitelu i na 667 × 280 i 844 × 390 px). Provjera radi u Web Workeru iz Blob URL-a (`radnik14.js`, isti CSP, radi bez mreže), pa spor redak ne zaustavlja pisanje: na 39.704 koraka stroj u prosjeku troši oko 5 ms po koraku, a najsporiji oko 140 ms na računalu. Nova provjera ili promjena retka odbacuje staru. `test/e2e/postupak.mjs` radi i u WebKitu i Firefoxu (posao `preglednici`).

**Ispravak presuda nakon neovisne provjere.** Brojnik i nazivnik čuvaju zajednički brojčani faktor. Znak : čita se kao u školi, pa je 6 : 2/3 isto što i 6 : (2/3), a zapis koji se može čitati na dva načina, kao x/2 : x/4, traži zagrade. Graf i račun čitaju : kao prije. Završni redak s vrijednosti koja ne zadovoljava zadatak više nema kvačicu; mogućnosti dobivene kvadriranjem prolaze uz upozorenje samo kad slijedi provjera. Čita se i x1 = 1 x2 = 2 te interval s tipkovnice, x ∈ <3, ∞>. Drugi generator (`test/pomocno/koraci14-drugi.py`, `test/fixtures/koraci14-drugi.json`) sudi SymPyjem i ne koristi pretpostavke stroja, a primjeri neovisne provjere su u `test/fixtures/koraci14-qa.json`. Alat se nalazi i pretragom početne stranice (pogriješio, postupak, provjera).

**Treći dio (statika).** Kartica "Moj postupak" u studiju Statika nosača (`nosacikoraci.js` u skupini `koracistatike`, zajednički popis redaka `retci14.js`, stanje `steps` i `blind`). Student za konstrukciju na slici upisuje jednadžbe ravnoteže, reakcije, N, V i M, moment otpora, naprezanje i progib, a Studio računom pokazuje prvi redak koji nije točan. Kartica prikazuje shemu bez reakcija, pa se rješenje ne vidi; gumb Reakcije ih vraća. Redak koji je dosljedan, ali koristi raniju pogrešnu vrijednost, označen je kao "Ovisi o ranijoj pogrešci" i kaže koja je to vrijednost i koji redak treba ispraviti prvi. Suprotan predznak unutarnje sile ili x mjeren od drugog mjesta daju "ne može se provjeriti". Isto vrijedi za reakciju čiji smjer nije napisan, kad redak objašnjava samo suprotan predznak i nijedan raniji točan redak to ne isključuje; uz napisani smjer (B_y prema gore) takav je redak pogrešan. Zaokružene reakcije (cijeli broj s barem dvije značajne znamenke ili jedna decimala) i međurezultati iz njih nisu pogreška. Redak se potvrđuje samo unutar 2 % svog najvećeg člana, a pogrešnim se proglašava tek preko 4 % (sile u štapovima rešetke 6 %); između je "ne može se provjeriti". Sinus ili kosinus kosog opterećenja na jednu decimalu ne potvrđuje redak i ne čini ga pogrešnim. Zaokruženi umnošci, zbrojevi i količnici u retku također nisu pogreška, usporedba s dopuštenom vrijednošću (σ < σ_dop) ne ulazi u presudu, a provjera sama stane nakon 4 sekunde i neocijenjene retke javi kao "ne može se provjeriti". Presude se ne spremaju; reci idu u rad, u bilježnicu kao popis i u paket za Ducturu. Alat se nalazi i pretragom početne stranice. Granice: samo proračun konstrukcije iz studija, progib za ravnu gredu, bez zamjene za provjeru nosivosti; bez izvoza u Word, koji Studio nema; u ispis bilješke (PDF) idu reci, a nacrt ne, kao ni iz drugih studija. Provjera: `test/koracistatike.test.mjs` (konstrukcije riješene zasebno razlomcima, slučajevi iz udžbenika i ručni postupci) i `test/e2e/postupak-statika.mjs` (pet veličina zaslona).

**Poznate granice statičke provjere.** U rešetkama omjer zapisan s jednom decimalom (0,25 napisano kao 0,3) može točan redak proglasiti netočnim. Na gredi s prepustom A_y kao mala razlika velikih brojeva to čini u oko 0,4 od 1000 točnih redaka. Izostavljeno opterećenje koje zaokruženi krak upravo nadoknadi može proći kao točno.

**Pravilo presude i škola kvadratne jednadžbe.** „Ne slijedi” i „slijedi” pišu samo kad je to dokazano; inače piše da se redak ne može provjeriti. Redak bez nepoznanice, kao D = b² − 4ac = 25 − 24 = 1, √D ≈ 2,24 ili 2m = 10, provjerava se kao račun i nikad ne postaje jednadžba s kojom se uspoređuju sljedeći reci. Slova a, b, c i D čitaju se iz zadnje zapisane kvadratne jednadžbe, u njezinoj nepoznanici, pa vrijede i nakon supstitucije ili dijeljenja. Kad brojevi pokazuju da je student računao s pomnoženom jednadžbom, a nije ju napisao, redak se ne može provjeriti. Zaokružena rješenja smiju biti svako u svom retku. Zarez između dvije znamenke uvijek je decimalni, a rješenja odvaja zarez ispred nepoznanice ili ispred razmaka. Zaokruženim se smatraju zapisane decimale i cijeli broj koji iza ≈ stoji sam ili samo uz period, i u stupnjevima (x ≈ ±46° + k · 360°); brojevi u razlomku i u 2kπ nikad. Cijeli broj radijana uz period, kao x ≈ ±1 + 2kπ, pregrub je za presudu, pa piše da se redak ne može provjeriti. Isto piše kad razliku objašnjavaju cijeli brojevi zaokruženi usred računa, kao √50 · 3 ≈ 7 · 3, ili zaokruženi na desetice i stotice, kao 48 · 52 ≈ 50 · 50, i kad se zarez bez razmaka u sustavu može čitati na dva načina. Poznate granice: sustav se provjerava točnim razlomcima, pa zaokruženo rješenje sustava piše kao pogrešno; u derivaciji se ne vidi zaokruživanje koje nije zapisano (x³/3 → ≈ 0,99x²); račun iza prvog dijela retka koji se ne može provjeriti (√50 · 3 ≈ 7 · 3 = 22) ne provjerava se; uz ≈ i pogreška manja od mogućeg zaokruživanja piše kao „ne može se provjeriti”; cijeli broj zaokružen usred računa koji je slučajno jednak broju iz prethodnog retka smatra se prepisanim, pa ispravna procjena √44 + √7 ≈ 7 + 3 piše kao pogrešna. Oznaka x₁ sama za sebe ostaje neprovjerena dok u sljedećim recima nema ostalih rješenja. Provjera: `test/koraci14-postupci.test.mjs` slaže cijele postupke (formula, rastavljanje, nadopuna do kvadrata, supstitucija, množenje jednadžbe, zaokruživanje, kutovi s periodom te decimalni zapis u svakoj vrsti zadatka osim matrice) i u svaki stavlja po jednu školsku pogrešku; ispravan redak ne smije biti pogrešan ni pogrešan ispravan. `npm test` prolazi petinu tih postupaka, a cijeli skup `KORACI14_POSTUPCI=1 node --test test/koraci14-postupci.test.mjs`.

## Redoslijed rada u valovima

### Val 0: odmah, prije spajanja paralelnih paketa

- P-046, P-045: jedan PR uklanja test zaključavanja i dodaje build, testove i dimni test u CI, da paralelni paketi ne sruše jedni druge.
- P-001: odluka o ekstenzijama prije spajanja paketa .ductura.

### Val 1: temelj prije pilota (P0)

- P-047, P-008: regresijski skup i migracije, zatim shema v12.
- P-002, P-084: CSP i izjava o privatnosti.
- P-036: iskreni tekstovi bez "prototipa" i oznaka verzija.

### Val 2: pouzdanost i dojam na uređajima (P1)

- Podaci: P-009, P-010, P-011, P-012, P-013, P-014, P-074, P-070.
- Pristupačnost i mobitel: P-023, P-024, P-025, P-032, P-033, P-031.
- UX: P-038, P-039, P-040, P-037.
- Sigurnost: P-003, P-004, P-005.

### Val 3: brzina i arhitektura (P1, dulji rad)

- P-051, P-052, P-048: lint, zatim moduli redoslijedom iz plana objedinjavanja.
- P-017, P-018, P-019, P-020, P-021: lijeno učitavanje, font, reprodukcija, sažimanje i Worker.
- P-049, P-050: jedan registar studija i CSS tokeni sa slojevima.
- P-071, P-072, P-073, P-085, P-086, P-026, P-069.

### Val 4: proširenja (P2)

- Studiji po redu potražnje na pilotu; prijedlog: matematika i ekonomija (male stavke), zatim arhitektura, grafički dizajn, likovna, ostali.
- Funkcije: PDF kao podloga, pretraga sadržaja, prečaci, ispis, svijetla tema, jezici, oznake.
- Odluke o omotima (Tauri, Capacitor, TWA) i način za škole tek nakon pilota.


## Stanje stavki paketa Arhitektura (v13)

| Stavka | Stanje | Što je napravljeno |
| --- | --- | --- |
| P-047 | riješeno | test/moduli.test.mjs (19 testova izvezenih modula u vm kontekstu, redom iz index.html), test/e2e/regresija.mjs (9 tokova u pregledniku), `npm run test:e2e`, CI posao `e2e` |
| P-051 | riješeno | eslint.config.mjs, `npm run lint`, 0 pogrešaka, 18 upozorenja (neiskorištene varijable), CI korak |
| P-053 | riješeno | nema udvostručenih id-ova, test u test/pwa.test.mjs |
| P-055 | riješeno | esbuild sažima JS i CSS, otisci u `?v=` i `dist/app/otisci.json`, `npm run build:debug` za nesažeto |
| P-056 | riješeno | src/js/pogreske13.js, prikaz u "O aplikaciji" (bočna traka početnog zaslona) |
| P-057 | riješeno | docs/MODEL-PODATAKA.md; JSON shema lokalnog zapisa nije napisana (vidi dolje) |
| P-018 | riješeno | zasebne WOFF2 datoteke, fonts.css 200.392 B na 825 B |
| P-017 | djelomično | `src/js/ucitavanje.js` i popis skupina `#skupine17` u `index.html`: studiji (četiri skupine), obrana i mentorstvo, veza i sinkronizacija, pregled izbora i izvoz paketa učitavaju se pri prvom otvaranju (PWA: `<script src>`, samostalni HTML: ugrađeni `text/plain` blokovi s hashem u CSP-u, bez `unsafe-eval`). Početni JS 622 KB na 402 KB; uz četverostruko usporen CPU DOMContentLoaded se prepolovio (vidi `test/e2e/mjerenje.mjs`). Dio 2: skupine `tijek` (tree11, replay11), `oporavak` (recovery11; `Recovery11` je objekt sa zamjenama, čišćenje i ograničenje kopija kreću kad je stranica mirna), `primjeri` (studies, desk: ogledni rad, 3D alat) i `labs` (podaci starih zapisa Labsa); `setParent11`, `latestItem`, `objectType` i `titleFor` ostaju u ljusci. Početni JS u `dist/app` 383 KB na 335 KB, u samostalnom HTML-u 401 KB na 343 KB; DOMContentLoaded uz 4x CPU ostaje oko 1.400 do 1.600 ms (razlika je unutar šuma mjerenja). Cilj od 250 KB i 1.000 ms nije dosegnut: ostatak su platno (`board.js`, 31 KB sažeto), `studio.js`, `home11.js`, `notebook.js`, `ux13.js`, `paket12.js`, `bilj13.js`, `devices.js`, koje ljuska zove sinkrono (`Board`, `warmBoard`, `boardShot`, `Devices8`, `portfolio`...) pa tek moduli (P-048) omogućuju daljnje odgađanje |
| P-049 | riješeno | Jedan registar `Studiji` (naziv, ikona, sažetak, izvoz, pretvorba starih zapisa) i jedna implementacija svakog od 12 studija, Pro10. Stari zapisi svih devet vrsta (krug, glazba, grafika, matematika, programiranje, film, moda, anatomija, ekonomija) pretvaraju se čistim funkcijama pri otvaranju, crtanju i izvozu (izvornik ostaje), dijalozi i njihov kod uklonjeni, jedan izvoznik po studiju. Jedini dijalog je 3D prikaz crteža. Stari zapis kruga u predaji (`handoff7`) i paketu (`izvoz12.js`) dobiva `krug.c` iz registra (`Studiji.programText`, asinkrono, učitava skupinu `signali`); `Media.code` uklonjen, test/studiji.test.mjs |
| P-050 | riješeno uz iznimke | 30 CSS datoteka spojeno u 9 istim redoslijedom kaskade (fonts, tokens, base, notebook, studios, canvas, projects, data, access); 104 ponovljene boje su tokeni u tokens.css; 96 nadjačanih deklaracija obrisano; `!important` sa 36 na 27 deklaracija (13 u ispisu i uz reduced motion, jedna za hidden, 13 opravdanih iznimki s razlogom u komentaru: dodirni minimum, prsten fokusa, sr-only, virtualna tipkovnica, vodoravna traka, status brojača, gumb dorade); test/css.test.mjs čuva te tri granice |
| P-007 | riješeno | šifrirana kopija (.dkopija) je prva i označena kao zadana u izborniku izvoza, na polici projekta i u "Moji uređaji"; nešifrirani JSON (izvoz i dijeljenje) samo kroz `plainCopy8` (notebook.js) uz potvrdu što sadrži; formati se ne mijenjaju, obični izvozi ostaju; test/kopija.test.mjs, test/e2e/regresija.mjs |
| P-041 | riješeno | `Devices8.inspect` i `Devices8.explain` (devices.js): posebne poruke za pogrešan kod, datoteku koja nije kopija (tekst, JSON, paket), prekinutu, oštećeno zaglavlje, noviju inačicu, preveliku datoteku i nedostupan WebCrypto; stari DUCTURA7 se otvara uz napomenu; vrsta se utvrđuje iz javnog zaglavlja prije izvođenja ključa; pogrešan kod i oštećen šifrat namjerno daju istu poruku; test/kopija.test.mjs |

Neriješeno unutar P-057: dokument je prikaz za čitanje; strojna JSON shema lokalnog zapisa nije izrađena jer ju je razumno izvesti iz `Papers.validate` tek nakon P-052 (čisti moduli), da se ne održavaju dvije istine.

## Plan za velika preoblikovanja (bez izmjena koda)

Što je u ovom paketu pripremljeno i što iz toga slijedi za stavke koje nisu dio paketa.

### Zajednički temelj za sva preoblikovanja

- Regresijski skup (P-047) je mreža sigurnosti: nakon svakog vala `npm test`, `npm run test:e2e` i `npm run lint` moraju proći. Testovi modula učitavaju skripte redom iz index.html pa pri prelasku na ES module treba samo zamijeniti učitavač u test/pomocno/moduli.mjs.
- ESLint (P-051) računa popis globalnih imena iz deklaracija na vrhu svih datoteka u src/js. Time je `no-undef` već uključen, ali ne hvata ovisnost o redoslijedu skripti. Za P-048 popis treba zamijeniti statičnim, pa će svako novo globalno ime biti vidljivo u izmjeni.
- Build (P-055) transformira svaku datoteku zasebno i ne preimenuje globalna imena. Za ES module treba prijeći na `bundle: true` s oblikom `iife`, uz zadržano `?v=` i otiske.

### P-048 i P-052: globalna imena i moduli

Redoslijed po valovima iz P-052, s mjerljivim ciljem u svakom: broj globalnih imena (`Object.keys` iz eslint.config.mjs) i broj provjera `typeof X==='function'` (sada 15 u datotekama src/js). Val 1 (čisti moduli: draft, papers, ink, mesh, versions, compact11, peer10) već ima testove granica u test/moduli.test.mjs, pa je rizik najmanji. Prvi korak je statični popis globala u ESLint konfiguraciji, drugi izvoz `export` uz zadržan `globalThis` alias dok se ne prebace svi korisnici.

### P-049: jedan registar studija

Prije promjene koda napisati po jedan regresijski tok za svaki od 12 studija (sada ih test/e2e/regresija.mjs samo otvara, a snimanje nota i kat u arhitekturi su jedini dublji tokovi). Migracija spremljenih stanja ide kroz `Pro10.valid` i `Media.validate`; test za svaki stari oblik (Labs, specialistFields, Pro10) mora ostati.

**Stanje (prvi korak).** `src/js/studiji.js` (`Studiji`) je jedini izvor naziva, ikona, sažetaka, skupina, primjera i izvoza 12 studija; `Labs.fields`, `specialistFields`, tablice naziva i redoslijed kartica izvedeni su iz njega. Nova bilješka za šest studija iz Labsa otvara Pro10; stari zapisi (`kind: math` itd.) i dalje se čitaju kroz Media i Labs. Ekonomija ima jedan CSV izvoz (`Plan-radionice.csv`, fields10.js); stari zapis se pretvara u stanje Pro10. Preostalo: vidi sljedeći odlomak.

**Stanje (drugi korak).** Krug, glazba i grafika imaju jednu implementaciju, Pro10 (`signals10.js`, `visualarts10.js`). Stari zapisi (`kind: circuit`, `music`, `graphic`) pretvaraju se čistim funkcijama u registru (`Studiji.convert`, `src/js/studiji.js`): pri otvaranju iz „Nova bilješka" ili iz trake alata (`openPro10`) pretvoreno stanje postaje prvi okvir iste skice (oznaka „Pretvoreno iz starog zapisa"), a izvorni zapis ostaje u radu neizmijenjen (isto načelo kao kod migracija: ništa se ne briše). Isti pretvornik crta stare zapise u skicama, povijesti i reprodukciji (`Media.draw` zove `Pro10.paint`). Obrasci dijaloga u `desk.js` (krug, glazba, grafika, uključujući zvuk dijaloga) i njihovo crtanje u `media.js` (`poster`, `midi`, notni crtež, shema kruga) uklonjeni su. Obični izvozi ostaju i imaju jedan izvoznik po studiju (`Studiji.exporter`): MIDI (glazba), SVG (grafika), C program (elektrotehnika, općeniti istosmjerni krug), a „Prijenos i spremanje" nudi isti izvoz i za stari zapis i za okvir Pro10. Pravila pretvorbe:

- krug: vrijednosti se stežu na granice studija (0,1 do 48 V, 1 Ω do 1 MΩ), serijski i paralelni spoj postaju ploča s izvorom i dva otpornika, pomak otpornika uzduž vodiča postaje njihov položaj; struja je jednaka starom izračunu (test);
- glazba: stupnjevi ljestvice C-dur od C4 postaju poluktoni, pauze pomiču početak, pratnja (terca, trozvuk) postaje akord iste duljine, ton iznad C6 spušta se za oktavu; boje tona: trokut je klavir, sinus flauta, pila sintetizator (violine nema u studiju);
- grafika: plakat postaje jedna stranica s krugovima, pravokutnicima, dvije crte i tri reda teksta na istim položajima i veličinama; slobodne krivulje (motiv 3) postaju tri ugniježđena luka, jer studio nema slobodne krivulje (kontrolna točka se ne prenosi).

**Stanje (treći korak).** Matematika, programiranje, film, moda, anatomija i ekonomija imaju jednu implementaciju, Pro10 (`fields10.js`). Dijalog `Labs.attach`, crtanje `Labs.paint`, primjer `Labs.demo` i izvoz `Labs.output` uklonjeni; `labs.js` ima samo podatke starog zapisa (`kinds`, `initial`, `validate`) i `ipynb`. Svi unosi (nova bilješka, traka alata, otvaranje iz skice) vode u Pro10: `openPro10` pretvara zadnji stari zapis te skice u prvi okvir (oznaka „Pretvoreno iz starog zapisa”), izvorni zapis ostaje, drugo otvaranje ne pretvara ponovno. Isti pretvornik crta stare zapise u skicama, povijesti i reprodukciji (`Media.draw` zove `Pro10.paint`), a `Ucitavanje.potrebe` za takav zapis traži skupinu `polja`. „Ogledni rad” šest studija piše okvire Pro10 (`labsExample` u `desk.js`: parametri starog oblika kroz `Studiji.convert`, jednako kao primjeri kruga, glazbe i grafike). Izvozi su isti kao prije i idu kroz `Studiji.exporter`: IPYNB sa svim datotekama (programiranje, `Ductura.ipynb`), CSV `Plan-radionice.csv` (ekonomija), a za matematiku, film, modu i anatomiju PNG pogleda studija 1200 × 720 (`Studio.png`, prije PNG skice zapisa). „Prijenos i spremanje” nudi taj izvoz za stari zapis svih šest; okvir Pro10 tih studija ima vlastite gumbe u studiju. Pravila pretvorbe i što se gubi:

- matematika: vrsta grafa (parabola, pravac, sinusoida, samo mreža) i koeficijenti a, b, c ostaju (isti raspon -10 do 10 i iste formule); točka na grafu je x = 2 (stari prikaz je označavao x = -2, 0 i 2). Pravokutni trokut (katete a i b) nema graf u studiju: postaje „samo mreža” i jedan potez trokuta (alat Trokut, zlatna tinta) na istim točkama (24 točke po jedinici katete a, 15 po jedinici katete b). Gubi se: zlatna boja krivulje (studio ima zelenu), stari raspored oznaka na osima i polje s računom P (površina) i c (hipotenuza) za trokut;
- programiranje: sve datoteke (do 12), nazivi (do 55 znakova) i sadržaj (do 50.000 znakova) i otvorena datoteka ostaju, redak kursora je 0. Gubi se samo izgled pregleda (stari je prikazivao prvih 9 redaka, studio prelama retke);
- film: kadrovi (do 16), nazivi (do 55 znakova, stari limit 60), nebo i redoslijed ostaju; trajanje se zaokružuje na cijele sekunde, zum se steže na najviše 190 % (stari do 230 %), kretnja je „približavanje” (stari prikaz je polako približavao). Gubi se: zum iznad 190 %, decimale trajanja; studio dodaje prazan kadar i rukopis, koji počinju prazni;
- moda: srednja od tri varijante je zapis (rukav, duljina, rub, uzorak, boja), vanjske dvije su 15 kraće i 18 uže u rubu i dobivaju sljedeće dvije boje, kao u starom prikazu; postaju krojevi „Varijanta A”, „B” i „C” (srednji odabran). Boje se povezuju po imenu (petrolej, terakota, indigo, pijesak), uzorak: jednobojno, okomite pruge i karirano ostaju, vodoravne pruge postaju karirano (studio nema samo vodoravne). Rub se steže na 104 (stari do 143), duljina na 265 (stari do 276), rukav na 135 (stari do 140). Izrez je V (stari je imao plitki V). Gubi se: izvorni oblik i dimenzije tijela starog crteža (studio crta vlastiti kroj), ostale mogućnosti studija (izrez, struk, krojni arak) dobivaju zadane vrijednosti;
- anatomija: sve oznake (naziv, položaj) i aktivna oznaka ostaju; naziv se skraćuje na 38 znakova (stari limit 42), sloj je „Kostur” (stari crtež je bio kostur). Gubi se: izgled starog crteža tijela (studio ima svoj), vlastita podloga i provjera znanja počinju prazni;
- ekonomija: tri scenarija (75 %, 100 % i 125 % količine) postaju tri mjeseca plana (količina zaokružena na cijele komade, najviše 999.999), cijena, trošak i stalni troškovi su isti u svakom mjesecu, početno stanje 0, grafikon prihodi i rashodi. Gubi se samo izgled grafikona; CSV je isti studiju kao i prije (`Plan-radionice.csv`).

Provjera: `test/studiji.test.mjs` (po jedan test pretvornika svake vrste sa sintetičkim zapisima i granicama, crtanje starih zapisa kroz studio, izvoz sve šest vrsta, primjeri kao okviri Pro10), `test/ucitavanje.test.mjs` (potrebe), tok „stari zapisi matematike, programiranja, filma, mode, anatomije i ekonomije otvaraju se pretvoreni u studiju” u `test/e2e/regresija.mjs`. Usporedba slika (`test/e2e/studiji.mjs`): razlikuju se samo šest starih Labs prikaza, svi `pro:*` studiji su jednaki piksel po piksel.

Završeno: `Studiji.programText(id, zapis)` vraća C program starog zapisa ili okvira Pro10 iz iste funkcije `cProgram` (signals10.js, registrirana kroz `Studiji.program`); skupina `signali` učitava se pri prvom pozivu. `handoff7` je sada asinkron (prozor se otvara nakon učitavanja), a `izvoz12` slaže datoteke tek u `build()`. `Media.code` je uklonjen; nijedna druga funkcija nije ovisila samo o njemu.

### P-050: CSS

Dodati skriptu koja iz izgrađenog CSS-a ispisuje svojstva istog selektora definirana u više datoteka, kao test; prije spajanja slojeva snimiti snimke (mobilno 390x844, stolno 1440x900) svih 12 studija iz regresije i usporediti piksele nakon svakog spajanja. Sažimanje (P-055) već hvata pogreške sintakse CSS-a.

Alat `npm run snimci` (stabilnost snimanja): dva snimanja iste izvedbe daju 0 različitih piksela (prag 0, 7 uzastopnih snimanja, sve 80 slika). Uzroci šuma: (1) uvod „Prvi koraci“ se otvara ovisno o vremenu (od #121 ga preskače otvoren dijalog), pa snimač sada izričito postavlja `start` u `ductura.studio.ux13` (samo prizor `prvi-koraci` ga ne dobiva i čeka dijalog); (2) zamrzavanje animacija i kursora uvedeno je tek nakon prvog crtanja, sada je init skripta; (3) snimka čeka `document.fonts.ready` i stabilan raspored; (4) polupikselni položaj zaglavlja crtao se u dva do tri oblika (2 do 70 piksela u bilježnici) zbog GPU kompozicije i djelomičnog rastera, pa se preglednik pokreće sa `--disable-gpu-compositing --disable-partial-raster --disable-lcd-text`. Samo `test/e2e/snimci.mjs`, aplikacija se ne mijenja.

### P-054: document.execCommand

Pozive (notebook.js 4, sheets-ui.js 1) prvo izolirati u jednu funkciju, a test oblikovanja (podebljano, popis, citat) dodati u regresiju prije prelaska na `beforeinput`.

### P-017: lijeno učitavanje

Izvedeno (djelomično): popis skupina je JSON u `index.html` (`#skupine17`), loader je `src/js/ucitavanje.js`. Ljuska imena iz skupina zove preko zamjena (`GLOBALI`): prvi poziv učita skupinu pa pozove pravu funkciju. Zapis rada koji koristi studio, obranu ili mentorstvo prolazi `Ucitavanje.zaDokument` prije provjere (pohrana pri pokretanju, uvoz, oporavak, sinkronizacija), pa se skupina učita prije prikaza. Ogledni projekti na početnom zaslonu čekaju kraj učitavanja stranice. Dio 2 dodaje skupine `tijek`, `oporavak`, `primjeri` i `labs`. Ovisnost skupine (`OVISNOSTI`) izvršava se prije skupine koja je traži; `Recovery11` je zamjena tipa `objekt` (svaka metoda učita skupinu pa zove pravu), a pozivi koji trebaju rezultat sinkrono (`study`, `modelFor`) čekaju `Ucitavanje.treba('primjeri')` u `boardOpen(true)`, `chooseStudy` i `studios`. Mjerenje i nalazi su u opisu PR-a; `node test/e2e/mjerenje.mjs`.

Koristi popis datoteka u `dist/app/otisci.json`. U PWA-u lijeni moduli moraju ostati u SHELL popisu service workera (inače ne rade izvan mreže), a u samostalnom HTML-u ostaju umetnuti. Mjerenje prije i poslije: DOMContentLoaded uz četverostruko usporen CPU (kriterij ispod 1.000 ms). Zasebne fontove (P-018) već učitava preglednik tek kad zatreba.

L1 (`docs/PLAN-PLATNO.md` 5.3): `boardOpen` (dijalog Platno, oko 23,5 KB sažeto) je izdvojen iz `board.js` u `src/js/boardui.js`, lijenu skupinu `platno` u `#skupine17`, sa zamjenom `boardOpen:['platno','poziv']` u `Ucitavanje.GLOBALI`; jezgra (`Board`, `imageCache7`, `warmBoard`, `drawBoard`, `boardShot`, `boardItem`, `sampleBoard`, `addProBoard10`) ostaje u početnom učitavanju. Potvrđeno: nijedan poziv `boardOpen` ne koristi povratnu vrijednost osim `return boardOpen()` u otvaračima (`home11.open11`, `projects10.assigned10`), čiji se rezultat ne čita, i `await` u `addProBoard10` koji radi i s obećanjem zamjene; `Ucitavanje.potrebe` se ne mijenja jer `Board.check` ostaje u jezgri. Početni JS u `dist/app` 353.294 B na 329.907 B (-23.387 B, 345,0 KB na 322,2 KB, 33 skripte; istom skriptom prije i poslije). Cilj od 250 KB i 1.000 ms i dalje nije dosegnut (ostaje val Platno i valovi Ljuska i Dijeljenje).

### P-048 i P-052: stanje nakon vala podataka

Val 1 (sloj podataka) je napravljen: pogreške, format, pohrana, migracije i radnik su ES moduli u `src/js/podaci/`, sklopljeni u `js/main.js` (prva skripta), s mostom od 5 imena. Plan sljedećih valova i popis mosta su u [MODULI.md](MODULI.md).

Val 2, prvi dio (bilježnica): `papers.js`, `draft.js` i `compact11.js` preseljeni su u `src/js/podaci/` i idu kroz `js/main.js`; most ima 8 imena, a klasične skripte u `index.html` i `sw.js` više ih ne učitavaju. `Papers` i `Compact11` nestali su iz obratnog mosta, ali `Papers.validate` čita `Defense8`, `Mentor9`, `Revise10`, `Board`, `Design` i `Media`, pa obratni most ima 14 imena dok se ti studiji ne presele. Ostalo u bilježnici: `studio.js`, `notebook.js`, `sheets-ui.js`, `shelf.js`, `word.js`, `versions.js`.

Val 2, drugi dio (pokušaj `studio.js`): `studio.js` nije samo pohrana, nego jezgra aplikacije (platno, dijalog, događaji olovke), čita klasične globale pri učitavanju, a druge skripte dodjeljuju više njegovih imena (`db`, `changed`, `options`, `redo`, `tool`), pa se ne može preseliti bez vala platna. Izvučeni su samo `icon` i `digest` (`podaci/jezgra.js`); most ima 10 imena, a `digest` je nestao iz obratnog mosta. `notebook.js` nije dirnut (ovisi o `studio.js`). Detalji u [MODULI.md](MODULI.md).

Val Platno, K1 (`docs/PLAN-PLATNO.md` odjeljak 4): inventar globalnih imena je test. `test/pomocno/inventar.mjs` (espree, eslint-scope, estraverse; izričite razvojne ovisnosti iste verzije kao u lock datoteci) izvještava tuđa pisanja, omote funkcija i dinamičke omote; `test/globalna-imena.json` je snimka, a `test/globalna-imena.test.mjs` pada na novo pisanje ili omot izvan snimke i na stavku koja nestane (`node test/pomocno/inventar.mjs --zapisi` ažurira snimku). Stavke ne nose brojeve redaka (ime, datoteka, lanac imenovanih funkcija, broj). Bez promjene koda aplikacije; tok „lanac omota” dodan je u `test/e2e/regresija.mjs` (isti slučajevi postoje u `pristup.mjs`, `ux13.mjs` i `podaci.mjs`, koji nisu u `npm run test:e2e`).

Val Platno, K2: pomoćnici dijaloga `$`, `el`, `btn`, `opt`, `toggle` i `toast` preseljeni su iz `studio.js` u `src/js/ljuska/dijalog.js`, a `payload` u `podaci/jezgra.js`; sve ide kroz `js/main.js` (prva skripta) i izlaže se na `globalThis` kroz `podaci/most.js` (+7 imena, 17 ukupno). `Pogreske13` i `Migracije13` uvoze `el`, `btn`, `toast` izričito (nestali iz obratnog mosta; čuvar `typeof toast === 'function'` u `migracije13.js` je uklonjen jer ime sada uvijek postoji). Tijela funkcija i tekstovi su isti. Nijedna skripta ne piše ni ne omata ta imena (snimka inventara nepromijenjena).

Val Platno, K3: `modal`, `close`, `endShow8` i izvorni `download` (`preuzmi`) preseljeni su iz `studio.js` u `ljuska/dijalog.js`; veza `modal` na stanje platna (`if(playing)pause()`) postala je kuka `Dijalog.prijeOtvaranja(fn)`, koju `studio.js` registrira i koja se zove na istom mjestu u tijelu `modal`. `modal` i `download` omataju `pristup13.js`, `ux13.js` i `bilj13.js`, pa ih ne izlaže `Object.assign` (običan podatkovni `globalThis.modal` omot bi zamijenio, a paket bi i dalje zvao staro), nego registar `Kuke` (`ljuska/kuke.js`): glava lanca je `Kuke.modal` i `Kuke.download`, a `globalThis.modal` i `globalThis.download` su accessori (getter i setter) nad njim. Omoti iz klasičnih skripti (`modal = function`, `window.modal = ...`, `window.download = ...`) rade bez izmjene i zapisuju u `Kuke`; svaki poziv iz paketa (`Pogreske13.show`) ide kroz `Kuke.modal`, pa stigne do omotane inačice. `close` i `endShow8` su običan most (`globalThis.close` zamjenjuje `window.close`, kao i prije klasična deklaracija); provjereno u pregledniku. `Migracije13` ne poziva `modal` (čuvar je uklonjen u K2), pa tamo nema promjene. Snimka inventara je ažurirana: `modal` i `download` više nemaju deklaraciju u klasičnoj skripti, pa se njihovi omoti vode kao dodaci `window` (3 stavke), a pisanja `stop*` iz `endShow8` izašla su iz inventara jer su sada u modulu.

Val Platno, K4: u `studio.js` je dodana fasada `Platno` s getterom i setterom za 7 imena koja druge skripte pišu (`doc`, `redo`, `tool`, `position`, `completed`, `db`, `changed`), a svih 17 tuđih pisanja (`notebook.js`, `sheets-ui.js`, `profiles.js`, `ux13.js`, `sigurnost12.js`) prešlo je na `Platno.x = ...`. Ista vezanja, drugi put; čitanja ostaju na golim imenima. Snimka inventara je ponovno zapisana: `pisanaImenaStudioBiljeznica` i `pisanjaStudioBiljeznica` su 0, pa novo tuđe pisanje tih imena pada u `test/globalna-imena.test.mjs`.

Val Platno, K5: svi omoti prešli su na `Kuke.omotaj(ime, izvorni => function ...)` bez promjene tijela (`pristup13.js`: `modal`, `timeUI`, `plan`; `ux13.js`: `settingsMenu`, `modal`, `download` i dinamički `omotaj` za `settingsMenu` i `exportNote`; `bilj13.js` i `ux13.js`: `download`; `pwa12.js`: `storeDoc`; `kartice13.js`: `updateInfo`, `useDoc`; `profiles.js`: `strokePreview`), a 51 unutarnji poziv u `studio.js` i `notebook.js` idu kroz `Kuke.x(...)`. Redoslijed omota je isti (određuje ga redoslijed skripti). `Kuke.x` za imena koja su još deklaracije klasičnih skripti (`KLASICNA` u `ljuska/kuke.js`) je getter i setter nad golim globalnim imenom, pa se ponašanje ne mijenja; `modal` i `download` ostaju accessori nad `Kuke` iz K3. Test u `test/globalna-imena.test.mjs` odbija golu referencu na te nazive u `studio.js` i `notebook.js` (eslint-scope), a `test/moduli.test.mjs` provjerava lanac omota za sva klasična imena. Odstupanja od plana: (1) u `Kuke` je i `strokePreview` (deset imena umjesto devet), jer ga omata `profiles.js` (P-058) pa bi golo pisanje ostalo u snimci; (2) umjesto `Kuke = { x: null, ... }` klasična imena su accessori (plan to izričito dopušta za K5: „getter koji čita golo globalno ime”); (3) `test/kopija.test.mjs` traži `plainCopy8(doc,Kuke.exportNote)` umjesto `plainCopy8(doc,exportNote)` (ista provjera, novi oblik); (4) `test/pomocno/inventar.mjs` prepoznaje dinamički omot i unutar pomoćne funkcije `omotaj>postavi`, da popis imena u snimci ostane. Snimka `test/globalna-imena.json`: omoti 8 na 1 (ostaje `hubNav`), `dodaciWindow` 9 na 6 (nestali `window.download` u `bilj13.js` i `ux13.js` i `window.modal` u `ux13.js`), a dinamički omot je isti uz kontekst `omotaj>postavi`.

Val Platno, K6 (rizik visok: jedini korak koji mijenja oblik isporuke jezgre): `src/js/studio.js` je preimenovan (`git mv`) u `src/js/platno/studio.js` i postao ES modul paketa `js/studio.js` (ulaz `src/js/platno.mjs`, `BUNDLES['js/studio.js']`). Paket je na istom (11.) mjestu u `index.html` i pod istim nazivom, pa `index.html`, `sw.js` i otisci ostaju nepromijenjeni. Kod modula je isti kao u klasičnoj skripti (`'use strict'` zamijenjen je izvozom: `export { ... }` na kraju i `Object.assign(Kuke, {...})` na vrhu). Most prema klasičnim skriptama je `src/js/platno/most.js` (`MOST_PLATNO`, 54 imena: 14 `let` kao getter bez settera, 33 `const` i funkcije kao nepisiva vrijednost, 7 kuka); `ugradi` ih postavlja na `globalThis` kao `configurable: true, enumerable: false`. Pohrana kuka `updateInfo`, `useDoc`, `storeDoc`, `plan`, `timeUI`, `settingsMenu` i `strokePreview` prešla je iz golog globalnog imena u `Kuke` (`IMENA` ima 9 imena, `KLASICNA` samo `exportNote` do K7); omoti i pozivi `Kuke.x(...)` nisu dirani. Fasada `Platno` je ista i izložena je kao vrijednost. ESLint računa globale iz iste tablice (`no-undef` i dalje hvata prava pogrešna imena), `MODULE_SOURCES` uključuje `js/ljuska`, `js/platno.mjs` i `js/platno` (`js/ljuska` do sada nije bio uklonjen iz `dist/app`). Testovi: `test/moduli.test.mjs` (tablica jednaka izvozu `studio.js` i svim imenima koja druge skripte čitaju, bez mrtvih imena, `ugradi` na živa vezanja i nepisive vrijednosti, `pristup.js`, mjesto u nizu), inventar (`test/pomocno/inventar.mjs`) čita `platno/studio.js` kao modul pod nazivom `studio.js`, pa snimka `test/globalna-imena.json` ostaje nepromijenjena; test iz K5 dopušta golo ime kuke samo u registraciji `Object.assign(Kuke, {...})`; `smoke.mjs` u pregledniku provjerava da nijedno ime mosta nije nepromjenjivo svojstvo `window` (jedini sudar je poznati `close`) i da `let` imena nemaju settera, pa pisanje izvana baca `TypeError`. Dvije e2e provjere pisale su u privatno stanje golim imenom (sada tiha pogreška u nestrogom `evaluate`): `podaci.mjs` (`db = null` postaje `Platno.db = null`) i `ux13.mjs` P-071 (`draft = {}` postaje pravi potez mišem). Detalji o veličini i dokazima su u opisu PR-a.

Val Platno, K7 (rizik srednji): `src/js/notebook.js` je preimenovan (`git mv`) u `src/js/biljeznica/biljeznica.js` i postao ES modul paketa `js/notebook.js` (ulaz `src/js/biljeznica.mjs`, `BUNDLES['js/notebook.js']`, `MODULE_SOURCES` + `js/biljeznica.mjs`, `js/biljeznica`). Paket je na istom (27.) mjestu u `index.html` i pod istim nazivom, pa `index.html`, `sw.js` i otisci ostaju nepromijenjeni. Kod modula je isti kao u klasičnoj skripti; `'use strict'` je zamijenjen izvozom (`export { ... }` na kraju) i `Object.assign(Kuke, {exportNote})` na vrhu, a zadnji dio (`startStudio()` i usmjeravanje po adresi) je funkcija `pokreni()` koju ulaz poziva tek nakon `ugradi` (most mora postojati prije, jer `startStudio()` i `studio.js` čitaju `requestedView` i `startBoth`). Tijelo `pokreni()` nije uvučeno, da razlika bude čitljiva. Most prema drugim skriptama je `src/js/biljeznica/most.js` (`MOST_BILJEZNICA`, 23 imena: `view` kao getter bez settera, 21 nepisiva vrijednost, među njima `requestedView` i `startBoth`, i kuka `exportNote`). `exportNote` je prešao iz `KLASICNA` u `IMENA`: pohrana je u `Kuke`, a popis `KLASICNA` je uklonjen jer nema više deklaracija u klasičnim skriptama. ESLint ima novi blok za `src/js/biljeznica/**` (globali: klasična imena, MOST i most platna), a klasični blok i blokovi paketa dobivaju `biljeznicaBridged`. Testovi: `test/moduli.test.mjs` provjerava oba mosta istom petljom (tablica jednaka izvozu, svako ime koje druga skripta ili drugi paket čita je u tablici, bez mrtvih imena, bez deklaracija imena mosta u drugim skriptama), `ugradi` za bilježnicu, mjesto paketa u nizu, da na vrhu `biljeznica.js` nema golih poziva i da `pokreni()` počinje s `startStudio()`, te novi test lanca omota za `exportNote` kao accessor nad `Kuke` (zamjena za test `KLASICNA`); `test/kopija.test.mjs` i `test/rich13.test.mjs` čitaju novu putanju; inventar (`IZVORI_PAKETA`) čita `notebook.js` iz modula pod starim nazivom, pa snimka `test/globalna-imena.json` ostaje nepromijenjena; `smoke.mjs` provjerava imena oba paketa na stvarnom `window` (nema nepromjenjivih svojstava, `view` bez settera). Jedna e2e provjera (`regresija.mjs`, oblikovanje teksta) zvala je privatnu `focusAtEnd()` iz `page.evaluate`; sada zove izvezeni `focusSaved()` (isti učinak: fokus na kraj uređivača nakon što je spremljeni odabir nestao). Veličina početnog JS-a (33 skripte): 335.320 B (144.532 B gzip) prije, 334.178 B (144.752 B gzip) poslije. Detalji o dokazima su u opisu PR-a.

Val Platno, K8 (rizik srednji: vruće funkcije `render`, `tick` i put poteza): stanje prikaza i reprodukcije (`width`, `height`, `scale`, `ratio`, `offset`, `sheetView`, `dirtyOverlay`, `rate`, `repeat`, `playing`, `review`, `position`, `frame`, `last`, `timeline`, `completed`, `seekPointer`, `wasPlaying`) preseljeno je iz `let` deklaracija u objekt `S` u `src/js/platno/stanje.js`; 200 referenci u `platno/studio.js` prepisano je mehanički (kodmod nad AST-om s eslint-scope: samo reference koje se razrješavaju na vrhnje `let`, bez lokalnih `last`, svojstava `nav.last`/`nav.frame` i ključeva objekata). Fasada `Platno` čita i piše `S`. Most ima novu vrstu `stanje` (9 imena koja druge skripte čitaju: getter bez settera nad `S`); `ugradi(M, S, cilj)`, test `moduli.test.mjs` i `smoke.mjs` prilagođeni. `test/globalna-imena.json` nije mijenjan. Početni JS u `dist/app`: 334.178 B (144.752 B gzip) prije, 335.821 B (144.915 B gzip) poslije (+1.643 B, 33 skripte).

Val Platno, K9 (rizik srednji: `doc` i `draft` su najviše čitana imena): stanje dokumenta i pohrane (`doc`, `redo`, `tool`, `draft`, `liveFrame`, `incCanvas`, `db`, `changed`) preseljeno je iz `let` deklaracija u objekt `S` (`src/js/platno/stanje.js`); 170 referenci u `platno/studio.js` prepisano je mehanički istim kodmodom kao u K8 (AST, eslint-scope: samo reference koje se razrješavaju na vrhnje `let`; `export` popis ručno). Početna vrijednost `S.doc` je `sample`, a postavlja je `studio.js` (primjer se računa tamo). Fasada `Platno` (`doc`, `redo`, `tool`, `db`, `changed`) čita i piše `S`. Most: `db`, `doc`, `draft`, `redo` i `tool` prešli su iz vrste `cita` u `stanje` (isti globalni nazivi, getter bez settera nad `S`), pa je 14 imena `stanje`, a `cita` u mostu platna više nema; izvoz `studio.js` izgubio je ta imena (`liveFrame`, `incCanvas` i `changed` druge skripte ne čitaju). `docs`, `memory`, `pending`, `session`, `sample` i `palette` (plan ih navodi u K9) ostaju `const` u modulu: nikad se ne pridružuju, most ih već izlaže kao nepisive vrijednosti, a seljenje u `S` bi samo produljilo reference i pretvorilo ih u pisive; `options` ostaje `const` objekt. `test/globalna-imena.json` nije mijenjan (inventar ne vidi razliku). Test `ugradi` u `test/moduli.test.mjs` prilagođen. Početni JS u `dist/app`: 335.821 B (144.915 B gzip) prije, 336.660 B (144.970 B gzip) poslije (+839 B, 33 skripte); zbroj K8 i K9 je +2.482 B, ispod praga od +3 KB za `mangle-props` (docs/PLAN-PLATNO.md, odluka 4).

Val Platno, K10 (rizik srednji: put poteza, latencija): pero i dodir (`round2`, `toPoint`, `samplePoint`, `startIncremental`, `drawLive`, `nav*`, `scheduleView`, `clearDraft`, `startDraw`, `move`, `finish`) preseljeni su iz `platno/studio.js` u `platno/olovka.js` (137 redaka, tijela ista, bez zamjena imena jer je stanje već u `S`). Kružni uvoz `studio.js` ↔ `olovka.js` je siguran: `olovka.js` pri uvozu samo deklarira funkcije i `const active=$('active')`, a uvezena imena iz `studio.js` (već izvezena za most: `surface`, `live`, `ctx`, `render`...) koristi tek pri događaju. Slušači na `surface` nisu mogli ostati na vrhu modula (`surface` je tada još u TDZ-u), pa su u funkciji `postaviOlovku()` koju `studio.js` zove točno na starom mjestu (iza `change`, prije `$('play').onclick`): redoslijed registracije je isti. `finish` se izvozi iz `olovka.js`, a `studio.js` ga ponovno izvozi za most (isti globalni naziv, isti popis izvoza). Testovi: `DODATNI_MODULI` u `test/pomocno/inventar.mjs` uvodi `olovka.js` u inventar, test mostova (svoja imena paketa) i test golih kuka; `test/globalna-imena.json` nije mijenjan. Početni JS u `dist/app`: 336.660 B (144.970 B gzip) prije, 336.697 B (145.012 B gzip) poslije (+37 B, 33 skripte).

Val Platno, K14 (rizik srednji: unos teksta, IME i `composing`): stanje teksta bilježnice (`view`, `written`, `idx`, `selection`, `redoWriting`, `undoWriting`, `lastInput`, `composing`, `pasting`, `previousType`, `lastReplay`, `previousDoc`) preseljeno je iz jedne `let` deklaracije u objekt `T` u `src/js/biljeznica/stanje.js`; 75 referenci u `biljeznica/biljeznica.js` prepisano je mehanički (kodmod nad AST-om s espree i eslint-scope: samo reference koje se razrješavaju na vrhnji `let`, uz zasebno rukom izmijenjene deklaracije i izvoz). Most `biljeznica/most.js` dobiva vrstu `stanje` kao `platno/most.js`: `view` ostaje isto globalno ime (getter bez settera, sada nad `T`); `ugradi(B, T, cilj)`, `biljeznica.mjs`, `moduli.test.mjs` prilagođeni. `test/globalna-imena.json` nije mijenjan. Skriptirana CDP provjera sastavljanja (`Input.imeSetComposition`, zatim `insertText`, blur usred sastavljanja, undo/redo, lijepljenje) daje na `main` i na grani isti tekst i povijest. Ručna provjera IME-a na pravim iOS i Android uređajima (`docs/PROVJERA-UREDAJI.md`) još čeka. Početni JS u `dist/app`: 335.821 B (144.915 B gzip) prije, 336.666 B (145.052 B gzip) poslije (+845 B, 33 skripte). **Dopuna (22. 12. 2026.):** svojstva `oncompositionstart` i `oncompositionend` u preglednicima ne postoje, pa zadnja sastavljena riječ nije bila zapisana do sljedećeg unosa. Sada to rade `addEventListener` i `finishWord` (kraj riječi, izlazak iz polja, naredba usred riječi, promjena bilješke, skrivanje aplikacije), pa se zapis od `main` namjerno razlikuje; test je `test/e2e/sastavljanje.mjs`.

Raspored na mobitelu (trake s alatima): gumbi od 44 px (`access.css`, P-023) nisu stali u trake skrojene za manje gumbe, pa su na 320 do 390 px krajevi traka bili odrezani i nedostupni. Traka studija (`#special`), traka pera i boja (`#tools`, na mobitelu su bile nedostupne zadnje boje) i traka teksta (`#format`) sada se pomiču vodoravno; strelica na rubu pokazuje da ima još alata (`data-more`, `trayEdges` u `profiles.js`), a fokus tipkovnicom dovodi cijeli gumb u vidno polje. Gumb za napredni studio na mobitelu nosi natpis „Napredno”. Natpisi u Glazbi (instrumenti po tri u retku, i na računalu) i Likovnoj (alati uređivača) više ne izlaze iz gumba, a u prikazu Oboje gumbi se ne preklapaju. U Matematici formula i vrijednost idu u prvi kut kroz koji ne prolazi krivulja, a ako takvog nema, ispisuju se bez okvira; to vrijedi i na računalu te u izvozu. Čuva ih `test/e2e/trake.mjs` (12 studija, prikazi Skica, Oboje i uređivač, 320, 360, 390, 768 i 1024 px; oko 30 s, dio `npm run test:e2e`). Na tabletu (736 do 1050 px) gumb „Napredno” i dalje je samo ikona.

Safarijeva traka na iPhoneu (vodoravno): Safari je skriva samo kad korisnik pomiče dokument, a Studio ga nije pomicao, pa je traka stalno zauzimala dio zaslona. Samo u Safariju na iPhoneu, vodoravno i izvan instalirane aplikacije, dokument je sada viši od zaslona, a `#app` stoji na mjestu (`pristup13.js`, `.pomak14` u `access.css`): povlačenje po zaglavlju ili stupcima alata skriva traku. Uputa se prikazuje jednom. Test `safari-traka.mjs` oponaša promjenu visine u Chromiumu i WebKitu; da se traka stvarno skriva, treba potvrditi na uređaju (`PROVJERA-UREDAJI.md`).

Statika nosača, dio 1 (proračun, bez sučelja): `src/js/nosaci.js` rješava ravninske grede, okvire i rešetke, a `src/js/nosacipostupak.js` ispisuje ravnotežne jednadžbe s brojevima i računa svojstva presjeka. Obje su čiste funkcije u odgođenoj skupini `nosaci`. Prvo se ispituje rang matrice ravnoteže (ovisi samo o geometriji): labilna konstrukcija dobiva opis i oblik pomaka, nikad brojeve. Zatim metoda pomaka daje sile na krajevima štapova, a dijagrami N, V, M i progibna linija su točni polinomi po poljima. Dogovor o predznacima: N > 0 je vlak, V > 0 zakreće odrezani dio u smjeru kazaljke, M > 0 rasteže donju stranu štapa (desno od smjera početak prema kraju). Vrijedi teorija malih pomaka bez posmične deformacije. Provjere u `test/nosaci.test.mjs`: zatvoreni izrazi iz tablica, okvir izračunat programom PyNiteFEA, presjeci programom sectionproperties, te ravnoteža i kompatibilnost na 1500 slučajnih konstrukcija.

Studio Statistika, prvi dio (jezgra): `src/js/statjezgra.js` su čiste funkcije bez DOM-a za uvoz tablice (zarez, točka-zarez, tabulator, decimalni zarez, windows-1250), opisnu statistiku, Shapiro-Wilk, Levene (medijan), t testove, ANOVA-u (i Welchovu) s testovima Tukey-Kramer i Games-Howell, Mann-Whitney, Wilcoxon, Kruskal-Wallis s Dunnovim testom, hi-kvadrat, Fisher, Pearson, Spearman, linearnu regresiju i Cronbachovu alfu, s veličinama učinka i intervalima. Datoteka je u lijenoj skupini `statistika` i još je ne zove nijedan zaslon. `test/statjezgra.test.mjs` uspoređuje rezultate s vrijednostima iz programa scipy, statsmodels, pingouin i scikit-posthocs (`test/fixtures/statistika/`, uz skriptu koja ih računa) te s certificiranim skupovima NIST StRD Norris i Longley. Namjerno izostavljeno: interval za Spearmanov ρ, za η² i za rang-biserijalnu korelaciju, te točan p za podatke s vezanim rangovima.


Studio Statistika, drugi dio (studio i sučelje): trinaesti studio `stats`. `src/js/statizvjestaj.js` je čist modul koji iz stanja radi nalaz (tablice, rečenica u APA obliku, pretpostavke, upozorenja, podaci za graf) i vodič „Koji test?”, a `src/js/statistika.js` crta i vodi sučelje s karticama Podaci, Analiza i Koji test?. Granice su 1000 redaka, 60 varijabli i 10 000 ćelija jer svaki korak sprema cijelo stanje; veća tablica se odbija, ne reže. Stupci s imenima i vremenom ne uvoze se. Stari oblik zapisa ne postoji (`legacy: null`), pa `Studiji.mediaFields()` sada uključuje i studije koji imaju samo okvire Pro10, a ogledni rad daje sam modul (`example`). Nema: ANOVA-e za ponovljena mjerenja, Friedmanova i McNemarova testa ni logističke regresije; vodič to kaže. Provjera: `test/statizvjestaj.test.mjs` i `test/e2e/statistika.mjs`.

Studio Statistika, treći dio: ANOVA za ponovljena mjerenja (Mauchly, Greenhouse-Geisser, Huynh-Feldt, parovi s Holmovom prilagodbom), Friedmanov test (Kendallov W, parovi Wilcoxonovim testom) i McNemarov točan test, provjereni prema statsmodelsu, pingouinu i scipyju; vodič sada vodi do njih, pa od navedenog nedostaje samo logistička regresija. Pri promjeni analize varijable se biraju po razini mjerenja (hi-kvadrat više ne nudi brojčanu varijablu dok postoji kategorija), a izbor korisnika ostaje ako odgovara. Ogledni podaci dobili su tri izmišljene varijable: Odgođeni test, Plan učenja prije i Plan učenja poslije.

Statistika i privatnost: u svemu što ide nekome drugome (paket, dijeljeni JSON, puna reprodukcija) stanje studija zamjenjuje se slikom i nalazom bez podataka, i u ranijim koracima i na platnu; podaci ulaze samo uz kvačicu koja nije unaprijed označena. Vlastite kopije sadrže podatke i to kažu.

Skriveni sadržaj ostalih studija: prije izvoza za nekoga drugoga uz svaku sliku piše što ide s njom, a na slici se ne vidi (druge stranice, nazivi skrivenih oznaka, skriveni slojevi, ostali kadrovi, datoteke koje nisu otvorene, ispis pokretanja, potezi ispod gumice, opterećenja koja prikaz nosača ne crta, rukopis izvan grafa, elementi izvan papira ili potpuno prekriveni, tekst nalaza Statistike, 3D model sa svih strana, upisi na drugoj kartici, i postupak s kartice „Moj postupak”). Izbor „Izostavi ono što se ne vidi na slikama” to uklanja gdje studio zapis i dalje može otvoriti; inače se samo kaže. Opis i rez po studiju su u `Studiji.hidden`. Za Tablicu se, samo uz uključene podatke, imenuju ostali listovi, skriveni redci s podacima, formule, ćelije izvan slike (ili cijela tablica kad je slika grafikon) te točne vrijednosti i cijeli tekst; ništa se od toga ne izostavlja zasebno, jer bi se promijenile prikazane vrijednosti, a bez podataka ionako izlazi samo slika. Skrivenih stupaca Tablica nema.

Pitanje „Imaš li radove u samostalnoj datoteci Studija?” stajalo je kao plutajuća traka preko rada (P-014 je tražio samo pitanje pri prvom pokretanju); sada je na početnom zaslonu bez radova, a prijenos ostaje i u „Kopija bilježnice”.

Mobitel na boku: zaglavlje je jedan redak, alati pera su u stupcu lijevo, alati studija desno (`access.css`, iza P-034), a rad dobiva cijelu preostalu visinu. Od boja se vidi odabrana, dodir otvara ostale. Rjeđe radnje (reprodukcija, Platno, Studiji, papir, naredbe, skice, a u prikazu Oboje i poništavanje teksta) su u ladici iza gumba s tri točke. Obavijesti (`.traka13`) skraćuju rad umjesto da ga prekriju. Uređivač studija i Platno idu preko cijelog zaslona; crtež u uređivaču stane cijeli i ostaje na mjestu dok se pomiču kontrole. Promjena veličine platna (okretanje, ladica) više ne poništava povećanje i pomak crteža (`resize` u `platno/studio.js`). Ispravljen je i sudar imena: klasa `traka13` na `body` povlačila je i stil plutajuće obavijesti, pa je otvaranje reprodukcije na boku smanjivalo cijelu stranicu; sada je `ladica13`. Čuva `test/e2e/trake.mjs` (667x280 do 932x430, u CI-ju i WebKit); iPhone ostaje za ručnu provjeru.

### P-091: crteži uz AI alat

Dio 1 (zapis, raspored i prva skupina: dijagram toka, organigram, mentalna mapa, vremenska crta). Na Platnu, „Dodaj”, „Crtež uz AI alat”: student opiše crtež, kopira upit koji složi Studio, pokrene ga u svom alatu i zalijepi odgovor. Studio ne radi mrežni poziv i nema ključ. Odgovor je nepouzdan unos: `crtezzapis.js` ima vlastiti čitač zatvorenog JSON zapisa `crtez-1` s granicama veličine, broja elemenata i duljine teksta; HTML, poveznice i nepoznata polja odbija uz poruku i upit za ispravak. AI daje samo elemente i veze, a `crtezraspored.js` računa položaje. Na platno idu obični tekstovi i crte koje student pomiče, ispravlja i briše; veze prate elemente. Sve je u odgođenoj skupini `crtezi`.

Podrijetlo: svaki element nosi `ai` (alat koji je student naveo, vrijeme), prvi događaj i upit. Oznaka „navedeno: iz AI alata” crta se ispod crteža na platnu i u svakoj slici platna. Granica: tko sve obriše i nacrta ponovno, ima crtež bez oznake, a umetanje i uklanjanje ostaju u povijesti platna; crtež napravljen drugdje i uvezen kao slika Studio ne prepoznaje i to ne tvrdi. Zadatak u Studiju ne nosi pravilo o AI alatima, pa dijalog upućuje studenta da ga provjeri.

Provjera: `test/crtezi.test.mjs` (izmišljeni ispravni i neispravni odgovori, slučajne strukture bez preklapanja) i `test/e2e/crtezi.mjs`. Upiti nisu isprobani u stvarnim AI alatima. Slijedi dio 2: električna shema i shema grede, koje se otvaraju u postojećim studijima. Tlocrti su ostavljeni za kasnije.

Nakon pregleda paketa 1: oznaka ostaje i kad se preko crteža na listu povuče potez, obriše dio ili umetne nova slika. Zalijepljeni odgovor čuva se na uređaju dok se crtež ne umetne. Čitač podnosi komentare, „početak” i velika slova u obliku. Izmjena natpisa ponovno računa raspored; ako je student elemente već ručno slagao, okvir raste, a ostali okviri istog crteža se odmiču. Uklanjanje elementa uklanja i njegove veze, u jednom koraku. Granica: odmiču se samo elementi istog crteža, a ne i drugi objekti na platnu.

Python u WebKitu: motor povremeno sam prekine Pyodide („access to a null reference”), viđeno pri uvozu pandasa, pa student umjesto tablica dobije pogrešku. Program se tada jednom pokrene iznova s istim sjemenom i unosima (`py-sucelje.js`); drugi put piše da pogreška nije u kodu. Uzrok je u motoru ili Pyodideu i nije uklonjen.

U CI-ju WebKit povremeno izgubi stranicu ili preglednik usred testa (`python.mjs`, `trake.mjs`, `preglednici.mjs`), a isti kod u drugom pokretanju prođe. Za `trake.mjs` se u mjerenju rušio sam WebKit na Linuxu: test bez izmjena pao je u 7 od 79 prolaza, a uz crtanje platna na procesoru (`WEBKIT_SKIA_ENABLE_CPU_RENDERING` u `ci.yml`) nijednom u 180. Da je uzrok crtanje preko programskog OpenGL-a, zaključak je iz učinka te postavke i niti koje su se rušile. `python.mjs` se srušio i s tom postavkom, pa je njegov uzrok drugi i još nije poznat; za `preglednici.mjs` nije provjereno. Zato `python.mjs` za svaki prolaz otvara novi preglednik, a `python.mjs` i `trake.mjs` pri padu ispišu što je palo i na kojem koraku. Ništa se ne ponavlja: pad i dalje ruši test.

Dodir na Platnu (svi objekti): traka odabranog objekta pojavljivala se pod prstom pa je isti dodir pritisnuo njezin gumb. Gumb u dijalogu Platno sada prima samo klik čiji je i pritisak počeo na njemu (`boardui.js`), a traka i oznaka podrijetla stanu na slobodnu stranu objekta; ako slobodne strane nema, pogled se pomakne najmanje što treba, ali nikad dok dodir traje. Provjera: `test/e2e/platno-dodir.mjs`.

Ostavljeno za kasnije: svijetla inačica crteža za papir i ispis. Crtež je zasad uvijek na tamnoj podlozi, i u izvozu.

### P-094: studio Kemija

Dio 1: osamnaesti studio `chem` u odgođenoj skupini `kemija`, bez nove ovisnosti i bez mrežnog poziva. Četiri prikaza dijele jedan zapis: Struktura, Jednadžba, Otopine i Titracija. `kemstruktura.js` drži molekulu (najviše 300 atoma), vodikove atome po uobičajenoj valenciji, prstene, uređivanje crteža i MOL V2000 (uvoz u napomeni kaže što nije preneseno); `kemformula.js` čita formule i jednadžbe, izjednačava ih točnim cijelim brojevima (i polureakcijama u kiselom i lužnatom) te računa mjerodavni reaktant i iskorištenje; `kemotopina.js` ima osam računa s postupkom i krivulju titracije; `kemplatno.js` crta kanvas, SVG i PNG; `kemui.js` drži stanje i kontrole. Sve što se radi dodirom može se i poljima, pa je studio upotrebljiv samo tipkovnicom. Studio nema stari oblik zapisa (`legacy:null`); baza ostaje v3.

Čitanje unosa: dio nejasnih zapisa odbija se porukom, a ono što Studio pogađa (naboj iza slova, hidrat iz razmaka) ispisuje kao „Pročitano kao”. To ne hvata svaku nejasnoću. Brojčana polja su tekstna i primaju decimalni zarez ili točku neovisno o jeziku preglednika; zapis s oba znaka („1.000,5”) se odbija, kao i „1.000” (tisuća ili jedan); razlog stoji uz polje. Razmak ispred vode čita se kao hidrat („CuSO4 5H2O”), a drugi razmak između broja i broja ili slova se odbija. Znamenke 0 i 1 nikad nisu naboj. Slijepljena strelica „-->” odbija se kad na nekoj strani stoje ioni ili elektroni, jer minus može pripadati ionu; bez toga čita se kao strelica. Molarna masa ne prima broj ispred formule (ni hemihidrat zapisan kao „2CaSO4·H2O”). Uz „Co” iza drugog simbola (npr. „CaCo3”) stoji napomena da je Co kobalt. Unesena količina 0 računa se kao 0, a ne kao suvišak. U puferu dodana kiselina ili baza nema volumen, a potrošeni oblik je 0 uz ispisani suvišak. Molarna masa u postupku ispisuje se s do četiri decimale; zbog zaokruživanja međurezultata ručni račun može se razlikovati u zadnjoj znamenki. Ion s punom ljuskom (npr. Cl⁻) ne dobiva vodik uz nacrtanu vezu, sam atom H ostaje H, a MOL uvoz javlja i oznake polimera koje ne prenosi. Naziv koji je dao Studio sprema se uz svaki korak, i uz prvi, pa ga poništavanje i ponavljanje vraćaju zajedno s molekulom. Korak bez spremljenog naziva (stariji zapis) dobiva naziv koji slijedi iz same molekule: naziv primjera ako je nepromijenjen primjer, inače „Nova molekula”. Studio mijenja samo naziv koji je sam dao; naziv koji je upisao student ne dira se.

Olovka i dlan: platno studija slijedi pravilo glavnog platna (`Ink.input`). Dlan ne prekida potez olovkom, a nakon olovke jedan prst samo pomiče prikaz, ovisno o postavci „Dodir”.

Izvori: mase elemenata su skraćene vrijednosti IUPAC/CIAAW 2024, pKa vrijednosti i područja indikatora iz CRC Handbook of Chemistry and Physics. pH se računa iz pune bilance naboja, bez udžbeničkih zanemarivanja. Pretpostavke su ispisane u studiju: 25 °C, pKw 14,00, koncentracije umjesto aktivnosti, volumeni se zbrajaju. Studio samo crta i računa; ne daje postupke priprave tvari.

Provjera: `test/kemija.test.mjs` uspoređuje formule, vodikove atome i MOL s RDKitom, molarne mase s paketom periodictable, 20 jednadžbi s chempyjem, a pH titracija, slabih otopina i pufera s korijenima polinoma na 60 znamenaka (mpmath) i s primjerom pufera tris iz Harrisova udžbenika. Vrijednosti zapisuje `test/kemija/reference.py`, koji nije dio aplikacije ni CI-ja. `test/e2e/kemija.mjs` crta dodirom i mišem na pet veličina zaslona i provjerava da jedan dodir na ploču nikad ne pritisne i kontrolu koja se pojavi pod prstom. Uređeno polje sprema se prije radnje gumba, a kontrole se iznova slažu tek nakon pritiska; prije toga je u Safariju prvi dodir na gumb propadao. CI ga u WebKitu vrti na širini 390 (posao `preglednici`); ostale širine i Firefox pokreću se ručno (`PREGLEDNIK=webkit`). Ispis zasad izostavlja crteže svih studija, pa i ove; Word i paket ih nose.

Granice: nema aromatskih krugova, delokaliziranih naboja, V3000, imena spojeva, provjere stereokemije (R/S, E/Z) ni mehanizama sa zakrivljenim strelicama; jednadžba s više neovisnih rješenja traži polureakcije; koeficijenti aktivnosti nisu uračunani. Slijedi: spektri i vježbe s provjerom odgovora.

### P-093: studio Dijagrami

Prvi dio: petnaesti studio `diagrams` (lijena skupina `dijagrami`, koristi `CrtezRaspored` iz skupine `crtezi`) crta genogram, ekomapu, mapu argumenata i sintaktičko stablo. `dijagrami.js` drži model, izmjene i čitanje teksta, `dijagramiraspored.js` računa položaje i vraća popis crta i tekstova, `dijagramiplatno.js` ih crta na kanvas, u SVG i na živu plohu, a `dijagramiui.js` je sučelje. Veze se ne spremaju kao točke nego se računaju iz elemenata, pa se ne mogu odvojiti. U genogramu se osoba pomiče samo vodoravno i unutar svojeg reda, da se redoslijed rođenja ne promijeni. Isti dijagram unosi se dodirom i tekstom (uvučeni redci, za stablo označene zagrade), u oba smjera. Legenda sadrži samo upotrijebljene znakove; izvori znakova i razlike među priručnicima pišu u kartici Izvoz. Izvoz: SVG, PNG, PDF, slika u bilježnici (odatle i u Word) i paket za Ducturu (slika uz cijeli zapis; dijalog izvoza prije spremanja kaže da idu i nazivi koji se na odabranom dijelu ne vide). Word nosi samo sliku. Velik dijagram može u bilježnicu ući u dijelovima, a PDF tada iza cijelog dijagrama ima i uvećane dijelove. Baza ostaje v3.

Granice: najviše 90 elemenata i 14 razina. Osoba u genogramu ima najviše jedne upisane roditelje, a par mora biti u istom naraštaju. Dijelovi velikog dijagrama režu se po mreži s preklopom, pa rez može proći kroz znak. PDF je slika, a SVG nema ugrađen font (širina svakog teksta je zapisana). Ispis bilješke iz preglednika i dalje izostavlja slike studija, kao i kod ostalih studija. Provjera: `test/dijagrami.test.mjs` i `test/e2e/dijagrami.mjs`. Slijedi: uređivanje više elemenata odjednom, pomicanje veza u genogramu i rezanje dijelova između elemenata.

### F1: WebKit i Firefox u automatskim testovima

CI posao `preglednici` (matrica motora `webkit` i `firefox` i dijelova `osnovno` i `kod`, `ubuntu-24.04` jer Playwright 1.57.0 nema te motore za noviji `ubuntu-latest`) po dijelovima pokreće testove popisane u `PREGLEDNICI` u `scripts/e2e.mjs`: dio `osnovno` (`preglednici.mjs`, `smoke.mjs`, `izvoz-privatnost.mjs`, `ucitavanje.mjs`, `povijest.mjs`, `pohrana-utrka.mjs`, `pohrana-segmenti.mjs`, `kartice-utrka.mjs`, `postupak.mjs`, u WebKitu i `trake.mjs --lezece`, `safari-traka.mjs`, `platno-dodir.mjs`, `kemija.mjs 390` i `zvuk-bez-mikrofona.mjs`, a u Firefoxu i `zvuk.mjs`) i dio `kod` (`pokretanje.mjs`, `python.mjs`). Novi dio dodaje se u taj popis i u matricu `dio`. Motor bira `PREGLEDNIK=chromium|webkit|firefox` kroz `test/e2e/preglednik.mjs`; Chromium ostaje zadan i i dalje koristi `CHROME`. `ucitavanje.mjs` ispisuje svaki korak i ruši se ako korak traje dulje od 120 s, uz ispis stanja stranice. Pokriveno: otvaranje bez pogrešaka, svih 12 studija, crtanje, tekst, spremanje i ponovno otvaranje, dijalozi i tipka Natrag, PNG, paket `.ductura`, šifrirana kopija, kontrolna kopija, rad bez mreže (poslužitelj se stvarno ugasi) i telefon s dodirom.

**Playwrightov WebKit na Linuxu nije Safari na iPadu.** Isti je motor, ali bez Apple Pencila, sustavne tipkovnice, dodavanja na početni zaslon, iOS-ovih granica memorije i brisanja podataka nakon 7 dana. Zeleni testovi ne zamjenjuju ručnu provjeru po [PROVJERA-UREDAJI.md](PROVJERA-UREDAJI.md).

Nalazi:

- WebKit 26, popravljeno: zatvaranje dijaloga (Escape, gumb) vraćalo je povijest s `navigation.traverseTo`, koji u WebKitu ne pomakne povijest ni ne javi pogrešku. Ostajao je zapis viška, pa je tipka Natrag radila u prazno, a stranica se povremeno srušila ("Target crashed", 6 od 68 sjemena u `povijest.mjs`; 0 od 30 bez `traverseTo`). `povijest13.js` u WebKitu sada koristi samo `history.go`. Cijena: kao i u Firefoxu, Natrag pritisnut u istom trenutku kad se dijalog zatvara može izaći iz aplikacije.
- WebKit, privatni prozor (privremeni profil): IndexedDB odbija Blob (`UnknownError: Error preparing Blob/File data to be stored in object store`), pa kontrolna kopija ne nastaje i Oporavak kaže "Spremanje nije uspjelo" uz uputu za izvoz. Sam rad se sprema (glavna baza nema Blobova). U trajnom profilu kopija nastaje i vraća se. Otvoreno: `recovery11.js` može spremati ArrayBuffer umjesto Bloba, uz čitanje starih zapisa.
- Spor preglednik (WebKit i Firefox), popravljeno: vlastiti `history.go(-1)` sporiji od 1,5 s ponavljao se, pa su dva pomaka mogla izvesti stranicu iz aplikacije, a zakašnjeli `popstate` tumačio se kao korisnikov Natrag i zatvorio novootvoreni dijalog. `povijest13.js` sada `go()` ponavlja tek nakon 10 s, a zakašnjeli `popstate` prepoznaje kao vlastiti. `povijest.mjs` to provjerava s `go()` usporenim na 2,5 s. Povremeni istek od 20 s u `ucitavanje.mjs` (WebKit, #157) odgovara toj grešci, ali uzrok nije dokazan: nije se ponovio u 32 uzastopna prolaza.
- Oporavak, popravljeno: iznimka u povratnom pozivu IndexedDB-a u WebKitu može ostaviti obećanje otvorenim ("Spremam lokalnu kopiju" bez kraja). `recovery11.js` sada takvu iznimku uvijek pretvara u odbijeno obećanje.
- WebKit na Linuxu nema snimanje WebM-a, a WebKit i Firefox nemaju `showOpenFilePicker` ni `showSaveFilePicker`: test provjerava poruku i ručni uvoz.

Razlike po motoru u testovima: WebKitova obavijest o nepoznatom `interactive-widget` ne ruši test; `ucitavanje.mjs` u privremenom WebKitu očekuje odbijenu kontrolnu kopiju; Firefox nema `isMobile`, pa telefon ima samo veličinu i dodir; povlačenje prstom je sastavljeno od PointerEventa jer Playwright izvan CDP-a nudi samo dodir. Datoteke koje traže CDP ili `isMobile` (olovka, tlak, dlan, virtualna tipkovnica) i dalje rade samo u Chromiumu.

Statika nosača, dio 2 (sučelje): četrnaesti studio `beams`. `src/js/nosaciplatno.js` crta shemu s reakcijama i kotama, dijagrame N, V i M, pomake, tablicu rezultata i presjek na zajednički kanvas 600 × 360, a `src/js/nosaciui.js` drži stanje, osam primjera, alate za prst, olovku i miš te ploču s poljima. Sve što se radi dodirom može se i poljima, pa je studio upotrebljiv samo tipkovnicom. Studio nema stari oblik zapisa (`legacy:null`), pa `Media.fields` dobiva i takve studije, a primjer za početnu daje sam modul (`example`). Baza ostaje v3, stari zapisi se ne mijenjaju. Rezultati idu u tekst bilješke kao popis (tekst ne poznaje tablice) i kao slika tablice. Čuvaju ga `test/nosaciui.test.mjs` i `test/e2e/statika.mjs` (320, 390 i 1280 px).

Studio Tablica, prvi dio (jezgra): `src/js/tabljezgra.js` čita i računa formule bez `eval` i bez konstruktora `Function`, a `src/js/tablformat.js` ispisuje brojeve i datume i čita unos. Datoteke su u lijenoj skupini `tablica` i još ih ne zove nijedan zaslon. Formula se sprema u obliku iz `.xlsx` (engleski nazivi, zarez, decimalna točka), a zaslon prikazuje i prima hrvatski zapis: isti engleski nazivi, točka-zarez i decimalni zarez. Nazivi se ne prevode jer ih ne prevode ni programi koje studenti koriste: u hrvatskom prijevodu LibreOfficea (paket `libreoffice-l10n-hr` 24.2.7) svih 413 naziva funkcija jednako je engleskima, a primjeri na hrvatskim stranicama Microsoftove podrške pišu `=SUMIF(A2:A5;">160000";B2:B5)`. Formula prepisana iz engleskih uputa prihvaća se kad je zarez jednoznačan, inače poruka traži točku sa zarezom. Kad se nešto promijeni, ponovno se računaju samo ćelije koje o tome ovise; krug daje `#CIKLUS!` samo ćelijama u krugu. Rezultate formula i zapise računa LibreOffice (`test/fixtures/tablica/`), a tri skupine odstupanja od Excela (logičke vrijednosti u rasponu, `0^0`, tekst kao izravan argument) navedene su s razlogom u `slucajevi.json`. Svjesna razlika od Excela: šifra s vodećom nulom i broj duži od 15 znamenki ostaju tekst, da se znamenke ne izgube.

Studio Tablica, drugi dio (funkcije): `src/js/tablfunkcije.js` dodaje oko 200 naziva funkcija (računske, uvjetne, pretraživanje, tekst, datumi, statistika, financije). Raspodjele uzima iz `StatJezgra`, pa je `statjezgra.js` sada zasebna lijena skupina o kojoj ovise `statistika` i `tablica`. 413 formula uspoređeno je s LibreOfficeom 24.2.7; gdje se Excel razlikuje (uglavnom vrsta pogreške i logičke vrijednosti u rasponu), razlog je u `slucajevi.json`. `XLOOKUP` i `XMATCH` LibreOffice 24.2 nema, pa ih test uspoređuje s `VLOOKUP` i `MATCH`. `RAND` ovisi o sjemenu, da spremljeni korak uvijek prikazuje iste brojeve. Nema: `OFFSET`, `INDIRECT`, funkcija koje vraćaju više ćelija (`FILTER`, `SORT`, `UNIQUE`, `TRANSPOSE`, `FREQUENCY`) ni funkcija baze podataka. Računanje ima gornju granicu (`WORK` u jezgri): broji pročitane ćelije i korake, ne vrijeme, pa isti dokument svugdje daje isto. Jedna formula smije potrošiti trećinu, a ćelije preko granice pišu `#PREVIŠE!`. Zato ni upisana formula ni otvorena datoteka ne mogu zamrznuti stranicu. Zbroj binomne, Poissonove i hipergeometrijske razdiobe radi do varijance od milijun, a t, F i hi-kvadrat do milijun stupnjeva slobode; preko toga rezultat je `#NUM!`.

Studio Tablica, treći dio (datoteke): `src/js/tablxlsx.js` čita i piše `.xlsx` i CSV, bez nove ovisnosti. Zapis koristi zip iz `paket12.js`, a za čitanje je dodan mali čitač koji raspakirava s `DecompressionStream`. Nepouzdana datoteka ima granice: 15 MB, 3000 dijelova, 45 MB po dijelu i 90 MB ukupno raspakirano, dubina XML-a 100, 20.000 ćelija. XML s `DOCTYPE` se odbija, vanjske se poveznice ne otvaraju, a makronaredbe se ne prenose. Popis onoga što nije preneseno vraća se uz podatke, i svaka se formula usporedi s rezultatom upisanim u datoteci. Vlastiti zapis ponovno je izračunao LibreOffice (`python3 test/fixtures/tablica/knjiga.py zapis.xlsx`). U stvarnom Excelu datoteke nisu otvorene.

Studio Tablica, četvrti dio (mreža): sedamnaesti studio `calc`. `src/js/tabluredi.js` drži stanje i sve izmjene (unos, ispunjavanje, kopiranje, premještanje, redci, stupci, listovi, izgled) bez DOM-a, `src/js/tablracun.js` računa u Workeru, a `src/js/tablica.js` je zaslon: mreža u kojoj postoje samo vidljive ćelije, red s formulom, kartice listova i ploča. Radi tipkovnicom, mišem, dodirom i olovkom. Na položenom mobitelu tablica ide preko cijele širine. Worker nastaje iz istih skripti koje je stranica već učitala, pa radi i u verziji od jedne datoteke. Ako ga preglednik ne dopušta, isti kôd računa u stranici. Izmjena šalje samo promijenjene ćelije; duži izračun piše „Računam…” i može se zaustaviti. Korak velike tablice (više od 1500 ćelija) čeka rezultate najviše 0,4 s i sprema sliku lista, da se raniji koraci ne računaju ponovno. Mjerenje je u opisu PR-a. Svaki korak sprema cijelu tablicu, pa tablica od 10.000 ćelija (oko 150 do 200 kB) dođe do granice od 42 MB nakon približno 200 do 280 izmjena; studio na to upozorava prije granice. Za nekoga drugoga izlazi samo slika lista (`closed`, docs/MODEL-PODATAKA.md), a prije spremanja `.xlsx` i CSV piše koji su redci skriveni. Čuvaju ga `test/tabluredi.test.mjs`, `test/stat-privatnost.test.mjs`, `test/e2e/tablica.mjs` (1280, 390, 320 i 740 × 330 px) i `test/e2e/stat-privatnost.mjs`.

Studio Tablica, peti dio (grafikoni, sortiranje, filtar): `src/js/tablgraf.js` iz raspona ćelija slaže i crta stupčasti, složeni, vodoravni, linijski i kružni grafikon te raspršenje s pravcem najmanjih kvadrata, bez DOM-a i bez ovisnosti. Grafikon čita raspone, pa prati umetnute retke, preimenovane listove i premještene ćelije kao formule; skriveni redci se ne crtaju. U `.xlsx` ide kao pravi grafikon (otvaraju ga LibreOffice 24.2.7 i openpyxl), a pri uvozu se iste vrste vraćaju; ostale se prijave kao neprenesene. Jedan grafikon može zamijeniti tablicu kao slika u bilježnici i tekstu. Bez podataka ostaje samo ono što je nacrtano, s vrijednostima zaokruženima na razlučivost slike. Sortiranje pomiče cijele retke i formule kao kopiranje, a zadnji redci sa zbrojevima (`SUM`, `SUBTOTAL`, `AVERAGE`, `MAX`, `MIN`, `COUNT`, `COUNTA`) ostaju na mjestu. Filtar ima jedan uvjet po listu i zapisuje se kao filtar i u `.xlsx`, pa `SUBTOTAL` ondje daje isti rezultat. Nema: više grafikona u jednoj bilješci, dvije osi, grafikona više vrsta odjednom, filtra s više uvjeta ni zaokretnih tablica.

Studio Tablica, skriveni redci i nazivi stupaca (dopuna petom dijelu):

- Brisanje, ispunjavanje, lijepljenje, izgled i rubovi preskaču sve skrivene retke (filtrirane i skrivene rukom) i to javljaju. „Ukloni retke” uklanja samo vidljive i javlja koliko ih je skrivenih ostalo. Izrezivanje, lijepljenje izrezanog i spajanje ćelija preko skrivenih redaka se odbijaju.
- Kopiranje i zbroj u traci stanja uzimaju samo vidljive retke. „Zbroji” preko skrivenih redaka piše `SUBTOTAL(9;…)`, a kad su neki skriveni rukom ili list nema filtar `SUBTOTAL(109;…)`. Traka stanja uz skrivene retke, kao i `SUBTOTAL`, ne zbraja ćelije sa `SUBTOTAL`.
- Filtar i njegovo uklanjanje ne otkrivaju retke skrivene rukom (polja `fh` i `fm`, docs/MODEL-PODATAKA.md). Stupac filtra prati umetnute i uklonjene stupce, a redci dopisani ispod tablice ulaze u ponovno filtriranje.
- Sortiranje, filtar, „Dodaj u tekst” i PNG čekaju izračun, a nakon „Zaustavi” se odbijaju.
- Tekst uz uzastopne godine prepoznaje se kao redak s nazivima. Učenik u „Prvi redak tablice” može odabrati i nazive i podatke.
- Uvezeni grafikon raspršenja u kojem nizovi nemaju isti raspon x ili je pravac na drugom nizu prijavljuje se kao neprenesen.
- Uklanjanje 5.000 razbacanih redaka na listu s 20.000 ćelija prolazi formule jednom (u Nodeu 71 ms, prije 75 s).

Čuvaju ga `test/tablskriveni.test.mjs` i `test/e2e/tablica.mjs`.

Otvoreno, SQL nad CSV datotekom (`src/js/py-pokretac.js`, funkcija `csv`): u datoteci odvojenoj znakom `;` stupac s brojevima poput „1.000,5” uvozi se kao tekst bez napomene, pa zbrajanje i usporedba na njemu daju krive rezultate. Nedovršen prijedlog s testom: grana `claude/trusting-galileo-6cc3g1-sitnice-2` (commit s porukom `fix(sql): ...`). Pregled prijedloga traži prije spajanja:

1. U datoteci odvojenoj zarezom i usamljeno „1.250” mora dobiti istu napomenu kao u datoteci sa `;`; sad se `1.250` i `2.400` čitaju kao 1,25 i 2,4 bez riječi.
2. Šifre i telefoni (`123.456.789`, `385.981.234.567`, `192.168.100.200`) ne smiju tiho postati brojevi: kad je stupac broj samo zbog više skupina znamenaka, to treba reći, a iznad 15 znamenaka stupac ostaje tekst.
3. Za `a;b / 1.250;1,5 / 2.400;2,5` SQL kaže 1,25, a Statistika 1250: decimalni zarez u drugom stupcu treba odlučiti i ovdje, uz napomenu.
4. Bez upozorenja za običan tekst: datumi `1.2.2026`, inačice `1.2.3`, brojevi sa znakom `+`, točke koje ne dijele skupine po tri znamenke, stupci s vodećom nulom.

### P-092: Stručni obrasci (pravo, sestrinstvo, nastavnički studiji, socijalni rad)

Prvi dio: šesnaesti studio `forms`, u lijenoj skupini `obrasci`. `src/js/obrasci.js` je mehanizam bez DOM-a: predložak je podatak (dijelovi, polja, veze i tekst provjere), a stanje, provjera valjanosti, veze i popis praznih ili nepovezanih mjesta su čiste funkcije. `src/js/obrascipredlosci.js` ima četiri predloška: studija slučaja s nacrtom tužbe i odgovora na tužbu, proces zdravstvene njege, priprema za sat sa zbrojem minuta te procjena i plan intervencije. `src/js/obrasciizlaz.js` iz istog popisa blokova radi pregled, ispis, Word s pravim tablicama i odlomke za bilješku i paket. `src/js/obrasciui.js` ima kartice Obrazac, Veze, Provjera i Dokument.

Granice: Studio ne navodi nijedan propis, dijagnozu ni službenu klasifikaciju; student ih upisuje sam. Provjera navodi samo što je prazno ili nije povezano i ne ocjenjuje sadržaj. Osobe i događaji u primjerima su izmišljeni i dokument to piše. Obrazac traži izmišljene ili anonimizirane osobe, a prije slanja drugome (paket za Ducturu, potpuna reprodukcija, suglasnost, kopije) Studio upozorava što ide uz sliku. Izbor „Izostavi ono što se ne vidi na slikama” uklanja polja kojih nema na slici, i stranke; tekst stavki na slici (i imena u njemu) i odabrane mogućnosti ostaju, a dokument koji se u paketu zasebno odabere nosi sav svoj tekst. Bilješka i paket nemaju tablice, pa redak tablice postaje stavka popisa. PDF nastaje preko ispisa preglednika.

Provjera: `test/obrasci.test.mjs` i `test/e2e/obrasci.mjs` (pet veličina zaslona, dodir). Obrasce nisu pregledali nastavnici tih struka. Nije isprobano u Microsoft Wordu ni na stvarnom iPhoneu i iPadu. Slijedi: ponavljanje sadržaja iz jednog dijela u drugi, prilagodba polja prema uputi kolegija i dijagrami iz P-093 uz obrazac.
