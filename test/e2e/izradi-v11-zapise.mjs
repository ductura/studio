#!/usr/bin/env node
// Izrađuje test/fixtures/v11-zapisi.json: pravi zapisi iz baseline/Ductura-Studio-v11.html
// (ogledni primjeri i mali sintetički rad), točno onako kako ih V11 sprema u IndexedDB,
// s otiskom sadržaja i brojem događaja izračunatima u samom V11.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, synth, baseline, root } from './podaci-pomocno.mjs';
const b = await launch(); const page = await (await b.newContext()).newPage();
await page.goto(baseline); await page.waitForTimeout(1500);
const rows = await page.evaluate(async ({ synth }) => {
  const mk = eval(synth);
  for (const build of [() => flightExample(newDoc(false)), () => notebookDemo(newDoc(false), sample), () => mk(40, 'Sintetički V11')]) { const d = build(); docs.set(d.id, d); storeDoc(d, false); }
  await new Promise((r) => setTimeout(r, 1500));
  const raw = await new Promise((res) => { const q = db.transaction('pages').objectStore('pages').getAll(); q.onsuccess = () => res(q.result); });
  const out = [];
  for (const r of raw) { const d = Compact11.unpack(r); out.push({ raw: r, hash: await digest(JSON.stringify(Papers.pack(d))), events: d.strokes.length + d.edits.length + (d.board?.length || 0) + (d.audit?.length || 0) }); }
  return out;
}, { synth });
await b.close();
writeFileSync(join(root, 'test', 'fixtures', 'v11-zapisi.json'), JSON.stringify(rows));
console.log(rows.map((r) => `${r.raw.name}: ${r.events} događaja`).join('\n'));
