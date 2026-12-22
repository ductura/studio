// P-047: jedinični testovi modula koje skripte izvoze za Node (granice i odbijanja).
// Moduli se učitavaju u zajednički vm kontekst, redom iz index.html, kao u pregledniku.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { join } from 'node:path';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { loadModules, run, ORDER, EAGER } from './pomocno/moduli.mjs';
import { jsSources, root } from './pomocno/izvori.mjs';
import { bundle, BUNDLES, MODULE_SOURCES } from '../scripts/build.mjs';
import { MOST } from '../src/js/podaci/most.js';
import { IMENA as KUKE } from '../src/js/ljuska/kuke.js';
import { MOST_PLATNO, ugradi } from '../src/js/platno/most.js';
import { S as STANJE } from '../src/js/platno/stanje.js';
import { MOST_BILJEZNICA, ugradi as ugradiBiljeznicu } from '../src/js/biljeznica/most.js';
import { T as STANJE_T } from '../src/js/biljeznica/stanje.js';
import { ucitajIzvore, vrhnjiOpseg, DODATNI_MODULI } from './pomocno/inventar.mjs';
import { pathToFileURL } from 'node:url';

const { ctx, exports: X, skipped } = loadModules();
// Moduli se testiraju u istom vm kontekstu kao klasične skripte (čitaju Ink, Board, Design... kao globale).
const { Papers, Draft, Compact11 } = Object.fromEntries(['Papers', 'Draft', 'Compact11'].map((n) => [n, run(ctx, n)]));
const plain = (v) => JSON.parse(JSON.stringify(v));
const throws = (fn, msg) => assert.throws(fn, msg ? new RegExp(msg) : undefined);

test('svi izvezeni moduli se učitavaju u Nodeu', () => {
  assert.deepEqual(plain(skipped), {});
  for (const n of ['devices', 'peer10', 'mesh', 'sync11', 'recovery11', 'versions', 'ink', 'board', 'pro10']) assert.ok(X[n], n);
  assert.ok(Object.keys(X).length >= 23, 'izvozi: ' + Object.keys(X).length);
});

// P-048/P-052, val podataka: ES moduli idu kroz paket js/main.js, koji je prva skripta u index.html.
test('paket ES modula je prva skripta, prije labs.js i notebook.js', () => {
  assert.equal(ORDER[0], 'main');
  for (const later of ['labs', 'notebook', 'studio', 'devices']) assert.ok(ORDER.indexOf(later) > 0, later);
});

test('most: paket izlaže točno popis iz most.js, bez klasične skripte s istim imenom', () => {
  assert.deepEqual(Object.keys(MOST).sort(), ['$', 'Compact11', 'Dijalog', 'Draft', 'Format13', 'Kuke', 'Migracije13', 'Papers', 'Pogreske13', 'Pohrana13', 'Radnik13', 'btn', 'close', 'digest', 'el', 'endShow8', 'icon', 'iconEl', 'opt', 'payload', 'poruka', 'toast', 'toggle']);
  const g = vm.createContext({ console, crypto: webcrypto, TextEncoder, Blob, URL });
  vm.runInContext(bundle('js/main.mjs', { debug: true }), g, { filename: 'main.js' });
  for (const name of Object.keys(MOST)) assert.equal(typeof run(g, 'globalThis.' + name), ['icon', 'iconEl', 'digest', 'payload', '$', 'el', 'btn', 'opt', 'toggle', 'toast', 'poruka', 'close', 'endShow8'].includes(name) ? 'function' : 'object', name);
  assert.equal(run(g, 'Pohrana13.VERSION'), MOST.Pohrana13.VERSION);
  // Klasična skripta ne smije ponovno deklarirati most (const/let/function/class na vrhu datoteke).
  for (const f of jsSources().filter((x) => /^src\/js\/[^/]+\.js$/.test(x))) {
    const t = readFileSync(join(root, f), 'utf8');
    for (const name of [...Object.keys(MOST), ...KUKE]) assert.ok(!new RegExp(`^(?:const|let|var|function|class)\\s+${name}\\b`, 'm').test(t), `${f} deklarira ${name}`);
  }
});

// Platno K3: omoti iz klasičnih skripti (`modal = function`, `window.download = function`) i poziv iz paketa (`Kuke.x`)
// moraju voditi na istu, zadnju inačicu.
test('Kuke: globalno ime je accessor nad registrom, omot iz klasične skripte vidi i paket', () => {
  const g = vm.createContext({ console, crypto: webcrypto, TextEncoder, Blob, URL });
  vm.runInContext(bundle('js/main.mjs', { debug: true }), g, { filename: 'main.js' });
  for (const ime of KUKE) {
    assert.equal(run(g, `typeof Object.getOwnPropertyDescriptor(globalThis, '${ime}').get`), 'function', ime);
    assert.equal(run(g, `${ime} === Kuke.${ime}`), true, ime);
  }
  run(g, 'var window = globalThis');
  // Omot kao u pristup13.js (golo ime) i ux13.js/bilj13.js (window.x).
  run(g, `var tragovi = []; { const izv = modal; modal = function (t) { tragovi.push('a'); return izv.apply(this, arguments); }; }`);
  run(g, `{ const izv = window.download; window.download = function (b, n) { tragovi.push('b'); return izv.apply(this, arguments); }; }`);
  run(g, `Kuke.omotaj('download', (izv) => function (b, n) { tragovi.push('c'); return izv.apply(this, arguments); })`);
  assert.equal(run(g, 'Kuke.modal === modal && modal.length === 1'), true);
  assert.throws(() => run(g, `Kuke.modal('x')`), /document/); // izvorni modal je stigao do DOM-a kroz omot
  assert.deepEqual(plain(run(g, 'tragovi')), ['a']);
  assert.throws(() => run(g, `download(new Blob([]), 'x')`), /document/);
  assert.deepEqual(plain(run(g, 'tragovi')), ['a', 'c', 'b']);
});

// Platno K7: `exportNote` je zadnja kuka koja je bila deklaracija klasične skripte; sada je i ona accessor nad `Kuke`, pa omot
// (Kuke.omotaj ili golo pisanje `exportNote = ...`) i poziv `Kuke.exportNote()` vode na isto, a redoslijed omota je redoslijed izvršavanja.
test('Kuke: exportNote je accessor nad registrom (pohrana u Kuke), omoti idu redom', () => {
  const g = vm.createContext({ console, crypto: webcrypto, TextEncoder, Blob, URL });
  vm.runInContext(bundle('js/main.mjs', { debug: true }), g, { filename: 'main.js' });
  assert.equal(run(g, 'Kuke.exportNote'), null, 'do paketa js/notebook.js nema glave lanca');
  run(g, `var tragovi = []; Kuke.exportNote = function (a) { tragovi.push('exportNote'); return a; };`);
  run(g, `Kuke.omotaj('exportNote', (izv) => function (a) { tragovi.push('w1'); return izv.apply(this, arguments); });`);
  run(g, `exportNote = (function (izv) { return function (a) { tragovi.push('w2'); return izv.apply(this, arguments); }; })(exportNote);`);
  assert.equal(run(g, 'Kuke.exportNote === exportNote'), true);
  assert.equal(run(g, 'Kuke.exportNote(7)'), 7);
  assert.deepEqual(plain(run(g, 'tragovi.splice(0)')), ['w2', 'w1', 'exportNote']);
  assert.equal(run(g, 'exportNote(8)'), 8);
  assert.deepEqual(plain(run(g, 'tragovi.splice(0)')), ['w2', 'w1', 'exportNote']);
});

// Platno K6: studio.js je paket (modul) na istom mjestu u nizu skripti; klasične skripte ga vide samo kroz most.
test('paket js/studio.js: ulaz platno.mjs, isto mjesto u nizu, izvor ne ide u dist/app', () => {
  assert.equal(BUNDLES['js/studio.js'], 'js/platno.mjs');
  for (const m of ['js/platno.mjs', 'js/platno', 'js/ljuska']) assert.ok(MODULE_SOURCES.includes(m), m);
  const redom = ORDER.slice(0, ORDER.indexOf('pwa12') + 1);
  assert.deepEqual(redom.slice(redom.indexOf('versions'), redom.indexOf('versions') + 3), ['versions', 'studio', 'shelf']);
  assert.ok(!jsSources().includes('src/js/studio.js'), 'klasična studio.js ne smije postojati uz paket');
});

// Isto za oba paketa (Platno K6 i K7): tablica mosta je točno ono što modul izvozi i što druge skripte čitaju.
const PAKETI = [
  { skripta: 'studio.js', most: MOST_PLATNO, dodatniIzvoz: [] },
  { skripta: 'notebook.js', most: MOST_BILJEZNICA, dodatniIzvoz: ['pokreni'] }, // pokreni(): zove ga ulaz, ne čita ga nitko drugi
];
test('mostovi paketa: tablica je točno ono što modul izvozi i što druge skripte čitaju', () => {
  const izvori = ucitajIzvore();
  const sviMostovi = PAKETI.flatMap((p) => Object.keys(p.most));
  assert.equal(new Set(sviMostovi).size, sviMostovi.length, 'ime je u mostu samo jednog paketa');
  assert.deepEqual(KUKE.filter((n) => !['modal', 'download'].includes(n)).sort(),
    PAKETI.flatMap((p) => Object.keys(p.most).filter((n) => p.most[n] === 'kuka')).sort());
  for (const { skripta, most, dodatniIzvoz } of PAKETI) {
    // Dodatni moduli istog paketa (olovka.js, K10): njihova vrhnja imena i čitanja nisu "tuđa" za ovaj paket.
    const svoji = new Set([skripta, ...Object.keys(DODATNI_MODULI[skripta] || {})]);
    const { ast, g } = vrhnjiOpseg(izvori[skripta]);
    const deklarirano = new Map(g.variables.filter((v) => v.defs.length).map((v) => [v.name, v.defs[0].type === 'FunctionName' ? 'fn' : v.defs[0].parent?.kind]));
    // Imena u `S` (K8) nisu deklaracije u modulu, ali ih druge skripte čitaju kao globale: vrsta 'stanje' u mostu.
    const uStanju = skripta === 'studio.js' ? Object.keys(STANJE) : Object.keys(STANJE_T); // studio.js: S (K8), notebook.js: T (K14)
    for (const ime of uStanju) assert.ok(!deklarirano.has(ime), `${ime} je u S i ne smije biti i deklaracija u ${skripta}`);
    for (const [ime, vrsta] of Object.entries(most)) assert.equal(vrsta === 'stanje', uStanju.includes(ime) && ime in most, `${ime}: vrsta 'stanje' samo za svojstvo od S`);
    for (const ime of uStanju) deklarirano.set(ime, 'stanje');
    const izvezeno = ast.body.filter((n) => n.type === 'ExportNamedDeclaration').flatMap((n) => n.specifiers.map((x) => x.exported.name)).sort();
    const bezKuka = [...Object.keys(most).filter((n) => most[n] !== 'kuka' && most[n] !== 'stanje'), ...dodatniIzvoz].sort();
    assert.deepEqual(izvezeno, bezKuka, `export u ${skripta} i most (bez kuka) moraju biti isti popis`);
    // Vrsta u tablici prema deklaraciji: let je getter, ostalo vrijednost; kuke su deklarirane funkcije koje paket registrira u Kuke.
    for (const [ime, vrsta] of Object.entries(most)) {
      assert.ok(deklarirano.has(ime), `${ime} nije deklariran u ${skripta}`);
      if (vrsta === 'stanje') continue;
      if (vrsta === 'cita') assert.equal(deklarirano.get(ime), 'let', ime);
      else assert.notEqual(deklarirano.get(ime), 'let', ime);
      if (vrsta === 'kuka') assert.ok(KUKE.includes(ime) && deklarirano.get(ime) === 'fn', ime);
    }
    // Svako ime iz paketa koje druga skripta (klasična ili drugi paket) čita kao slobodni identifikator mora biti u tablici.
    const citana = new Map();
    for (const [f, src] of Object.entries(izvori)) {
      if (svoji.has(f)) continue;
      for (const r of vrhnjiOpseg(src).g.through) if (deklarirano.has(r.identifier.name)) citana.set(r.identifier.name, f);
    }
    const nedostaje = [...citana].filter(([n]) => !(n in most)).map(([n, f]) => `${n} (${f})`);
    assert.deepEqual(nedostaje, [], `ime iz ${skripta} čita druga skripta, a nije u mostu paketa`);
    // Obratno: ime u tablici koje nitko ne čita je mrtvo (brisati).
    const mrtva = Object.keys(most).filter((n) => !citana.has(n) && !KUKE.includes(n));
    assert.deepEqual(mrtva, [], `imena u mostu (${skripta}) koja nijedna druga skripta ne čita`);
    // Druge skripte ne smiju na vrhu deklarirati ime mosta (globalna deklaracija bi se sudarila s accessorom).
    for (const [f, src] of Object.entries(izvori)) {
      if (svoji.has(f)) continue;
      const vlastita = vrhnjiOpseg(src).g.variables.filter((v) => v.defs.length).map((v) => v.name);
      assert.deepEqual(vlastita.filter((n) => n in most), [], `${f} deklarira ime mosta`);
    }
  }
});

test('ugradi: stanje je getter bez settera nad S (živo), const i funkcije su nepisive vrijednosti, kuke se preskaču', () => {
  const S = {};
  const stanje = { position: 3, doc: { id: 1 } };
  for (const [ime, vrsta] of Object.entries(MOST_PLATNO)) {
    if (vrsta === 'vrijednost') S[ime] = { ime };
    else if (vrsta === 'stanje') stanje[ime] ??= 0;
  }
  const kontekst = vm.createContext({});
  const cilj = vm.runInContext('globalThis', kontekst);
  ugradi(S, stanje, cilj);
  assert.equal(cilj.position, 3);
  stanje.position = 4;
  assert.equal(cilj.position, 4, 'getter čita S.x');
  assert.equal(typeof Object.getOwnPropertyDescriptor(cilj, 'position').get, 'function');
  assert.equal(Object.getOwnPropertyDescriptor(cilj, 'position').set, undefined);
  assert.equal(cilj.doc.id, 1);
  stanje.doc = { id: 2 };
  assert.equal(cilj.doc.id, 2, 'getter prati promjenu u S');
  assert.deepEqual(plain(Object.getOwnPropertyDescriptor(cilj, 'doc')), { enumerable: false, configurable: true });
  assert.equal(typeof Object.getOwnPropertyDescriptor(cilj, 'doc').get, 'function');
  assert.equal(Object.getOwnPropertyDescriptor(cilj, 'doc').set, undefined);
  const v = Object.getOwnPropertyDescriptor(cilj, 'surface');
  assert.deepEqual([v.writable, v.configurable, v.enumerable], [false, true, false]);
  assert.equal(cilj.surface.ime, 'surface');
  // Pisanje u strogom načinu pada glasno (zaboravljeno pisanje `doc = ...` izvan studio.js); ovdje na običnom objektu,
  // a u pregledniku to provjerava test/e2e/smoke.mjs na stvarnom `window`.
  const obican = {};
  ugradi(S, stanje, obican);
  assert.throws(() => { obican.doc = 5; }, TypeError);
  assert.throws(() => { obican.position = 5; }, TypeError);
  assert.throws(() => { obican.surface = 5; }, TypeError);
  for (const ime of Object.keys(MOST_PLATNO).filter((n) => MOST_PLATNO[n] === 'kuka')) assert.ok(!Object.getOwnPropertyDescriptor(cilj, ime), `${ime} postavlja izlozi (Kuke)`);
  assert.throws(() => ugradi({}, stanje, {}), /ne izvozi/);
  assert.throws(() => ugradi(S, {}, {}), /stanje.js nema/);
});

test('ugradi (biljeznica): let je getter bez settera, ostalo nepisiva vrijednost, kuka se preskače, nedostajući izvoz baca', () => {
  const T = { view: 'ink' };
  const B = {};
  for (const [ime, vrsta] of Object.entries(MOST_BILJEZNICA)) {
    if (vrsta === 'vrijednost') B[ime] = { ime };
  }
  const cilj = {};
  ugradiBiljeznicu(B, T, cilj);
  assert.equal(cilj.view, 'ink');
  T.view = 'text';
  assert.equal(cilj.view, 'text', 'getter čita T.view');
  assert.equal(Object.getOwnPropertyDescriptor(cilj, 'view').set, undefined);
  for (const ime of ['requestedView', 'startBoth', 'editor']) {
    const d = Object.getOwnPropertyDescriptor(cilj, ime);
    assert.deepEqual([d.writable, d.configurable, d.enumerable], [false, true, false], ime);
  }
  assert.throws(() => { 'use strict'; cilj.view = 1; }, TypeError);
  assert.throws(() => { 'use strict'; cilj.editor = 1; }, TypeError);
  assert.ok(!Object.getOwnPropertyDescriptor(cilj, 'exportNote'), 'exportNote postavlja izlozi (Kuke)');
  assert.throws(() => ugradiBiljeznicu({}, T, {}), /ne izvozi/);
  assert.throws(() => ugradiBiljeznicu(B, {}, {}), /stanje.js nema/);
});

// Platno K7: notebook.js je paket (modul) na istom (27.) mjestu u nizu skripti; usmjeravanje po adresi je `pokreni()`.
test('paket js/notebook.js: ulaz biljeznica.mjs, isto mjesto u nizu, izvor ne ide u dist/app, pokretanje nakon mosta', () => {
  assert.equal(BUNDLES['js/notebook.js'], 'js/biljeznica.mjs');
  for (const m of ['js/biljeznica.mjs', 'js/biljeznica']) assert.ok(MODULE_SOURCES.includes(m), m);
  const redom = EAGER.slice(EAGER.indexOf('bilj13'), EAGER.indexOf('bilj13') + 3);
  assert.deepEqual(redom, ['bilj13', 'notebook', 'paket12']);
  assert.ok(!jsSources().includes('src/js/notebook.js'), 'klasična notebook.js ne smije postojati uz paket');
  const ulaz = readFileSync(join(root, 'src/js/biljeznica.mjs'), 'utf8');
  assert.ok(ulaz.indexOf('ugradi(B, T, globalThis)') > 0 && ulaz.indexOf('ugradi(B, T, globalThis)') < ulaz.indexOf('B.pokreni()'), 'most prije pokreni()');
  // Modul na vrhu ne pokreće ništa: startStudio() i usmjeravanje su unutar pokreni(), pa ih ulaz zove tek nakon mosta.
  const { ast } = vrhnjiOpseg(readFileSync(join(root, 'src/js/biljeznica/biljeznica.js'), 'utf8'));
  const pozivi = ast.body.filter((n) => n.type === 'ExpressionStatement' && n.expression.type === 'CallExpression' && n.expression.callee.type === 'Identifier').map((n) => n.expression.callee.name);
  assert.deepEqual(pozivi, [], 'goli pozivi na vrhu biljeznica.js');
  const pokreni = ast.body.find((n) => n.type === 'FunctionDeclaration' && n.id.name === 'pokreni');
  assert.ok(pokreni, 'pokreni() postoji');
  const prvi = pokreni.body.body[0];
  assert.equal(prvi.expression?.callee?.name, 'startStudio', 'pokreni() počinje s startStudio()');
});

test('platno/pristup.js izvozi globalThis.Platno, ne vlastitu kopiju', async () => {
  const stari = globalThis.Platno;
  globalThis.Platno = { naziv: 'fasada' };
  try {
    const m = await import(pathToFileURL(join(root, 'src/js/platno/pristup.js')).href + '?t=' + Date.now());
    assert.equal(m.Platno, globalThis.Platno);
  } finally { if (stari === undefined) delete globalThis.Platno; else globalThis.Platno = stari; }
});

test('moduli podataka nemaju CommonJS izvoz ni "use strict" (ES moduli su strogi)', () => {
  for (const f of jsSources('src/js/podaci')) assert.ok(!/module\.exports|^'use strict'/m.test(readFileSync(join(root, f), 'utf8')), f);
});

test('Draft.safe: zatvoreni rječnik oznaka', () => {
  const D = Draft;
  assert.equal(D.safe('<p>Bok <b>svijete</b></p>'), '<p>Bok <b>svijete</b></p>');
  assert.equal(D.safe(D.figure(3)), D.figure(3));
  for (const bad of ['<script>x</script>', '<img src=x>', '<p onclick="x()">a</p>', '<a href="x">a</a>', '<span data-fig="0" contenteditable="false">&#8203;</span>', '<iframe></iframe>']) throws(() => D.safe(bad), 'markup');
  throws(() => D.safe('a'.repeat(2000001)), 'text');
  throws(() => D.safe(5), 'text');
});

test('Draft.validate: povijest izmjena mora dati točno tijelo', () => {
  const D = Draft;
  const a = '<p>a</p>', b = '<p>ab</p>';
  const edits = [D.delta('', a, 1000), D.delta(a, b, 2000)];
  assert.equal(D.validate(b, edits), undefined);
  throws(() => D.validate('<p>x</p>', edits), 'content');
  throws(() => D.validate(b, [{ at: 1, pos: 5, del: 0, add: 'x', kind: 't' }]), 'edit');
  throws(() => D.validate(b, [{ at: -1, pos: 0, del: 0, add: b, kind: 't' }]), 'edit');
  throws(() => D.validate(b, [{ at: 1, pos: 0, del: 0, add: 5 }]), 'edit');
  throws(() => D.validate(b, 'nije niz'), 'history');
});

const note = (extra = {}) => ({ name: 'Rad', strokes: [], body: '', edits: [], ...extra });

test('Papers.validate: dopuštena i odbijena polja zapisa', () => {
  const P = Papers;
  assert.ok(P.validate(note({ studio: 'arch', ratio: 50, pages: [1, 2], folder11: 'Mapa', course11: 'Kolegij', exampleOrigin11: true, family: 'f' })));
  for (const bad of [{ ratio: 7 }, { studio: 'nepostoji' }, { pages: [0] }, { pages: [1.5] }, { folder11: 'x'.repeat(101) }, { course11: 5 }, { exampleOrigin11: 'da' }, { family: 3 },
    { lineage11: { at: 1, parent: 'p', point: 1, label: 'x'.repeat(81) } }, { links: [{ at: 1, name: 'a', size: -1, sha256: 'x' }] }, { audit: [{ at: 1, kind: 'brisi', s: {} }] }]) {
    throws(() => P.validate(note(bad)));
  }
  throws(() => P.validate(note({ strokes: [{ sheet: 0, p: [] }] })), 'page');
});

test('Papers.pack prenosi samo poznata polja', () => {
  const P = Papers;
  const d = note({ studio: 'tech', ratio: 20, pages: [2], lineage11: { at: 1, parent: 'a', point: 0, label: 'x' }, tajno: 'ne' });
  const out = P.pack(d);
  assert.equal(out.studio, 'tech'); assert.equal(out.ratio, 20); assert.deepEqual(plain(out.pages), [2]);
  assert.ok(!('tajno' in out)); assert.ok(out.lineage11);
  assert.deepEqual(plain(P.ids(note({ body: '<span data-fig="4" contenteditable="false">&#8203;</span>' }))), [1, 4]);
  assert.equal(P.valid(0), false); assert.equal(P.valid(999999), true); assert.equal(P.valid(1000000), false);
});

test('Compact11: pack i unpack vraćaju jednak zapis, nepoznati format se odbija', () => {
  const C = Compact11;
  const d = note({ strokes: [{ at: 1, sheet: 1, tool: 'pen', c: 0, w: 2, p: [[0, 0, 0, 1], [5, 5, 10, 1.2]] }] });
  const packed = C.pack(d);
  assert.deepEqual(plain(C.unpack(packed)), plain(d));
  assert.equal(C.pack(packed), packed, 'dvostruko pakiranje ne smije mijenjati zapis');
  throws(() => C.unpack({ ...d, _local11: { format: 'drugi', images: [] } }));
  assert.equal(C.unpack(d), d);
});

test('Compact11: velik zapis s 4.668 događaja i obnova', () => {
  const C = Compact11;
  const strokes = Array.from({ length: 4668 }, (_, i) => ({ at: i, sheet: 1, tool: 'pen', c: 0, w: 2, p: [[i, i, 0, 1], [i + 1, i + 2, 9, 1]] }));
  const d = note({ strokes });
  assert.deepEqual(plain(C.unpack(C.pack(d))), plain(d));
});

async function openWrapped(blob, pin) {
  const b = new Uint8Array(await blob.arrayBuffer());
  assert.equal(new TextDecoder().decode(b.subarray(0, 8)), 'DUCTURA7');
  const key = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b.subarray(8, 24), iterations: 310000 },
    await webcrypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new Uint8Array(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(24, 36) }, key, b.subarray(36)));
}

test('Devices8.wrap: DUCTURA8 s kodom od 20 znakova, stari DUCTURA7, pogrešan kod i granice', async () => {
  const D = X.devices;
  const pin = D.passcode();
  assert.match(pin, /^[23456789A-HJ-NP-Z]{20}$/);
  const data = new TextEncoder().encode('{"tajna":1}');
  const blob = await D.wrap(data, pin, { iterations: 100000 });
  assert.equal(new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).subarray(0, 8)), 'DUCTURA8');
  assert.deepEqual(new Uint8Array(await D.unwrap(await blob.arrayBuffer(), pin)), data);
  await assert.rejects(D.unwrap(await blob.arrayBuffer(), D.passcode()));
  // stari oblik se i dalje otvara
  const old = await D.wrap(data, '123456789012', { legacy: true });
  assert.deepEqual(await openWrapped(old, '123456789012'), data);
  assert.deepEqual(new Uint8Array(await D.unwrap(await old.arrayBuffer(), '123456789012')), data);
  for (const bad of ['123', '12345678901a', '123456789012']) await assert.rejects(D.wrap(data, bad), /limit/);
  await assert.rejects(D.wrap(new Uint8Array(0), pin), /limit/);
  await assert.rejects(D.wrap({ byteLength: 48000001 }, pin), /limit/);
});

test('Devices8: sukob i usporedba zapisa', () => {
  const D = X.devices;
  assert.equal(D.conflict(true, 'original', { revision8: 'original' }), false);
  assert.equal(D.conflict(true, 'a', { revision8: 'b' }), true);
  assert.equal(D.conflict(true, 'a', null), true);
  assert.equal(D.conflict(false, '', { id: 1 }), true);
  const a = note({ id: 'a' }), b = note({ id: 'b' });
  assert.equal(D.match(a, b), 'same');
  assert.equal(D.match(a, { ...b, trashed: true }), 'different');
  assert.equal(D.match(a, { ...b, name: 'Drugo', body: 'x' }), 'different');
});

const sdp = (cand = 'a=candidate:1 1 udp 1 10.0.0.2 5000 typ host', fp = Array(32).fill('ab').join(':')) =>
  ['v=0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'a=fingerprint:sha-256 ' + fp, cand].join('\r\n');

test('Peer10.signal: prihvaća samo lokalnu ponudu, odbija ostalo', () => {
  const P = X.peer10;
  const ok = JSON.stringify({ app: P.label, type: 'offer', sdp: sdp() });
  assert.equal(P.signal(ok, 'offer').type, 'offer');
  assert.equal(P.pack({ type: 'offer', sdp: sdp() }), ok);
  throws(() => P.signal(ok, 'answer'), 'pair');
  throws(() => P.signal(JSON.stringify({ app: 'x', type: 'offer', sdp: sdp() }), 'offer'), 'pair');
  throws(() => P.signal(JSON.stringify({ app: P.label, type: 'offer', sdp: sdp('a=candidate:1 1 udp 1 8.8.8.8 5000 typ srflx') }), 'offer'), 'pair');
  throws(() => P.signal(JSON.stringify({ app: P.label, type: 'offer', sdp: sdp('a=other') }), 'offer'), 'pair');
  throws(() => P.signal('x'.repeat(64001), 'offer'), 'pair');
  throws(() => P.signal('nije json', 'offer'));
});

test('Peer10.code: isti broj na oba uređaja, bez obzira na redoslijed', async () => {
  const P = X.peer10;
  const a = { sdp: sdp(undefined, Array(32).fill('11').join(':')) }, b = { sdp: sdp(undefined, Array(32).fill('22').join(':')) };
  const c1 = await P.code(a, b), c2 = await P.code(b, a);
  assert.equal(c1, c2);
  assert.match(c1, /^\d{4} \d{4}$/);
  await assert.rejects(P.code(a, { sdp: 'a=fingerprint:sha-256 xx' }), /fingerprint/);
});

test('Peer10.receive: granice veličine, dijelova i otiska', async () => {
  const P = X.peer10;
  const hex = 'a'.repeat(64);
  for (const [size, h] of [[0, hex], [-1, hex], [1.5, hex], [P.limit + 1, hex], [10, 'xyz']]) throws(() => P.receive(size, h), 'size');
  const r = P.receive(5, hex);
  throws(() => r.add(new ArrayBuffer(5)), 'chunk');
  r.accept();
  throws(() => r.accept(), 'duplicate');
  throws(() => r.add(new ArrayBuffer(4)), 'chunk');
  throws(() => r.add(new Uint8Array(5)), 'chunk');
  assert.equal(r.add(run(ctx, 'new ArrayBuffer(5)')), 5);
  await assert.rejects(r.finish());
});

test('Mesh.read: OBJ granice i odbijanja', () => {
  const M = X.mesh;
  const m = M.read('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n');
  assert.equal(m.vertices.length, 3); assert.deepEqual(plain(m.faces), [[0, 1, 2]]);
  assert.deepEqual(plain(M.read('v 0 0 0\nv 1 0 0\nv 0 1 0\nf -3 -2 -1\n').faces), [[0, 1, 2]]);
  throws(() => M.read('v 0 0\nf 1 2 3'), 'vertex');
  throws(() => M.read('v a b c'), 'vertex');
  throws(() => M.read('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 9'), 'face');
  throws(() => M.read(Array(40002).fill('v 0 0 0').join('\n')), 'size');
  assert.match(M.obj(m), /^# Ductura Studio\nv 0 0 0\n/);
  assert.equal(M.read(M.obj(m)).faces.length, 1);
});

test('Recovery11: najviše 8 kopija po radu i 128 MB, odbijanje prevelike', () => {
  const R = X.recovery11;
  const rows = Array.from({ length: 10 }, (_, i) => ({ key: 'k' + i, project: 'p', at: i, size: 1000 }));
  const removed = R.eviction(rows, { project: 'p', size: 1000 });
  assert.equal(removed.length, 3, 'uz novu kopiju ostaje 8: uklanjaju se tri najstarije');
  assert.deepEqual(plain(removed).sort(), ['k0', 'k1', 'k2']);
  throws(() => R.eviction([], { project: 'p', size: 128e6 + 1 }), 'limit');
  const big = [{ key: 'a', project: 'x', at: 1, size: 60e6 }, { key: 'b', project: 'y', at: 2, size: 60e6 }];
  assert.ok(R.eviction(big, { project: 'z', size: 60e6 }).includes('a'));
});

test('Recovery11: iznimka u povratnom pozivu baze odbija obećanje i kad preglednik ne javi abort ni complete (WebKit)', async () => {
  let aborted = 0;
  const request = (result) => { const r = new EventTarget(); if (result) Object.defineProperty(r, 'result', { get: result }); return r; };
  const later = (r) => { setTimeout(() => (r.onsuccess ? r.onsuccess() : r.dispatchEvent(new Event('success')))); return r; };
  const store = { getAll: () => later(request(() => { throw Error('proba'); })), index: () => ({ getAllKeys: () => later(request(() => { throw Error('indeks'); })) }), put() {}, delete() {} };
  const db = { close() {}, transaction: () => ({ objectStore: () => store, abort() { aborted++; } }) };
  const g = vm.createContext({ console, setTimeout, clearTimeout, session: 'proba', module: { exports: {} }, IDBKeyRange: { bound() {} },
    indexedDB: { open: () => { const r = { result: db }; setTimeout(() => r.onsuccess()); return r; }, databases: async () => [{ name: 'proba.recovery.v11' }] } });
  vm.runInContext(readFileSync(join(root, 'src/js/recovery11.js'), 'utf8') + '\nglobalThis.R=Recovery11;', g);
  const settled = (p) => Promise.race([p, new Promise((ok) => setTimeout(() => ok('visi'), 500))]);
  await assert.rejects(settled(g.R.catalog()), /proba/);
  assert.equal(aborted, 1);
  assert.equal(await settled(g.R.purge('x')), false, 'brisanje kroz indeks');
  assert.equal(aborted, 2);
});

test('Recovery11.delay: prva kopija odmah, serije izmjena se spajaju', () => {
  const R = X.recovery11;
  assert.equal(R.delay(0, 0, 0, 5000), 0);
  assert.equal(R.delay(1000, 0, 1, 1000), 1100);
  assert.equal(R.delay(0, 10000, 40, 10000), 15000);
  assert.equal(R.delay(0, 80000, 5, 80000), 10000);
});

test('Pro10.valid odbija neispravna stanja za studije dostupne u Nodeu', () => {
  const P = X.pro10.Pro10;
  const keys = P.keys();
  for (const k of ['tech', 'arch', 'circuit', 'music']) assert.ok(keys.includes(k), k);
  for (const k of keys) {
    assert.equal(P.valid(k, P.get(k).initial()), true, k + ' početno stanje');
    for (const bad of [null, undefined, 5, 'x', [], { nesto: 1 }, NaN]) assert.equal(P.valid(k, bad), false, `${k}: ${JSON.stringify(bad)}`);
  }
  assert.equal(P.valid('nepostoji', {}), false);
});

test('Sync11.state: 15.001 promjena završi u jednom upisu i stanju live', async () => {
  const S = X.sync11;
  ctx.digest = async (t) => [...new Uint8Array(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const data = { v: 0 };
  let content = new Blob([JSON.stringify({ sha256: await ctx.digest(JSON.stringify(data)) })]);
  let writes = 0, last = 1000;
  const handle = {
    name: 'dijeljeno.json',
    async getFile() { return new File([content], 'dijeljeno.json', { lastModified: last }); },
    async createWritable() {
      let pending;
      return { async write(b) { pending = b; }, async close() { content = pending; writes++; last++; }, async abort() {} };
    },
  };
  let version = 0;
  const snapshot = async () => new Blob([JSON.stringify({ sha256: await ctx.digest(JSON.stringify(data)), n: version })]);
  const st = S.state({ handle, decode: async () => data, snapshot, update: () => {} });
  await st.open();
  assert.equal(st.info().stage, 'ready');
  await st.start();
  assert.equal(st.info().stage, 'live');
  assert.equal(writes, 0, 'nema izmjena, nema upisa');
  for (let i = 0; i < 15001; i++) { version++; st.change(); }
  assert.equal(st.info().stage, 'queued');
  assert.equal(st.info().dirty, true);
  await st.tick();
  assert.equal(writes, 1, 'sve promjene idu u jedan upis');
  assert.equal(st.info().stage, 'live');
  assert.equal(st.info().dirty, false);
  // Datoteka promijenjena izvana: nema prepisivanja, nastaje sukob.
  content = new Blob(['{"tuđe":1}']); last++;
  st.change();
  await st.tick(true);
  assert.equal(writes, 1);
  assert.ok(['conflict', 'error'].includes(st.info().stage));
  assert.equal(S.limit, 48000000);
  await assert.rejects(S.publish(handle, 'neocekivano', new Blob(['x']), () => true), /changed/);
  await assert.rejects(S.publish(handle, 'x', new Blob([]), () => true), /size/);
  await assert.rejects(S.publish(handle, await S.signature(await handle.getFile()), new Blob(['y']), () => false), /stopped/);
  st.stop();
  assert.equal(st.info().stage, 'stopped');
});

test('Sync11.checked odbija krive datoteke', async () => {
  const S = X.sync11;
  await assert.rejects(S.checked({ size: 48000001 }), /size/);
  await assert.rejects(S.checked({ size: 5, text: async () => JSON.stringify({ format: 'drugi' }) }), /format/);
  await assert.rejects(S.signature({ size: 48000001 }), /size/);
  assert.equal(await S.signature({ size: 0 }), 'empty');
  const h = await S.hash(new Blob(['abc']));
  assert.equal(h, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('Versions i Ink: osnovni ugovori', () => {
  assert.ok(typeof X.versions.at === 'function' && typeof X.versions.fold === 'function');
  const I = X.ink;
  assert.equal(I.clamp(5, 0, 3), 3); assert.equal(I.clamp(-5, 0, 3), 0);
  throws(() => I.validate({ name: 'x', strokes: [{ at: -1, tool: 'pen', p: [[0, 0, 0, 1]] }] }));
  run(ctx, '0');
});
