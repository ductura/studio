// Ulaz paketa js/notebook.js (P-048, val 2 „Platno”, K7). Build ga sklapa esbuildom u klasičnu (IIFE) skriptu istog naziva
// kao nekadašnja skripta, na istom (27.) mjestu u index.html, pa se redoslijed skripti i omota ne mijenja (docs/PLAN-PLATNO.md 3.1).
// Prvo se izvrši biljeznica.js (uvoz; deklarira funkcije i veže slušače), zatim se imena koja druge skripte čitaju postavljaju na
// globalThis, i tek onda se pokreće usmjeravanje po adresi (čita requestedView i startBoth, a zovu ga i druge skripte).
import * as B from './biljeznica/biljeznica.js';
import { T } from './biljeznica/stanje.js';
import { ugradi } from './biljeznica/most.js';

ugradi(B, T, globalThis);
B.pokreni();
