# Izvršavanje koda u studiju Programiranje

Odluka i dokaz za JavaScript, SQL i Python koji se pokreću na uređaju, bez poslužitelja. Mjereno 21. 12. 2026.

## Granice (odluka vlasnika, 21. 12. 2026.)

- Python je neobavezan dodatak: student ga preuzme jednom, zatim radi bez mreže.
- Pravilo stranice (CSP) smije se proširiti samo s `'wasm-unsafe-eval'`. `'unsafe-eval'`, umetnute skripte i tuđe adrese ostaju zabranjeni.

## Izvršna okolina

| Jezik | Okolina | Inačica | Licenca | Datoteke | Preuzimanje |
| --- | --- | --- | --- | --- | --- |
| JavaScript | preglednik, Blob radnik | nema ovisnosti | nema | 0 | 0 |
| SQL | sql.js (SQLite u WebAssemblyju) | 1.17.0 | MIT; SQLite je javno dobro | 2 | 0,75 MB (0,36 MB sažeto) |
| Python, osnovno | Pyodide, CPython 3.14.2 | 314.0.8 | MPL-2.0 i PSF | 4 | 13,4 MB (oko 6,3 MB sažeto) |
| Python, paketi | numpy 2.4.6, pandas 3.0.2, matplotlib 3.10.8 i 10 ovisnosti | iz `pyodide-lock.json` inačice 314.0.8 | BSD, MIT, PSF, MIT-CMU, Apache-2.0 | 13 | 17,1 MB (kotači su već sažeti) |

Veličine su stvarni bajtovi datoteka iz paketa npm-a i kotača s adrese izdanja Pyodidea, izmjereni pri preuzimanju. SQL i Python nisu dio ljuske ni samostalnog HTML-a. JavaScript radi svugdje, i u samostalnoj datoteci.

**Posluživanje.** Datoteke idu s adrese Studija (GitHub Pages). Granice su 1 GB po objavljenom siteu, 10 minuta po objavi i mekih 100 GB prometa mjesečno ([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). Svi dodaci zajedno su oko 31 MB, dakle 3 % granice sitea. 100 GB je oko 3.200 punih preuzimanja mjesečno ili 7.500 osnovnog Pythona. Kad bi to postalo usko, prvi korak je manji izbor paketa, a ne drugi poslužitelj.

**Povijest gita.** Velike datoteke ne idu u repo. Build ih preuzima s adrese izdanja i odbija ako se SHA-256 ne podudara s popisom u repou; isti otisak provjerava i aplikacija prije spremanja i prije svakog pokretanja.

**Preuzimanje.** Samo na klik, uz prikazanu veličinu, samo s vlastite adrese (`connect-src 'self'`), u zasebnu predmemoriju koja se može ukloniti. Ostatak aplikacije i dalje nema mrežnih poziva.

## Izolacija

Učenikov kod je nepouzdan jer datoteka može doći od nekog drugog. Radnik iz iste stranice inače **može** otvoriti bazu radova; to pokazuje kontrolni korak u testu.

| Mogućnost | Ishod |
| --- | --- |
| Okvir `sandbox` s vlastitim (opaque) ishodištem | Najjača granica, ali ne radi bez mreže u okviru zadanog CSP-a. Izmjereno u Chromiumu 158: service worker ne presreće zahtjeve takvog okvira, pa se njegova skripta bez mreže ne učita. Umetnuta skripta tražila bi otisak u `script-src`, a zasebna stranica `frame-src 'self'`. Oboje je šire od odluke vlasnika. |
| Radnik `data:` | Ima vlastito ishodište, ali traži `worker-src data:`. Također šire od odluke. |
| **Blob radnik iz kojeg se prije koda ukloni sve osim popisa dopuštenog** | Odabrano. Postojeći CSP je dovoljan (`worker-src blob:`), radi bez mreže i u samostalnoj datoteci. |

Kako je provedeno (`src/js/py-pokretac.js`):

1. **Popis dopuštenog, ne zabranjenog.** S globalnog objekta i cijelog lanca prototipova briše se svako ime koje nije na popisu `DOPUSTENO`. Novo sučelje preglednika zato je nedostupno dok ga netko ne doda.
2. **Zatvoreno pri pogrešci.** Nakon brisanja provjerava se da ništa nije ostalo. Ako jest, kod se ne pokreće.
3. **Nema koda iz teksta.** CSP zabranjuje `eval` i `Function`, pa je sve što se može izvršiti u predanom tekstu. Zato je dovoljno prije pokretanja odbiti `import()`, jedinu sintaksu koja bi mogla poslati zahtjev.
4. **Nema bijega iz omotnice.** Deklaracije funkcija podižu se prije prve naredbe, pa bi `function addEventListener(){…}` na vrhu skripte mogla preuzeti pripremu radnika. Zato se kod najprije provjeri sam za sebe, u radniku čija je prva naredba `throw 0` (sintaksa se provjeri, ništa se ne izvrši), a zatim se poziva iz funkcije, nakon uklanjanja. Tekst koji je sam za sebe ispravan ne može zatvoriti tu funkciju.
5. **Poruke su podaci.** Stranica poruke radnika svodi na poznat oblik i ispisuje ih kao tekst. Najviše 5.000 redaka i 200.000 znakova, zajedno za tekst, tablice i slike. Prazna ili kratka ćelija računa se kao 10 znakova, a slika kao 5.000. Granicu provodi i radnik i stranica, a kad se nešto odreže, to piše u ispisu.

`test/e2e/pokretanje.mjs` pokušava pročitati `ductura.skice.v1`, `caches`, `fetch`, `importScripts`, WebSocket, novi radnik, OPFS, `import()` u više zapisa, konstruktore funkcija i bijeg iz omotnice, na `dist/app` i u samostalnoj datoteci, i provjerava da nije poslan nijedan zahtjev.

**Preglednici.** Isti test prolazi u Chromiumu 158, WebKitu 26.0 i Firefoxu 144 (Playwright, Linux). Firefox ne daje redak ni opis sintaksne pogreške. Safari iz samostalne datoteke (`file://`) skriva poruke radnika, pa se kod tamo ne pokreće i to piše; na adresi Studija radi.

**Što ova granica ne daje.** Radnik dijeli proces s karticom: program koji traži previše memorije može srušiti karticu, zato se rad sprema prije pokretanja. Obrana ovisi o uklanjanju imena, ne o ishodištu. Ako vlasnik kasnije dopusti jedan otisak skripte u `script-src`, isti radnik može se bez drugih promjena preseliti u okvir `sandbox` kao drugi sloj.

## JavaScript bez eval

Kod je tekst Blob radnika, a ne niz predan `eval`-u. Beskonačna petlja ne blokira stranicu, a Zaustavi gasi radnik (`terminate`). `prompt()` u radniku ne postoji, a čekanje unosa traži zajedničku memoriju i zaglavlja koja GitHub Pages ne šalje. Zato se na unos radnik ugasi, a program ponovi od početka s dosadašnjim odgovorima i istim slučajnim brojevima. Program koji ovisi o točnom vremenu pri ponavljanju se može ponašati drukčije.

## SQL

`src/js/py-dodaci.js` je jedini popis dodataka (inačica, veličina, SHA-256, izvor). `scripts/dodaci.mjs` po njemu preuzima datoteke pri buildu, a aplikacija po njemu provjerava preuzeto. Ako build nema mrežu, dodataka nema i aplikacija to javlja; u CI-ju je to pogreška.

SQLite radi u istom, jednako zaštićenom radniku. Baza se gradi iznova pri svakom pokretanju: svaka datoteka `.csv` projekta postaje tablica istog imena, zatim se izvršavaju naredbe skripte. Tako je rezultat uvijek posljedica datoteka koje se vide i ništa se ne sprema sa strane. Vanjski ključevi se provjeravaju (`PRAGMA foreign_keys=ON`; SQLite ih inače ne provjerava). Uz tablicu se prikazuje najviše 200 redaka i stvarni ukupni broj. Razdjelnik CSV-a prepoznaje se iz zaglavlja, a decimalni zarez vrijedi kad zarez nije razdjelnik.

## Python

### Python i Safari

U WebKitu (Safari, svi preglednici i instalirana aplikacija na iPhoneu i iPadu) Python se zasad ne nudi: nema preuzimanja dodatka ni pokretanja, piše zašto, a datoteka se i dalje uređuje i sprema. JavaScript i SQL rade kao i prije. Razlog: WebKit je u CI-ju više puta izgubio stranicu dok je Python radio, a jednom je sam prekinuo Pyodide. Događa li se to na stvarnom Safariju, nije provjereno na uređaju. Sklopka je `PYTHON_U_WEBKITU` u `src/js/py-dodaci.js`; `test/e2e/python.mjs` i `pokretanje.mjs` je podižu pa se Python u WebKitu i dalje provjerava. Dok je sklopka `false`, `python.mjs` se u WebKitu vrti noću (`e2e-sporo.yml`), a ne na PR-u (`scripts/e2e.mjs`).

`src/js/py-python.js` priprema Pyodide u istom zaštićenom radniku. Zato nema `micropip`-a, `pyodide.http` ne radi, a `js` iz Pythona vidi samo ono što vidi i JavaScript učenika. `fetch` koji Pyodide traži zamijenjen je čitanjem datoteka dodatka iz memorije.

- **Jedna skripta bez importa.** Pyodide se isporučuje kao ES modul, a `import()` u radniku ne smije postojati. Datoteke Pyodidea (MPL 2.0) objavljuju se i spremaju nepromijenjene, svaka sa svojim SHA-256. Tek pri pokretanju `PyPython.skripta` u tekstu radnika od njih složi jednu skriptu i svaki `import()` pretvori u pogrešku.
- **Stare inačice.** Kartica koja koristi dodatak drži zajedničku bravu (Web Locks) njegove inačice. Kad ažurirana aplikacija otvori Programiranje, staru inačicu briše samo ako je nitko ne drži. Preuzimanje i provjera otiska diraju samo vlastitu inačicu, a „Ukloni dodatak” briše sve.
- **Dva dodatka.** Osnovni Python (13,4 MB) i paketi numpy, pandas i matplotlib (17,1 MB). U memoriju idu samo paketi koje kod uvozi. Iz kotača matplotliba build uklanja font Humor Sans i mapu `sample_data` jer uz njih ne piše licenca (`bezDatoteka` u `scripts/dodaci.mjs`): provjeri otisak izvornika, makne font i iz gotovog popisa `fontlist.json`, ostale zapise prepiše bajt po bajt i provjeri otisak rezultata.
- **Unos.** `input()` radi kao `prompt()`: program se ponovi s dosadašnjim odgovorima i istim slučajnim brojevima. Dok student upisuje odgovor, sljedeći radnik se već učitava. Rješenje bez ponavljanja (JSPI) nije dostupno u svim preglednicima.
- **Grafikoni.** `plt.show()`, ili kraj programa bez njega, daje PNG od najviše 80 kB. U bilježnicu idu najviše tri.
- **IPYNB.** Bilježnica se otvara kao jedna datoteka `.py` s ćelijama `# %%`, a izvozi natrag u ćelije. Spremljeni ispisi iz datoteke se ne preuzimaju. Naredbe `%` i `!` postaju komentari. Pokreće se cijela datoteka, a ne pojedina ćelija.
- **Datoteke.** Program vidi datoteke projekta. Što sam zapiše, nestaje na kraju pokretanja.

## iPhone i iPad

Safari ne objavljuje granicu memorije po kartici i gasi karticu koja je prijeđe. JavaScript i SQL nemaju osjetan trošak. Python s paketima treba stotine megabajta, pa je na starijim uređajima rizičan i mora ostati neobavezan. Provjera na stvarnom iPhoneu i iPadu nije napravljena.

## Spremljeni ispis

Ispis zadnjeg pokretanja sprema se u stanje studija kao `out: {f, ok, p}` (datoteka, uspjeh, dijelovi), skraćen na oko 6.000 znakova i 30 redaka po tablici, uz najviše tri grafikona. Briše se čim se kod promijeni, pa ne povećava svaki korak povijesti, a Poništi vraća kod zajedno s njegovim ispisom. Stanja bez `out` vrijede kao i prije. Spremljeni ispis se prikazuje, nikad ne pokreće kod.
