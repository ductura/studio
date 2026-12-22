#!/usr/bin/env node
// Kemija: naziv bilješke uvijek pripada molekuli. Svi nizovi od DUBINA radnji (primjer, brisanje, uvoz, dodan atom, poništi,
// ponovi, zatvori i otvori) na novoj bilješci, a svaki treći i na starom zapisu bez naziva u koraku te uz naziv koji je upisao
// student. Naziv se provjerava nakon svake radnje, pa su i svi kraći nizovi pokriveni.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/kemija-naziv.mjs  (DUBINA=4 za cijelu matricu)
import { launch, file, waitStorage, serve, PREGLEDNIK } from './podaci-pomocno.mjs';

const DEPTH = Number(process.env.DUBINA || 3), ACTIONS = ['primjer', 'brisanje', 'uvoz', 'atom', 'ponisti', 'ponovi', 'otvori'];
const STARTS = ['nova', 'stara', 'upisan', 'upisan kao primjer'];
let sequences = [[]];
for (let n = 0; n < DEPTH; n++) sequences = sequences.flatMap((q) => ACTIONS.map((a) => [...q, a]));

const browser = await launch(), server = PREGLEDNIK === 'chromium' ? null : await serve();
let failed = 0;
for (const start of STARTS) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { try { localStorage.setItem('ductura.studio.ux13', '{"start":true}'); } catch { /* bez pohrane */ } });
  await page.goto(server ? server.url + 'index.html' : file);
  await waitStorage(page);
  await page.evaluate(() => startPro10('chem'));
  await page.waitForSelector('.kemModes');
  await page.evaluate(() => close());
  const list = start === 'nova' ? sequences : sequences.filter((_, i) => i % 3 === 0);
  const bad = await page.evaluate(async ([list, start]) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), EMPTY = 'Nova molekula';
    const $$ = (s) => [...document.querySelectorAll('#contents ' + s)];
    const button = (t) => $$('button').find((b) => b.textContent === t || b.getAttribute('aria-label') === t);
    const choose = (label, pick) => { const s = $$('select[aria-label="' + label + '"]')[0]; s.value = String(pick([...s.options].map((o) => o.textContent))); s.dispatchEvent(new Event('change', { bubbles: true })); };
    const history = (label) => document.querySelector('[aria-label="' + label + '"]');
    const count = () => doc.strokes.filter((s) => s.media?.kind === 'pro10').length;
    const plain = (t) => t.replace(/ \(\d+\)$/, '');
    const ethane = KemStruktura.writeMol({ atoms: [KemStruktura.atom(0, 0, 'C'), KemStruktura.atom(1, 0, 'C')], bonds: [KemStruktura.bond(0, 1)] });
    const failures = [];
    for (const actions of list) {
      startPro10('chem');
      // Stari zapis: prvi korak nema naziv.
      if (start === 'stara') { for (const s of doc.strokes) if (s.media?.kind === 'pro10') delete s.media.state.title; const d = doc; close(); openPro10('chem', d); }
      let typed = null;
      if (start.startsWith('upisan')) {
        const d = doc; close(); editItem(d);
        document.querySelector('[aria-label="Naziv bilješke"]').value = start === 'upisan' ? 'Moj pokus s esterima' : 'Kofein';
        [...document.querySelectorAll('#dialog button')].find((b) => b.textContent === 'Spremi naziv').click();
        typed = d.name; close(); openPro10('chem', d);
      }
      let expected = typed ?? 'Acetilsalicilna kiselina';
      const kept = [expected], undone = [], done = [];
      for (const action of actions) {
        const before = count();
        if (action === 'primjer') choose('Primjer', (names) => names.indexOf('L-alanin'));
        if (action === 'brisanje') button('Očisti ploču').click();
        if (action === 'uvoz') { const input = $$('input[aria-label="MOL datoteka"]')[0], t = new DataTransfer(); t.items.add(new File([ethane], 'etan.mol')); input.files = t.files; const said = document.querySelector('.proAlert10'); said.textContent = ''; input.dispatchEvent(new Event('change')); for (let i = 0; i < 200 && !said.textContent; i++) await wait(5); }
        if (action === 'atom') { if (!button('Dodaj atom C')) choose('Odabrani atom ili veza', () => 0); button('Dodaj atom C').click(); }
        if (action === 'ponisti' || action === 'ponovi') { const b = history(action === 'ponisti' ? 'Poništi promjenu' : 'Ponovi promjenu'); if (!b.disabled) b.click(); }
        if (action === 'otvori') { const d = doc; close(); openPro10('chem', d); }
        done.push(action);
        if (count() > before) {
          if (action === 'ponisti') undone.push(kept.pop());
          else if (action === 'ponovi') kept.push(undone.pop());
          else { kept.push(typed ?? (action === 'primjer' ? 'L-alanin' : action === 'brisanje' || action === 'uvoz' ? EMPTY : kept.at(-1))); undone.length = 0; }
          expected = kept.at(-1);
        }
        if (plain(doc.name) !== plain(expected)) { failures.push(done.join(', ') + ': „' + doc.name + '” umjesto „' + expected + '”'); break; }
      }
      const id = doc.id; close(); docs.delete(id);
      if (failures.length >= 5) break;
    }
    return failures;
  }, [list, start]);
  if (bad.length || errors.length) { failed++; console.error(`naziv (${start}): PAD\n  ` + [...bad, ...errors.slice(0, 3)].join('\n  ')); }
  else console.log(`naziv (${start}): ${list.length} nizova po ${DEPTH} radnje u redu`);
  await ctx.close();
}
await browser.close();
server?.stop();
process.exit(failed ? 1 : 0);
