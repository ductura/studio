// Statistika: brojevi s decimalnom točkom pri upisu, lijepljenju i uvozu. Dvosmisleno "1.234" uvijek se javlja i može se
// jednim dodirom pročitati drukčije. Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/stat-decimale.mjs
import assert from 'node:assert/strict';
import { launch, file, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch(), context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), errors = [];
page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(file + '?prikaz=plan'); await waitStorage(page); await page.evaluate(() => startPro10('stats'));
const box = page.locator('#dialog'), press = (name) => box.getByRole('button', { name, exact: true }).first().click();
const values = (j) => page.evaluate((k) => doc.strokes.filter((s) => s.media?.mode === 'stats').at(-1).media.state.vars[k].x.filter((v) => v !== null), j);
const cell = (v, row) => box.getByLabel(`Varijabla ${v}, redak ${row}`, { exact: true });
const type = async (v, row, text) => { await cell(v, row).fill(text); await cell(v, row).press('Tab'); };
await press('Podaci'); await press('Prazna tablica');

// Upis: nula na početku je uvijek decimala i bez poruke.
await type(1, 1, '0.125'); await type(1, 2, '0.250');
assert.deepEqual(await values(0), [0.125, 0.25]);
// Sam "2.718" u praznom stupcu: decimalna točka, javljeno, i jednim dodirom tisuće.
await type(2, 1, '2.718');
assert.deepEqual(await values(1), [2.718]);
assert.match(await box.innerText(), /„2\.718” pročitano je kao 2,718/);
await press('Čitaj cijeli stupac kao tisuće (2718)'); assert.deepEqual(await values(1), [2718]);
await type(2, 2, '1.500'); assert.deepEqual(await values(1), [2718, 1500], 'izbor vrijedi i za sljedeći upis u stupac');

// Lijepljenje u tablicu.
await cell(1, 3).evaluate((e) => { const t = new DataTransfer(); t.setData('text/plain', '1.234\n0.5\n'); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); });
assert.deepEqual(await values(0), [0.125, 0.25, 1.234, 0.5]);

// Uvoz: decimalni zarez u drugom stupcu ne kvari decimale s točkom.
const paste = async (text) => { await press('Uvezi ili zalijepi'); await box.locator('.statPaste').fill(text); await page.waitForFunction(() => /redak|retka|redaka/.test(document.querySelector('#dialog .statPreview')?.textContent || '')); };
await paste('x;y\n0.125;1,5\n0.250;2,5'); await press('Zamijeni podatke');
assert.deepEqual([await values(0), await values(1)], [[0.125, 0.25], [1.5, 2.5]]);
// Uvoz bez traga: pregled kaže kako čita i mijenja cijeli stupac.
await paste('vrijeme\n1.250\n2.400');
assert.match(await box.innerText(), /„vrijeme”: „1\.250” čita se kao 1,25 \(i još 1\)/);
await press('Čitaj cijeli stupac kao tisuće (1250)'); await page.waitForFunction(() => /čita se kao 1250/.test(document.getElementById('dialog').innerText));
await press('Zamijeni podatke'); assert.deepEqual(await values(0), [1250, 2400]);
// I nakon uvoza izbor se može vratiti.
await press('Čitaj cijeli stupac kao decimalne brojeve (1,25)'); assert.deepEqual(await values(0), [1.25, 2.4]);
assert.equal(await box.evaluate((d) => d.scrollWidth - d.clientWidth), 0, 'bez vodoravnog pomaka na 390 px');

// #178: pregled zaboravlja izbor čim se promijeni tekst, pa siguran dokaz opet vrijedi.
await paste('x\n1.250'); await press('Čitaj cijeli stupac kao tisuće (1250)'); await box.locator('.statPaste').fill('x\n1.250\n0.5'); await page.waitForTimeout(500); await press('Zamijeni podatke'); assert.deepEqual(await values(0), [1.25, 0.5]);
// Zarez koji stupac ne odlučuje javlja se i mijenja; bez odgovora i razina mjerenja prate stupac.
await paste('a\tb\n1,250\t0,125\n2,400\t0,5\n1,250\t1,5'); await press('Zamijeni podatke'); assert.deepEqual(await values(0), [1.25, 2.4, 1.25]);
const miss = box.getByLabel(/bez odgovora/); await miss.fill('2,400'); await miss.press('Tab');
const first = () => page.evaluate(() => doc.strokes.filter((s) => s.media?.mode === 'stats').at(-1).media.state.vars[0]);
await press('Čitaj cijeli stupac kao tisuće (1250)'); assert.deepEqual([(await first()).x, (await first()).miss, (await first()).level], [[1250, 2400, 1250], [2400], 2], 'prebacivanje u tablici ne spušta omjernu razinu');
assert.match(await page.evaluate(() => document.activeElement.textContent), /Čitaj cijeli stupac kao decimalne/, 'fokus ostaje na gumbu');
// Poništavanje vraća i čitanje i gumb.
await press('Poništi promjenu'); assert.deepEqual((await first()).x, [1.25, 2.4, 1.25]); await press('Čitaj cijeli stupac kao tisuće (1250)'); assert.deepEqual((await first()).x, [1250, 2400, 1250]);
const put = async (text) => { const f = box.getByLabel('a, redak 2', { exact: true }); await f.fill(text); await f.press('Tab'); };
// Upis u uvezeni stupac čita se kao stupac; odbijeni tekst ne briše zapamćeno.
await put('2.500'); assert.deepEqual(await values(0), [1250, 2500, 1250]);
await put('abc'); await press('Čitaj cijeli stupac kao decimalne brojeve (1,25)'); assert.deepEqual(await values(0), [1.25, 2.5, 1.25]);
// Uklanjanje retka pomiče zapamćene tekstove.
await press('Redak 1, ukloni'); await press('Potvrdi uklanjanje retka 1'); await press('Čitaj cijeli stupac kao tisuće (1250)'); assert.deepEqual(await values(0), [2500, 1250]);

// Napomena za ranije unesene podatke: samo za vlastite, s cijelim brojevima od 100, i jednim zatvaranjem nestaje.
const old = /neke brojeve s točkom i tri znamenke čitala pogrešno/;
assert.doesNotMatch(await box.innerText(), old, 'nakon uvoza nema napomene');
await page.evaluate(() => { close(); const d = studioSheet('stats'); d.name = 'Stari podaci'; useDoc(d, 'ink'); openPro10('stats', d, { ...StatIzvjestaj.initial(), demo: false, test: 'desc', g: -1, y: [0], vars: [{ name: 'v', level: 2, labels: [], miss: [], x: [125, 250] }] }); });
await press('Podaci'); assert.match(await box.innerText(), old);
assert.match(await box.innerText(), /Ako su brojevi upisani ili zalijepljeni s točkom, usporedi ih s izvornikom\./);
await press('Zatvori napomenu'); assert.doesNotMatch(await box.innerText(), old); assert.deepEqual(await values(0), [125, 250], 'podaci se ne mijenjaju');
await press('Analiza'); await press('Podaci'); assert.doesNotMatch(await box.innerText(), old, 'zatvaranje se pamti');
// #178, drugi pregled: pet slučajeva u kojima je upisani zarez tiho postao tisuća ili se izbor izgubio.
const blank = async () => { await press('Podaci'); await press('Prazna tablica'); };
await page.evaluate(() => { close(); const d = studioSheet('stats'); d.name = 'Upis'; useDoc(d, 'ink'); openPro10('stats', d, StatIzvjestaj.initial()); });
{
  await blank(); await paste('rt,x\n0.875,1\n1.234,2\n2.718,3'); await press('Zamijeni podatke');
  const rt = box.getByLabel('rt, redak 2', { exact: true }); assert.equal(await rt.inputValue(), '1,234'); await rt.fill('1,235'); await rt.press('Tab');
  assert.deepEqual(await values(0), [0.875, 1.235, 2.718]); assert.match(await box.innerText(), /„1,235”/);
}
const one = async (texts) => { await blank(); let i = 1; for (const t of texts) await type1cell(i++, t); return values(0); };
async function type1cell(row, text) { const f = cell(1, row); await f.fill(text); await f.press('Tab'); }
assert.deepEqual(await one(['0.5', '1,234']), [0.5, 1.234]);
assert.deepEqual(await one(['2.400,5', '0.5', '3.200']), [2400.5, 0.5, 3200]);
assert.match(await box.innerText(), /ne slaže se s decimalnim znakom|pročitano kao 3200/);
await one(['2.718']); await press('Čitaj cijeli stupac kao tisuće (2718)'); await type1cell(2, '1.5'); await type1cell(3, '2.500');
assert.deepEqual(await values(0), [2718, 1.5, 2500]);
// Prikazana vrijednost upisana ili zalijepljena natrag ostaje ista i uz izbor tisuća.
await type1cell(4, '1,2340'); assert.deepEqual(await values(0), [2718, 1.5, 2500, 1.234]);
assert.equal(await cell(1, 4).inputValue(), '1,2340');
await one(['1.234,5']); await type1cell(1, ''); await blank(); await type1cell(1, '2.718'); assert.deepEqual(await values(0), [2.718]);
// Šifre nedostajućih: ostavljena kako je prikazana zadržava vrijednost.
await one(['9.999', '1', '99']); await press('Čitaj cijeli stupac kao tisuće (9999)');
const codes = box.getByLabel(/bez odgovora/);
await codes.fill('9999'); await codes.press('Tab'); await codes.fill((await codes.inputValue()) + '; 99'); await codes.press('Tab');
assert.deepEqual((await first()).miss, [9999, 99]);

// Četvrti krug: ispravak u "2,7" ne pretvara sljedeći "1.850" tiho u tisuće, ni uvozom ni rukom.
await blank(); await paste('rt\n1.250\n2.718\n1.900'); await press('Zamijeni podatke');
const rt = async (row, text) => { const f = box.getByLabel('rt, redak ' + row, { exact: true }); await f.fill(text); await f.press('Tab'); };
await rt(2, '2,7'); await rt(3, '1.850'); assert.deepEqual(await values(0), [1.25, 2.7, 1.85]);
assert.match(await box.innerText(), /„1\.850” je pročitano kao 1,85/);
assert.deepEqual(await one(['1.250', '0,5', '1.850']), [1.25, 0.5, 1.85]);

// Nasumični nizovi upisa, lijepljenja, brisanja, izbora i poništavanja prema jednostavnom modelu.
const ambiguous = /^[1-9]\d{0,2}([.,])\d{3}$/, as = (t, how) => Number(how === 'thousands' ? t.replace(/[.,]/, '') : t.replace(',', '.'));
const plainNumber = (t) => Number(/^\d{1,3}(\.\d{3})+,\d+$/.test(t) ? t.replaceAll('.', '').replace(',', '.') : t.replace(',', '.'));
const prove = (m, texts, typed = false) => {
  const point = texts.some((t) => /^\d*\.\d+$/.test(t) && !ambiguous.test(t)), grouped = texts.some((t) => /\.\d{3},\d/.test(t));
  const comma = grouped || texts.some((t) => /^\d*,\d+$/.test(t) && !ambiguous.test(t));
  if (!point && !comma) return;
  if (typed && !point && !grouped) { if (!m.proven) m.hint = 'comma'; return; }
  if (!m.proven && !m.mixed) { if (point && comma) m.mixed = true; else m.proven = point ? 'point' : 'comma'; }
  else if (m.proven === 'comma' ? point : m.proven === 'point' && grouped) m.mixed = true;
};
// Kako stoje javljena čitanja istog znaka.
const standing = (m, sign) => {
  const read = [...m.cells].filter(([, t]) => ambiguous.exec(t)[1] === sign).map(([i, t]) => m.x[i] === as(t, 'thousands') ? 'thousands' : m.x[i] === as(t, 'decimal') ? 'decimal' : null).filter(Boolean);
  return read.includes('decimal') ? 'decimal' : read[0];
};
const put1 = (m, i, t, note) => {
  const q = ambiguous.exec(t), held = q && (note || standing(m, q[1]));
  m.cells.delete(i);
  if (t === '') { m.x[i] = null; return; }
  if (!q) { m.x[i] = plainNumber(t); prove(m, [t], true); return; }
  const point = q[1] === '.', how = m.choice || held || (point && (m.proven || m.hint) === 'comma' ? 'thousands' : 'decimal');
  // Nijedno tiho čitanje suprotno javljenom koje još stoji.
  if (held && !m.choice) assert.equal(how, held);
  if (m.choice || held || m.mixed || (point ? !m.proven : m.proven !== 'comma')) m.cells.set(i, t);
  m.x[i] = as(t, how);
};
const fresh = () => ({ x: Array(10).fill(null), choice: null, proven: null, hint: null, mixed: false, cells: new Map() });
const copy = (m) => ({ ...m, x: [...m.x], cells: new Map(m.cells) });
const tokens = ['', '7', '0.5', '0,5', '1.234', '1,234', '2.500', '1,235', '1.234,5', '12,50'];
const now = async () => (await first()).x;
let seed = +process.env.SEED || 7; const pick = (n) => (seed = (seed * 48271) % 2147483647) % n;
for (let run = 0; run < 6; run++) {
  await blank(); let m = fresh(); const memory = new Map(), log = [], table = () => page.evaluate(() => doc.strokes.filter((s) => s.media?.mode === 'stats').at(-1).media.state.tab), tab = await table();
  const remember = () => { if (m.x.every((v) => v === null)) m = fresh(); else memory.set(JSON.stringify(m.x), copy(m)); };
  for (let step = 0; step < 14; step++) {
    const op = pick(11);
    if (op < 6) {
      const i = pick(4), t = tokens[pick(tokens.length)], shown = await cell(1, i + 1).inputValue();
      log.push(`upis ${i + 1} „${t}”`); await type1cell(i + 1, t); if (t !== shown) put1(m, i, t);
    } else if (op === 6) {
      const block = [tokens[1 + pick(tokens.length - 1)], tokens[1 + pick(tokens.length - 1)]];
      log.push('lijepljenje ' + block.join(' | '));
      await cell(1, 1).evaluate((e, text) => { const t = new DataTransfer(); t.setData('text/plain', text); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); }, block.join('\n') + '\n');
      const notes = { '.': standing(m, '.'), ',': standing(m, ',') };
      prove(m, block); block.forEach((t, i) => put1(m, i, t, ambiguous.test(t) ? notes[ambiguous.exec(t)[1]] : undefined));
    } else if (op === 7 || op === 8) {
      const b = box.getByRole('button', { name: /^Čitaj cijeli stupac/ });
      const listed = [...m.cells].filter(([i, t]) => [as(t, 'decimal'), as(t, 'thousands')].includes(m.x[i])).sort((a, c) => a[0] - c[0]);
      assert.equal(await b.count() > 0, listed.length > 0, 'gumb za čitanje: ' + log.join('; '));
      if (!listed.length) continue;
      // Gumb prati prvu zapamćenu ćeliju (redoslijedom upisa).
      const [i, t] = [...m.cells].find(([k]) => listed.some((q) => q[0] === k)), other = m.x[i] === as(t, 'decimal') ? 'thousands' : 'decimal';
      log.push('izbor ' + other); await b.first().click();
      for (const [k, text] of listed) m.x[k] = as(text, other);
      m.choice = other;
    } else {
      const undo = box.getByRole('button', { name: op === 9 ? 'Poništi promjenu' : 'Ponovi promjenu', exact: true });
      if (await undo.isDisabled()) continue;
      const before = JSON.stringify(m.x); log.push(op === 9 ? 'poništi' : 'ponovi'); await undo.click();
      // Koraci ostaju unutar ove tablice.
      if (await table() !== tab) { log.pop(); await box.getByRole('button', { name: op === 9 ? 'Ponovi promjenu' : 'Poništi promjenu', exact: true }).click(); continue; }
      const x = await now(), key = JSON.stringify(x);
      if (key !== before) m = x.every((v) => v === null) ? fresh() : copy(memory.get(key) || { ...fresh(), x });
    }
    remember();
    assert.deepEqual(await now(), m.x, `niz ${run}: ${log.join('; ')}`);
  }
}

assert.deepEqual(errors, []);
await browser.close();
console.log('stat-decimale: prošlo');
