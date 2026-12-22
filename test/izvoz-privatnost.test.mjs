// Izvedi stvarni izvoz i čitanje paketa. Minijaturni DOM ispod modelira
// samo kanonske naslove i odlomke iz ovih sintetičkih primjera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Draft } from '../src/js/podaci/draft.js';

const read = file => readFileSync(new URL('../src/js/' + file, import.meta.url), 'utf8');
const load = name => new Function('module', read(name) + '\nreturn module.exports;')({ exports: {} });
const P = load('paket12.js');
const document = {
  createElement() {
    return {
      nodeType: 1, localName: 'section',
      get innerHTML() { return this.html; },
      set innerHTML(html) {
        this.html = html;
        this.childNodes = Array.from(html.matchAll(/<(h[123]|p)>([^<]*)<\/\1>/g),
          ([, localName, data]) => ({ nodeType: 1, localName, childNodes: [{ nodeType: 3, data }] }));
      }
    };
  }
};
const Papers = { ids: () => [] };
const Board = { visible: () => new Map([['a', {kind:'text', text:'Bilješka'}]]), origins: () => [], sheetOrigins: () => [], promptMap: () => new Map(), withPrompt: () => [] };
const Izvoz = new Function('Draft', 'DucturaPaket', 'document', 'Papers', 'Board',
  read('izvoz12.js') + '\nreturn Izvoz12;')(Draft, P, document, Papers, Board);
const first = '<h2>Kuća</h2><p>More 🎨</p>';
const second = '<h2>Radno</h2><p>Privatna skica</p>';
function project(...bodies) {
  const d = { id: 'primjer', edits: [], body: '' };
  for (const body of bodies) {
    d.edits.push(Draft.delta(d.body, body, d.edits.length + 100));
    d.body = body;
  }
  return d;
}
async function archive(d, rows, history = true) {
  const decoded = await P.readPackage(await Izvoz.build(d, rows, history));
  assert.equal(decoded.ok, true, JSON.stringify(decoded.errors));
  return decoded.blocks;
}

test('odabrano poglavlje ne otkriva vrijeme ni otisak drugog poglavlja', async () => {
  const d = project(first, first + second, first.replace('More', 'More i sunce') + second);
  const rows = Izvoz.collect(d);
  assert.equal(rows.length, 2);
  const [a] = await archive(d, [rows[0]]);
  assert.ok(!JSON.stringify(a).includes('Privatna skica'));
  assert.deepEqual(a.history.map(e => Date.parse(e.at)), [100, 102]);
  const privateHash = await P.sha256(JSON.stringify(d.edits[1]));
  assert.ok(!JSON.stringify(a).includes(privateHash));
  const group = 'tekst-' + (await P.sha256(JSON.stringify(a.data.paragraphs))).slice(0, 20);
  assert.ok(a.history.every(e => e.group === group && e.payload === null));
  assert.equal(a.history[0].parent, null);
  assert.equal(a.history[1].parent, a.history[0].id);
  const [,b] = await archive(d, rows);
  assert.deepEqual(b.history.map(e => e.hash), [privateHash]);
  assert.notEqual(b.history[0].group, group);
  const [off] = await archive(d, [rows[0]], false);
  assert.equal(off.history, null);
});

test('zajednička izmjena, podjela, spajanje i premještanje poglavlja ne šire povijest', async () => {
  const together = first + second;
  const noHeading = together.replace('<h2>Radno</h2>', '');
  for (const d of [
    project(together), project(noHeading, together), project(first, together, noHeading),
    project(first, together, second + first)
  ]) {
    const rows = Izvoz.collect(d);
    assert.ok(rows.length > 0);
    const blocks = await archive(d, rows);
    assert.ok(blocks.every(b => b.history === null));
    assert.match(Izvoz.summary(rows), /bez povijesti/);
  }
});

test('nepouzdana starija povijest ne blokira izvoz sadržaja', async () => {
  for (const edits of [[{at: 100, add: first}], [Draft.delta('', first + second)], [{...Draft.delta('', first), wordVersion:'izvor'}]]) {
    const d = {id:'stari', body:first, edits};
    const [a] = await archive(d, Izvoz.collect(d));
    assert.equal(a.history, null);
    assert.equal(a.data.paragraphs[0].text, 'Kuća');
  }
});

test('povijest vidljivog platna ne uključuje uklonjeni objekt', async () => {
  const d = {id:'platno',board:[{id:'a',at:10},{id:'b',at:11},{id:'b',at:12,op:'drop'}]};
  const rows = Izvoz.collect(d);
  assert.equal(rows.length, 2);
  for (const row of rows) assert.deepEqual(row.events().map(e => e.at), [10]);
});

test('pregled najavljuje skraćivanje tek nakon 50.000 događaja', async () => {
  const d = {id:'dugi', body:'<p>', edits:[Draft.delta('', '<p>', 0)]};
  for(let i=1;i<=50000;i++) {
    const add = i === 50000 ? '</p>' : 'a';
    d.edits.push({at:i,pos:d.body.length,del:0,add,kind:'typing'});
    d.body+=add;
  }
  const row = Izvoz.collect(d)[0];
  const list = row.events();
  assert.equal(list.length, 50001);
  for(const n of [49999,50000,50001]) {
    const note = Izvoz.summary([{...row,events:()=>list.slice(0,n)}]);
    assert.equal(note.includes('Djelomična povijest'),n>50000);
    assert.ok(note.includes(n.toLocaleString('hr-HR')));
  }
  const [a] = await archive(d,[row]);
  assert.equal(a.history.length,50000);
  assert.equal(Date.parse(a.history[0].at),1);
  assert.equal(a.history[0].parent,null);
  assert.equal(Date.parse(a.history.at(-1).at),50000);
});
