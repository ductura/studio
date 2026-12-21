// Ulaz paketa js/studio.js (P-048, val 2 „Platno”, K6). Build ga sklapa esbuildom u klasičnu (IIFE) skriptu istog naziva
// kao nekadašnja skripta, na istom (11.) mjestu u index.html, pa se redoslijed skripti i omota ne mijenja (docs/PLAN-PLATNO.md 3.1).
// Prvo se izvrši studio.js (uvoz), zatim se imena koja druge skripte čitaju postavljaju na globalThis.
import * as M from './platno/studio.js';
import { S } from './platno/stanje.js';
import { ugradi } from './platno/most.js';

ugradi(M, S, globalThis);
