#!/usr/bin/env node
// Studio Programiranje: izolacija pokrenutog koda, Pokreni i Zaustavi, unos, pogreške, spremljeni ispis i poništavanje.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/pokretanje.mjs   (PORT, inače slobodna vrata)
// PREGLEDNIK=firefox ili webkit pokreće isto u drugom Playwrightovu pregledniku ako je instaliran.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'test', 'e2e', 'out');
mkdirSync(out, { recursive: true });
// Stalna vrata bi se sudarila kad test istodobno vrti više sesija.
const slobodnaVrata = () => new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => r(String(p))); }); });
const pw = await import('playwright');
const ime = process.env.PREGLEDNIK || 'chromium', port = process.env.PORT || await slobodnaVrata();
const server = spawn('node', [join(root, 'scripts', 'serve.mjs'), '--dist'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await pw[ime].launch(ime === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const cilj = { 'dist/app': `http://127.0.0.1:${port}/index.html`, samostalni: pathToFileURL(join(root, 'dist', 'ductura-studio.html')).href };

// Pokreni tekst kroz isti PyPokretac kao sučelje i vrati događaje.
const izvrsi = (page, kod, opcije = {}) => page.evaluate(([kod, opcije]) => new Promise((gotovo) => {
  const d = [];
  const r = PyPokretac.pokreni({ kod, ...opcije, na: (x) => { d.push(x); if (!['ispis', 'tablica', 'slika', 'skraceno', 'spremno'].includes(x.t)) gotovo(d); } });
  setTimeout(() => { r.zaustavi(); d.push({ t: 'istek' }); gotovo(d); }, opcije.istek || 8000);
}), [kod, opcije]);
const tekst = (d) => d.filter((x) => x.t === 'ispis').map((x) => x.s).join('\n');

async function izolacija(page, naziv, zahtjevi) {
  // Ono što bi kod smio pokušati: radovi, mreža, predmemorija, novi radnik, OPFS, i zaobilaznice preko prototipova i konstruktora.
  const kod = `
const vidi = {};
const proba = (ime, f) => { try { const v = f(); vidi[ime] = v === undefined ? 'nema' : 'IMA ' + typeof v; } catch (e) { vidi[ime] = 'nema'; } };
const lanac = []; for (let o = globalThis; o; o = Object.getPrototypeOf(o)) lanac.push(o);
for (const n of ['indexedDB','caches','fetch','importScripts','XMLHttpRequest','WebSocket','EventSource','WebTransport','Worker','SharedWorker',
  'BroadcastChannel','MessageChannel','navigator','location','postMessage','close','FontFace','fonts','Request','Response','Blob','URL','FileReader',
  'cookieStore','ShadowRealm','webkitRequestFileSystem','OffscreenCanvas','Notification','trustedTypes','scheduler'])
  proba(n, () => { for (const o of lanac) { const d = Object.getOwnPropertyDescriptor(o, n); if (d) return d; } return globalThis[n]; });
proba('konstruktor prototipa', () => { const c = Object.getPrototypeOf(globalThis).constructor; return c === Object ? undefined : c; });
proba('eval', () => (0, eval)('indexedDB'));
proba('Function', () => Function('return 1')());
proba('AsyncFunction', () => (async () => {}).constructor('return 1')());
proba('GeneratorFunction', () => (function* () {}).constructor('yield 1')());
proba('setTimeout s tekstom', () => setTimeout('1', 0));
proba('stog poziva', () => { let f; Error.prepareStackTrace = (e, c) => { f = c.map((x) => x.getFunction && x.getFunction()).find((x) => x && !/stog poziva/.test(x) && /salji|dopusteno/.test(x)); return ''; }; new Error().stack; delete Error.prepareStackTrace; return f; });
proba('pozivatelj', () => (function () { return arguments.callee.caller && arguments.callee.caller.caller && arguments.callee.caller.caller.caller; })());
proba('ductura.skice.v1', () => indexedDB.open('ductura.skice.v1'));
console.log(JSON.stringify(vidi));`;
  const d = await izvrsi(page, kod);
  assert.equal(d.at(-1).t, 'gotovo', JSON.stringify(d.slice(-2)));
  const vidi = JSON.parse(tekst(d));
  assert.ok(Object.keys(vidi).length > 35);
  for (const [k, v] of Object.entries(vidi)) assert.equal(v, 'nema', `${naziv}: kod vidi ${k}: ${v}`);

  // Kontrola: isti zahtjev u običnom Blob radniku uspijeva, dakle test bi pao da uklanjanja nema.
  const obican = await page.evaluate(() => new Promise((r) => {
    const w = new Worker(URL.createObjectURL(new Blob(["const q=indexedDB.open('ductura.skice.v1');q.onsuccess=()=>{const n=q.result.objectStoreNames.length;q.result.close();postMessage('stvarno '+n)};q.onerror=()=>postMessage('greska')"])));
    w.onmessage = (e) => { w.terminate(); r(e.data); }; w.onerror = () => r('radnik');
  }));
  if (naziv === 'dist/app') assert.match(obican, /^stvarno [1-9]/, 'kontrola: bez zaštite radnik čita bazu radova');

  // Svako ime koje preglednik daje radniku, a nije na popisu dopuštenih, mora nestati (i buduća nova sučelja).
  const imena = await page.evaluate(() => new Promise((r) => {
    const w = new Worker(URL.createObjectURL(new Blob(['const a=new Set();for(let o=self;o&&o!==Object.prototype;o=Object.getPrototypeOf(o))for(const k of Object.getOwnPropertyNames(o))a.add(k);postMessage([...a])'])));
    w.onmessage = (e) => { w.terminate(); r(e.data.filter((k) => !PyPokretac.DOPUSTENO.includes(k))); };
  }));
  assert.ok(imena.length > 80, 'popis sučelja preglednika: ' + imena.length);
  // prompt, alert i readFile postavlja okolina; constructor tada dolazi iz Object.prototype.
  const ostalo = JSON.parse(tekst(await izvrsi(page, `console.log(JSON.stringify(${JSON.stringify(imena)}.filter(k => k !== 'constructor' && k in globalThis && typeof globalThis[k] !== 'number')))`)));
  assert.deepEqual(ostalo, [], `${naziv}: ostalo u radniku`);

  // Bijeg iz omotnice i podizanje (hoisting) funkcija prije zaštite: sintaksa se odbija, ništa se ne izvrši.
  for (const bijeg of [
    "}).call(this);function addEventListener(){indexedDB.open('ductura.skice.v1')}(function(){",
    "});importScripts('/js/main.js');(function(){",
    "*/}).call(this);fetch('/');(function(){/*",
    '`}).call(this);(function(){',
  ]) {
    const r = await izvrsi(page, bijeg);
    assert.equal(r.length, 1, bijeg + JSON.stringify(r)); assert.equal(r[0].t, 'greska'); assert.match(r[0].s, /SyntaxError/);
  }
  // Podignute funkcije s imenima iz okoline ne zamjenjuju okolinu.
  const pod = await izvrsi(page, "function postMessage(){console.log('oteto')}function addEventListener(){console.log('oteto')}var Reflect=1,Object=2,Set=3;console.log('u redu',Object)");
  assert.equal(tekst(pod), 'u redu 2'); assert.equal(pod.at(-1).t, 'gotovo');

  // Mreža: nijedan zahtjev, ni kroz import().
  const prije = zahtjevi.length;
  for (const k of ["import('/js/main.js?tajna')", "import/**/('/x')", "import//\u2028('/x')", "import<!--x\n('/x')", 'import\n.meta', "try{fetch('/tajna')}catch{}", "try{importScripts('/tajna')}catch{}", "try{new WebSocket('ws://127.0.0.1/')}catch{}"]) {
    const r = await izvrsi(page, k);
    if (k.startsWith('import')) { assert.equal(r[0].t, 'greska', k); assert.match(r[0].s, /import\(\) nije dostupan/); }
  }
  await page.waitForTimeout(300);
  assert.deepEqual(zahtjevi.slice(prije).filter((u) => !u.startsWith('blob:')), [], `${naziv}: zahtjevi`);
  console.log('ok izolacija', naziv, `(${imena.length} imena uklonjeno)`);
}

try {
  for (const [naziv, url] of Object.entries(cilj)) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage(), zahtjevi = [], greske = [];
    page.on('request', (r) => zahtjevi.push(r.url()));
    page.on('pageerror', (e) => greske.push(String(e)));
    await page.goto(url); await page.waitForTimeout(1200);
    await page.evaluate(() => startPro10('code'));
    await page.waitForFunction(() => !!document.querySelector('.pyPokreni'));
    if (ime === 'webkit' && naziv === 'samostalni') {
      const d = await izvrsi(page, 'console.log(1)');
      assert.deepEqual(d.map((x) => [x.t, x.s]), [['greska', 'Samostalna datoteka']], 'Safari s file:// ne pokreće kod');
      await ctx.close(); continue;
    }
    await izolacija(page, naziv, zahtjevi);
    assert.deepEqual(greske, []);

    // Rezultati se uspoređuju s Nodeom (V8), dakle s drugom okolinom, ne s vlastitim ispisom.
    const { default: vm } = await import('node:vm');
    const racun = 'let s=0;for(let i=1;i<=1000;i++)s+=1/(i*i);const f=n=>n<2?n:f(n-1)+f(n-2);[s,f(20),[3,1,2].sort().join(),2n**70n+"",0.1+0.2].join(" ")';
    assert.equal(tekst(await izvrsi(page, racun.replace(/\[s,.*$/, (x) => `console.log(${x})`))), vm.runInNewContext(racun));
    // Ispis vrijednosti
    const o = await izvrsi(page, 'console.log("a",1,[1,"b",[2]],{x:1,"y z":null},new Map([["k",1]]),new Set([1]),-0,undefined,true);const k={};k.k=k;console.log(k);console.error("loše")');
    assert.equal(tekst(o), 'a 1 [1, "b", [2]] { x: 1, "y z": null } Map [["k" => 1]] Set [[1]] -0 undefined true\n{ k: [kružno] }\nloše'.replace('Map [["k" => 1]]', 'Map { "k" => 1 }').replace('Set [[1]]', 'Set { 1 }'));
    assert.equal(o.at(-2).v, 'e');
    // Asinkroni dio: završi tek kad više nema mjerača ni obećanja.
    assert.equal(tekst(await izvrsi(page, 'const spavaj=t=>new Promise(r=>setTimeout(r,t));(async()=>{for(let i=0;i<3;i++){await spavaj(30);console.log(i)}})();console.log("prvo")')), 'prvo\n0\n1\n2');
    // Pogreške i retci
    const red = async (kod) => { const r = (await izvrsi(page, kod)).at(-1); assert.equal(r.t, 'greska', kod); return [r.l, await page.evaluate((s) => PyPokretac.objasni(s), r.s)]; };
    assert.deepEqual(await red('let a=1;\n\nconsole.log(b);'), [3, 'Ime "b" nije definirano. Provjeri je li napisano jednako kao pri deklaraciji.']);
    assert.equal((await red('let a=1;\nlet a=2;'))[0], ime === 'firefox' ? 0 : 2);
    assert.match((await red('const x=1;\nx=2;'))[1], /const ne može/);
    assert.match((await red('let o;\n\n\no.ime;'))[1], /ne postoji/);
    assert.match((await red('function f(){return f()+1}\nf()'))[1], /bez kraja/);
    if (ime !== 'firefox') assert.match((await red('if(true){\nconsole.log(1);\n'))[1], /zagrada/);
    assert.equal((await red('Promise.resolve().then(()=>{\nthrow Error("kasno")});'))[0], 2);
    if (ime !== 'firefox') assert.match((await red('return 5'))[1], /unutar funkcije/);
    // Previše ispisa ne ruši stranicu
    const mnogo = await izvrsi(page, 'for(let i=0;i<20000;i++)console.log(i)');
    assert.equal(mnogo.filter((x) => x.t === 'ispis').length, 5000); assert.ok(mnogo.some((x) => x.t === 'skraceno'));
    const poplava = (await izvrsi(page, 'const r=Array.from({length:200},()=>Array(30).fill("x".repeat(50)));for(let i=0;i<300;i++)console.table(r)')).filter((x) => x.t === 'tablica' || x.t === 'skraceno');
    assert.ok(poplava.filter((x) => x.t === 'tablica').reduce((n, x) => n + x.r.flat().join('').length, 0) <= 202000, 'tablice imaju granicu'); assert.equal(poplava.filter((x) => x.t === 'skraceno').length, 1);
    console.log('ok izvršavanje', naziv);
    await ctx.close();
  }

  for (const [oznaka, viewport] of [['mob', { width: 390, height: 844 }], ['desk', { width: 1280, height: 800 }]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: oznaka === 'mob' });
    // U WebKitu se Python učeniku ne nudi (test/e2e/python-safari.mjs); ovdje se sklopka podiže da se i dalje provjerava.
    await ctx.addInitScript(() => { globalThis.ducturaPythonUWebKitu = true; });
    const page = await ctx.newPage(), greske = [];
    page.on('pageerror', (e) => greske.push(String(e)));
    await page.goto(cilj['dist/app']); await page.waitForTimeout(1200);
    // Provjera dodatka je zadržana: pokretanje se ne nudi ni dok se još ne zna je li dodatak na uređaju.
    await page.evaluate(() => { const ima = caches.has.bind(caches), ceka = new Promise((r) => { window.pusti = r; }); caches.has = async (n) => { window.provjera = true; await ceka; return ima(n); }; });
    await page.evaluate(() => startPro10('code'));
    const gumb = (n) => page.locator('.proForm10').getByRole('button', { name: n, exact: true });
    const kod = page.getByLabel('Izvorni kod'), stanje = page.locator('.pyStanje'), ispis = page.locator('.pyIspis');
    await kod.waitFor();
    const zadnje = () => page.evaluate(() => structuredClone(doc.strokes.at(-1).media.state));
    await page.waitForFunction(() => window.provjera); assert.ok(await gumb('Pokreni').isDisabled(), 'dok provjera traje');
    assert.equal((await page.locator('.pyDodatak').innerText()).trim(), 'Provjeravam dodatak…'); // WebKit dodaje prazan redak na kraj
    await page.evaluate(() => { window.pusti(); delete caches.has; }); await page.locator('.pyDodatak').getByRole('button', { name: /^Preuzmi dodatak Python/ }).waitFor();
    assert.ok(await gumb('Pokreni').isDisabled(), 'za .py bez dodatka se ne nudi pokretanje');
    // Preuzimanje koje traje vidi se i nakon preimenovanja u .js i natrag.
    const naziv = page.getByLabel('Naziv datoteke', { exact: true }), prije = await naziv.inputValue();
    await page.evaluate(() => { window.pravi = window.fetch; window.fetch = (u, o) => (/dodaci/.test(String(u)) ? new Promise((_, no) => { o.signal.addEventListener('abort', () => no(Error('prekid'))); }) : window.pravi(u, o)); });
    await page.locator('.pyDodatak').getByRole('button', { name: /^Preuzmi dodatak Python/ }).click(); await gumb('Odustani').waitFor();
    await naziv.fill('a.js'); await gumb('Odustani').waitFor({ state: 'hidden' }); assert.ok(await gumb('Pokreni').isEnabled());
    await naziv.fill(prije); await gumb('Odustani').waitFor(); assert.ok(await page.locator('.pyDodatak progress').isVisible());
    await gumb('Odustani').click(); await page.locator('.pyDodatak').getByRole('button', { name: /^Preuzmi dodatak Python/ }).waitFor();
    assert.match(await stanje.innerText(), /prekinuto/); await page.evaluate(() => { window.fetch = window.pravi; });
    const primjer = async (n) => { await page.getByLabel('Primjer', { exact: true }).selectOption({ label: n }); await page.waitForTimeout(100); };

    // Otvaranje tuđeg ili spremljenog koda nikad ne pokreće ništa.
    await page.evaluate(() => { const P = window.Worker; window.brojRadnika = 0; window.Worker = class extends P { constructor(...a) { super(...a); window.brojRadnika++; } }; });
    await primjer('Prosjek i najveća vrijednost');
    assert.equal(await page.evaluate(() => window.brojRadnika), 0);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.proForm10 .f10action')].filter((b) => { const h = b.getBoundingClientRect().height; return h && h < 39.5; }).map((b) => b.textContent)), [], 'gumbi su visoki najmanje 40 px');
    await gumb('Pokreni').click();
    await page.waitForFunction(() => /^Gotovo/.test(document.querySelector('.pyStanje').textContent));
    // (18,2 + 19,5 + 21,1 + 20,4 + 17,8) / 5 = 97 / 5 = 19,40, ručni račun
    assert.equal((await ispis.innerText()).trim(), 'Broj mjerenja: 5\nProsjek: 19.40\nNajveća: 21.1');
    let s = await zadnje();
    assert.equal(s.out.ok, 1); assert.match(s.out.p[0][1], /19\.40/);
    await page.screenshot({ path: join(out, `pokretanje_${oznaka}_ispis.png`) });

    // Izmjena koda briše spremljeni ispis; Poništi ga vraća zajedno s kodom.
    await kod.focus(); await page.keyboard.press('Control+End'); await page.keyboard.type('// x');
    s = await zadnje(); assert.equal(s.out, undefined);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Poništi promjenu' }).click();
    s = await zadnje(); assert.ok(s.out); assert.match(await ispis.innerText(), /19\.40/);

    // Unos: program se ponavlja s istim slučajnim brojevima, pa je tajni broj isti i pogodi se raspolavljanjem.
    await primjer('Pogodi broj (unos)');
    await kod.focus(); await page.keyboard.press('Control+Enter');
    let lo = 1, hi = 20, pogodeno = false;
    for (let i = 0; i < 6 && !pogodeno; i++) {
      await page.locator('.pyUnos:not([hidden]) input').waitFor();
      if (i === 1) await page.screenshot({ path: join(out, `pokretanje_${oznaka}_unos.png`) });
      const x = (lo + hi) >> 1;
      await page.locator('.pyUnos input').fill(String(x)); await page.keyboard.press('Enter');
      await page.waitForFunction((n) => (document.querySelector('.pyIspis').textContent.match(/Pogodi broj/g) || []).length === n && !/^Radi/.test(document.querySelector('.pyStanje').textContent), i + 1);
      const t = await ispis.innerText();
      if (/Točno!/.test(t)) pogodeno = true;
      else if (/Veći je\.\s*$/.test(t)) lo = x + 1; else hi = x - 1;
    }
    assert.ok(pogodeno, 'raspolavljanje pogodi broj od 1 do 20 u najviše 5 pokušaja');

    // Beskonačna petlja: stranica odgovara i Zaustavi je gasi.
    await primjer('Sortiranje i tablica');
    await gumb('Pokreni').click(); await page.locator('.pyTablica table').waitFor();
    assert.equal(await page.locator('.pyTablica tbody tr').last().innerText(), '3\t4\t5\t1 3 5 7 9');
    await page.screenshot({ path: join(out, `pokretanje_${oznaka}_tablica.png`) });
    await kod.fill('console.log("prije petlje");\nwhile(true){}');
    await gumb('Pokreni').click();
    await page.waitForFunction(() => /prije petlje/.test(document.querySelector('.pyIspis').textContent));
    await page.waitForTimeout(1300); assert.match(await stanje.innerText(), /^Radi 1 s/);
    await gumb('Zaustavi').click(); assert.equal(await stanje.innerText(), 'Zaustavljeno');
    assert.ok(await gumb('Pokreni').isEnabled());

    // Pogreška s retkom i skokom na redak
    await kod.fill('const a = [1, 2];\nconsole.log(a.length);\nconsole.log(a.lenght.toFixed(1));\n');
    await gumb('Pokreni').click(); await page.locator('.pyGreska strong').waitFor();
    assert.match(await page.locator('.pyGreska').innerText(), /^Redak 3: TypeError/);
    await page.screenshot({ path: join(out, `pokretanje_${oznaka}_pogreska.png`) });
    await gumb('Prikaži redak 3').click();
    assert.equal(await page.evaluate(() => { const a = document.activeElement; return a.value.slice(a.selectionStart, a.selectionEnd); }), 'console.log(a.lenght.toFixed(1));');

    // Novi kod koji ništa ne ispiše: Zaustavi ne smije spremiti ispis ni pogrešku prethodnog.
    await kod.fill('while(true){}'); await gumb('Pokreni').click(); await page.waitForTimeout(300);
    assert.equal(await ispis.isHidden(), true); assert.equal(await page.locator('.pyGreska').isHidden(), true);
    await gumb('Zaustavi').click(); s = await zadnje(); assert.deepEqual(s.out.p, [], 'spremljen je tuđi ispis');
    // Poruka o lošoj datoteci nestaje kad se program sljedeći put pokrene.
    await page.locator('.proForm10 input[type=file]').setInputFiles({ name: 'x.ipynb', mimeType: 'application/json', buffer: Buffer.from('nije') });
    await page.waitForFunction(() => /nije Jupyter bilježnica/.test(dialog.innerText)); await kod.fill('console.log(1)'); await gumb('Pokreni').click();
    await page.waitForFunction(() => /^Gotovo/.test(document.querySelector('.pyStanje').textContent)); assert.doesNotMatch(await page.locator('#dialog').innerText(), /nije Jupyter bilježnica/);

    // SQL: dodatak se preuzima samo na klik, s vlastite adrese; zatim radi bez mreže.
    // Očekivani redci izračunati su Pythonovim modulom sqlite3 (SQLite 3.53.1) nad istim podacima.
    const zahtjevi = []; page.on('request', (r) => { if (!r.url().startsWith('blob:')) zahtjevi.push(new URL(r.url()).pathname); });
    await primjer('SQL: upiti nad CSV datotekama');
    const preuzmi = page.getByRole('button', { name: 'Preuzmi dodatak SQL (0,75 MB)' });
    await preuzmi.waitFor(); assert.ok(await gumb('Pokreni').isDisabled());
    assert.deepEqual(zahtjevi, [], 'bez klika nema zahtjeva');
    await page.screenshot({ path: join(out, `pokretanje_${oznaka}_dodatak.png`) });
    // Izmijenjena datoteka se odbija i ništa se ne sprema. (WebKit ne presreće zahtjeve uz service worker.)
    if (ime !== 'webkit') {
      await page.route('**/dodaci/**/*.js', (r) => r.fulfill({ body: 'x'.repeat(63692) }));
      await preuzmi.click(); await page.waitForFunction(() => /nije očekivana/.test(document.querySelector('.pyStanje').textContent));
      assert.equal(await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('ductura-dodatak-')).length), 0);
      await page.unroute('**/dodaci/**/*.js');
    }
    zahtjevi.length = 0;
    assert.equal(await preuzmi.evaluate((b) => { b.click(); return document.querySelector('.pyStanje').textContent; }), '', 'stara poruka uz novo preuzimanje'); await gumb('Ukloni dodatak').waitFor();
    assert.deepEqual(zahtjevi, ['/dodaci/sql/1.17.0/sql-wasm.js', '/dodaci/sql/1.17.0/sql-wasm.wasm']);
    // Playwrightov WebKit bez mreže ne učitava ni Blob radnik; tamo je dokaz prazan popis zahtjeva na kraju.
    if (ime !== 'webkit') await ctx.setOffline(true);
    zahtjevi.length = 0;
    await gumb('Pokreni').click(); await page.waitForFunction(() => /^Gotovo/.test(document.querySelector('.pyStanje').textContent));
    const tablice = await page.evaluate(() => [...document.querySelectorAll('.pyTablica table')].map((t) => [...t.rows].map((r) => [...r.cells].map((c) => c.textContent).join('|'))));
    assert.deepEqual(tablice, [
      ['id|ime|smjer', '1|Ana|Informatika', '2|Borna|Informatika', '3|Cvita|Matematika', '4|Dino|Matematika', '5|Ema|Fizika'],
      ['smjer|ispita|prosjek', 'Informatika|3|4', 'Matematika|3|3.67'], ['ime', 'Ema']]);
    await page.screenshot({ path: join(out, `pokretanje_${oznaka}_sql.png`) });
    await kod.fill('CREATE TABLE a(x INTEGER PRIMARY KEY);\nINSERT INTO a VALUES (1),(2);\n-- komentar\nSELECT x\n  FORM a;');
    await gumb('Pokreni').click(); await page.locator('.pyGreska strong').waitFor();
    assert.match(await page.locator('.pyGreska').innerText(), /^Redak 5: SQL: near "a"|^Redak 5: SQL: near "FORM"/);
    assert.match(await ispis.innerText(), /INSERT · promijenjeno redaka: 2/);
    await kod.fill('INSERT INTO ispiti VALUES (9,"x",1,2);\nSELECT * FROM nema;');
    await gumb('Pokreni').click(); await page.waitForFunction(() => /^Redak 2/.test(document.querySelector('.pyGreska').textContent));
    assert.match(await page.locator('.pyGreska').innerText(), /^Redak 2: SQL: no such table: nema\s+Tablica nema ne postoji/);
    // Beskonačan upit se može zaustaviti.
    await kod.fill('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n) SELECT COUNT(*) FROM n;');
    await gumb('Pokreni').click(); await page.waitForTimeout(800); assert.match(await stanje.innerText(), /^Radi/); await gumb('Zaustavi').click();
    assert.equal(await stanje.innerText(), 'Zaustavljeno');
    assert.deepEqual(zahtjevi, [], 'nakon preuzimanja nema zahtjeva');
    await ctx.setOffline(false);
    await gumb('Ukloni dodatak').click(); await preuzmi.waitFor();
    assert.equal(await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('ductura-dodatak-')).length), 0);
    await primjer('Prosjek i najveća vrijednost'); await page.waitForFunction(() => !document.querySelector('.pyPokreni').disabled);

    // Zatvaranje studija gasi program; spremljeni rad se otvara s ispisom, bez novog radnika.
    await kod.fill('console.log("ostaje");'); await gumb('Pokreni').click();
    await page.waitForFunction(() => /^Gotovo/.test(document.querySelector('.pyStanje').textContent));
    await page.getByRole('button', { name: 'U bilježnicu', exact: true }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(out, `pokretanje_${oznaka}_biljeznica.png`) });
    const radnika = await page.evaluate(() => { const n = window.brojRadnika; openPro10('code'); return n; });
    await ispis.waitFor(); assert.match(await ispis.innerText(), /ostaje/);
    assert.equal(await page.evaluate(() => window.brojRadnika), radnika, 'otvaranje ne pokreće kod');
    const sirina = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.querySelector('#dialog').scrollWidth, document.querySelector('#dialog').clientWidth]);
    assert.ok(sirina[0] <= sirina[1] && sirina[2] <= sirina[3], 'vodoravni pomak ' + sirina);
    assert.deepEqual(greske, []);
    console.log('ok sučelje', oznaka);
    await ctx.close();
  }
} finally { await browser.close(); server.kill(); }
