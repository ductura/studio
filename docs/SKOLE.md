# Način "škola" (prijedlog, treba odluku vlasnika)

Stavka P-087. Ništa od ovoga nije ugrađeno: prije koda treba odluke iz kraja dokumenta, a za maloljetnike i pravna procjena (GDPR, čl. 8; u Hrvatskoj dob privole za usluge informacijskog društva je 16 godina).

## Što način mijenja

Jedna postavka (Privatnost, "Način za škole") sprema se lokalno i odmah skriva sve vanjsko dijeljenje:

| Područje | Zadano | U načinu "škola" |
| --- | --- | --- |
| Dijeljenje (Pristup nastavnika, Odabrane faze, Potpuna reprodukcija, Obrana) | uključeno | samo "Završni rezultat" i izvoz prema nastavniku, bez prihvata suglasnosti trećih strana |
| Portfelj i "Predstavi radove" | uključeno | skriveno |
| Connect, izravna veza, QR prijenos | uključeno | skriveno |
| Vanjske poveznice i nazivi vanjskih datoteka (links[].name) | dopušteno | isključeno |
| Paket za Ducturu, Word, slika, OBJ, MIDI | uključeno | uključeno (lokalni izvozi) |
| Tekstovi | standardni | kraći i jednostavniji |

## Najmanja korisna verzija (kad se odobri)

1. Zastavica `session+'.skola12'` u localStorageu, jedna prekidač-stavka na stranici Privatnost.
2. Funkcija `Skola12.on()` koju provjeravaju samo ulazne točke izbornika (hubNav, sideButton, connectMenu), bez diranja dijeljenja iznutra.
3. Test: uz uključenu zastavicu nijedna ulazna točka dijeljenja nije u DOM-u.

## Odluke za vlasnika

- Treba li način "škola" biti zadan kad Studio otvara škola (poveznica s parametrom, npr. `?skola=1`)?
- Smije li nastavnik dobiti izvoz u načinu "škola", ili je dijeljenje potpuno isključeno?
- Pravna procjena prije uvođenja u osnovne i srednje škole (voditelj obrade, privola roditelja).
