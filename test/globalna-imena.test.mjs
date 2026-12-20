// P-048 (plan Platno, K1): inventar globalnih imena kao test. Pada kad se pojavi novo tuđe pisanje globalnog
// imena ili novi omot funkcije izvan snimke (test/globalna-imena.json), i kad stavka snimke nestane, pa se
// snimka ažurira svjesno, uz review. Alat: test/pomocno/inventar.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inventar, ucitajIzvore, popisSkripti, sazetak, SNIMKA } from './pomocno/inventar.mjs';

const POPRAVAK = 'Ako je promjena namjerna: node test/pomocno/inventar.mjs --zapisi, pa u PR-u obrazloži stavku (docs/PLAN-PLATNO.md odjeljak 2).';
const SEKCIJE = ['pisanjaStudioBiljeznica', 'pisanjaOstalih', 'omoti', 'dinamickiOmoti', 'dodaciWindow'];
const kljuc = (x) => JSON.stringify(Object.entries(x).filter(([k]) => k !== 'broj'));

function razlike(snimka, sada) {
  const nove = [], nestale = [];
  for (const s of SEKCIJE) {
    const stara = new Map(snimka[s].map((x) => [kljuc(x), x]));
    const nova = new Map(sada[s].map((x) => [kljuc(x), x]));
    for (const [k, x] of nova) {
      const o = stara.get(k);
      if (!o) nove.push(`${s}: ${JSON.stringify(x)}`);
      else if (x.broj > o.broj) nove.push(`${s}: ${JSON.stringify(x)} (bilo ${o.broj})`);
    }
    for (const [k, o] of stara) {
      const x = nova.get(k);
      if (!x) nestale.push(`${s}: ${JSON.stringify(o)}`);
      else if (x.broj < o.broj) nestale.push(`${s}: ${JSON.stringify(x)} (bilo ${o.broj})`);
    }
  }
  return { nove, nestale };
}

test('klasične skripte: svaka datoteka src/js/*.js je u index.html ili lijenoj skupini', () => {
  const { nenavedene, datoteke } = popisSkripti();
  assert.deepEqual(nenavedene, [], 'Datoteka nije ni u index.html ni u #skupine17, pa je inventar ne vidi');
  assert.ok(datoteke.includes('studio.js') && datoteke.includes('notebook.js'));
});

test('inventar globalnih imena odgovara snimci (novo tuđe pisanje ili omot, ili nestala stavka)', () => {
  const snimka = JSON.parse(readFileSync(SNIMKA, 'utf8'));
  const sada = inventar(ucitajIzvore());
  const { nove, nestale } = razlike(snimka, sada);
  assert.deepEqual(nove, [], `Novo pisanje globalnog imena iz tuđe datoteke ili novi omot izvan snimke:\n${nove.join('\n')}\n${POPRAVAK}`);
  assert.deepEqual(nestale, [], `Stavka snimke više ne postoji u kodu (pisanje ili omot je uklonjen):\n${nestale.join('\n')}\n${POPRAVAK}`);
  assert.deepEqual(snimka.pisanaImenaStudioBiljeznica, sada.pisanaImenaStudioBiljeznica, POPRAVAK);
  assert.deepEqual(snimka.sazetak, sazetak(sada), POPRAVAK);
});

// Sam alat na izmišljenim izvorima: hvata sva poznata oblika pisanja i omota.
test('alat prepoznaje pisanja, omote i dodatke (izmišljeni izvori)', () => {
  const inv = inventar({
    'a.js': 'let broj = 1; const stalno = 2; function poziv() {} function tudi() {}',
    'b.js': [
      'broj = 5;',
      'function f() { broj++; stalno; }',
      'const izv = poziv; poziv = function () { return izv(); };',
      'window.tudi = function () {};',
      'window.novo = 1;',
      'const OPENERS = ["x", "y"]; function omotaj(name) { window[name] = function () {}; }',
      'function lokalno() { let broj = 1; broj = 2; }',
    ].join('\n'),
  });
  assert.deepEqual(inv.pisanjaOstalih.map((x) => [x.ime, x.pisac, x.kontekst, x.broj]), [['broj', 'b.js', '(vrh)', 1], ['broj', 'b.js', 'f', 1]]);
  assert.deepEqual(inv.omoti.map((x) => [x.ime, x.oblik]), [['poziv', 'golo'], ['tudi', 'window']]);
  assert.deepEqual(inv.dodaciWindow.map((x) => x.ime), ['novo']);
  assert.deepEqual(inv.dinamickiOmoti.map((x) => [x.kontekst, x.imena]), [['omotaj', 'x y']]);
});

// Platno K5: u studio.js i notebook.js se funkcije koje omataju druge skripte zovu isključivo kroz `Kuke.x`, jer bi golo
// ime nakon selidbe u modul vezalo lokalnu funkciju i zaobišlo omote (docs/PLAN-PLATNO.md 3.4). Test traži svaku referencu
// na ta imena (globalnu ili na deklaraciju na vrhu datoteke); lokalno zasjenjena imena su dopuštena.
test('studio.js i notebook.js: kuke se zovu kroz Kuke.x, nikad golim imenom', async () => {
  const eslintScope = await import('eslint-scope');
  const espree = await import('espree');
  const { KLASICNA, IMENA } = await import('../src/js/ljuska/kuke.js');
  const imena = new Set([...IMENA, ...KLASICNA]);
  const izvori = ucitajIzvore();
  for (const f of ['studio.js', 'notebook.js']) {
    const ast = espree.parse(izvori[f], { ecmaVersion: 'latest', sourceType: 'script', loc: true, range: true });
    const g = eslintScope.analyze(ast, { ecmaVersion: 2024, sourceType: 'script' }).globalScope;
    const gole = [
      ...g.through.map((r) => r.identifier),
      ...g.variables.flatMap((v) => v.references.map((r) => r.identifier)),
    ].filter((id) => imena.has(id.name)).map((id) => `${f}:${id.loc.start.line} ${id.name}`);
    assert.deepEqual(gole, [], `Golo ime kuke; piši Kuke.ime(...) (docs/PLAN-PLATNO.md 3.4):\n${gole.join('\n')}`);
  }
  // Alat hvata golu uporabu (izmišljeni izvor).
  const ast = espree.parse('function plan(){} plan(); modal("x"); const o = { download: 1 }; o.download;', { ecmaVersion: 'latest', sourceType: 'script', loc: true, range: true });
  const g = eslintScope.analyze(ast, { ecmaVersion: 2024, sourceType: 'script' }).globalScope;
  const nadeno = [...g.through, ...g.variables.flatMap((v) => v.references)].map((r) => r.identifier.name).filter((n) => imena.has(n)).sort();
  assert.deepEqual(nadeno, ['modal', 'plan']);
});
