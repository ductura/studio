# Model podataka Ductura Studija

Opis lokalnog zapisa projekta (P-057). Sve je izvedeno iz stvarnog koda: `Papers.pack` i `Papers.validate` (src/js/podaci/papers.js), `Ink.validate`, `Design.check`, `Media.validate`, `Board.check`, `Draft.validate`, `Defense8.clean`, `Mentor9.validate`, `Revise10.valid`, `Compact11` i `Recovery11`. Kad se kôd promijeni, ovaj dokument se mijenja u istoj izmjeni. Ništa od ovoga ne ide na poslužitelj.

Granice su one koje kôd stvarno provjerava pri uvozu i otvaranju. Zapis koji ih krši odbija se cijeli.

## 1. Gdje se što nalazi

| Mjesto | Ključ ili baza | Sadržaj |
| --- | --- | --- |
| IndexedDB `ductura.skice.v1`, verzija 2 | skladište `pages`, ključ `id` | jedan projekt po retku, spremljen kroz `Compact11.pack` |
| IndexedDB `ductura.skice.v1.recovery.v11` | skladišta `list`, `data`, `removed` | kontrolne kopije projekata (odjeljak 9) |
| IndexedDB `ductura.skice.v1.zvuk`, verzija 1 | skladišta `snimke`, `dijelovi`, `komadi` | zvuk uz bilješke (odjeljak 9.1); u zapisu projekta nema traga o njemu |
| localStorage `ductura.skice.v1` | id zadnjeg otvorenog projekta ili `sample` | nastavak rada |
| localStorage `ductura.skice.v1.settings` | `{grid, light, shorten, input}` | postavke papira i unosa |
| localStorage `ductura.skice.v1.view.<id>` | `text`, `ink` ili `both` | prikaz po projektu |
| localStorage `ductura.skice.v1.sheet.<id>` | broj skice | zadnja otvorena skica |
| localStorage `ductura.skice.v1.zvuk` | `1` | na uređaju je snimano, pa ljuska provjerava prekinute snimke; ako nedostaje, pri pokretanju se vraća kad baza zvuka postoji |
| localStorage `ductura.skice.v1.traka14` | `1` | uputa o Safarijevoj traci na iPhoneu već je viđena |
| localStorage `ductura.skice.v1.dirs11` | popis naziva mapa | prazne mape |
| localStorage `req7.<id>` | zahtjev nastavnika | zahtjev za potpunu reprodukciju |
| localStorage `ductura.studio.pogreske13` | prsten od 50 zapisa | lokalni zapis pogrešaka (odjeljak 10) |

Zapisi u memoriji i izvozi uvijek koriste proširenu strukturu iz odjeljaka 2 do 8. `Compact11` je samo kodek za IndexedDB.

## 2. Projekt (bilješka)

Projekt je jedan objekt. Obavezna polja ima svaki, ostala se pojavljuju samo kad imaju vrijednost. `Papers.pack` prenosi u izvoz točno polja označena u stupcu "Izvoz".

| Polje | Vrsta | Izvoz | Opis i granice |
| --- | --- | --- | --- |
| `id` | niz | ne | identifikator, `crypto.randomUUID()`; ne ulazi u izvoz, uvoz izdaje novi |
| `name` | niz | da | naslov; pri uvozu se skraćuje na 60 znakova |
| `body` | niz | da | tekst kao ograničeni HTML (odjeljak 4); najviše 2.000.000 znakova |
| `edits` | niz izmjena | da | povijest tipkanja (odjeljak 4); najviše 250.000 |
| `strokes` | niz poteza | da | potezi na skicama (odjeljak 3); najviše 50.000, ukupno najviše 1.200.000 točaka |
| `last` | broj (ms) | ne | zadnja izmjena, lokalno |
| `studio` | niz | da | `tech`, `arch`, `art` ili jedan od studija s medijem: `circuit`, `music`, `graphic`, `math`, `code`, `cinema`, `fashion`, `anatomy`, `economy`, `stats`, `beams`, `diagrams`, `forms`, `calc` |
| `ratio` | broj | da | mjerilo crteža: 20, 50, 100 ili 200 |
| `pages` | niz brojeva | da | brojevi skica, svaki cijeli broj od 1 do 999.999 |
| `board` | niz događaja | da | platno (odjeljak 5); najviše 50.000 |
| `bookmarks` | niz | da | oznake na platnu: `{at, name}`, `at` od 0 do broja događaja platna, `name` najviše 65 znakova |
| `family` | niz | da | zajednička obitelj varijanti (odjeljak 7) |
| `lineage11` | objekt | da | podrijetlo varijante (odjeljak 7) |
| `project` | objekt | da | podaci zadatka: `mode`, `title`, `brief`, `type`, `area`, `course`, svi nizovi do 1.100 znakova |
| `links` | niz | da | otisci vanjskih datoteka (odjeljak 8) |
| `audit` | niz | da | poništene i ponovljene radnje (odjeljak 8) |
| `editions` | niz | da | izdanja za obranu (odjeljak 6) |
| `mentoring` | niz | da | tijek mentorstva (odjeljak 6) |
| `retakes` | niz | da | dorade po komentaru (odjeljak 6) |
| `demo9` | logičko | da | oznaka oglednog rada |
| `folder11` | niz | da | mapa, najviše 100 znakova |
| `course11` | niz | da | kolegij, najviše 100 znakova |
| `exampleOrigin11` | logičko | da | rad je nastao iz oglednog primjera |
| `trashed` | broj (ms) | ne | vrijeme premještanja u koš |
| `pinned` | logičko | ne | prikvačen na vrhu |
| `revision8` | niz | ne | oznaka revizije za otkrivanje sukoba između kartica (`Devices8.conflict`) |
| `openSheet`, `view` | razno | ne | stanje sučelja |

Izvozni omot za šifriranu osobnu kopiju i datoteku za uvoz: `{format:'ductura-note-3', data, sha256, proof}`. `sha256` je otisak `JSON.stringify(data)`, `proof` lanac otisaka promjena. Starije verzije `ductura-ink-1` i `ductura-note-2` još se otvaraju. Šifrirana kopija ima zaglavlje `DUCTURA7` (36 bajtova: oznaka, sol, IV), PBKDF2 SHA-256 s 310.000 ponavljanja i AES-GCM; kod ima 12 znamenki, najveća veličina 48 MB. Paket `.ductura` za glavnu Ducturu opisan je u PAKET.md.

Primjer (skraćeno, iz oglednog projekta `?primjer=kuca`):

```json
{
  "name": "Kuća na obali",
  "studio": "arch",
  "ratio": 50,
  "pages": [1, 2],
  "folder11": "Ogledni radovi",
  "course11": "Arhitektonsko projektiranje",
  "exampleOrigin11": true,
  "demo9": true,
  "body": "<h2>Kuća na obali</h2><p>Između ulaza i …</p>",
  "edits": [{ "at": 1794211200000, "pos": 0, "del": 0, "add": "<h2>Kuća </h2>", "kind": "example" }],
  "strokes": [{ "at": 1794211220000, "sheet": 1, "tool": "pen", "c": 0, "w": 6, "g": "wall", "units": "arch",
                "p": [[-328, -232, 0, 1], [328, -232, 385, 1]] }],
  "bookmarks": [{ "at": 2, "name": "Prvi tlocrt" }, { "at": 4, "name": "Dvije etaže" }],
  "links": [{ "name": "Lokacija.txt", "size": 30, "sha256": "1463…f086", "at": 1794211213000 }]
}
```

## 3. Potez (`strokes[]`)

| Polje | Vrsta | Opis i granice |
| --- | --- | --- |
| `at` | broj (ms) | početak poteza, 0 do 9e15 |
| `sheet` | cijeli broj | skica, 1 do 999.999; bez polja znači skica 1 |
| `tool` | niz | `pen`, `eraser` ili `marker` |
| `c` | cijeli broj | indeks boje, 0 do 4 |
| `w` | broj | debljina, 0,01 do 10.000 |
| `p` | niz točaka | barem jedna; svaka točka je `[x, y, ms, širina]` |
| `g` | niz | oblik: `line`, `rect`, `circle`, `measure`, `wall`, `room`, `door`, `axis` |
| `units` | niz | `tech` ili `arch` |
| `layer` | broj | sloj likovnog ateljea: 0, 1 ili 2 |
| `brush` | niz | `ink`, `wash`, `graphite` ili `gouache` |
| `rgb` | niz | boja `#rrggbb` |
| `alpha` | broj | prozirnost 0 do 1 |
| `input` | niz | izvor unosa: vrsta pokazivača (npr. `pen` za olovku) ili `studio` za fazu studija |
| `media` | objekt | zapis studija, ako je potez spremljena faza studija (odjeljak 3.1) |

Točka `[x, y, ms, širina]`: `x` i `y` od -1.000.000 do 1.000.000, `ms` ne opada unutar poteza i najviše je 86.400.000, širina od 0,1 do 3. Tlak i nagib olovke mijenjaju samo širinu, pa stari zapisi ostaju valjani. Ne postoji zaseban zapis tlaka.

### 3.1. Medij studija (`stroke.media`)

Faza studija sprema se kao potez s dvije točke i poljem `media`. Dva oblika:

- `Media.stamp`: `{kind: 'circuit' | 'music' | 'graphic' | 'math' | …, …stanje}`; za glazbu npr. `seq` (niz nota), za strujni krug vrijednosti otpornika, za plakat naslov, temu, oblik i font.
- Studio s povijesnim koracima: `{kind:'pro10', mode, state, label, op}`. `state` provjerava `Pro10.valid(mode, state)` po studiju, `label` je najviše 96 znakova, `op` vrsta koraka (npr. `start`).

Primjer faze glazbe:

```json
{ "sheet": 1, "tool": "pen", "w": 1, "c": 1, "input": "studio", "at": 1794211300000,
  "media": { "kind": "music", "seq": [] },
  "p": [[-300, -180, 0, 1], [300, 180, 0, 1]] }
```

## 4. Tekst i izmjene (`body`, `edits[]`)

`body` je HTML iz zatvorenog rječnika: `p div h1 h2 h3 b i u strong em ul ol li blockquote br` i oznaka slike `<span data-fig="N" contenteditable="false">&#8203;</span>` (N od 1 do 999.999, upućuje na skicu). Sve ostalo (skripte, slike, atributi, poveznice) odbija `Draft.safe`.

Od P-088 rječnik ima i tri oznake s imenom iz zatvorenog popisa (`Draft.INKS`, `Draft.MARKERS`, `Draft.BOXES`); boja se nikad ne sprema kao CSS:

| Oznaka | Imena |
| --- | --- |
| `<span data-ink="…">` boja teksta | `red`, `orange`, `green`, `blue`, `purple` |
| `<mark data-mark="…">` marker | `yellow`, `green`, `blue`, `pink`, `orange` |
| `<div data-box="…">` okvir, samo na vrhu bilješke, sadrži cijele odlomke | `definition`, `exam`, `example`, `note`, `question` |
| `<table><tbody><tr>` s ćelijama `<th>` i `<td>` | bez atributa; na vrhu bilješke ili u okviru, svi redci iste duljine, u ćeliji samo tekst, oznake i `<br>`, zaglavlje je samo cijeli prvi redak |

Naslov okvira („Definicija”) nije u zapisu: ispisuje ga CSS, a Word i paket dobivaju ga kao zaseban odlomak. Prave boje za tamni i svijetli papir i ispis su u `tokens.css`.

Izmjena `edits[i]`:

| Polje | Opis |
| --- | --- |
| `at` | vrijeme, cijeli broj od 0 do 8,64e15 |
| `pos` | mjesto u tekstu, cijeli broj, `pos + del` ne smije prijeći duljinu |
| `del` | broj obrisanih znakova |
| `add` | umetnuti niz |
| `kind` | vrsta: `typing`, `example` i druge |

Primjena svih izmjena redom na prazan niz mora dati točno `body` (inače greška `content`). Ukupno dodanih znakova najviše 14.000.000, tekst u svakom trenutku najviše 2.000.000.

### 4.1. Inačica rječnika i starija aplikacija

`Draft.version(d)` je 14 ako tekst ili njegova povijest sadrži tablicu, 13 ako sadrži boju, marker ili okvir, inače 12. Taj se broj sprema kao `schemaVersion` zapisa i nikad se ne smanjuje. Povijest se čita i kad je broj već zapisan, jer oznaka dodana i maknuta između dva spremanja ostaje samo u njoj. Baza ostaje verzija 3, a obična bilješka sprema se bajt po bajt kao prije.

| Gdje | Što radi inačica koja ne poznaje oznaku |
| --- | --- |
| Ista baza (vraćena stara inačica, stara kartica) | `_log13.v` je 13 ili 14 umjesto 1, pa `Pohrana13.assemble` baca prije otvaranja. Zapis ostaje netaknut u bazi i pojavljuje se u „Nečitljivi zapisi”; nova inačica ga opet otvara |
| Šifrirana kopija jednog rada | zaglavlje ima verziju 2 ili 3, pa stara inačica javlja da je kopiju izradila novija inačica Studija |
| Nešifrirana kopija, kopija cijele bilježnice, usklađivanje | `Draft.validate` odbija tekst; ništa se ne uvozi, ostali radovi iz bilježnice se uvoze |

Bez oznake u `_log13` stara bi inačica rad prihvatila, a zatim bi pri otvaranju pala s tekstom drugog rada na zaslonu i mogla bi ga spremiti preko novoga. Novi elementi rječnika zato uvijek podižu `Draft.VERSION`, a `TOP8` u `devices.js` ide s njim.

## 5. Platno (`board[]`)

Platno je dnevnik događaja, ne popis predmeta. Stanje se dobiva primjenom događaja redom.

| Polje | Opis |
| --- | --- |
| `op` | `add`, `drop` ili `move` |
| `id` | niz do 120 znakova, predmet na koji se događaj odnosi |
| `at` | vrijeme, cijeli broj |
| `history` | po izboru: `edit`, `undo`, `redo` |
| `item` | za `add` cijeli predmet, za `move` samo `x`, `y`, `k`, `r`; za `drop` nema |

Predmet: `x`, `y` (|v| < 1e10), `k` mjerilo (veće od 0, najviše 1000), `r` zakret, `w` i `h` (veće od 0, manje od 1e8) i `kind`:

- `text`: `text` do 2.000 znakova, po izboru `color`, `formula` (logičko);
- `line`: `points`, 1 do 120.000 točaka, svaka s barem dva broja;
- `image`: `src`, PNG kao `data:image/png;base64,...`, do 16.000.000 znakova;
- `studio`: `src` kao slika, uz `pro` `{mode, state}` kojim se model ponovno otvara u studiju.

Dodatna polja za crteže uz AI alat (P-091), sva po izboru. Zapis ostaje v3, stari radovi se otvaraju bez promjene, a starija inačica ta polja zanemaruje i prikazuje tekst i crte bez okvira.

| Polje | Opis |
| --- | --- |
| događaj `batch` | niz do 120 znakova; uzastopni događaji s istom vrijednošću poništavaju se i ponavljaju zajedno |
| `text`: `box`, `lines`, `edge` | oblik okvira (`rect`, `round`, `diamond`, `slant`, `plain`), izračunati redci i boja ruba |
| `line`: `arrow`, `label`, `at` | strelica na kraju, natpis do 60 znakova i njegov položaj `[x, y]` u crti |
| `line`: `link` | `{from, to, a, b}`: predmeti koje crta spaja i njihov položaj `[x, y, k, r, w, h]` pri zapisu; ako se predmet pomakne, crta se pri prikazu računa ponovno, a dnevnik se ne mijenja |
| `ai` | podrijetlo koje je naveo student: `{id, tool (do 60), at, prompt? (do 12.000), title? (do 100)}` |

`ai` je na svakom elementu crteža, a `prompt` i `title` samo na prvom događaju umetanja (`Board.promptOf` ih traži po `id`). Dnevnik se samo dopunjuje, pa upit ostaje i kad se taj element ukloni. Oznaka „navedeno: iz AI alata” računa se iz `ai` pri svakom crtanju platna. Skica nastala od platna nosi `media.ai`, niz istih zapisa. Pri provjeri uvezenog zapisa naziv alata i naslov čiste se od nevidljivih i usmjerivačkih znakova; ako u nazivu ne ostane nijedno slovo ni broj, piše „alat bez čitljivog naziva”. List s AI crtežom čuva podrijetlo i kad se preko njega crta, briše ili dodaje nova slika (`Board.sheetOrigins`). Isto polje ima svaki korak studija (`pro10`) na listu koji je počeo od takve sheme; `prompt` i `title` su samo na prvom, a `Board.fill` ih vraća ostalima. To je izjava studenta, a ne nalaz Studija.

Primjer (predmet iz studija arhitekture, skraćeno):

```json
{ "op": "add", "id": "model", "at": 1794297605000,
  "item": { "kind": "studio", "x": 210, "y": 0, "r": 0, "k": 1, "w": 440, "h": 264,
            "src": "data:image/png;base64,iVBOR…",
            "pro": { "mode": "arch", "state": { "level": 0, "levels": [{ "window": 1900, "wall": 0, "finish": 0, "seats": [] }], "yaw": 32, "pitch": 35 } } } }
```

## 6. Izdanja, mentorstvo i dorade

### Izdanja (`editions[]`), pogled za obranu

`{id, title, slides[], comments[]}`. `id` odgovara `[a-zA-Z0-9-]{1,90}`, `title` do 100 znakova, najviše 80 slajdova. Slajd: `{label (do 80), text (do 20.000), png}`; `png` je PNG kao data URL do 12.000.000 znakova, slajd mora imati tekst ili sliku. Komentari na izdanju: najviše 150, `{id, slide, text (do 1.400), x, y (0 do 1 ili oba null), done}`. Samo ovo polje smije prijeći granicu prema pregledniku nastavnika (`Defense8.clean`).

### Mentorstvo (`mentoring[]`)

Dnevnik događaja. Zajednička polja: `id` (token do 90 znakova, jedinstven), `kind`, `edition` (id izdanja), `slide` (cijeli broj, mora postojati u izdanju), `at` (vrijeme ili `null`), po izboru `text` (do 2.200 znakova). `kind` je jedan od `edition`, `feedback`, `note`, `reply`, `revision`, `resolve`, `reopen`, `withdraw`. Komentari (`feedback`, `note`) imaju `comment` (token), neprazan `text` i `x`, `y` od 0 do 1 (ili oba `null`). Ostali događaji upućuju na komentar poljem `issue`; `reply` traži tekst.

```json
{ "id": "a5d5…", "kind": "feedback", "edition": "obala-01", "slide": 0, "at": 1794384000000,
  "comment": "stube", "text": "Kako će se dolaziti na kat?", "x": 0.35, "y": 0.55 }
```

### Dorade (`retakes[]`)

Dorada odgovara na komentar: `{issue, target, at, answer, steps[]}`. `issue` je id komentara, `target` id izdanja koje komentar rješava ili `null`, `answer` do 2.200 znakova, `steps` su radnje: `{op:'text', i, n, s}` za tekst (ukupno do 20.000 znakova), poteze po slici `{op, c, w, p}` (točke `[x, y, ms]`, širina 2, 4 ili 7), `clear`, te poništavanje i ponavljanje prethodnih radnji. Par `issue` i `target` jedinstven je u radu.

## 7. Varijante i obitelj

Varijanta je običan projekt s dva polja koje postavlja `setParent11`:

- `family`: id izvornika (ili njegova `family`), svi članovi obitelji dijele isti niz;
- `lineage11`: `{parent, at, point, label}`; `parent` id roditelja (do 128 znakova), `at` vrijeme nastanka, `point` točka u povijesti roditelja od koje varijanta kreće (od 0 do 8,64e15), `label` do 80 znakova (npr. `Cijeli rad`, `Oporavak`).

Kopiraju se još `course11`, `folder11`, `exampleOrigin11`. Stablo ideja (`tree11`) i usporedba rješenja grade se samo iz ovih polja.

## 8. Otisci i revizije

- `links[]`: `{name (do 200), size (≥ 0), sha256 (64 heksadecimalna znaka), at}`; zapis bilježi samo otisak datoteke, sadržaj se ne sprema.
- `audit[]`: `{at, kind: 'undo' | 'redo', s}`; `s` je poništeni ili ponovljeni potez, valjan prema pravilima poteza.
- Reprodukcija događaja (`ProjectReplay11`) gradi vremensku crtu iz gore navedenih zapisa u šest traka: Tekst (`edits`), Skica (`strokes`), Studiji (`media`), Platno (`board`), Uvoz (`links`) i Mentorstvo (`mentoring`, `retakes`). Zasebnih događaja ne sprema.

## 9. Kontrolne kopije (`Recovery11`)

Katalog (`list`) i sadržaj (`data`) su odvojeni, da popis ne dekodira sve verzije. Redak kataloga:

| Polje | Opis |
| --- | --- |
| `key` | `<id projekta>\u0000<uuid>` |
| `project` | id projekta |
| `manual` | ručna (`true`) ili automatska kopija |
| `at` | vrijeme |
| `name` | naslov u trenutku kopije |
| `count` | broj izmjena teksta, poteza i događaja platna |
| `hash` | SHA-256 sadržaja, za provjeru pri vraćanju |
| `gzip` | je li sadržaj sažet (samo ako je veći od 64 KiB) |
| `size` | veličina u bajtovima |

Granice: najviše 8 kopija po projektu, ukupno 128.000.000 bajtova; kad ponestane mjesta uklanjaju se najstarije (`Recovery11.eviction`). Brisanje projekta ostavlja zapis u `removed` samo s id-om, bez naziva i sadržaja. Vraćanje stvara novi projekt s `lineage11.label = 'Oporavak'`; izvornik se ne dira.

### 9.1. Zvuk uz bilješke (`ZvukSpremnik`, P-089)

Zvuk je u zasebnoj bazi iz tri razloga: baza radova ostaje verzija 3 i stari se radovi otvaraju bez promjene; pokretanje aplikacije čita cijelu bazu radova u memoriju, a predavanje od dva sata ima oko 45 MB; kontrolne kopije, paket, šifrirana kopija i prijenos nastaju iz zapisa projekta, pa zvuk ne mogu ni sadržavati ni udvostručiti.

| Skladište | Ključ | Sadržaj |
| --- | --- | --- |
| `snimke` (indeks `note`) | `id` | `{id, note, name, at, state}`; `note` je id projekta, `state` je `snima`, `gotova` ili `prekinuta` |
| `dijelovi` | `[rec, n]` | neprekinut odsječak: `{rec, n, start, sure, end, bytes, count, mime}` |
| `komadi` | `[rec, part, n]` | `{rec, part, n, data}`, `data` je `ArrayBuffer` |

`start`, `sure` i `end` su po satu uređaja, isto kao `at` poteza i izmjena. `end` je zadnji primljeni komad, a `sure` trenutak do kojeg su komadi stizali na vrijeme, dakle dokle veza sata i mjesta u zvuku sigurno vrijedi. Stanka, prekid mikrofona, skok sata i svakih 20 minuta počinju novi dio.

Komad (oko 3 s) i stanje njegova dijela pišu se u istoj transakciji čim komad stigne. Redak snimke provjerava se u istoj transakciji: ako ga je obrisala druga kartica, komad se ne upisuje, snimanje staje i traka to kaže. Dok jedna kartica snima, druga za tu snimku ne nudi brisanje ni izvoz. Pri pokretanju se brišu dijelovi i komadi bez retka snimke. Snimka koja je pri pokretanju još u stanju `snima`, a nijedna kartica ne drži bravu `ductura-studio:zvuk`, dobiva stanje `prekinuta`. Upis staje kad je slobodno manje od 25 MB, da bilješke imaju mjesta; zvuk tada čeka u memoriji kartice.

Komadi se čuvaju onako kako ih je dao preglednik. `ZvukKontejner.dovrsi` pri slušanju i izvozu slaže datoteku s trajanjem i kazalom. Trajno brisanje projekta briše i njegov zvuk; snimke bez projekta ne brišu se same.

## 10. Lokalni zapis pogrešaka

`ductura.studio.pogreske13` je niz od najviše 50 zapisa: `{t (ISO vrijeme), kind ('pogreška' | 'obećanje'), message (do 200), source (naziv datoteke), line, col, stack (do 600), n (broj uzastopnih ponavljanja)}`. Adrese se svode na naziv datoteke, a ne spremaju se tekst ni potezi iz radova. Student izvještaj sam kopira ili sprema u "O aplikaciji".

## 11. Veza sa shemom v12

Paket `.ductura` (docs/PAKET.md, `src/js/paket12.js`) ne prenosi gornji zapis doslovno, nego događaje s otiscima: tekst, skice, platno i mentorstvo prevode se u `events`, a datoteke u `assets`. Shema paketa v12 nalazi se u `schema/` ovog repozitorija i u ductura/.github. Lokalni zapis ovdje ostaje privatan izvor; jedina promjena granice prema glavnoj Ducturi je izričiti izvoz paketa.

## Statistika i Tablica bez podataka

Stanje studija `stats` ima dva oblika. Cijelo ima `vars` (podaci) i postavke analize. Oblik za nekoga drugoga je `{closed: 1, title, said, demo, light, ops}`: naslov, rečenice nalaza i slika kao popis nacrtanih elemenata. Položaji u `ops` su cijele točke platna 600 x 360, a točke koje se posve prekrivaju zapisane su jednom; točke na slici i dalje mogu pokazati pojedine odgovore. Nastaje samo pri izvozu (`Pro10.withoutData`); rad na uređaju uvijek ima cijelo stanje.

Za `calc` je to `{closed: 1, demo, late, pic, styles}`: `pic` je slika lista (naziv, širine, visine i tekst svake vidljive ćelije, odrezan ondje gdje ga reže i slika), a `styles` samo izgled tih ćelija. Formula, drugih listova, skrivenih redaka, zapisa brojeva i točnih vrijednosti nema. `late` znači da u trenutku spremanja koraka neki rezultati još nisu bili izračunati.

List u stanju `calc` može imati `charts` (najviše 10): `{k, t, x, y, l, s: [{n, v}], r, f}`, gdje je `k` vrsta, `l` raspon oznaka, `s` do šest nizova (ćelija s nazivom i raspon vrijednosti), `r: 1` pravac kroz točke, a `f: 1` označava jedini grafikon u knjizi koji je slika bilješke. `flt` je filtar `{a, c, o, v}` (tablica, stupac u njoj, usporedba, vrijednost). Kad je slika grafikon, `pic.g` ima natpise i brojeve za crtanje, a bez podataka brojevi su zaokruženi na razlučivost slike. Radovi bez tih polja vrijede kao i prije; starija verzija aplikacije tablicu s grafikonom ne može otvoriti.

### Skriveni redci u stanju `calc`

List ima tri popisa redaka (brojevi od 0, uzlazno, bez ponavljanja):

| Polje | Značenje |
| --- | --- |
| `hide` | svi skriveni redci, bez obzira na razlog |
| `fh` | oni iz `hide` koje skriva filtar |
| `fm` | oni iz `fh` koji su skriveni i rukom |

Redak iz `hide` koji nije u `fh` skriven je rukom. Uklanjanje filtra prikazuje retke iz `fh` koji nisu u `fm`. `SUBTOTAL` s kodovima 1 do 11 izostavlja samo retke iz `fh`, a sa 101 do 111 sve iz `hide`.

Uz filtar `flt` popis `fh` postoji i kad je prazan. Stariji zapis s filtrom, a bez `fh`, ostaje valjan: skriveni redci unutar tablice filtra računaju se kao filtrirani. Stariji zapis bez filtra, a sa skrivenim redcima, računa ih kao skrivene rukom. Uvoz `.xlsx` s filtrom upisuje `fh` i kad uvjet filtra nije prenesen (tada nema `flt`). Takvi se redci pomiču s listom kao i ostali, a izvoz `.xlsx` zapisuje ih kao skrivene rukom, o čemu upozori prije spremanja. Starija verzija aplikacije ne može otvoriti tablicu s poljima `fh` ili `fm`.

Stanje studija `forms` (Stručni obrasci, P-092) je `{v: 1, t, head, rows, next, light, demo}`. `t` je predložak (`law`, `care`, `lesson`, `support`, a prazno dok nije odabran), `head` ima pojedinačna polja, a `rows` popise stavki po dijelu: `{id, f: {polje: tekst}, l: {dio: [id]}}`. Zapisuju se samo ispunjena polja i postojeće veze, pa novo polje predloška ne mijenja stare radove. Oznake (Č1, D2) ne spremaju se nego se računaju iz redoslijeda. `Obrasci.valid` odbija nepoznata polja, veze na nepostojeće stavke i prekoračene granice (40 stavki po dijelu, 500 znakova u retku, 20 000 u duljem tekstu, 400 000 znakova cijelog zapisa).
