// Ulaz ES modula (P-048, P-052). Build ga sklapa esbuildom u jednu klasičnu (IIFE) skriptu js/main.js,
// koja je PRVA u index.html: izvršava se sinkrono prije ostalih skripti, pa klasične skripte
// vide module kao globale čak i na vrhu datoteke (redoslijed iz docs/HANDOFF.md ostaje jamstvo).
// Razvojni poslužitelj (npm run serve) sklapa isti ulaz pri svakom zahtjevu.
import { MOST } from './podaci/most.js';
import { izlozi } from './ljuska/kuke.js';

// Prva naredba: lokalni zapis pogrešaka hvata i pogreške pri pokretanju.
MOST.Pogreske13.install();
if (typeof document !== 'undefined' && document.addEventListener) MOST.Duljine.install(document);
Object.assign(globalThis, MOST);
izlozi(globalThis);
