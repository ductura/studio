// Paket .ductura: format, otisci, granice i podudaranje sa shemama u schema/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// paket12.js je obična skripta (globalni objekt u pregledniku); package.json ima
// "type": "module", pa je učitavamo kao funkciju s objektom module.
function load() {
  const module = { exports: {} };
  new Function('module', readFileSync(join(root, 'src/js/paket12.js'), 'utf8'))(module);
  return module.exports;
}
const P = load();
const schema = (name) => JSON.parse(readFileSync(join(root, 'schema', name), 'utf8'));
const enc = new TextEncoder();
const dec = new TextDecoder();
const AT = '2026-12-19T20:00:00.000Z';

// Mali provjerivač podskupa JSON Scheme 2020-12 koji sheme u schema/ koriste.
function check(s, v, where = '$', rootSchema = s, out = []) {
  if (s.$ref) return check(s.$ref.slice(2).split('/').reduce((o, k) => o[k], rootSchema), v, where, rootSchema, out);
  const kind = v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
  if (s.type) {
    const types = [].concat(s.type);
    if (!types.some((t) => t === kind || (t === 'number' && kind === 'integer'))) { out.push(where + ' type'); return out; }
  }
  if ('const' in s && v !== s.const) out.push(where + ' const');
  if (s.enum && !s.enum.includes(v)) out.push(where + ' enum');
  if (typeof v === 'string') {
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) out.push(where + ' pattern');
    if (s.minLength !== undefined && v.length < s.minLength) out.push(where + ' minLength');
    if (s.maxLength !== undefined && v.length > s.maxLength) out.push(where + ' maxLength');
  }
  if (typeof v === 'number' && s.minimum !== undefined && v < s.minimum) out.push(where + ' minimum');
  if (kind === 'array') {
    if (s.minItems !== undefined && v.length < s.minItems) out.push(where + ' minItems');
    if (s.maxItems !== undefined && v.length > s.maxItems) out.push(where + ' maxItems');
    if (s.items) v.forEach((x, i) => check(s.items, x, where + '[' + i + ']', rootSchema, out));
  }
  if (kind === 'object') {
    for (const k of s.required || []) if (!(k in v)) out.push(where + ' required ' + k);
    for (const [k, x] of Object.entries(v)) {
      if (s.properties?.[k]) check(s.properties[k], x, where + '.' + k, rootSchema, out);
      else if (s.additionalProperties === false) out.push(where + ' additional ' + k);
    }
  }
  return out;
}

const event = (n, extra = {}) => ({
  v: 12, id: 'evt_' + n, project: 'prj_test', variant: 'var_a', source: { kind: 'studio', app: 'Ductura Studio 12' },
  type: 'edit', at: '2026-12-19T19:00:0' + n + '.000Z', timing: 'recorded', granularity: 'action',
  hash: 'a'.repeat(64), parent: n ? 'evt_' + (n - 1) : null, group: 'tekst', payload: null, privacy: 'private', ...extra
});
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1, 2, 3, 4]);
const sample = (history = false) => ({
  studioVersion: '12.0.0-test', exportedAt: AT,
  blocks: [
    { kind: 'text', title: 'Veza etaža', data: { format: 'ductura-tekst-1', paragraphs: [{ style: 'h2', text: 'Veza etaža' }, { style: 'p', text: 'Stubište uz bočni zid čuva pogled s ulaza.' }] }, fromVariant: 'var_a', history: history ? [event(0), event(1)] : undefined },
    { kind: 'sketch', title: 'Skica 2 · tlocrt', data: { width: 4, height: 3 }, assets: [{ name: 'skica.png', type: 'image/png', bytes: png }, { name: 'skica.svg', type: 'image/svg+xml', bytes: enc.encode('<svg xmlns="http://www.w3.org/2000/svg"/>') }] },
    { kind: 'code', title: 'Kôd · main.py', data: { files: ['main.py'] }, assets: [{ name: 'kod.ipynb', type: 'application/x-ipynb+json', bytes: enc.encode('{"nbformat":4,"nbformat_minor":4,"metadata":{},"cells":[]}') }] }
  ]
});
// Raspakira, izmijeni i ponovno zapakira (CRC ispravan, pa provjeru radi otisak).
function repack(bytes, change) {
  const files = [...P.unzip(bytes).entries()].map(([name, data]) => ({ name, bytes: data }));
  return P.zip(change(files) || files, AT);
}
const codes = (r) => r.errors.map((e) => e.code);

test('kružni put: izvoz pa čitanje daje iste bajtove blokova', async () => {
  const input = sample();
  const bytes = await P.createPackage(input);
  const r = await P.readPackage(bytes);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.blocks.length, 3);
  for (const [i, b] of r.blocks.entries()) {
    assert.equal(b.kind, input.blocks[i].kind);
    assert.equal(b.title, input.blocks[i].title);
    assert.deepEqual(b.data, input.blocks[i].data);
    for (const [j, a] of (input.blocks[i].assets || []).entries()) assert.deepEqual(b.assets[j].bytes, a.bytes);
    assert.equal(b.history, null);
  }
  assert.deepEqual(r.history, {});
  assert.equal(r.manifest.blocks[0].fromVariant, 'var_a');
});

test('isti ulaz daje iste bajtove paketa', async () => {
  assert.deepEqual(await P.createPackage(sample()), await P.createPackage(sample()));
});

test('blockId je stabilan za isti sadržaj i ne ovisi o naslovu ni vremenu izvoza', async () => {
  const a = await P.readPackage(await P.createPackage(sample()));
  const other = sample();
  other.exportedAt = '2027-01-05T10:00:00.000Z';
  other.blocks[0].title = 'Drugi naslov';
  other.blocks.reverse();
  const b = await P.readPackage(await P.createPackage(other));
  assert.deepEqual(a.blocks.map((x) => x.id).sort(), b.blocks.map((x) => x.id).sort());
  const changed = sample();
  changed.blocks[0].data.paragraphs[1].text += '!';
  const c = await P.readPackage(await P.createPackage(changed));
  assert.notEqual(c.blocks[0].id, a.blocks[0].id);
});

test('povijest se uključuje samo kad je predana', async () => {
  const without = P.unzip(await P.createPackage(sample()));
  assert.ok(![...without.keys()].some((n) => n.startsWith('history/')));
  const r = await P.readPackage(await P.createPackage(sample(true)));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.blocks[0].history.length, 2);
  assert.equal(r.blocks[1].history, null);
  assert.equal(r.manifest.blocks[1].history, null);
  assert.deepEqual(Object.keys(r.history), [r.blocks[0].id]);
});

test('povijest se može predati i nizom poravnatim s blokovima', async () => {
  const input = sample();
  input.history = [null, [event(0)], null];
  const r = await P.readPackage(await P.createPackage(input));
  assert.equal(r.ok, true);
  assert.equal(r.blocks[0].history, null);
  assert.equal(r.blocks[1].history.length, 1);
});

test('izmijenjen blok se otkriva', async () => {
  const bytes = await P.createPackage(sample());
  const bad = repack(bytes, (files) => {
    const f = files.find((x) => x.name.startsWith('blocks/') && x.name.endsWith('.json'));
    f.bytes = enc.encode(dec.decode(f.bytes).replace('Stubište', 'Dizalo  '));
  });
  const r = await P.readPackage(bad);
  assert.equal(r.ok, false);
  assert.ok(codes(r).includes('otisak-bloka'));
});

test('izmijenjen prilog bloka se otkriva', async () => {
  const bad = repack(await P.createPackage(sample()), (files) => { files.find((x) => x.name.endsWith('skica.png')).bytes = new Uint8Array([9, 9, 9]); });
  const r = await P.readPackage(bad);
  assert.ok(codes(r).includes('otisak-bloka'));
});

test('izmijenjena povijest se otkriva', async () => {
  const bad = repack(await P.createPackage(sample(true)), (files) => {
    const f = files.find((x) => x.name.startsWith('history/'));
    f.bytes = enc.encode(dec.decode(f.bytes).replace('19:00:01', '18:00:01'));
  });
  assert.ok(codes(await P.readPackage(bad)).includes('otisak-povijesti'));
});

test('izmijenjen manifest se otkriva (packageHash)', async () => {
  const bad = repack(await P.createPackage(sample()), (files) => {
    const f = files.find((x) => x.name === 'manifest.json');
    const m = JSON.parse(dec.decode(f.bytes));
    m.blocks[0].title = 'Tuđi naslov';
    f.bytes = enc.encode(JSON.stringify(m));
  });
  const r = await P.readPackage(bad);
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r), ['otisak-paketa']);
});

test('promjena oblikovanja manifesta ne mijenja packageHash (kanonski oblik)', async () => {
  const same = repack(await P.createPackage(sample()), (files) => {
    const f = files.find((x) => x.name === 'manifest.json');
    f.bytes = enc.encode(JSON.stringify(JSON.parse(dec.decode(f.bytes))));
  });
  assert.equal((await P.readPackage(same)).ok, true);
});

test('blok podmetnut s novim otiskom ne prolazi provjeru id-a', async () => {
  const bad = repack(await P.createPackage(sample()), (files) => {
    const m = JSON.parse(dec.decode(files[0].bytes));
    const f = files.find((x) => x.name === m.blocks[0].file);
    f.bytes = enc.encode(dec.decode(f.bytes).replace('Stubište', 'Dizalo'));
    return null;
  });
  const files = [...P.unzip(bad).entries()].map(([name, bytes]) => ({ name, bytes }));
  const m = JSON.parse(dec.decode(files[0].bytes));
  const body = files.find((x) => x.name === m.blocks[0].file).bytes;
  m.blocks[0].hash = await P.sha256(body);
  m.blocks[0].size = body.length;
  m.packageHash = await P.manifestHash(m);
  files[0].bytes = enc.encode(JSON.stringify(m));
  const r = await P.readPackage(P.zip(files, AT));
  assert.deepEqual(codes(r), ['id-bloka']);
});

test('nedostajuća datoteka se otkriva', async () => {
  const bad = repack(await P.createPackage(sample()), (files) => files.filter((x) => !x.name.endsWith('skica.svg')));
  const r = await P.readPackage(bad);
  assert.ok(r.errors.some((e) => e.code === 'nedostaje' && e.file.endsWith('skica.svg')));
  const noManifest = repack(await P.createPackage(sample()), (files) => files.filter((x) => x.name !== 'manifest.json'));
  assert.deepEqual(codes(await P.readPackage(noManifest)), ['manifest']);
});

test('datoteka koja nije u manifestu odbija paket', async () => {
  const bad = repack(await P.createPackage(sample()), (files) => [...files, { name: 'blocks/skriveno.txt', bytes: enc.encode('x') }]);
  assert.ok(codes(await P.readPackage(bad)).includes('visak'));
});

test('zlonamjerne putanje se odbijaju', async () => {
  const good = await P.createPackage(sample());
  for (const name of ['../izvan.txt', 'blocks/../../etc/passwd', '/etc/passwd', 'blocks\\..\\x', 'C:/Windows/x', 'blocks//x', 'blocks/./x', 'drugo/x.json', 'blocks/a\u0000b']) {
    const bad = repack(good, (files) => [...files, { name, bytes: enc.encode('x') }]);
    const r = await P.readPackage(bad);
    assert.equal(r.ok, false, name);
    assert.deepEqual(codes(r), ['putanja'], name);
  }
  for (const ok of ['manifest.json', 'blocks/blk_x.json', 'history/blk_x.json']) assert.equal(P.safePath(ok), true, ok);
});

test('prevelik paket se odbija', async () => {
  const big = new Uint8Array(P.MAX_BYTES + 1);
  assert.deepEqual(codes(await P.readPackage(big)), ['velicina']);
  const bytes = await P.createPackage(sample());
  assert.deepEqual(codes(await P.readPackage(bytes, { limit: 200 })), ['velicina']);
  const huge = { ...sample(), blocks: [{ kind: 'image', title: 'Velika slika', data: {}, assets: [{ name: 'a.png', type: 'image/png', bytes: new Uint8Array(P.MAX_BYTES) }] }] };
  await assert.rejects(P.createPackage(huge), (e) => e.code === 'velicina');
});

test('kriva verzija ili format se odbijaju', async () => {
  const withManifest = async (m) => P.readPackage(P.zip([{ name: 'manifest.json', bytes: enc.encode(JSON.stringify(m)) }], AT));
  const files = P.unzip(await P.createPackage(sample()));
  const m = JSON.parse(dec.decode(files.get('manifest.json')));
  assert.deepEqual(codes(await withManifest({ ...m, v: 2 })), ['verzija']);
  assert.deepEqual(codes(await withManifest({ ...m, format: 'nesto-drugo' })), ['format']);
  assert.deepEqual(codes(await withManifest({ ...m, blocks: [] })), ['manifest']);
});

test('oštećena arhiva i sažete datoteke se odbijaju', async () => {
  const bytes = await P.createPackage(sample());
  const flipped = bytes.slice();
  flipped[100] ^= 0xff; // unutar manifest.json
  assert.deepEqual(codes(await P.readPackage(flipped)), ['zip']);
  assert.deepEqual(codes(await P.readPackage(enc.encode('nije zip'))), ['zip']);
  const deflated = bytes.slice();
  const view = new DataView(deflated.buffer);
  view.setUint16(view.getUint32(deflated.length - 6, true) + 10, 8, true); // metoda 8 (deflate) u prvom zapisu popisa
  assert.deepEqual(codes(await P.readPackage(deflated)), ['zip']);
});

test('createPackage odbija neispravan ulaz i putanje u nazivima priloga', async () => {
  const base = sample();
  await assert.rejects(P.createPackage({ ...base, blocks: [] }));
  await assert.rejects(P.createPackage({ ...base, blocks: [{ kind: 'video', title: 'x', data: {} }] }));
  await assert.rejects(P.createPackage({ ...base, blocks: [{ kind: 'image', title: 'x', data: {}, assets: [{ name: '../C:/Users/Ana/slika.png', type: 'image/png', bytes: png }] }] }));
  await assert.rejects(P.createPackage({ ...base, blocks: [base.blocks[0], { ...base.blocks[0], title: 'kopija' }] }), (e) => e.code === 'duplikat');
  await assert.rejects(P.createPackage({ ...base, blocks: [{ ...base.blocks[0], history: [event(0, { source: { kind: 'word', file: 'C:\\Users\\Ana\\rad.docx' } })] }] }), (e) => e.code === 'povijest');
  await assert.rejects(P.createPackage({ ...base, blocks: [{ kind: 'text', title: 'x', data: { a: undefined } }] }));
});

test('paket sadrži samo predano: nema imena, putanja ni povijesti koja nije tražena', async () => {
  const bytes = await P.createPackage(sample());
  const all = dec.decode(bytes);
  for (const leak of ['Daniel', 'Users', 'home/', 'edits', 'comments', 'name"']) assert.ok(!all.includes(leak), leak);
  const m = JSON.parse(dec.decode(P.unzip(bytes).get('manifest.json')));
  assert.deepEqual(Object.keys(m).sort(), ['blocks', 'exportedAt', 'format', 'packageHash', 'studio', 'v']);
});

test('manifest odgovara schema/paket-v1.schema.json', async () => {
  const s = schema('paket-v1.schema.json');
  for (const input of [sample(), sample(true)]) {
    const m = JSON.parse(dec.decode(P.unzip(await P.createPackage(input)).get('manifest.json')));
    assert.deepEqual(check(s, m), []);
    assert.deepEqual(P.validateManifest(m), []);
  }
  const m = JSON.parse(dec.decode(P.unzip(await P.createPackage(sample())).get('manifest.json')));
  for (const broken of [
    { ...m, v: 2 }, { ...m, extra: 1 }, { ...m, packageHash: 'x' },
    { ...m, blocks: [{ ...m.blocks[0], kind: 'video' }] },
    { ...m, blocks: [{ ...m.blocks[0], file: '../x.json' }] },
    { ...m, blocks: [{ ...m.blocks[1], assets: [{ ...m.blocks[1].assets[0], file: 'blocks/' + m.blocks[1].id + '/../x' }] }] }
  ]) {
    assert.notDeepEqual(check(s, broken), [], JSON.stringify(broken).slice(0, 80));
    assert.notDeepEqual(P.validateManifest(broken), []);
  }
});

test('događaji odgovaraju schema/dogadaj-v12.schema.json', () => {
  const s = schema('dogadaj-v12.schema.json');
  for (const e of [event(0), event(1, { source: { kind: 'word', file: 'Diplomski_rad.docx' }, granularity: 'save', timing: 'file-mtime', type: 'save' })]) {
    assert.deepEqual(check(s, e), []);
    assert.deepEqual(P.validateEvent(e), []);
  }
  for (const broken of [
    { ...event(0), v: 11 }, { ...event(0), timing: undefined }, { ...event(0), timing: 'guess' },
    { ...event(0), source: { kind: 'word', file: 'C:/rad.docx' } }, { ...event(0), extra: true }, { ...event(0), at: 'jučer' }
  ]) {
    const clean = JSON.parse(JSON.stringify(broken));
    assert.notDeepEqual(check(s, clean), [], JSON.stringify(clean));
    assert.notDeepEqual(P.validateEvent(clean), []);
  }
});

test('kanonski JSON i SHA-256', async () => {
  assert.equal(P.canonical({ b: [1, { d: 'č', c: null }], a: true }), '{"a":true,"b":[1,{"c":null,"d":"č"}]}');
  assert.throws(() => P.canonical({ a: NaN }));
  const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  assert.equal(await P.sha256('abc'), abc);
  assert.equal(P.sha256Sync(enc.encode('abc')), abc);
  const long = new Uint8Array(1000).map((_, i) => i * 7);
  assert.equal(P.sha256Sync(long), await P.sha256(long));
  assert.equal(P.crc32(enc.encode('123456789')), 0xcbf43926);
});

test('standardni alati otvaraju paket (python zipfile, unzip)', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'paket-'));
  try {
    const file = join(dir, 'kuca-na-obali.ductura');
    writeFileSync(file, await P.createPackage(sample(true)));
    let py;
    try {
      py = execFileSync('python3', ['-I', '-c', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print("\\n".join(z.namelist()))', file], { encoding: 'utf8' });
    } catch (e) { if (e.code === 'ENOENT') return t.skip('nema python3'); throw e; }
    const names = py.trim().split('\n');
    assert.equal(names[0], 'manifest.json');
    assert.equal(names.length, 1 + 3 + 3 + 1);
    try {
      const listing = execFileSync('unzip', ['-t', file], { encoding: 'utf8' });
      assert.match(listing, /No errors detected/);
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
