import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const hub = readFileSync(new URL('../src/js/hub.js', import.meta.url), 'utf8');

function preview() {
  const inputs = [], buttons = {}, files = [];
  const ctx = {
    Blob, $: () => ({}), modal: () => ({}),
    dialog: { open: true, dataset: { page: 'curate' } },
    el(tag) {
      const node = { value: '', checked: false, isConnected: true, setAttribute() {}, appendChild() {} };
      if (tag === 'input') inputs.push(node);
      return node;
    },
    btn(label, onclick) { return buttons[label] = { onclick }; },
    download(blob) { files.push(blob); },
    Versions: { bodyText: text => text },
    Papers: { ids: d => d.pages || [], strokes: (_, page) => page },
    sketchCanvas: page => ({ toDataURL: () => 'data:image/png;base64,' + page }),
    Pro10: { remind() {} }
  };
  runInNewContext(hub, ctx);
  return { ctx, inputs, buttons, files };
}

test('Ispis traži odabir, skriva privatne nazive i izvozi samo pregledane dijelove', async () => {
  const { ctx, inputs, buttons, files } = preview();
  const project = { name: 'Privatno', body: 'Tekst <b> &', pages: ['QUFB', 'QkJC'] };
  await ctx.curate([project, { name: 'Tajna', body: 'Nacrt' }]);
  const [title, text, first, second, omitted] = inputs;
  const save = buttons['Izvezi portfelj'];
  assert.equal(save.disabled, true);
  save.onclick();
  assert.equal(files.length, 0);
  project.body = 'Promjena';
  project.pages = ['Q0ND'];
  title.value = '<script>';
  omitted.value = 'Izostavljeno';
  text.checked = second.checked = true;
  text.onchange();
  assert.equal(save.disabled, false);
  save.onclick();
  const html = await files[0].text();
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Tekst &lt;b&gt; &amp;/);
  assert.match(html, /QkJC/);
  assert.doesNotMatch(html, /<script>|Privatno|Tajna|Izostavljeno|Nacrt|QUFB|Promjena|Q0ND/);
  title.value = ' ';
  text.checked = second.checked = false;
  first.checked = true;
  first.onchange();
  save.onclick();
  const image = await files[1].text();
  assert.match(image, /<h2>Rad 1<\/h2>/);
  assert.match(image, /QUFB/);
  assert.doesNotMatch(image, /Tekst|QkJC|Privatno/);
  first.checked = false;
  first.onchange();
  assert.equal(save.disabled, true);
});

test('Zatvaranje pregleda tijekom pripreme prekida izvoz', async () => {
  const { ctx, buttons } = preview();
  const review = ctx.curate([{ name: 'Naziv', body: 'Tekst' }]);
  ctx.dialog.open = false;
  await review;
  assert.equal(buttons['Izvezi portfelj'], undefined);
});
