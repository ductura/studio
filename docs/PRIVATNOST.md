# Privatnost

Ductura Studio radi samo na uređaju. Nema računa, praćenja ni telemetrije, a aplikacija ne šalje ništa na mrežu: stroga Content-Security-Policy (`default-src 'none'`, `connect-src 'self'`) to i tehnički sprječava, a WebRTC izravna veza koristi `iceServers: []`, dakle samo istu mrežu. Ista stranica nalazi se u aplikaciji (Privatnost, u izborniku početne stranice i u "O aplikaciji").

Tekst u aplikaciji i ovaj dokument drži usklađenima `test/sigurnost.test.mjs`.

## Što se sprema i gdje

| Pohrana | Sadržaj |
| --- | --- |
| IndexedDB ductura.skice.v1 | Bilješke, skice, platna, povijest izmjena, obrisani dijelovi, komentari mentora i uvezene datoteke (u bazi radova). |
| IndexedDB ductura.skice.v1.recovery.v11 | Kontrolne kopije radova za Oporavak (najviše osam, do 128 MB). |
| localStorage | Postavke prikaza, zadnji otvoreni rad, zadnji prikaz i stranica pojedinog rada, popis mapa te otvoreni zahtjevi za pristup nastavnika i postavke pojedinih alata, npr. kašnjenje zvuka i geste (ključevi koji počinju s ductura.skice.v1, req7. i studio13.). |
| Predmemorija service workera (ductura-studio-…) | Samo datoteke same aplikacije, da radi bez mreže. Nema sadržaja korisnika. |

## Što ide u koji izvoz

| Izvoz | Sadržaj |
| --- | --- |
| Nešifrirana kopija (.json) | Cijeli rad: tekst, skice, obrisani dijelovi, nacrti, privatni komentari, mentorstvo i otisci. Nije šifrirana. |
| Šifrirana kopija (.dkopija) | Isto kao privatna kopija, ali šifrirano AES-GCM-om uz kod od 20 znakova. Kod se ne sprema nigdje. |
| Paket za Ducturu (.ductura) | Samo blokovi koje odabereš, s otiscima i, ako uključiš, povijesti izmjena. Bez privatnih komentara i obrisanih dijelova koje ne odabereš. |
| Završni rezultat, Odabrane faze, Obrana, Portfelj | Samostalni HTML s odabranim tekstom i slikama. Bez privatnog naziva projekta, vremena rada i komentara. Šalješ ga sam. |
| Word, slika, OBJ, MIDI, CSV, IPYNB, SVG | Samo sadržaj tog rada u tom obliku, bez povijesti. |
| Zahtjev i prihvat suglasnosti (.json) | Otisak sadržaja, rok i jednokratni broj. Ne sadrže sadržaj rada. |

Izvoz može sadržavati imena (u komentarima i mentorstvu), nazive vanjskih datoteka i otiske izvornih datoteka. Prije slanja treba pregledati što se šalje.

## Brisanje

"Obriši sve podatke na ovom uređaju" (Privatnost, zatim gumb za brisanje) traži potvrdu kvačicom i upisom riječi OBRIŠI, nudi izvoz prije brisanja, pa briše obje IndexedDB baze, sve ključeve localStorage-a, predmemoriju service workera i njegovu registraciju. Izbrisano se ne može vratiti jer ne postoji kopija na poslužitelju.

## Za pilot s fakultetom

- Obrada: samo na uređaju studenta. Voditelj obrade za sadržaj izvoza je student koji ga šalje.
- Pravna provjera teksta i zapis odgovorne osobe za zaštitu podataka: **treba odluku vlasnika** (kriterij prihvata P-084).
- Maloljetnici i škole: vidi P-087 u `docs/POBOLJSANJA.md` i `docs/SKOLE.md`.
