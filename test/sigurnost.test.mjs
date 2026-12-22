// Sigurnost: šifrirana kopija (.dkopija, DUCTURA8 i stari DUCTURA7), prepoznavanje vrste datoteke.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jsSources, readSrc } from './pomocno/izvori.mjs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function load(file) {
  const module = { exports: {} };
  new Function('module', readFileSync(join(root, 'src/js', file), 'utf8'))(module);
  return module.exports;
}
const D = load('devices.js');
const P = load('paket12.js');
const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());
const plain = new TextEncoder().encode('{"format":"ductura-note-3","tajna":"pas"}');
const dec = (b) => new TextDecoder().decode(b);

test('P-005: kod ima 20 znakova iz abecede bez sličnih znakova', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const c = D.passcode();
    assert.match(c, /^[2-9A-HJKLMNP-Z]{20}$/);
    assert.equal(D.validCode(c), true);
    seen.add(c);
  }
  assert.equal(seen.size, 200);
  assert.match(D.group('ABCDEFGHJKLMNPQRSTUV'), /^\w{5}-\w{5}-\w{5}-\w{5}$/);
  assert.equal(D.normalize(' abcde-fghjk lmnpq-rstuv '), 'ABCDEFGHJKLMNPQRSTUV');
});

test('P-005: novi oblik se otvara, pogrešan kod i izmjena zaglavlja se odbijaju', async () => {
  const code = D.passcode();
  const file = await bytes(await D.wrap(plain, code));
  assert.equal(dec(file.subarray(0, 8)), 'DUCTURA8');
  assert.equal(dec(new Uint8Array(await D.unwrap(file, code))), dec(plain));
  await assert.rejects(D.unwrap(file, D.passcode()));
  // svaki bajt zaglavlja je vezan uz šifrat (AAD), osim magije koja određuje oblik
  for (const i of [8, 9, 10, 13, 14, 20, 30, 41]) {
    const bad = file.slice();
    bad[i] ^= 1;
    await assert.rejects(D.unwrap(bad, code), `bajt ${i}`);
  }
  const cut = file.slice(0, file.length - 1);
  await assert.rejects(D.unwrap(cut, code));
});

test('P-005: nova kopija ne prima stari kod od 12 znamenki', async () => {
  await assert.rejects(D.wrap(plain, '123456789012'));
});

test('P-001: stara kopija DUCTURA7 sa 12 znamenki i dalje se otvara', async () => {
  const file = await bytes(await D.wrap(plain, '123456789012', { legacy: true }));
  assert.equal(dec(file.subarray(0, 8)), 'DUCTURA7');
  assert.equal(file.length, 36 + plain.length + 16);
  assert.equal(dec(new Uint8Array(await D.unwrap(file, '123456789012'))), dec(plain));
  await assert.rejects(D.unwrap(file, '123456789013'));
});

test('P-001: vrsta datoteke po magičnim bajtovima, ne po ekstenziji', async () => {
  const code = D.passcode();
  assert.equal(D.kind(await bytes(await D.wrap(plain, code))), 'kopija');
  assert.equal(D.kind(await bytes(await D.wrap(plain, '123456789012', { legacy: true }))), 'kopija');
  assert.equal(D.kind(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0])), 'paket');
  assert.equal(D.kind(new TextEncoder().encode('{"format":"ductura-note-3"}')), 'drugo');
  assert.equal(D.kind(new Uint8Array(3)), 'drugo');
  assert.equal(D.EXT, '.dkopija');
});

test('P-001: izvorni kod ne sprema šifriranu kopiju kao .ductura', () => {
  const read = (f) => readFileSync(join(root, 'src/js', f), 'utf8');
  assert.match(read('devices.js'), /\.dkopija'/);
  assert.doesNotMatch(read('devices.js'), /'\.ductura'/);
  assert.doesNotMatch(read('sync11.js'), /Biljeska\.ductura/);
  assert.match(read('izvoz12.js'), /'\.ductura'/); // paket za Ducturu ostaje .ductura
  assert.ok(P.FORMAT);
});

// P-003: icon() ne smije prihvatiti id koji izlazi iz atributa.
import vm from 'node:vm';
test('P-003: icon() baca pogrešku za id s posebnim znakovima', async () => {
  const { icon } = await import('../src/js/podaci/jezgra.js');
  assert.match(icon('book'), /<use href="#i-book"\/>/);
  for (const bad of ['"><img src=x onerror=alert(1)>', 'a b', 'a-b', '', undefined, 5, 'x"y']) assert.throws(() => icon(bad), /icon/);
});

test('P-003: svaki literalni id ikone u kodu postoji u popisu dopuštenih, a popis je jednak sprite-u', async () => {
  const { icon, ICON_IDS } = await import('../src/js/podaci/jezgra.js');
  const sprite = new Set([...readFileSync(join(root, 'src/index.html'), 'utf8').matchAll(/<symbol id="i-([A-Za-z0-9]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...ICON_IDS].sort(), [...sprite].sort(), 'ICON_IDS mora biti jednak simbolima u index.html');
  let seen = 0;
  for (const f of jsSources()) {
    const t = readFileSync(join(root, f), 'utf8');
    for (const m of t.matchAll(/\bicon(?:El)?\('([^']*)'\)/g)) { seen++; assert.ok(ICON_IDS.has(m[1]), `${f}: ${m[1]}`); }
  }
  assert.ok(seen > 20, 'skeniranje mora naći pozive icon()');
  assert.throws(() => icon('"><img>'), /icon/);
  assert.throws(() => icon('nepostojeca'), /icon/);
  assert.throws(() => icon('constructor'), /icon/);
});

// P-004: omotnica izvezenog HTML-a.
test('P-004: portfelj i grafički rad koriste omotnicu s CSP-om, referrerom i lang', () => {
  const hub = readFileSync(join(root, 'src/js/hub.js'), 'utf8');
  const fn = hub.match(/function exportHtml12[\s\S]*?\n}\n/)[0];
  const esc = hub.split('\n').find((l) => l.startsWith('function esc7('));
  const { exportHtml12 } = vm.runInNewContext(`${esc}\n${fn}\n({exportHtml12})`);
  const h = exportHtml12('Naslov <b>', 'body{margin:0}', '<p>x</p>');
  assert.match(h, /<html lang="hr"><head><meta charset="utf-8">/);
  assert.match(h, /Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'/);
  assert.match(h, /<meta name="referrer" content="no-referrer">/);
  assert.match(h, /<title>Naslov &lt;b&gt;<\/title>/);
  assert.doesNotMatch(h, /<script/);
  assert.match(hub, /exportHtml12\('Portfelj/);
  assert.match(readFileSync(join(root, 'src/js/visualarts10.js'), 'utf8'), /exportHtml12\('Grafički rad'/);
});

// P-084, P-085: privatnost i licence.
import { buildStandalone, sourceText } from '../scripts/build.mjs';
import { existsSync } from 'node:fs';
const P12 = load('sigurnost12.js');
const rd = (p) => readFileSync(join(root, p), 'utf8');

test('P-084: docs/PRIVATNOST.md sadrži svaku pohranu i svaki izvoz iz aplikacije', () => {
  const doc = rd('docs/PRIVATNOST.md');
  for (const [name, text] of [...P12.stores, ...P12.exports]) {
    assert.ok(doc.includes(`| ${name} | ${text} |`), `nedostaje u PRIVATNOST.md: ${name}`);
  }
  assert.doesNotMatch(doc, /[—–]/);
});

test('P-084: popis pohrana pokriva sve baze i ključeve koje kod koristi', () => {
  const names = P12.stores.map((s) => s[0]).join(' ');
  assert.match(names, /ductura\.skice\.v1/);
  assert.match(names, /recovery\.v11/);
  assert.match(names, /localStorage/);
  assert.match(names, /service worker/i);
  const code = jsSources().map((f) => rd(f)).join('\n');
  for (const m of code.matchAll(/(?:local|session)Storage\.setItem\(\s*'([a-z0-9]+)\./g)) assert.ok(['req7', 'studio13'].includes(m[1]), 'nepopisan ključ: ' + m[1]);
  // Dvije iznimke. Dodatak za izvršavanje koda (docs/IZVRSAVANJE.md): samo iz klika na Preuzmi, samo vlastita adresa, uz otisak.
  // P-063: čitanje vlastite datoteke fonta iz predmemorije aplikacije za base64 u izvezenom SVG-u.
  // Adresa je uvijek vlastita (URL iz pravila @font-face na vlastitim stilovima), a CSP connect-src 'self' zabranjuje tuđe.
  const own = [...jsSources()].filter((f) => /\bfetch\(/.test(rd(f)));
  assert.deepEqual(own.map((f) => f.split(/[\\/]/).pop()).sort(), ['py-dodaci.js', 'visualarts10.js']);
  own.sort((a, b) => (a.includes('visualarts10') ? -1 : 1));
  assert.equal((rd(own[1]).match(/\bfetch\(/g) || []).length, 1);
  assert.match(rd(own[1]), /fetch\(new URL\(adresa\(k,f\),location\.origin\),/);
  assert.match(rd(own[1]), /new URL\('dodaci\/'.*document\.baseURI\)/);
  assert.equal((rd(own[0]).match(/\bfetch\(/g) || []).length, 1);
  assert.match(rd(own[0]), /fetch\(new URL\(u,found\.base\)\)/);
  const rest = jsSources().filter((f) => !own.includes(f)).map((f) => rd(f)).join('\n');
  assert.ok(!/\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(rest), 'kod bi trebao biti bez mrežnih poziva');
  assert.ok(!/XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(code), 'kod bi trebao biti bez mrežnih poziva');
});

test('P-085: verzija, fontovi i licence u sučelju, THIRD-PARTY-NOTICES i buildu', () => {
  assert.match(rd('src/js/izvoz12.js'), new RegExp(`STUDIO='${P12.VERSION.replace(/\./g, '\\.')}'`), 'verzija mora biti ista kao u paketu');
  assert.deepEqual(P12.fonts.map((f) => f[0]), ['DM Sans', 'Literata']);
  assert.match(P12.ownLicence, /odluka vlasnika/);
  const notices = rd('THIRD-PARTY-NOTICES.md');
  for (const [name] of P12.fonts) assert.ok(notices.includes(name));
  assert.ok(notices.includes(rd('src/fonts/OFL.txt').trim()) && notices.includes(rd('src/fonts/OFL-Literata.txt').trim()));
  // P-081: pdf.js i njegovi dijelovi: popis u sučelju, puni tekst u THIRD-PARTY-NOTICES i na početku ugrađene datoteke.
  for (const [name] of P12.libraries) assert.ok(notices.includes(name), name);
  const pdfjs = sourceText('js/pdfjs.js');
  for (const p of ['LICENSE', 'wasm/LICENSE_OPENJPEG', 'wasm/LICENSE_PDFJS_OPENJPEG', 'wasm/LICENSE_JBIG2', 'wasm/LICENSE_PDFJS_JBIG2', 'standard_fonts/LICENSE_FOXIT']) {
    const text = rd('node_modules/pdfjs-dist/' + p).trim();
    assert.ok(notices.includes(text), 'THIRD-PARTY-NOTICES: ' + p);
    assert.ok(pdfjs.includes(text.replace(/\/\*|\*\//g, '').trim()), 'js/pdfjs.js: ' + p);
  }
  const { version } = JSON.parse(rd('node_modules/pdfjs-dist/package.json'));
  assert.ok(notices.includes(version) && pdfjs.startsWith('/*! pdf.js ' + version));
  assert.equal(JSON.parse(rd('package.json')).devDependencies['pdfjs-dist'], version, 'inačica mora biti točna, bez raspona');
  const out = buildStandalone(rd('src/index.html'), readSrc);
  assert.ok(out.includes('The DM Sans Project Authors') && out.includes('The Literata Project Authors'));
  assert.ok(existsSync(join(root, 'docs/SKOLE.md')) && existsSync(join(root, 'docs/ZAKLJUCAVANJE.md')));
});

test('P-074: brisanje briše baze, localStorage i predmemoriju (lažna okolina)', async () => {
  const deleted = [], cachesDeleted = [];
  let cleared = false, unregistered = 0;
  const g = {
    session: 'ductura.skice.v1', db: null,
    indexedDB: { databases: async () => [{ name: 'ductura.skice.v1' }, { name: 'ductura.skice.v1.recovery.v11' }, { name: 'neka.druga' }],
      deleteDatabase(n) { deleted.push(n); const r = {}; setTimeout(() => r.onsuccess?.(), 0); return r; } },
    localStorage: { length: 3, clear() { cleared = true; } }, sessionStorage: { clear() {} },
    caches: { keys: async () => ['ductura-studio-abc', 'ostalo'], delete: async (k) => { cachesDeleted.push(k); return true; } },
    navigator: { serviceWorker: { getRegistrations: async () => [{ unregister: async () => { unregistered++; } }] } },
    setTimeout, self: null,
  };
  g.self = g;
  const src = rd('src/js/sigurnost12.js').split('\nfunction privatnost12')[0];
  const P = vm.runInNewContext(`${src}\nPrivatnost12`, g);
  const r = await P.wipe();
  assert.ok(deleted.includes('ductura.skice.v1') && deleted.includes('ductura.skice.v1.recovery.v11'));
  assert.equal(cleared, true);
  assert.deepEqual(cachesDeleted.sort(), ['ductura-studio-abc', 'ostalo']);
  assert.equal(unregistered, 1);
  assert.equal(r.caches, 2);
});

test('P-003: iconEl gradi istu ikonu kao icon, bez HTML niza, i odbija nepoznat id', async () => {
  const { icon, iconEl } = await import('../src/js/podaci/jezgra.js');
  const node = (ns, name) => ({ ns, name, attrs: {}, kids: [], setAttribute(k, v) { this.attrs[k] = v; }, append(...n) { this.kids.push(...n); } });
  const text = (n) => `<${n.name}${Object.entries(n.attrs).map(([k, v]) => ` ${k}="${v}"`).join('')}` + (n.kids.length ? `>${n.kids.map(text).join('')}</${n.name}>` : '/>');
  const before = globalThis.document;
  globalThis.document = { createElementNS: node };
  try {
    const svg = iconEl('check');
    assert.equal(svg.ns, 'http://www.w3.org/2000/svg');
    assert.equal(text(svg), icon('check'));
    for (const id of ['"><img>', 'nema', '', null, undefined, 3]) assert.throws(() => iconEl(id), /icon/);
  } finally { if (before === undefined) delete globalThis.document; else globalThis.document = before; }
});

test('licence dodataka: svaki kotač, Pyodide i ugrađene biblioteke imaju puni tekst', () => {
  const t = rd('THIRD-PARTY-NOTICES.md'), dio = t.slice(t.indexOf('## Licence dodataka za Python'));
  const odjeljak = (n) => { const i = dio.indexOf('\n## ' + n); assert.ok(i >= 0, n); return dio.slice(i + 1, i + 120000); };
  const kotaci = [...rd('src/js/py-dodaci.js').matchAll(/ime:'([^']+?)-(\d[^-]*)-[^']*\.whl'/g)];
  assert.ok(kotaci.length >= 13);
  for (const [, ime, inacica] of kotaci) assert.match(odjeljak(ime.replace('python_dateutil', 'python-dateutil') + ' ' + inacica.replace(/\.post\d+$/, '')), /^## [^\n]+\n\n(`{3,}\n|Tekst je isti)/, ime);
  assert.match(odjeljak('Pyodide 314.0.8'), /Mozilla Public License Version 2\.0[\s\S]*Exhibit A/);
  assert.match(odjeljak('CPython 3.14.2'), /PYTHON SOFTWARE FOUNDATION LICENSE VERSION 2/);
  for (const n of ['musl', 'libffi', 'zlib', 'bzip2', 'XZ Utils', 'Zstandard', 'LLVM libc++', 'FreeType', 'Qhull', 'pybind11', 'Raqm', 'LibTIFF', 'libwebp', 'Independent JPEG Group', 'Anti-Grain']) odjeljak(n);
});
