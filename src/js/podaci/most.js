// PRIJELAZNI MOST (P-048): jedino mjesto na kojem se ES moduli izlažu kao globalna imena.
// Klasične skripte (src/js/*.js) još koriste ova imena kao globale; kad se zadnji korisnik
// prebaci na `import`, ime se briše odavde. Popis je ujedno popis zadataka za sljedeće
// valove (docs/MODULI.md). ESLint (eslint.config.mjs) i test/moduli.test.mjs čitaju ovaj izvoz.
import { Pogreske13 } from './pogreske13.js';
import { Format13 } from './format13.js';
import { Pohrana13 } from './pohrana13.js';
import { Migracije13 } from './migracije13.js';
import { Radnik13 } from './radnik13.js';
import { Papers } from './papers.js';
import { Draft } from './draft.js';
import { Compact11 } from './compact11.js';
import { icon, iconEl, digest, payload } from './jezgra.js';
import { $, el, btn, opt, toggle, toast, close, endShow8, Dijalog } from '../ljuska/dijalog.js';
import { Kuke } from '../ljuska/kuke.js';
import * as Duljine from '../ljuska/duljine.js';

export const MOST = { Pogreske13, Format13, Pohrana13, Migracije13, Radnik13, Papers, Draft, Compact11, icon, iconEl, digest, payload, $, el, btn, opt, toggle, toast, close, endShow8, Dijalog, Kuke, Duljine };
// `modal` i `download` nisu u MOST: izlaže ih `izlozi` iz ljuska/kuke.js kao accessore nad `Kuke` (omoti ih zamjenjuju).
