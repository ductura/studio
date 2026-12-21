// P-051: ESLint samo za prave greške, bez pravila o stilu.
// Klasične skripte u src/js/*.js su globalne, pa se popis globalnih imena računa iz deklaracija na vrhu
// svih tih datoteka, uz prijelazni most ES modula (src/js/podaci/most.js, P-048). Moduli (src/js/podaci/**, main.mjs)
// uvoze međusobno izričito; klasična imena koja još čitaju (db, digest, toast...) dolaze iz istog popisa.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import globals from 'globals';
import { MOST } from './src/js/podaci/most.js';
import { IMENA as KUKE } from './src/js/ljuska/kuke.js';
import { MOST_PLATNO } from './src/js/platno/most.js';
import { MOST_BILJEZNICA } from './src/js/biljeznica/most.js';

const root = dirname(fileURLToPath(import.meta.url));
const jsDir = join(root, 'src', 'js');

function patternNames(p, out) {
  if (!p) return;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach((q) => patternNames(q.value ?? q.argument, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach((q) => patternNames(q, out));
  else if (p.type === 'RestElement') patternNames(p.argument, out);
  else if (p.type === 'AssignmentPattern') patternNames(p.left, out);
}

function topLevelNames() {
  const names = new Set();
  for (const f of readdirSync(jsDir).filter((n) => n.endsWith('.js'))) { // samo klasične skripte, ne podmape
    const ast = espree.parse(readFileSync(join(jsDir, f), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script' });
    for (const n of ast.body) {
      const out = [];
      if (n.type === 'VariableDeclaration') n.declarations.forEach((d) => patternNames(d.id, out));
      else if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id) out.push(n.id.name);
      out.forEach((x) => names.add(x));
    }
  }
  return Object.fromEntries([...names].map((n) => [n, 'readonly']));
}
const classicGlobals = topLevelNames();
const bridged = Object.fromEntries([...Object.keys(MOST), ...KUKE].map((n) => [n, 'readonly']));
// Imena iz paketa js/studio.js (src/js/platno/studio.js, K6) koja klasične skripte čitaju kao globale: isti popis kao most.
const platnoBridged = Object.fromEntries(['Platno', ...Object.keys(MOST_PLATNO)].map((n) => [n, 'readonly']));
// Imena iz paketa js/notebook.js (src/js/biljeznica/biljeznica.js, K7) koja druge skripte čitaju kao globale: isti popis kao most.
const biljeznicaBridged = Object.fromEntries(Object.keys(MOST_BILJEZNICA).map((n) => [n, 'readonly']));

const shared = {
  'no-undef': 'error',
  'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }],
  'no-dupe-keys': 'error',
  'no-dupe-args': 'error',
  'no-dupe-else-if': 'error',
  'no-duplicate-case': 'error',
  'no-unreachable': 'error',
  'no-redeclare': 'error',
  'no-const-assign': 'error',
  'no-func-assign': 'error',
  'no-self-assign': 'error',
  'no-sparse-arrays': 'error',
  'no-unsafe-finally': 'error',
  'no-unsafe-negation': 'error',
  'no-compare-neg-zero': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
  'no-empty-character-class': 'error',
  'no-ex-assign': 'error',
  'no-invalid-regexp': 'error',
  'no-obj-calls': 'error',
  'no-shadow-restricted-names': 'error',
  'use-isnan': 'error',
  'valid-typeof': 'error',
  'getter-return': 'error',
  'require-yield': 'error',
};

// P-003: novi HTML iz nizova mora biti vidljiv (upozorenje); postojeća mjesta se prepisuju postupno.
const htmlSinks = ['warn', ...['innerHTML', 'outerHTML', 'insertAdjacentHTML'].map((property) => ({ property, message: 'Slaganje HTML-a iz niza (P-003): radije DOM API; ikone samo kroz icon().' }))];

export default [
  { ignores: ['dist/**', 'node_modules/**', 'baseline/**', 'test/e2e/out/**'] },
  {
    files: ['src/js/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      // portableApp: biljeznica.js ga provjerava typeof-om, nigdje se ne definira (mrtva grana, vidi izvještaj P-051).
      globals: { ...globals.browser, module: 'readonly', portableApp: 'readonly',
        // ux13.js ih postavlja na window (pretraga i oznake), home11.js ih koristi.
        searchText13: 'readonly', hit13: 'readonly', snippet13: 'readonly', parseTags13: 'readonly', tagList13: 'readonly',
        ...classicGlobals, ...bridged, ...platnoBridged, ...biljeznicaBridged },
    },
    linterOptions: { reportUnusedDisableDirectives: true },
    // Deklaracije na vrhu su same globalna imena, pa se ne smiju javljati kao ponovne deklaracije ni kao neiskorištene.
    rules: { ...shared, 'no-restricted-properties': htmlSinks, 'no-redeclare': 'off', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }] },
  },
  {
    // ES moduli: izričiti import/export; klasična imena su samo za čitanje i svako je zapis u docs/MODULI.md.
    files: ['src/js/podaci/**/*.js', 'src/js/ljuska/**/*.js', 'src/js/main.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...classicGlobals, ...platnoBridged, ...biljeznicaBridged } },
    linterOptions: { reportUnusedDisableDirectives: true },
    rules: { ...shared, 'no-restricted-properties': htmlSinks },
  },
  {
    // Paket js/studio.js (K6): modul koji čita pomoćnike iz js/main.js (MOST) i imena drugih klasičnih skripti kao globale.
    // Vlastita imena deklarira sam (ne iz platnoBridged); `Platno` je njegova deklaracija.
    files: ['src/js/platno/**/*.js', 'src/js/platno.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...classicGlobals, ...bridged, ...biljeznicaBridged } },
    linterOptions: { reportUnusedDisableDirectives: true },
    rules: { ...shared, 'no-restricted-properties': htmlSinks },
  },
  {
    // Paket js/notebook.js (K7): kao paket platna; vlastita imena deklarira sam, imena paketa js/studio.js čita kao globale.
    files: ['src/js/biljeznica/**/*.js', 'src/js/biljeznica.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, portableApp: 'readonly', ...classicGlobals, ...bridged, ...platnoBridged } },
    linterOptions: { reportUnusedDisableDirectives: true },
    rules: { ...shared, 'no-restricted-properties': htmlSinks },
  },
  {
    files: ['src/sw.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: { ...globals.serviceworker, module: 'readonly' } },
    rules: shared,
  },
  {
    files: ['scripts/**/*.mjs', 'test/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    rules: shared,
  },
  {
    // E2E testovi šalju kod u preglednik (page.evaluate), gdje vrijede globalna imena aplikacije.
    files: ['test/e2e/**/*.mjs'],
    rules: { 'no-undef': 'off' },
  },
];
