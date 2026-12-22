# Ručna provjera na stvarnim uređajima

Ovo automatski testovi ne mogu pokriti. Uz svaki korak zapiši uređaj, verziju sustava i preglednika te prošlo ili palo.

## iPad s Apple Pencilom

1. Otvori Studio u Safariju i kao aplikaciju s početnog zaslona. Otvori bilješku i prikaz Skica.
2. Piši rukopis: crta prati vrh bez vidljivog kašnjenja. Lagan pritisak daje tanku, jak debelu liniju, bez skokova.
3. Sjenčaj jako nagnutom olovkom: linija je tek malo deblja.
4. Piši s dlanom na zaslonu, i tako da dlan legne prije olovke: dlan ne ostavlja trag, skica se ne pomiče.
5. Odmah nakon podizanja olovke (unutar pola sekunde) dotakni zaslon dlanom: nema traga ni pomaka.
6. Nakon korištenja olovke: jedan prst pomiče skicu, dva prsta pomiču i povećavaju, dvostruki dodir vraća prikaz, a olovka i nakon povećanja piše točno pod vrhom.
7. Dugi pritisak i dvostruki dodir ne otvaraju povećalo, označavanje ni izbornik, ne povećavaju stranicu, a stranica se ne pomiče dok pišeš.
8. Postavke, Papir i unos: "Crtaj samo olovkom" (prst nikad ne crta), "Prst uvijek crta" (prst crta i nakon olovke, dlan dok olovka piše ne crta). Izbor ostaje nakon ponovnog učitavanja.
9. Reprodukcija nove skice ima isti tempo i debljine. Stare bilješke i ogledni primjeri izgledaju kao prije.
10. Beskonačno platno, način Olovka: širina prati tlak, prst pomiče, dva prsta povećavaju, dlan ne crta.
11. Dvostruki dodir na Apple Pencilu 2 ili stisak na Pro i lebdenje (iPad s M2): zapiši što se događa.
12. Tinta u likovnom studiju i dorada preko slike: dlan ne crta, crte su glatke.
13. Studiji (likovni, grafički, film, anatomija, statika, strujni krug, matematika): položi dlan na platno, olovkom pritisni gumb ili klizač u ploči, pa crtaj po platnu. Gumb radi iz prve, promjena ostaje, a od dlana ne ostaje ni potez ni pomak. U popisu koraka nema koraka od dlana.
14. Nakon olovke, prstom: u strujnom krugu pomakni element i spoji dva priključka, u dijagramu N, V ili M dodirni štap i očitaj vrijednost. Na platnu na kojem prst ne crta studio to napiše.
15. Dlan položen točno na priključak strujnog kruga dok je vodič započet dovršava vodič odmah. Zapiši događa li se to u stvarnom radu.
16. Ponovi na Android tabletu s olovkom (Chrome) i provjeri da nema treperenja pri crtanju i pomicanju.

## iPhone

1. Safari: na početnoj, ispod "Na ovom uređaju", vidi se uputa "Dijeli, pa Dodaj na početni zaslon" i napomena o pohrani.
2. Dodaj na početni zaslon, otvori s ikone: aplikacija se otvara bez Safarijeve trake, zaglavlje nije ispod sata.
3. Uključi način rada u zrakoplovu i otvori aplikaciju: radi, projekti su tu.
4. Izradi projekt, spremi, zatvori aplikaciju i otvori ponovno: projekt je tu.
5. "Izvezi za Ducturu": paket se sprema u Datoteke.

### Zvuk uz bilješku (P-089)

Automatski testovi u WebKitu provjeravaju samo ono za što ne treba mikrofon: spremanje komada, spašavanje nakon pada, slušanje i skok u MP4-u, izvoz i brisanje. Snimanje, MP4 kakav zapisuje sam Safari, zaključan zaslon i poziv ne mogu provjeriti. Prođi oboje: Safari i aplikaciju dodanu na početni zaslon. Zapiši inačicu iOS-a.

1. Zvuk, Počni snimati: prvo se vidi napomena o dopuštenju predavača, tek zatim pitanje iOS-a za mikrofon. Traka snimanja vidi se cijelo vrijeme, i nad dijalogom.
2. Snimaj 2 minute i piši olovkom ili prstom. Zaustavi jednim dodirom. Poslušaj, skoči na sredinu i na kraj: zvuk svira od tog mjesta, a trajanje je točno.
3. Snimaj i zaključaj zaslon na 1 minutu. Otključaj. Traka mora reći istinu: ako je mikrofon stao, piše „Mikrofon je prekinut” ili se snimanje nastavilo kao novi dio. Zvuk prije zaključavanja mora biti spremljen. Zapiši što se dogodilo.
4. Isto s prelaskom u drugu aplikaciju na 1 minutu i s dolaznim pozivom.
5. Snimaj i zatvori aplikaciju povlačenjem iz popisa. Otvori je: traka javlja koliko je spašeno, a gubi se najviše zadnjih nekoliko sekundi.
6. Snimaj 60 minuta uz uključen zaslon: zapiši potrošnju baterije, veličinu i ostaje li zaslon uključen sam.
7. Slušaj, pa dodirni riječ i potez: zvuk kreće odmah, bez drugog dodira, i odgovara onome što se tada govorilo. Tipkovnica se ne otvara. Dodirni nešto napisano poslije: piše da se zvuk tada nije snimao.
8. Izvezi zvuk: datoteka .m4a se otvara u aplikaciji Datoteke i ima ispravno trajanje.

### Safarijeva traka u vodoravnom položaju (iPhone, u pregledniku)

1. U Safariju otvori Studio, otvori bilješku i položi mobitel vodoravno: na dnu piše "Povuci zaglavlje prema gore za cijeli zaslon".
2. Povuci prstom prema gore po zaglavlju (u Skici može i po stupcu s alatima lijevo; u Tekstu i Oboje samo po zaglavlju): Safarijeva traka nestane, uputa nestane, a papir zauzme cijeli zaslon.
3. Nacrtaj crtu od ruba do ruba papira: crta je točno pod prstom, a traka se ne vraća.
4. Otvori Tekst, napiši nekoliko redaka i zatvori tipkovnicu, pa otvori i zatvori Studije: ništa nije odrezano ni pomaknuto. Zapiši vraća li se pritom traka.
5. Povuci zaglavlje prema dolje: Safarijeva traka se vraća. Okreni mobitel uspravno pa opet vodoravno: raspored je oba puta cijel.

## Prijenos između uređaja

1. Računalo prema iPadu, iPad prema iPhoneu, iPhone prema računalu: šifrirana datoteka (.dkopija) i QR kod; kod ima 20 znakova. Provjeri i da se stara kopija .ductura s kodom od 12 znamenki još otvara, i da otključavanje na iPhoneu traje ispod 2 s (600.000 iteracija, P-005).
2. Izravna veza na istoj mreži: provjera broja na oba uređaja, prijenos prolazi.
3. Prekid veze usred prijenosa: rad ostaje netaknut na obje strane.

## Pristupačnost i rasporedi (V13: P-023 do P-035)

Za svaki korak zapiši uređaj, model i verziju sustava (npr. iPad Air M2, iPadOS 18.2, Safari).

### iPad (Split View, Slide Over, Stage Manager)

1. Otvori Studio u Split Viewu na širinama 1/3 i 1/2 zaslona, zatim u Slide Overu i u Stage Manageru s prozorom povučenim na najmanju i na najveću veličinu. Širine u CSS pikselima se kreću od 320 do oko 700 px.
2. Na svakoj širini otvori: početnu, uređivač, dijalog Studiji, Platno, Matematiku. Nigdje ne smije biti vodoravnog pomicanja ni preklapanja kontrola.
3. Okreni iPad uspravno i vodoravno usred rada: raspored se mora prilagoditi bez gubitka sadržaja.
4. Dodir s dva prsta na površini za pisanje (nakon što si barem jednom pisao olovkom) poništava zadnji potez i ne pomiče platno. Dodir s tri prsta ponavlja. U postavkama "Papir i unos" uključi i isključi gestu i provjeri da isključena ne radi.
5. Dok olovka dodiruje zaslon, dodir dlanom i prstima ne poništava ništa.

### Virtualna tipkovnica (iPhone i Android)

Automatski test (`test/e2e/tipkovnica.mjs`) oponaša smanjenje vidljivog dijela, ali ne i stvarnu tipkovnicu, pa ovo treba proći na uređajima. Za svaki uređaj zapiši model, verziju sustava i preglednika te prošlo ili palo po polju.

Polja koja treba proći (svako zasebno, uspravno i vodoravno):

- pretraga na početnoj ("Pretraži projekte");
- naziv rada, mapa i oznake (Novi projekt ili izmjena podataka projekta);
- mapa (Nova mapa);
- brojevi u studiju Ekonomija: prvo polje i zadnje polje na dnu popisa;
- kod za prijenos (Otvori šifriranu kopiju, polje s 20 znakova);
- paleta naredbi (gumb za pretragu u pogledu).

Za svako polje:

1. Dodirni polje: tipkovnica se otvara, a polje i donji rub dijaloga ostaju iznad tipkovnice. Polje nije prekriveno ni zaglavljem dijaloga.
2. Dijalog se smanjuje na vidljivi dio i ostaje u njemu (nema praznog pojasa ispod ni iznad), a sadržaj dijaloga može se pomicati prstom do zadnjeg polja.
3. Pređi na drugo polje istog dijaloga (Tab tipkom na tipkovnici ili dodirom): novo polje se dovodi u vidljivi dio.
4. Zatvori tipkovnicu (Gotovo ili dodir izvan polja): dijalog se vraća na staru veličinu i položaj, bez trajnog pomaka.
5. Okreni uređaj dok je tipkovnica otvorena: polje ostaje vidljivo.

Po sustavima:

- iOS Safari i aplikacija s početnog zaslona: raspored se ne smanjuje, dijalog slijedi vidljivi dio (`visualViewport`). Provjeri i da povlačenje stranice dok je tipkovnica otvorena ne ostavlja dijalog izvan zaslona.
- Android Chrome: raspored se smanjuje sam (`interactive-widget=resizes-content`); dijalog ne smije biti viši od vidljivog dijela, a polje mora biti vidljivo bez ručnog pomicanja.
- Samsung Internet, Firefox za Android: zapiši ponaša li se isto (podrška za `interactive-widget` ovisi o inačici); ako se raspored ne smanjuje, polje i dalje mora ostati vidljivo.
- Vanjska tipkovnica (iPad, Android tablet): dijalozi se ne smanjuju i nema pomaka.

### Dodirni ciljevi i raspored na mobitelu

1. Na iPhoneu i Androidu prođi početnu, uređivač i dijalog Studiji: sve kontrole moraju se dati lako pogoditi palcem (najmanje 44 px). Zapiši sve što je preusko ili se preklapa.
2. Platno i studiji se otvaraju preko cijelog zaslona: ništa nije ispod ureza ni trake za početni zaslon (iPhone s Dynamic Islandom, Android s izrezom).
3. Vodoravno (mobitel na boku): površina za pisanje zauzima najveći dio visine, alati su u stupcima uz rubove, a reprodukcija, Platno, Studiji, papir i skice otvaraju se i zatvaraju gumbom s tri točke na kraju zaglavlja. Na iPhoneu provjeri u Safariju (s adresnom trakom i karticama) i s početnog zaslona (bez njih): ništa nije ispod ureza, a redak s kursorom vidi se uz otvorenu tipkovnicu.

### Čitač zaslona

1. VoiceOver (iOS) i TalkBack (Android): otvori Studiji, zatim Connect, zatim Moji uređaji. Fokus ostaje u dijalogu, a čitač najavljuje naslov svakog koraka. Nakon zatvaranja fokus je opet na gumbu koji je otvorio dijalog.
2. Na klizaču reprodukcije čitač govori npr. "00:12, potez olovkom, skica 1".
3. Ekonomija: čitač pročita graf kao tablicu (mjesec, prihodi, rashodi, rezultat, stanje). Matematika: tablica vrijednosti funkcije.
4. Platno tipkovnicom (iPad s vanjskom tipkovnicom): Tab bira objekt, strelice ga pomiču, R zakreće, Delete uklanja, a čitač najavljuje svaku radnju.

## Vizualna usporedba prije i poslije (alat `snimci`)

Ručni alat za provjeru da preuređenje CSS-a nije promijenilo izgled. Nije dio `npm run test:e2e` ni CI-ja.

1. Prije promjene: `npm run snimci -- --snimi /tmp/prije` (gradi aplikaciju i snima početnu, bilježnicu, platno, svih 13 studija te dijaloge Postavke, Izvoz i Privatnost na širinama 320, 768, 1024 i 1366 px).
2. Napravi promjenu, pa: `npm run snimci -- --snimi /tmp/poslije`.
3. Usporedi: `node test/e2e/snimci.mjs --usporedi /tmp/prije /tmp/poslije`. Izvještaj navodi broj i postotak različitih piksela po slici; izlaz je 1 ako neka slika prelazi prag.

Mogućnosti: `--prag <postotak>` (zadano 0.1), `--tolerancija <0 do 255>` razlika po kanalu (zadano 3: zamućena pozadina dijaloga daje šum od 1 do 3 razine), `--samo <dio imena>` (npr. `studio-math` ili `1366`). Za vlastiti preglednik postavi `CHROME=/put/do/chrome`. Sat, slučajni brojevi, animacije i kursor su zamrznuti od prvog crtanja, uvod „Prvi koraci“ je izričito postavljen (otvoren samo na snimci `prvi-koraci`), a snimka se uzima tek nakon `document.fonts.ready`, stabilnog rasporeda i dvije jednake uzastopne snimke, pa dva snimanja iste izvedbe daju 0 različitih piksela (prag 0).
