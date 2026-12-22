# Privatnost

Studio nema korisničkih računa, praćenja ni telemetrije. Rad i njegova povijest ostaju na uređaju dok ih sam ne odlučiš prenijeti.

Kad Studio otvoriš preko weba, preglednik može preuzeti datoteke aplikacije, uključujući fontove, s iste web-adrese. To nije prijenos sadržaja rada.

Rad možeš prenijeti izvezenom datotekom ili izravno između uređaja nakon ručnog uparivanja (WebRTC). U Ducturu uvoziš paket koji sam odabereš. Nema automatskog slanja ni pozadinske sinkronizacije. Upit za crtež uz AI alat kopiraš sam: ono što zalijepiš u drugi alat dobiva pružatelj tog alata i za to vrijede njegovi uvjeti.

Ista stranica nalazi se u aplikaciji (Privatnost, u izborniku početne stranice i u "O aplikaciji").

Tekst u aplikaciji i ovaj dokument drži usklađenima `test/sigurnost.test.mjs`.

## Što se sprema i gdje

| Pohrana | Sadržaj |
| --- | --- |
| IndexedDB ductura.skice.v1 | Bilješke, skice, platna, povijest izmjena, obrisani dijelovi, komentari mentora i uvezene datoteke (u bazi radova). |
| IndexedDB ductura.skice.v1.recovery.v11 | Kontrolne kopije radova za Oporavak (najviše osam, do 128 MB). |
| localStorage | Postavke prikaza, zadnji otvoreni rad, zadnji prikaz i stranica pojedinog rada, popis mapa te otvoreni zahtjevi za pristup nastavnika i postavke pojedinih alata, npr. kašnjenje zvuka, geste i nedovršeni opis i zalijepljeni odgovor za crtež uz AI alat (ključevi koji počinju s ductura.skice.v1, req7. i studio13.). |
| Predmemorija service workera (ductura-studio-…) | Samo datoteke same aplikacije, da radi bez mreže. Nema sadržaja korisnika. |
| Dodaci za izvršavanje koda (ductura-dodatak-…) | Izvršna okolina koju preuzmeš klikom u studiju Programiranje, npr. SQLite ili Python. Nema sadržaja korisnika i možeš je ukloniti. |

## Što ide u koji izvoz

| Izvoz | Sadržaj |
| --- | --- |
| Nešifrirana kopija (.json) | Cijeli rad: tekst, skice, obrisani dijelovi, nacrti, privatni komentari, mentorstvo, podaci iz Statistike, prijepisi iz Analize teksta i otisci. Nije šifrirana. |
| Šifrirana kopija (.dkopija) | Isto kao privatna kopija, ali šifrirano AES-GCM-om uz kod od 20 znakova. Kod se ne sprema nigdje. |
| Paket za Ducturu (.ductura) | Samo blokovi koje odabereš, s otiscima i, ako uključiš, povijesti izmjena. Uz crtež iz AI alata ide i naziv alata, vrijeme i upit. Bez privatnih komentara i obrisanih dijelova koje ne odabereš. Statistika i Analiza teksta idu kao slika i nalaz, a točke na slici mogu pokazati pojedine odgovore; podaci (odgovori i prijepisi) ulaze samo ako ih sam uključiš. |
| Završni rezultat, Odabrane faze, Obrana, Portfelj | Samostalni HTML s odabranim tekstom i slikama. Bez privatnog naziva projekta, vremena rada i komentara. Šalješ ga sam. |
| Word, slika, OBJ, MIDI, CSV, IPYNB, SVG | Samo sadržaj tog rada u tom obliku, bez povijesti. |
| Potpuna reprodukcija (.json) | Cijeli rad s poviješću, tek nakon zahtjeva i prihvata primatelja. Statistika i Analiza teksta idu kao slika i nalaz, a točke na slici mogu pokazati pojedine odgovore; podaci (odgovori i prijepisi) ulaze samo ako ih sam uključiš. |
| Zahtjev i prihvat suglasnosti (.json) | Otisak sadržaja, rok i jednokratni broj. Ne sadrže sadržaj rada. |

Podaci iz Statistike (tablica s odgovorima ispitanika) ostaju u radu na uređaju i u kopijama koje student čuva za sebe; te kopije to i kažu. U datoteci za nekoga drugoga su samo slika i nalaz, uz natpis „Podaci nisu uključeni”, osim ako student označi „Uključi podatke (odgovori će biti vidljivi primatelju)”. Slika ipak može otkriti pojedine vrijednosti: točke dijagrama raspršenja, izdvojene vrijednosti i mali broj ljudi u skupini. Datoteka čuva položaje na cijelu točku platna (600 x 360), ali to ne štiti odgovore: točke na slici i dalje mogu pokazati pojedine odgovore. Svaki izvoz provjerava `test/e2e/stat-privatnost.mjs`.

Isto vrijedi za prijepise razgovora u Analizi teksta. Bez izbora u datoteci za nekoga drugoga nema prijepisa, ulomaka, govornika, naslova prijepisa, definicija ni bilješki; prijepisi su I1, I2 i tako dalje. Nazivi kodova se vide, a naziv koji sadrži citat od četiri ili više riječi zamjenjuje se rednim brojem. Kraći citat i ime u nazivu koda aplikacija ne prepoznaje, pa ih student provjerava sam. Uz izbor izlazi sadašnji prijepis, a raniji koraci (i poništeni) zadržavaju samo ono što kaže i zadnji korak: ime zamijenjeno pseudonimom i uklonjeni razgovor ne izlaze. Citat od četiri ili više riječi koji stoji samo u uklonjenom ili u međuvremenu prepravljenom tekstu izostavlja se tada i iz naziva, definicija, bilješki i tablica. Kraći citat i ime koje sam upišeš u naziv ili bilješku aplikacija ne prepoznaje. Tekst koji si dodao u bilježnicu ostaje kakav jest. Vlastite kopije sadrže i njih. Tekst koji student sam ubaci u bilješku dio je bilješke i ulazi u sve njezine izvoze i povijest.

Izvoz može sadržavati imena (u komentarima i mentorstvu), nazive vanjskih datoteka i otiske izvornih datoteka. Prije slanja treba pregledati što se šalje.

## Brisanje

"Obriši sve podatke na ovom uređaju" (Privatnost, zatim gumb za brisanje) traži potvrdu kvačicom i upisom riječi OBRIŠI, nudi izvoz prije brisanja, pa pokreće brisanje lokalnih baza, postavki i predmemorije aplikacije. Prije brisanja zatvori ostale kartice Studija. Nakon ponovnog učitavanja provjeri jesu li podaci uklonjeni. Ranije izvezene kopije i sadržaj koji si prenio na drugi uređaj ili u Ducturu brišu se odvojeno.

## Za pilot s fakultetom

- Studio sprema rad lokalno; opis prijenosa iznad navodi što se događa kad korisnik odluči podijeliti rad. Tko je voditelj obrade za pilot i podijeljene podatke treba potvrditi s odgovornom osobom za zaštitu podataka, prema dogovorenom postupku.
- Pravna provjera teksta i zapis odgovorne osobe za zaštitu podataka: **treba odluku vlasnika** (kriterij prihvata P-084).
- Maloljetnici i škole: vidi P-087 u `docs/POBOLJSANJA.md` i `docs/SKOLE.md`.
