# Zaključavanje Studija lozinkom (prijedlog, treba odluku vlasnika)

Stavka P-006. Bilješke stoje nešifrirane u IndexedDB-u; na zajedničkom uređaju svatko s pristupom profilu preglednika može ih pročitati. Ovo je velika izmjena putanje spremanja (compact11, studio.js commit8, Recovery11, Media), pa nije ugrađeno bez odluke.

## Prijedlog

- Neobavezna lozinka. Ključ AES-GCM 256 izvodi se PBKDF2-SHA-256 (600.000 iteracija, nasumična sol po profilu) i drži samo u memoriji kartice; pri zatvaranju nestaje.
- Šifrira se tijelo zapisa (rezultat Compact11.pack) prije upisa u `pages` i u bazu Oporavka. Ključ zapisa (id), `trashed` i vrijeme ostaju čitljivi da popis radi bez otključavanja; naziv se šifrira i prikazuje tek nakon otključavanja.
- Zaglavlje zapisa nosi verziju parametara i vezano je kao additionalData (isto kao DUCTURA8).
- Provjera lozinke: mali šifrirani kontrolni zapis. Pogrešna lozinka nikad ne mijenja podatke.
- Isključivanje zaključavanja ponovno upisuje zapise nešifrirano uz potvrdu.
- Jasno upozorenje: zaboravljena lozinka znači gubitak podataka; nema oporavka jer nema poslužitelja.

## Ograničenja koja treba reći korisniku

Zaštita vrijedi za podatke u mirovanju. Otključana kartica i zlonamjerno proširenje preglednika i dalje vide sadržaj. localStorage ključevi (postavke, zadnji rad) ostaju nešifrirani i ne sadrže sadržaj rada.

## Odluke za vlasnika

- Je li P-006 potreban za pilot, ili je dovoljan P-074 (brisanje svih podataka) i napomena na stranici Privatnost?
- Zaključavati cijeli profil jednom lozinkom, ili po projektu?
- Prihvaća li se da se pretraga po sadržaju (P-075) radi tek nakon otključavanja?

## Kriterij prihvata (iz POBOLJSANJA.md)

Uz uključeno zaključavanje zapisi u IndexedDB-u nisu čitljivi bez lozinke; isključivanje vraća nešifrirane zapise bez gubitka.
