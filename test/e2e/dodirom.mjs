#!/usr/bin/env node
// Aplikacija onako kako je koristi student: samo dodirom vidljivih kontrola, bez poziva funkcija stranice.
// page.evaluate ovdje samo čita stanje (i pomiče trake zbog provjere dohvata). Svaki zaslon do kojeg se dođe prolazi iste
// provjere kao u trake.mjs: gumbi se ne preklapaju, nisu odrezani ni prekriveni i imaju barem 44 px, a Natrag vraća na
// zaslon s kojeg se došlo. Dijelovi se mogu pokrenuti zasebno.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/dodirom.mjs [početni|studiji|platno|ladica] [844x390|390x844]
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './preglednik.mjs';
import { check, contrast, reachable, settle } from './raspored.mjs';
import { serve } from './podaci-pomocno.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const file = pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href;
const PARTS = ['početni', 'studiji', 'platno', 'ladica'], SIZES = ['844x390', '390x844'];
const args = process.argv.slice(2), pick = (all) => { const some = all.filter((x) => args.includes(x)); return some.length ? some : all; };
const unknown = args.filter((a) => !PARTS.includes(a) && !SIZES.includes(a));
if (unknown.length) throw Error('Nepoznat dio ili veličina: ' + unknown.join(', '));
// Zasloni s vlastitim alatima: provjeri se zaslon, a njihovi se gumbi u obilasku ne dodiruju redom.
const LEAF = ['pro10', 'board', 'replay11', 'rev10', 'show8'];
// Kartica projekta je gumb s malim gumbom u kutu; dohvat obaju provjerava `reachable`. Kad je kartica djelomično
// pomaknuta izvan vidljivog dijela, preklop je manji od 44x44.
const CARD = /preklapanje \d+x\d+: "Otvori projekt · .*" i "(Uredi|Reproduciraj) · /;
// Dijalozi otvoreni iz drugog dijaloga koji namjerno nemaju Natrag, svaki s razlogom. Sve ostalo bez Natrag ruši test.
const NO_BACK = [
  { from: /^home11 \|/, to: /^home11 \|/, why: 'izbornik i kartice mijenjaju prikaz početnog zaslona; to je i dalje polazni zaslon' },
  { from: /^(portfolio|shelf|project11) \|/, to: /^home11 \|/, why: '„Projekti” i „Moji projekti” izričito vode na polazni zaslon' },
  { from: /^(recovery11|share11) \|/, to: /^home11 \|/, why: '„Početna” izričito vodi na polazni zaslon' },
  { from: /^hForm11 \|/, to: /^home11 \|/, why: '„Odustani” i „Prikvači projekt” završavaju obrazac i vraćaju na polazni zaslon' },
  { from: /^(portfolio|project11) \|/, to: /^board \|/, why: 'platno otvara sam rad: dijalog se zatvara, Zatvori na platnu vodi u bilješku' },
  { from: /^recovery11 \|/, to: /^tree11 \|/, why: 'vraćanje zatvara oporavak i otvara novu varijantu; nema se kamo vratiti' },
];
// Najmanji broj provjerenih zaslona po dijelu i veličini: obilazak koji tiho stane ranije ne smije proći.
const LEAST = { početni: 48, studiji: 22, platno: 15, ladica: 58 };
// Nepovratno ili vodi iz aplikacije.
const SKIP = /^(Nova bilješka$|Više alata|Obriši|Izbriši|Trajno|Isprazni|Ukloni|Premjesti u koš)|Natrag|^Zatvori|Preskoči|^Sakrij navigaciju/;

let student = null; // za poruku o padu
const browser = await launch(), problems = new Map(), seenEver = new Set();

class Student {
  constructor(page, size) { this.page = page; this.size = size; this.checked = new Set(); this.trail = []; }
  // Isti nalaz na istom zaslonu ispisuje se jednom, s putem kojim se do njega prvi put došlo.
  problem(text, once = text) { const key = this.size + once; if (!problems.has(key)) problems.set(key, `${this.size} ${text}`); }
  // Što je na zaslonu: otvoreni dijalog (stranica i naslov) ili bilješka s prikazom.
  screen() {
    return this.page.evaluate(() => {
      const d = document.getElementById('dialog'), pal = document.querySelector('#palette13[open]');
      if (pal) return { top: '#palette13', page: 'palette', id: 'Naredbe', back: false };
      if (!d.open) return { top: '#app', page: '', id: 'bilješka', back: false };
      const h1 = d.dataset.page === 'home11' ? document.querySelector('.homeHead11 h1')?.textContent : '';
      const menu = document.querySelector('#dialog .shade11')?.checkVisibility() ? 'izbornik' : '';
      return { top: '#dialog', page: d.dataset.page, menu: !!menu, id: [d.dataset.page, document.getElementById('modalName').textContent, h1, menu].filter(Boolean).join(' | '), back: document.getElementById('back13').checkVisibility() };
    });
  }
  // Vidljivi, omogućeni gumbi: naziv, redni broj istog naziva i mjesto među svim gumbima.
  list(top) {
    return this.page.evaluate((top) => {
      const count = {};
      return [...document.querySelectorAll(top + ' button')].map((b, i) => ({ b, i })).filter(({ b }) => b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !b.disabled && !b.closest('[inert]'))
        .map(({ b, i }) => { const name = (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 60); count[name] = (count[name] || 0) + 1; return { name, nth: count[name], i }; });
    }, top);
  }
  async tap(name, nth = 1) {
    const { top, id } = await this.screen(), all = await this.list(top);
    const hit = all.find((b) => b.name === name && b.nth === nth) || all.filter((b) => b.name.startsWith(name))[nth - 1];
    if (!hit) throw Error(`na zaslonu „${id}” nema gumba „${name}” (${all.map((b) => b.name).join(', ').slice(0, 400)})`);
    await this.page.locator(top + ' button').nth(hit.i).tap({ timeout: 4000 }).catch((e) => { throw Error(`„${id}”: gumb „${name}” ne prima dodir: ${e.message.split('\n').slice(-6).join(' ')}`); });
    await this.quiet();
  }
  // Skupine se učitavaju po potrebi: čeka se da se zaslon smiri.
  async quiet() {
    let last = '';
    for (let i = 0; i < 40; i++) {
      await settle(this.page);
      const now = await this.page.evaluate(() => [document.getElementById('dialog').open, document.getElementById('dialog').dataset.page, document.getElementById('contents').childElementCount, document.querySelectorAll('button').length, !!document.querySelector('.loading17')].join());
      if (now === last && !now.endsWith('true')) return;
      last = now; await this.page.waitForTimeout(40);
    }
  }
  async look(label = '') {
    const s = await this.screen(), key = s.id + label;
    if (this.checked.has(key)) return s;
    this.checked.add(key); seenEver.add(key);
    const where = `${this.trail.join(' > ')} [${key}]`;
    // Zatamnjenje iza izbornika je gumb preko cijelog zaslona: namjerno leži ispod svega, pa se provjerava dodirom (početni).
    const found = [...(await this.page.evaluate(check, s.top)).found, ...(await this.page.evaluate(reachable, { scope: s.top, min: 44 })).found];
    for (const f of found) if (!f.includes('"Sakrij navigaciju"') && !CARD.test(f)) this.problem(`${where}: ${f}`, s.id + f);
    for (const f of await this.page.evaluate(contrast, s.top)) this.problem(`${where}: ${f}`, s.id + f);
    const wide = await this.page.evaluate((top) => { const e = document.querySelector(top); return e.scrollWidth - e.clientWidth; }, s.top);
    if (wide > 1) this.problem(`${where}: zaslon se pomiče vodoravno za ${wide} px`);
    return s;
  }
  // Natrag ako postoji, inače Zatvori; `from` je zaslon na koji se mora vratiti.
  async back(from) {
    const s = await this.screen();
    const way = s.menu ? 'Zatvori navigaciju' : s.back ? 'Natrag' : 'Zatvori';
    await this.tap(way);
    const now = await this.screen();
    if (from && now.id !== from) this.problem(`${this.trail.join(' > ')} [${s.id}]: ${way} vodi na „${now.id}”, a došlo se s „${from}”`);
    return now;
  }
  // Zatvori sve do bilješke ili početnog zaslona, koji je polazište i nema Zatvori.
  async closeAll() {
    for (let i = 0; i < 6; i++) {
      const now = await this.screen();
      if (now.top === '#app' || now.page === 'home11' && !now.menu) return;
      if (now.page === 'palette') await this.page.keyboard.press('Escape'); else await this.tap(now.menu ? 'Zatvori navigaciju' : 'Zatvori');
    }
  }
  async home() { await this.closeAll(); if ((await this.screen()).top === '#app') await this.tap('Moji projekti'); if (!(await this.screen()).id.endsWith('Moji projekti')) { await this.tap('Navigacija'); await this.tap('Moji projekti'); } }
  async note() {
    await this.closeAll();
    if ((await this.screen()).top !== '#app') await this.tap((await this.list('#dialog')).some((b) => b.name === 'Nova bilješka') ? 'Nova bilješka' : 'Otvori projekt');
    await this.closeAll();
  }
  // Ladica s alatima postoji samo na mobitelu položenom vodoravno.
  async drawer(open = true) {
    await this.note();
    if (this.size === '844x390' && (await this.page.locator('#traka13').getAttribute('aria-expanded') === 'true') !== open) await this.tap(open ? 'Reprodukcija' : 'Sakrij traku');
  }
  // Obilazak: dodirne svaki gumb zaslona, uđe u novi zaslon, provjeri ga i vrati se. `enter` ponovno dolazi do polaznog zaslona.
  async walk(enter, depth, path = []) {
    const here = await this.look();
    if (LEAF.includes(here.page) || depth < 1) return;
    const tapped = new Set();
    for (;;) {
      const next = (await this.list(here.top)).find((b) => !tapped.has(b.name) && !SKIP.test(b.name));
      if (!next) return;
      tapped.add(next.name);
      // Isti odlomak navigacije stoji na više zaslona; dovoljno ga je obići jednom.
      const nav = await this.page.locator(here.top + ' button').nth(next.i).evaluate((b) => !!b.closest('.hubNav,.hubList13') && b.textContent !== 'Više');
      if (nav && this.walked.has('nav ' + next.name)) continue;
      if (nav) this.walked.add('nav ' + next.name);
      this.trail = [...path, next.name];
      try { await this.tap(next.name); } catch (e) { this.problem(`${path.join(' > ')}: ${e.message}`); }
      const now = await this.screen();
      if (here.top === '#dialog' && now.top === '#dialog' && now.id !== here.id && !now.back && !now.menu && !NO_BACK.some((a) => a.to.test(now.id) && a.from.test(here.id)))
        this.problem(`${this.trail.join(' > ')} [${now.id}]: otvoren iz „${here.id}”, a nema Natrag`, 'bez Natrag ' + here.id + ' > ' + now.id);
      if (now.id === here.id) { this.checked.delete(now.id); await this.look(); continue; }
      const fresh = !this.walked.has(now.id) && now.top !== '#app';
      this.walked.add(now.id);
      if (fresh) await this.walk(async () => { await enter(); await this.tap(next.name); }, depth - 1, this.trail); else await this.look();
      this.trail = [...path, next.name];
      const at = await this.screen();
      // Izbornik se zatvara odabirom stavke: Natrag s nje vodi na zaslon ispod izbornika, a izbornik se zatim ponovno otvara.
      const under = here.id.replace(/ \| izbornik$/, '');
      let again = at.id === now.id && at.top === '#dialog' && (at.back || at.menu) ? await this.back(at.menu ? here.id : under) : null;
      if (here.menu && !at.menu && again?.id === under) { await this.tap('Navigacija'); again = await this.screen(); }
      if (again?.id !== here.id) {
        await this.closeAll();
        // Dodir je mogao promijeniti sam rad (nova varijanta, novi list), pa isti put više ne postoji.
        try { await enter(); } catch { this.left.push(`${path.join(' > ')}: put se promijenio nakon „${next.name}”`); return; }
        again = await this.screen();
        if (again.id !== here.id) { this.problem(`${path.join(' > ')}: ponovni dolazak vodi na „${again.id}”, a ne na „${here.id}”`); return; }
      }
    }
  }
  walked = new Set();
  left = [];
}
async function start(size, url = file) {
  const [width, height] = size.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await ctx.newPage(), s = student = new Student(page, size);
  page.on('pageerror', (e) => s.problem(`${s.trail.join(' > ')}: pogreška stranice ${e.message}`));
  page.on('dialog', (d) => d.dismiss()); page.on('filechooser', () => {}); ctx.on('page', (p) => { if (p !== page) p.close(); });
  // Uvod se otvara tek nakon početnog zaslona: bez čekanja bi prvi dodiri pogodili zaslon koji upravo nestaje.
  await page.goto(url); await page.waitForFunction(() => document.getElementById('dialog').open && document.getElementById('dialog').dataset.page === 'start13'); await s.quiet();
  return s;
}
const parts = {
  async početni(size) {
    // Pitanje o prijenosu radova postoji samo na webu, ne u samostalnoj datoteci.
    const server = await serve(), s = await start(size, server.url); s.trail = ['prvi posjet'];
    await s.look(' 1'); await s.tap('Dalje'); await s.look(' 2'); await s.tap('Dalje'); await s.look(' 3');
    await s.home();
    if (!(await s.list('#dialog')).some((b) => b.name === 'Prenesi radove')) s.problem('početni zaslon bez radova ne nudi prijenos');
    await s.walk(() => s.home(), 3, ['Moji projekti']);
    // Dodir pokraj otvorenog izbornika zatvara izbornik.
    await s.home(); await s.tap('Navigacija'); const { width, height } = s.page.viewportSize();
    // Sredina zatamnjenog dijela: uz sam rub zaslona Chromeova prilagodba dodira zna poslati klik roditelju, i prije ove grane.
    const beside = await s.page.evaluate(() => document.querySelector('.homeSide11').getBoundingClientRect().right);
    await s.page.touchscreen.tap((beside + width) / 2, height / 2); await s.quiet(); if ((await s.screen()).menu) s.problem('dodir pokraj izbornika ne zatvara izbornik');
    // Vlastiti projekt u mapi: kartica, stranica projekta, podaci, mapa.
    await s.home(); s.trail = ['Novi projekt'];
    await s.tap('Novi projekt'); await s.page.getByLabel('Naziv projekta').fill('Moja vježba'); await s.page.getByLabel('Mapa', { exact: true }).fill('Zimski semestar');
    await s.tap('Otvori projekt'); await s.look(' nova'); await s.home(); s.trail = ['Moji projekti']; await s.look(' s radom');
    for (const again of ['project11 | Projekt', 'hForm11 | Podaci o projektu']) s.walked.delete(again);
    const own = async () => { await s.home(); await s.tap('Otvori projekt · Moja vježba'); };
    await s.tap('Otvori projekt · Moja vježba'); await s.look(' vlastiti'); await s.walk(own, 2, ['Moji projekti', 'Moja vježba']);
    await s.home(); await s.tap('Navigacija'); await s.tap('Zimski semestar'); s.trail = ['Moji projekti', 'mapa']; await s.look();
    return s;
  },
  async studiji(size) {
    const s = await start(size); s.trail = ['Prvi koraci']; await s.home();
    const from = (await s.screen()).id; await s.tap('Odaberi studio'); const list = (await s.look()).id;
    for (const group of ['Tehnički', 'Umjetnički', 'Ostali', 'Sve']) { await s.tap(group); await s.look(' ' + group); }
    const cards = (await s.list('#dialog')).map((b) => b.name).filter((n) => n.startsWith('Otvori studio · '));
    if (cards.length < 14) s.problem(`popis studija ima ${cards.length} studija`);
    for (const card of cards) { s.trail = ['Studiji', card]; await s.tap(card); await s.look(); await s.back(list); }
    s.trail = ['Moji projekti', 'Studiji']; await s.back(from);
    // Zatvori iz studija otvorenog s popisa vodi u bilješku; isto za novu bilješku i ogledni rad.
    for (const start of ['Otvori studio · Matematika', 'Nova bilješka · Matematika', 'Nova bilješka · Tehničko crtanje', 'Primjer · Zadnje svjetlo', 'Primjer · Greda s prepustom']) {
      await s.drawer(); await s.tap('Odaberi studio'); s.trail = ['bilješka', 'Studiji', start]; await s.tap(start);
      if ((await s.screen()).top !== '#app') await s.tap('Zatvori');
      if ((await s.screen()).top !== '#app') s.problem(`${s.trail.join(' > ')}: Zatvori ne vodi u bilješku`);
      await s.drawer(false); await s.look(' ' + start);
    }
    return s;
  },
  async platno(size) {
    const s = await start(size); await s.drawer(); await s.tap('Otvori platno'); s.trail = ['Platno']; await s.look(' prazno');
    const write = async (text) => { await s.page.locator('.boardPanel textarea').fill(text); await s.tap('Spremi'); };
    await s.tap('Tekst'); await s.look(' tekst'); await write('Ravnoteža momenata'); await s.look(' odabran objekt');
    await s.tap('Uredi tekst'); await s.look(' uređivanje teksta'); await s.tap('Zatvori alat');
    // Svaki gumb trake objekta mora stvarno promijeniti platno, a ne samo primiti dodir.
    const objects = () => s.page.evaluate(() => [...Board.visible(doc.board).values()].map(({ text, r, k }) => ({ text, r: +r.toFixed(4), k: +k.toFixed(4) })));
    const [one] = await objects(), turned = +(one.r + Math.PI / 12).toFixed(4), grown = +(one.k * 1.2).toFixed(4);
    for (const [button, want] of [['Zakreni udesno', [{ ...one, r: turned }]], ['Zakreni ulijevo', [one]], ['Povećaj objekt', [{ ...one, k: grown }]], ['Smanji objekt', [one]], ['Kopiraj objekt', [one, one]], ['Poništi', [one]], ['Ponovi', [one, one]]]) {
      await s.tap(button);
      const now = await objects();
      if (now.length !== want.length || now.some((o, i) => o.text !== want[i].text || Math.abs(o.r - want[i].r) > 0.001 || Math.abs(o.k - want[i].k) > 0.001)) s.problem(`Platno > ${button}: na platnu je ${JSON.stringify(now)}, a očekuje se ${JSON.stringify(want)}`);
    }
    await s.tap('Dodaj'); await s.look(' dodaj'); await s.tap('Formula'); await s.look(' formula'); await write('A = pi r^2');
    const withFormula = (await objects()).length;
    await s.tap('Ukloni objekt');
    if (withFormula !== 3 || (await objects()).length !== 2) s.problem(`Platno > Formula pa Ukloni objekt: ${withFormula} pa ${(await objects()).length} objekta, očekuje se 3 pa 2`);
    await s.tap('Tragovi'); await s.look(' tragovi');
    await s.tap('Usporedi'); await s.look(' usporedba'); await s.tap('Natrag na platno');
    await s.tap('Uklonjeno'); await s.look(' uklonjeno'); await s.tap('Natrag na platno');
    await s.tap('Označi'); await s.look(' oznaka'); await write('Prva skica'); await s.look(' tragovi s oznakom'); await s.tap('Tragovi');
    await s.tap('Izvezi'); await s.look(' izvoz'); await s.tap('Zatvori alat');
    await s.tap('Varijanta'); await s.look(' varijanta'); await s.closeAll();
    // Studio na platno i natrag u studio s platna.
    await s.drawer(); await s.tap('Odaberi studio'); await s.tap('Otvori studio · Matematika'); s.trail = ['Studiji', 'Matematika', 'Na platno'];
    await s.tap('Na platno'); if ((await s.look(' model')).page !== 'board') s.problem('Na platno ne otvara platno');
    const board = (await s.screen()).id; await s.tap('Uredi u studiju'); s.trail.push('Uredi u studiju'); await s.look(' s platna'); await s.back(board);
    // Primjer platna s popisa studija.
    await s.drawer(); await s.tap('Odaberi studio'); await s.tap('Primjer platna'); s.trail = ['Studiji', 'Primjer platna']; await s.look(' primjer');
    return s;
  },
  async ladica(size) {
    const s = await start(size); await s.drawer(); await s.tap('Odaberi studio'); await s.tap('Primjer · Spojna ploča');
    const back = () => s.drawer();
    // Svijetli papir se bira u „Papir i unos”.
    for (const paper of ['tamni', 'svijetli']) {
      for (const view of ['Tekst', 'Oboje', 'Skica']) { await back(); await s.tap(view); s.trail = [paper, view]; await s.look(` ${paper} ${view} ladica`); await s.drawer(false); await s.look(` ${paper} ${view}`); }
      await back(); await s.tap('Papir i unos'); if (paper === 'tamni') await s.page.locator('#dialog label', { hasText: 'Svijetli papir' }).tap(); await s.look(' ' + paper); await s.closeAll();
    }
    await s.tap('Skica'); await back(); await s.walk(back, 2, ['bilješka']);
    for (const view of ['Tekst', 'Oboje']) { await back(); await s.tap(view); for (const b of ['Stil odlomka', 'Sadržaj i pretraživanje', 'Umetni prikaz skice', 'U rad']) { s.trail = [view, b]; await back(); await s.tap(b); await s.look(); } }
    await s.closeAll(); s.trail = ['Nova bilješka']; await s.tap('Nova bilješka'); await s.look(' iza Nova bilješka');
    return s;
  },
};
for (const size of pick(SIZES)) for (const part of pick(PARTS)) {
  const t = Date.now();
  try {
    const s = await parts[part](size);
    for (const l of new Set(s.left)) console.log('  prekinut obilazak: ' + l);
    console.log(`${size} ${part}: ${s.checked.size} zaslona`);
    if (s.checked.size < (LEAST[part] || 0)) problems.set(size + part + 'broj', `${size} ${part}: provjereno ${s.checked.size} zaslona, a traži se barem ${LEAST[part]}`);
    await s.page.context().close();
  } catch (e) { problems.set(size + part, `${size} ${part}, ${student?.trail.join(' > ')}: ${e.stack}`); }
  console.log(`${size} ${part}: ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
await browser.close();
for (const s of [...seenEver].sort()) console.log('  ' + s);
for (const p of problems.values()) console.error('FAIL', p);
console.log(`${seenEver.size} zaslona, problema: ${problems.size}`);
process.exit(problems.size ? 1 : 0);
