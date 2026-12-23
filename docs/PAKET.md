# Paket `.ductura`, verzija 1

Paket je jedini most između Ductura Studija (lokalna bilježnica za skice) i glavne aplikacije Ductura. Student ga sam sprema u Studiju (projekt, gumb „Izvezi za Ducturu”) i sam ga uvozi u svoj rad u Ducturi. Studio ništa ne šalje.

Ovaj dokument je za tim glavne aplikacije. Ugovor čine:

| Datoteka | Što je |
| --- | --- |
| `schema/paket-v1.schema.json` | JSON Schema 2020-12 za `manifest.json` |
| `schema/dogadaj-v12.schema.json` | JSON Schema 2020-12 za jedan događaj povijesti (format događaja v12) |
| `src/js/paket12.js` | Referentna provedba bez ovisnosti: `createPackage`, `readPackage`. Radi u pregledniku (`DucturaPaket`) i u Nodeu 20+ |
| `test/paket.test.mjs` | Testovi formata, otisaka i granica |

Razlikovanje od šifrirane kopije: šifrirana osobna kopija između uređaja ima nastavak `.dkopija` (zaglavlje `DUCTURA8`, a stare kopije `.ductura` sa zaglavljem `DUCTURA7` i dalje se otvaraju). Paket se prepoznaje po ZIP potpisu `PK`, kopija po zaglavlju, a ne po nastavku. Studio paket otvoren kao kopiju upućuje na Ducturu, a Ductura treba odbiti datoteke sa zaglavljem `DUCTURA7` ili `DUCTURA8` s porukom da je to šifrirana kopija za Studio.

Specifikacija: `STUDIO-V12-CONNECT.md`, odjeljci 4.4, 4.5 i 6.2 (repo `ductura/.github`).

## Sadržaj arhive

Paket je obična ZIP arhiva (nastavak `.ductura`):

```
manifest.json                         popis blokova i otisci
blocks/<id>.json                      sadržaj bloka (kanonski JSON)
blocks/<id>/<prilog>                  prilozi bloka: PNG, SVG, IPYNB, JSON
history/<id>.json                     neobavezno: povijest bloka, samo ako ju je student uključio
```

- Datoteke su spremljene metodom STORE (bez sažimanja), nazivi su u UTF-8 (zastavica 11), bez ZIP64 i bez šifriranja.
- Dopuštene su samo putanje `manifest.json`, `blocks/...` i `history/...`. Nema apsolutnih putanja, `..`, `.`, praznih dijelova, obrnutih kosih crta, dvotočke ni kontrolnih znakova.
- Svaka datoteka u arhivi mora biti navedena u manifestu. Višak se odbija.
- Najveća veličina paketa i ukupnog sadržaja je 48 MB (48 000 000 B).

## Što paket nikad ne sadrži

Studio u paket stavlja samo blokove koje je student označio. Nema imena studenta, naziva projekta, putanja ni naziva datoteka s uređaja, komentara mentora, snimljenog zvuka ni obrisanih dijelova teksta i skica. Povijest se dodaje samo ako student uključi „Uključi povijest nastanka odabranih blokova”, i to samo za odabrane blokove.

`createPackage` ne čita ništa iz projekta: sprema točno ono što primi. Nazivi priloga moraju odgovarati `^[a-z0-9][a-z0-9._-]{0,63}$`, pa se u njih ne može provući putanja.

## manifest.json

```json
{
  "format": "ductura-studio-paket",
  "v": 1,
  "exportedAt": "2026-12-19T20:03:22.491Z",
  "studio": "12.0.0-dev",
  "blocks": [
    {
      "id": "blk_1aca42499e8806c4f2552cb3dd20a84f",
      "kind": "text",
      "title": "Veza etaža",
      "file": "blocks/blk_1aca42499e8806c4f2552cb3dd20a84f.json",
      "hash": "2bb7425062cd39b20f8543edecebe389c8b96bfca5f605cb97001a7b445e157c",
      "size": 247,
      "assets": [],
      "fromVariant": "var_84f75e1ee9072188fee7",
      "history": null,
      "historyHash": null
    },
    {
      "id": "blk_14ba608f2766b08d90cef634fe954758",
      "kind": "sketch",
      "title": "Skica 1",
      "file": "blocks/blk_14ba608f2766b08d90cef634fe954758.json",
      "hash": "8d101d6bfc450af3378dbd2c6ff136ef334f57caafdbceb9c61e1475f9de0708",
      "size": 89,
      "assets": [
        {
          "file": "blocks/blk_14ba608f2766b08d90cef634fe954758/skica.png",
          "hash": "74e118a236b553a3f7d1d907e1affd3046b8d6be652618d10be0a85d2add8598",
          "size": 75767,
          "type": "image/png"
        },
        {
          "file": "blocks/blk_14ba608f2766b08d90cef634fe954758/skica.svg",
          "hash": "b3b97e4023ca5fa3b99e6e5ebc89403866b1e766cac526e125b29ece22fe80a5",
          "size": 3241,
          "type": "image/svg+xml"
        }
      ],
      "fromVariant": "var_84f75e1ee9072188fee7",
      "history": "history/blk_14ba608f2766b08d90cef634fe954758.json",
      "historyHash": "…64 heksadecimalna znaka…"
    }
  ],
  "packageHash": "…64 heksadecimalna znaka…"
}
```

| Polje | Značenje |
| --- | --- |
| `format`, `v` | Uvijek `ductura-studio-paket` i `1`. Drugu verziju čitač odbija |
| `exportedAt` | Vrijeme izvoza prema satu studentova uređaja (ISO 8601) |
| `studio` | Verzija Studija koji je složio paket |
| `blocks[].id` | `blk_` i 32 heksadecimalna znaka, izračunato iz sadržaja (vidi niže) |
| `blocks[].kind` | `text`, `sketch`, `ink` (rukopis), `model`, `code`, `image` |
| `blocks[].title` | Naslov koji student vidi; nije dio otiska bloka |
| `blocks[].file`, `hash`, `size` | Uvijek `blocks/<id>.json`, njegov SHA-256 i veličina u bajtovima |
| `blocks[].assets` | Prilozi (najviše 16): putanja `blocks/<id>/<naziv>`, SHA-256, veličina, MIME vrsta. Slika smije biti i `image/jpeg` (prilog počinje bajtovima FF D8 FF); Studio je zasad ne piše, ali primatelj je treba znati pročitati |
| `blocks[].fromVariant` | Neprozirna oznaka varijante u Studiju (`var_…`) ili `null` |
| `blocks[].history`, `historyHash` | `history/<id>.json` i njegov SHA-256, ili oba `null` |
| `packageHash` | SHA-256 kanonskog manifesta bez ovog polja |

Studio smije početi pisati JPEG tek kad vrijedi sve od sljedećeg:

1. EXIF (i mjesto snimanja) uklanja se pri zapisu i pri izvozu.
2. Pri učitavanju postoji provjera novije inačice. Danas je nema, pa starija aplikacija rad s JPEG-om stavlja u karantenu umjesto da kaže da treba noviju inačicu.
3. Čitač u Ducturi prihvaća `image/jpeg`.
4. Postoje testovi s CMYK, progresivnim i vrlo velikim slikama.

Svi otisci su SHA-256, zapisani malim heksadecimalnim slovima.

## Kanonski JSON

Kanonski oblik koristi se za `packageHash`, za `id` bloka i kao zapis datoteka `blocks/<id>.json` i `history/<id>.json`:

- ključevi objekata poredani su uzlazno po kodnim jedinicama UTF-16 (zadano `Array.prototype.sort()` u JavaScriptu; za ASCII ključeve isto kao poredak bajtova),
- bez razmaka i novih redova,
- nizovi zadržavaju redoslijed,
- nizovi znakova i brojevi zapisuju se kao u `JSON.stringify` (bez `NaN`, `Infinity` i `undefined`),
- otisak se računa nad UTF-8 bajtovima.

`manifest.json` u arhivi može biti oblikovan po volji (Studio ga zapisuje s uvlakama). Pri provjeri se parsira, ukloni se `packageHash` i računa otisak kanonskog oblika.

## Datoteke bloka

`blocks/<id>.json`:

```json
{"data":{"format":"ductura-tekst-1","paragraphs":[{"style":"h2","text":"Veza etaža"},{"style":"p","text":"Stubište uz bočni zid čuva pogled s ulaza."}]},"format":"ductura-studio-blok","kind":"text","v":1}
```

Sadržaj `data` po vrsti, kako ga Studio 12 slaže:

| `kind` | `data` | Prilozi |
| --- | --- | --- |
| `text` | `format: "ductura-tekst-1"`, `paragraphs: [{style, text}]`; `style` je `h1`, `h2`, `h3`, `p`, `li` ili `blockquote` | nema |
| `sketch` | `units`, `ratio` (mjerilo ako je nacrt) | `skica.png`, `skica.svg` ako na listu nije korištena gumica |
| `ink` | rukopis s lista: `units`, `ratio`; rukopis s platna: `points` | `rukopis.png`, `rukopis.svg` |
| `model` | `source` (izvorno stanje studija, JSON), `geometry` (`vertices`, `faces`) ako je dostupna | `snimka.png` (snimka 3D prikaza) |
| `code` | `files: [{name, body}]` | `kod.ipynb` (Jupyter, nbformat 4) |
| `image` | `source` ako je prikaz iz studija, inače prazan objekt | `snimka.png`, `platno.png` ili `slika.png` |

Boje teksta, marker i okvir (P-088) ne ulaze u paket: ostaje sam tekst, a naslov okvira (npr. „Definicija”) je zaseban odlomak ispred njega. Redak tablice postaje odlomak s ćelijama odvojenim znakom „|”.

Crtež uz AI alat (P-091) izvozi se kao `image`, a u `data` tada stoji i podrijetlo `ai`. Isto polje ima slika cijelog platna i skica nastala od platna ako sadrže takav crtež. Shema paketa se ne mijenja jer je `data` slobodan JSON. Što primatelj čita i prikazuje piše u odjeljku „Podrijetlo iz AI alata”. Natpisi iz takvog crteža ne nude se kao tekstni blokovi.

Za uvoz u editor dovoljno je: tekst iz `paragraphs`, slika iz PNG priloga, SVG ako postoji, IPYNB za kôd. `source` i `geometry` služe za kasniji interaktivni prikaz.

Statistika: bez izričitog izbora studenta `source.state` ne sadrži podatke, nego `{closed: 1, title, said, demo, light, ops}` (naslov, rečenice nalaza i nacrtana slika), a naslov bloka završava s „(bez podataka)”. Položaji u `ops` su cijele točke platna 600 x 360, a točke koje se posve prekrivaju zapisane su jednom; točke na slici i dalje mogu pokazati pojedine odgovore. Uz izbor „Uključi podatke” `source.state` je cijelo stanje studija s odgovorima. Tablica: isto pravilo, a `source.state` bez izbora je `{closed: 1, demo, late, pic, styles}` (slika lista kao mreža vidljivih tekstova, ili `pic.g` kad je slika grafikon: nacrtani natpisi i zaokružene vrijednosti). Format paketa nije promijenjen.

Ostali studiji (osim Statistike i Tablice): `source.state` je cijelo stanje. Uz izbor „Izostavi ono što se ne vidi na slikama” iz njega su uklonjeni dijelovi koje slika ne pokazuje i koje Studio zna ukloniti (nije zajamčeno da su to svi), a stanje i dalje prolazi provjeru studija. Slika s platna iz studija koji nije 3D sada je blok vrste `image`, a ne `model`.

Studio Stručni obrasci (`forms`) uz blok `image` nudi i blok `text` za svaki započeti dokument (npr. „Nacrt tužbe · list 1”), u istom formatu `ductura-tekst-1`. Tablica nema svoj stil: redak postaje odlomak `li` oblika „Č1. Činjenica: ... Datum: ...”, a par naziva i vrijednosti odlomak `p` „Naziv: vrijednost”. Nedovršena mjesta ostaju u tekstu kao „[upiši sud]”. Cijelo stanje obrasca s vezama je u `source` bloka `image`.

## Podrijetlo iz AI alata (`data.ai`)

Odluka vlasnika: nastavnik uz crtež vidi i upit koji je složio Studio, a student prije slanja vidi što je uključeno. Ovdje piše što sučelje Ducture čita i prikazuje te što ne smije zaključiti. Točke označene s „prijedlog Studija” nisu dio te odluke i o njima odlučuje repozitorij Ducture.

Putanja je `blocks[].data.ai` u pročitanom paketu (`readPackage`), a pojavljuje se na blokovima vrste `image`, `sketch` i `model`. To je popis zapisa, po jedan za svaki umetnuti crtež:

| Polje | Vrsta | Granica | Značenje |
| --- | --- | --- | --- |
| `ai` | popis, po izboru | najmanje 1 zapis; slika cijelog platna može ih imati više, bez zajamčene gornje granice | nema ga ako blok nema takav crtež |
| `ai[].tool` | tekst, obavezno | 1 do 60 znakova | naziv alata koji je student upisao |
| `ai[].at` | tekst, obavezno | ISO 8601 u UTC-u, npr. `2026-12-22T10:15:00.000Z` | vrijeme umetanja prema satu studentova uređaja |
| `ai[].prompt` | tekst, po izboru | do 12.000 znakova, s prijelomima retka | upit koji je složio Studio, s opisom koji je napisao student; ako je kopiran i upit za ispravak, slijedi iza retka `---` |

Znakovi se broje kao `String.length` u JavaScriptu. Ostala polja u zapisu primatelj zanemaruje. Skica nastala od platna s više takvih crteža ima jedan zapis: nazivi alata odvojeni su zarezom, a upiti retkom `---`, svaki skraćen na granicu iz tablice. Ako u bloku postoji i `data.source.ai`, to je unutarnji zapis Studija i ne čita se.

U prikazu za nastavnika i u onome što student vidi prije predaje:

1. Uz blok piše „navedeno: iz AI alata”, zatim naziv alata i vrijeme. Oznaka se ne skriva i ne preoblikuje u tvrdnju da je nešto otkriveno, potvrđeno ili provjereno: to je izjava studenta.
2. Upit je dostupan uz oznaku, npr. u sklopivom dijelu „Upit koji je složio Studio”. Prijedlog Studija: ako `prompt` nedostaje, piše „Upit nije sačuvan.”
3. Student prije predaje vidi da su naziv alata, vrijeme i upit uključeni i može ih pročitati.
4. `tool` i `prompt` su nepouzdan tekst. Prikazuju se samo kao običan tekst (`textContent` ili jednakovrijedno), s očuvanim prijelomima retka: bez HTML-a, Markdowna i pretvaranja u poveznice. Ne izvršavaju se i ne šalju AI alatu kao uputa.
5. Paket ne mora potjecati iz Studija. `readPackage` provjerava otisak i oblik bloka, ali ne i sadržaj `data`, pa primatelj sam provjerava vrste i granice iz tablice. Zapis koji ih ne ispunjava ne prikazuje se kao ispravan. Prijedlog Studija: uz blok piše da podatak o AI alatu nije čitljiv, a blok se i dalje može uvesti.

Otvoreno pitanje za repozitorij Ducture: treba li podatak iz `data.ai` biti i na potvrdi predaje. Potvrda je ondje potpisan dokaz s vlastitim pravilima. Prijedlog Studija je da se podatak prikaže i ondje, ali Studio to ne traži.

Stariji paketi nemaju `data.ai`. Tada se ne prikazuje ništa: izostanak polja ne znači da AI alat nije korišten. Naziv bloka (`title`, do 200 znakova) i sama slika nose „navedeno: iz AI alata” i naziv alata i kad primatelj polje ne poznaje, ali ne nose upit. Naziv je zato samo pomoć za čitanje; podrijetlo se čita iz `data.ai`, a ne iz naziva.

## Oznaka bloka i duplikati

```
id = "blk_" + prva 32 znaka SHA-256( kanonski({ assets, data, kind }) )
assets = [{ hash, name, type }] poredano po name; name je naziv priloga bez putanje
```

Naslov, vrijeme izvoza, projekt i povijest nisu dio oznake. Isti sadržaj izvezen dvaput, i u različitim paketima, ima isti `id`. Ductura pri ponovnom uvozu treba prepoznati blok koji je već u radu po `id` i ne stvarati duplikat.

## Povijest

`history/<id>.json`:

```json
{"block":"blk_…","events":[ …događaji v12… ],"format":"ductura-studio-povijest","v":1}
```

Svaki događaj odgovara `schema/dogadaj-v12.schema.json`. U paketu Studija 12:

- `source.kind` je `studio`, `granularity` je `action`, `type` je `edit` ili `snapshot`,
- `timing` je `recorded`, a za ogledne primjere `sample`,
- `hash` je SHA-256 zapisa radnje u Studiju, `payload` je `null`: povijest pokazuje kada je bilo radnji i u kojem redu (`parent`), ali ne sadrži njihov sadržaj ni obrisane dijelove,
- `privacy` je `private`. Ductura prikazuje povijest prema razini dijeljenja koju student odabere u Zapisu nastanka rada.

Za tekstne blokove povijest obuhvaća radnje nad cijelim tekstom bilježnice, ne samo nad odabranim odjeljkom.

## Kako provjeriti paket pri uvozu

Redom, i odbiti paket čim nešto ne prođe:

1. Veličina datoteke najviše 48 MB. Arhiva je ispravan ZIP: kraj središnjeg popisa, samo metoda 0, bez šifriranja, CRC-32 svake datoteke odgovara, nazivi u lokalnom i središnjem zaglavlju se podudaraju, nema ponovljenih naziva, zbroj veličina najviše 48 MB.
2. Svaka putanja je dopuštena (vidi gore).
3. `manifest.json` postoji, `format` je `ductura-studio-paket`, `v` je `1`, a manifest odgovara `schema/paket-v1.schema.json`.
4. `packageHash` odgovara kanonskom manifestu bez tog polja.
5. Za svaki blok: datoteka postoji, veličina i SHA-256 odgovaraju, sadržaj ima `format: "ductura-studio-blok"`, `v: 1` i isti `kind`; svaki prilog postoji i odgovara otisku; `id` izračunat iz sadržaja jednak je `id` u manifestu.
6. Ako blok ima povijest: datoteka postoji, otisak odgovara, `block` je isti `id`, svaki događaj odgovara shemi v12.
7. U arhivi nema datoteka koje manifest ne navodi.

Referentna provedba vraća sve pogreške s kodom i porukom na hrvatskom:

```js
const r = await DucturaPaket.readPackage(new Uint8Array(await file.arrayBuffer()));
if (!r.ok) prikaži(r.errors);           // [{ code, message, file? }]
for (const b of r.blocks) {             // { id, kind, title, data, assets: [{ name, type, bytes }], history }
  if (radVećSadrži(b.id)) continue;      // ponovni uvoz ne stvara duplikat
  umetni(b);                             // oznaka „iz Studija”, r.manifest.exportedAt, b.id i otisak
}
```

U Nodeu (paket12.js je obična skripta, a repo ima `"type": "module"`):

```js
import { readFileSync } from 'node:fs';
const module = { exports: {} };
new Function('module', readFileSync('src/js/paket12.js', 'utf8'))(module);
const DucturaPaket = module.exports;
```

| Kod pogreške | Značenje |
| --- | --- |
| `velicina` | Paket ili njegov sadržaj prelazi granicu |
| `zip` | Nije ZIP, oštećen je, sažet ili šifriran |
| `putanja` | Nedopuštena putanja u arhivi |
| `manifest` | Nema manifesta, nije JSON ili ne odgovara shemi |
| `format`, `verzija` | Nije paket Studija ili je druga verzija formata |
| `otisak-paketa` | Manifest je izmijenjen nakon izvoza |
| `nedostaje` | Nedostaje datoteka bloka, prilog ili povijest |
| `otisak-bloka`, `otisak-povijesti` | Blok, prilog ili povijest izmijenjeni nakon izvoza |
| `blok`, `povijest` | Sadržaj ne odgovara manifestu ili shemi |
| `id-bloka` | Oznaka bloka ne odgovara sadržaju |
| `duplikat` | Isti blok dvaput u manifestu |
| `visak` | Datoteka koja nije u manifestu |

## Što otisak ne dokazuje

Otisak potvrđuje da je baš taj sadržaj izvezen u tom paketu i da poslije nije mijenjan. Ne dokazuje tko je sadržaj napravio ni kada: vremena dolaze sa sata studentova uređaja, a paket nije potpisan. U sučelju Ducture to treba tako i pisati.
