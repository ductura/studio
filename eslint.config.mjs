// P-051: ESLint samo za prave greške, bez pravila o stilu.
// Skripte u src/js su globalne (bez modula), pa se popis globalnih imena računa iz
// deklaracija na vrhu svih datoteka src/js (isti pristup vrijedi do prelaska na ES module, P-048).
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import globals from 'globals';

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
  for (const f of readdirSync(jsDir).filter((n) => n.endsWith('.js'))) {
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

export default [
  { ignores: ['dist/**', 'node_modules/**', 'baseline/**', 'test/e2e/out/**'] },
  {
    files: ['src/js/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      // portableApp: notebook.js ga provjerava typeof-om, nigdje se ne definira (mrtva grana, vidi izvještaj P-051).
      globals: { ...globals.browser, module: 'readonly', portableApp: 'readonly',
        // ux13.js ih postavlja na window (pretraga i oznake), home11.js ih koristi.
        searchText13: 'readonly', hit13: 'readonly', snippet13: 'readonly', parseTags13: 'readonly', tagList13: 'readonly',
        ...topLevelNames() },
    },
    linterOptions: { reportUnusedDisableDirectives: true },
    // Deklaracije na vrhu su same globalna imena, pa se ne smiju javljati kao ponovne deklaracije ni kao neiskorištene.
    rules: { ...shared, 'no-redeclare': 'off', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }] },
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
