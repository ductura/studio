# Objava Studija

Studio se objavljuje kao obične datoteke na GitHub Pagesu, na adresi `https://studio.ductura.org`. Nema poslužitelja ni troška. Radovi ostaju na studentovu uređaju; adresa daje samo aplikaciju i nove verzije.

## Jednokratno (vlasnik)

Redoslijed je važan: domena se prvo upisuje u GitHub, a tek onda u DNS, da je nitko drugi ne može preuzeti.

1. GitHub, `ductura/studio`, **Settings → Pages**: pod **Source** odaberi **GitHub Actions**.
2. Na istoj stranici pod **Custom domain** upiši `studio.ductura.org` i spremi.
3. Cloudflare, domena `ductura.org`, **DNS → Records → Add record**: vrsta `CNAME`, naziv `studio`, cilj `ductura.github.io`, **Proxy status: DNS only** (sivi oblak).
4. Kad GitHub potvrdi domenu, uključi **Enforce HTTPS**. Bez HTTPS-a se Studio ne može instalirati ni raditi bez interneta.

## Svaka objava

1. **Actions → objava → Run workflow**, grana `main`. Workflow pokreće lint, testove, build i dva testa u pregledniku, pa objavljuje `dist/app`.
2. Otvori adresu, provjeri da se Studio pokreće, pa ga ponovno otvori bez interneta.

Spajanje PR-a ne objavljuje ništa. Za povratak na raniju verziju vrati izmjenu na `main` i ponovno pokreni objavu.

## Adresa se ne mijenja

Preglednik veže radove uz adresu. Ako se ona promijeni nakon prvih korisnika, njihovi radovi ostaju na staroj i moraju se prenijeti kopijom. Privremena adresa `ductura.github.io/studio` zato se ne dijeli korisnicima.
