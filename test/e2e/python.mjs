#!/usr/bin/env node
// Python u studiju Programiranje: preuzimanje dodatka na klik, rad bez mreže, izolacija, unos, grafikon, IPYNB i Zaustavi.
// Pokretanje: npm run build && CHROME=/usr/bin/google-chrome node test/e2e/python.mjs   (PORT, inače slobodna vrata)
// PREGLEDNIK=firefox ili webkit pokreće isto u drugom pregledniku. Bez dodataka u dist/app (build bez mreže) test pada.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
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
// Svaki prolaz ima svoj preglednik: Pyodide zauzme stotine megabajta, a drugi prolaz ne smije naslijediti memoriju prvoga.
// Ništa se ne ponavlja. Kad preglednik ili stranica padne, Playwright javi samo da je cilj zatvoren: ispiši što je palo i gdje.
let browser, korak = 'pokretanje', zatvaram = false;
const otvori = () => pw[ime].launch(ime === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const zatvori = async () => { zatvaram = true; await browser?.close(); };

try {
  for (const [oznaka, viewport] of [['mob', { width: 390, height: 844 }], ['desk', { width: 1280, height: 800 }]]) {
    browser = await otvori(); zatvaram = false; korak = oznaka + ' otvaranje';
    browser.on('disconnected', () => { if (!zatvaram) console.error(`PAD preglednika (${ime}) kod: ${korak}`); });
    const ctx = await browser.newContext({ viewport, hasTouch: oznaka === 'mob' });
    // U WebKitu se Python učeniku ne nudi (test/e2e/python-safari.mjs); ovdje se sklopka podiže da se i dalje provjerava.
    await ctx.addInitScript(() => { globalThis.ducturaPythonUWebKitu = true; });
    const page = await ctx.newPage(), greske = [], zahtjevi = [];
    page.on('crash', () => console.error(`PAD stranice (${ime}) kod: ${korak}`));
    page.on('pageerror', (e) => greske.push(String(e)));
    await page.goto(`http://127.0.0.1:${port}/index.html`); await page.waitForTimeout(1500);
    await page.evaluate(() => startPro10('code'));
    const gumb = (n) => page.locator('.proForm10').getByRole('button', { name: n, exact: true });
    const kod = page.getByLabel('Izvorni kod'), stanje = page.locator('.pyStanje'), ispis = page.locator('.pyIspis'), greska = page.locator('.pyGreska');
    await kod.waitFor();
    // Zahtjevi se broje tek kad je provjera nove inačice (sw.js) gotova: na sporom računalu stigne nakon otvaranja studija.
    await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; await reg.update(); });
    ctx.on('request', (r) => { if (!/^(blob|data):/.test(r.url())) zahtjevi.push(new URL(r.url()).pathname); });
    const primjer = async (n) => { korak = `${oznaka} ${n}`; await page.getByLabel('Primjer', { exact: true }).selectOption({ label: n }); await page.waitForTimeout(150); };
    const kraj = (uzorak = /^(Gotovo|Prekinuto|Pogreška)/) => page.waitForFunction((u) => new RegExp(u).test(document.querySelector('.pyStanje').textContent), uzorak.source, { timeout: 120000 });
    // Što učenik vidi nakon pokretanja; ulazi u poruku svakog pada, da se zna pravi razlog.
    const sadrzaj = () => page.evaluate(() => ['.pyStanje', '.pyGreska', '.pyIspis', '.pyDodatak'].map((q) => q + ': ' + document.querySelector(q).innerText.slice(0, 1500)).join('\n'));
    const preuzeto = (n) => gumb(n).waitFor({ timeout: 60000 }).catch(async () => assert.fail('preuzimanje nije završilo\n' + await sadrzaj()));
    // Natpis prethodnog pokretanja ne smije proći kao kraj novoga, a pogreška je kraj samo kad je test očekuje.
    const pokreni = async (tekst, pogreska = false) => {
      if (tekst !== undefined) korak = `${oznaka} program: ${tekst.trim().slice(0, 60)}`;
      if (tekst !== undefined) await kod.fill(tekst);
      await stanje.evaluate((n) => { n.textContent = 'prije pokretanja'; }); await gumb('Pokreni').click();
      await kraj().catch(async () => assert.fail('pokretanje nije završilo\n' + await sadrzaj()));
      assert.match(await stanje.innerText(), pogreska ? /^(Prekinuto|Pogreška)/ : /^Gotovo/, await sadrzaj());
      return (await ispis.innerText()).trim();
    };
    const slika = async (n) => {
      if (oznaka === 'mob') await page.locator('.pyPokreni').scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(out, `python_${oznaka}_${n}.png`) });
    };

    // Bez klika nema preuzimanja; gumb pokazuje veličinu.
    await primjer('Python: prosjek ocjena (unos)');
    await gumb('Preuzmi dodatak Python (13,4 MB)').waitFor();
    assert.ok(await gumb('Pokreni').isDisabled()); assert.deepEqual(zahtjevi, []);
    await slika('dodatak');
    await gumb('Preuzmi dodatak Python (13,4 MB)').click();
    await preuzeto('Preuzmi dodatak s paketima (17,1 MB)');
    assert.deepEqual(zahtjevi.splice(0), ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip'].map((f) => '/dodaci/python/314.0.8/' + f));

    // Unos: (5 + 4 + 3) / 3 = 4, ručni račun. Program se nakon svakog unosa ponavlja.
    await gumb('Pokreni').click();
    for (const v of ['5', '4', '3', '']) {
      await kraj(/^Program čeka unos/); await page.locator('.pyUnos input').fill(v);
      if (v === '3') await slika('unos');
      await gumb('Unesi').click(); await page.waitForFunction(() => document.querySelector('.pyUnos').hidden);
    }
    await kraj(); assert.match(await ispis.innerText(), /Broj ocjena: 3\nProsjek: 4\.00/, `stanje: ${await stanje.innerText()} | greška: ${await greska.innerText()}`);

    // Pogreške: redak i objašnjenje; paket kojeg nema na uređaju upućuje na dodatak.
    await pokreni('x = 1\n\ndef f(a):\n    return a / 0\n\nf(x)\n', true);
    assert.match(await greska.innerText(), /^Redak 4: Python: ZeroDivisionError: division by zero\s+Dijeli se s nulom/);
    await slika('pogreska');
    await pokreni('for i in range(3)\n    print(i)\n', true); assert.match(await greska.innerText(), /^Redak 1: Python: SyntaxError: expected ':'\s+Na kraju retka/);
    await pokreni('print(1)\nimport numpy\n', true); assert.match(await greska.innerText(), /^Redak 2: .*numpy'\s+Paket numpy je u dodatku/);
    await pokreni('def f(): return f()\nf()\n', true); assert.match(await greska.innerText(), /RecursionError/);
    assert.equal(await pokreni('import sys\nprint("ž", end="")\nprint("€")\nsys.stderr.write("upozorenje")\nsys.exit()\n'), 'ž€\nupozorenje');

    // Izolacija: iz Pythona se ne vide radovi, predmemorija, mreža ni stranica.
    zahtjevi.length = 0;
    const vidi = JSON.parse(await pokreni(`import js, json, pyodide_js
from pyodide.code import run_js
v = {}
for n in ['indexedDB','caches','XMLHttpRequest','WebSocket','importScripts','Worker','navigator','postMessage','BroadcastChannel','Blob','Response','FontFace']:
    v[n] = hasattr(js, n)
def proba(n, f):
    try:
        f(); v[n] = True
    except BaseException as e:
        v[n] = False
proba('eval', lambda: run_js('1+1'))
proba('Function', lambda: js.Function.new('return 1'))
proba('konstruktor', lambda: js.Object.getPrototypeOf(js.Object).constructor('return 1'))
proba('blob', lambda: js.URL.createObjectURL)
def url():
    import urllib.request
    urllib.request.urlopen('http://127.0.0.1:${port}/index.html', timeout=2)
proba('urllib', url)
from pyodide.http import open_url
proba('open_url', lambda: open_url('http://127.0.0.1:${port}/index.html'))
js.fetch('http://127.0.0.1:${port}/index.html')
js.fetch('http://127.0.0.1:${port}/sw.js')
print(json.dumps(v))
`));
    assert.deepEqual(Object.entries(vidi).filter(([, x]) => x), []); assert.equal(Object.keys(vidi).length, 18);
    assert.deepEqual(zahtjevi, [], 'Python ne može poslati zahtjev');

    // Paketi, zatim sve bez mreže.
    await gumb('Preuzmi dodatak s paketima (17,1 MB)').click(); await preuzeto('Ukloni dodatak s paketima');
    zahtjevi.length = 0;
    if (ime !== 'webkit') await ctx.setOffline(true); // vidi pokretanje.mjs
    // Pravac: statistics.linear_regression (Python 3) nad istim podacima daje nagib 1.93143 i odsječak 0.12.
    await primjer('Python: pravac kroz mjerenja');
    assert.equal(await pokreni(), 'Nagib: 1.931 cm/N\nOdsječak: 0.120 cm');
    const img = page.locator('.pySlika'); assert.equal(await img.count(), 1); assert.equal(await img.getAttribute('alt'), 'Grafikon: Produljenje opruge');
    const mjere = await img.evaluate(async (i) => { await i.decode(); return [i.naturalWidth, i.naturalHeight]; });
    assert.ok(mjere[0] >= 600 && mjere[1] >= 450, String(mjere));
    await slika('grafikon');
    // Grafikon je spremljen u okviru i vidi se na slici koja ide u bilježnicu.
    const okvir = await page.evaluate(async () => {
      const s = doc.strokes.at(-1).media.state, c = document.createElement('canvas'); c.width = 600; c.height = 360;
      const g = c.getContext('2d'); let plavih = 0;
      for (let k = 0; k < 20 && !plavih; k++) {
        Pro10.paint(g, 'code', s); await new Promise((r) => setTimeout(r, 100));
        const d = g.getImageData(0, 41, 600, 319).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 80 && d[i + 2] > 140) plavih++;
      }
      return { plavih, vrste: s.out.p.map((x) => x[0]), bajtova: JSON.stringify(s.out).length };
    });
    assert.ok(okvir.plavih > 50, 'točke mjerenja se vide'); assert.deepEqual(okvir.vrste, ['o', 's']); assert.ok(okvir.bajtova < 130000);

    // Font Humor Sans se ne objavljuje: kotač je potpun po svom popisu, a xkcd() crta drugim fontom.
    const xkcd = (await pokreni(`import importlib.metadata as m, os
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
d = m.distribution('matplotlib')
print([str(f) for f in d.files if not os.path.exists(f.locate())], any('Humor' in f.name for f in fm.fontManager.ttflist), any('Humor' in str(f) for f in d.files), 'Humor-Sans.ttf' in d.read_text('IZMJENE.txt'))
with plt.xkcd():
    plt.plot([1, 2, 3], [2, 1, 3])
    plt.title('Skica')
    plt.show()
`)).split('\n');
    // matplotlib sam javlja da nema nijednog fonta sa svog popisa za xkcd(); Humor Sans na tom popisu nije.
    assert.deepEqual(xkcd.filter((r) => !/^findfont: Font family '(xkcd|xkcd Script|Comic Neue|Comic Sans MS)' not found\.$/.test(r)), ['[] False False True']);
    assert.equal(await img.count(), 1); await slika('xkcd');

    // Bez oglednih podataka: stil, matematički zapis i sažetak rade, a get_sample_data kaže da datoteke nema.
    assert.equal(await pokreni(`import matplotlib.pyplot as plt
with plt.style.context('ggplot'):
    plt.plot([1, 2, 3], [1, 4, 9], label=r'$x^2$')
    plt.title(r'$\\frac{\\alpha}{\\sqrt{x}} + \\sum_{i=1}^{n} i$')
    plt.legend()
    plt.show()
print(len(plt.style.available) > 20)
`), 'True');
    assert.equal(await img.count(), 1); await slika('stil');
    await pokreni("from matplotlib.cbook import get_sample_data\nget_sample_data('grace_hopper.jpg')\n", true);
    assert.match(await greska.innerText(), /FileNotFoundError[\s\S]*Ogledni podaci matplotliba nisu u dodatku/);

    // Ćelije i pandas: srednje vrijednosti izračunate su modulom statistics: A 6.3, B 11.15.
    await primjer('Python: tablica iz CSV datoteke'); await pokreni();
    const tablice = await page.evaluate(() => [...document.querySelectorAll('.pyTablica table')].map((t) => [...t.rows].map((r) => [...r.cells].map((c) => c.textContent).join('|'))));
    assert.equal(tablice.length, 2, await sadrzaj()); assert.equal(tablice[0].length, 9); assert.equal(tablice[0][1], '0|1|Grad A|1.5');
    assert.deepEqual(tablice[1], ['|mean|min|max', 'Grad A|6.3|1.5|12.4', 'Grad B|11.15|8.9|14.8']); assert.equal(await img.count(), 1);
    await slika('tablica');

    // IPYNB: otvaranje ne pokreće ništa, a ćelije rade.
    await page.evaluate(() => { const P = window.Worker; window.brojRadnika = 0; window.Worker = class extends P { constructor(...a) { super(...a); window.brojRadnika++; } }; });
    const nb = { nbformat: 4, nbformat_minor: 5, metadata: { language_info: { name: 'python' } }, cells: [
      { cell_type: 'markdown', source: 'Vježba' }, { cell_type: 'code', source: '%matplotlib inline\nimport numpy as np\na = np.arange(4)\na.sum()', outputs: [] }, { cell_type: 'code', source: 'a * 2' }] };
    await page.locator('.proForm10 input[type=file]').first().setInputFiles({ name: 'vjezba.ipynb', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(nb)) });
    await page.waitForFunction(() => /arange/.test(document.querySelector('.f10code').value));
    assert.equal(await page.evaluate(() => window.brojRadnika), 0);
    assert.match(await pokreni(), /^(np\.int(32|64)\(6\)|6)\narray\(\[0, 2, 4, 6\]\)$/);

    // WebKit katkad sam prekine Pyodide (viđeno pri uvozu pandasa): program se jednom pokrene iznova, a drugi put piše što se dogodilo.
    // `kod` i `paket` su broj radnika koji se prekinu pri pokretanju programa, odnosno već pri pripremi; `drzi` čeka window.prekini().
    const prekidi = (p) => page.evaluate((p) => {
      window.pravi ??= window.Worker; Object.assign(window, { pokretanja: 0, zivih: 0, prekinutih: 0 });
      window.Worker = class extends window.pravi {
        constructor(...a) { super(...a); window.zivih++; }
        terminate() { if (!this.ugasen) { this.ugasen = true; window.zivih--; } super.terminate(); }
        prekid() { const javi = (data) => this.onmessage?.({ data, preventDefault() {} }); if (this.ugasen) return; window.prekinutih++; if (this.pokrenut) javi({ t: 'ispis', v: 'e', s: 'napola' }); javi({ t: 'greska', s: "Python je stao: access to a null reference (evaluating 'x')", l: 0 }); }
        postMessage(m, ...a) {
          const vrsta = m?.kod !== undefined ? 'kod' : m?.paket ? 'paket' : '';
          if (vrsta === 'kod') { window.pokretanja++; this.pokrenut = true; }
          if (!vrsta || !(p[vrsta]-- > 0)) return super.postMessage(m, ...a);
          if (p.drzi) window.prekini = () => this.prekid(); else setTimeout(() => this.prekid(), 0);
        }
      };
      window.postavi = (q) => Object.assign(p, q);
    }, p);
    const broj = (n) => page.evaluate((n) => window[n], n);
    const upisi = async (v) => { await page.locator('.pyUnos input').fill(v); await gumb('Unesi').click(); };
    await prekidi({ kod: 1 }); assert.equal(await pokreni('print("cijelo")'), 'cijelo'); assert.equal(await broj('pokretanja'), 2);
    await prekidi({ kod: 9 }); await pokreni('print("cijelo")', true); assert.equal(await broj('pokretanja'), 2);
    assert.match(await greska.innerText(), /To nije pogreška u tvom kodu/);
    await prekidi({}); await pokreni('1/0', true); assert.equal(await broj('pokretanja'), 1, 'obična pogreška se ne ponavlja');
    // Prekid već pri učitavanju, prije nego što je program i počeo.
    await prekidi({ paket: 1 }); assert.equal(await pokreni('print("cijelo")'), 'cijelo'); assert.equal(await broj('zivih'), 0);
    // Dok program čeka unos, u pozadini se priprema radnik za nastavak: i njegov prekid se nadoknadi, s istim unosima.
    const cekaUnos = async (q, pripravni = 1) => {
      korak = `${oznaka} čeka unos ${JSON.stringify(q)}`;
      await prekidi({}); await kod.fill('a = input("a")\nprint("dobio", a)\nb = input("b")\nprint(a, b, "kraj")\n');
      await gumb('Pokreni').click(); await page.waitForFunction(() => window.pokretanja === 1); await page.evaluate((q) => window.postavi(q), q);
      await kraj(/^Program čeka unos/); await page.waitForFunction((n) => window.prekinutih === n, pripravni, { timeout: 60000 });
    };
    if (oznaka === 'desk') { // ne ovisi o veličini zaslona
    await cekaUnos({ paket: 1 }); await upisi('1'); await kraj(/^Program čeka unos/).catch(async () => assert.fail('nastavak nakon prekida stoji\n' + await sadrzaj()));
    assert.equal(await ispis.innerText().then((t) => t.trim()), 'a 1\ndobio 1'); await upisi('2'); await kraj(/^Gotovo/);
    assert.match(await ispis.innerText(), /1 2 kraj/); assert.equal(await broj('zivih'), 0);
    // Zaustavi na unosu nakon tog prekida, i odmah nakon ponovnog pokretanja: ništa se ne pokrene naknadno.
    const miruje = async (sto) => { korak = `${oznaka} ${sto}`; await page.waitForTimeout(1500); assert.equal(await stanje.innerText(), 'Zaustavljeno', sto); assert.equal(await broj('zivih'), 0, sto); };
    await cekaUnos({ paket: 1 }); await gumb('Zaustavi').click(); await miruje('Zaustavi na unosu');
    await cekaUnos({ paket: 1 }); await page.locator('.pyUnos input').fill('1');
    await page.evaluate(() => { const g = (n) => [...document.querySelectorAll('.proForm10 button')].find((b) => b.textContent === n); g('Unesi').click(); setTimeout(() => g('Zaustavi').click(), 0); }); await miruje('Zaustavi uz nastavak');
    await prekidi({ kod: 1, drzi: true }); await kod.fill('while True:\n    pass\n'); await gumb('Pokreni').click(); await page.waitForFunction(() => window.pokretanja === 1);
    await page.evaluate(() => { window.prekini(); [...document.querySelectorAll('.proForm10 button')].find((b) => b.textContent === 'Zaustavi').click(); }); await miruje('Zaustavi odmah nakon prekida');
    }
    await page.evaluate(() => { window.Worker = window.pravi; });

    // Tablice poslane mimo prikaza ćelije imaju istu granicu, a Zaustavi se za to vrijeme može kliknuti.
    await kod.fill('import _ductura_js as j\nfor i in range(300):\n    j.tablica(["c"]*32, [["x"*50]*32]*200, 200)\nwhile True:\n    pass\n'); await gumb('Pokreni').click();
    await page.waitForFunction(() => /predugačak/.test(document.querySelector('.pyIspis').textContent), null, { timeout: 60000 });
    assert.ok(await page.evaluate(() => document.querySelectorAll('.pyTablica td').length) <= 20000);
    await gumb('Zaustavi').click({ timeout: 5000 }); assert.equal(await stanje.innerText(), 'Zaustavljeno');

    // Beskonačna petlja se zaustavi; sljedeće pokretanje radi.
    await kod.fill('print("start")\nwhile True:\n    pass\n'); await gumb('Pokreni').click();
    await page.waitForFunction(() => /start/.test(document.querySelector('.pyIspis').textContent), null, { timeout: 60000 });
    await gumb('Zaustavi').click(); assert.equal(await stanje.innerText(), 'Zaustavljeno');
    assert.equal(await pokreni('print(sum(range(101)))'), '5050');
    assert.deepEqual(zahtjevi, [], 'nakon preuzimanja nema mreže'); await ctx.setOffline(false);

    await gumb('Ukloni dodatak s paketima').click(); await gumb('Preuzmi dodatak s paketima (17,1 MB)').waitFor();
    // Dodatak uklonjen dok program čeka unos ili radi: piše zašto nema nastavka, a sat stane.
    const bezNastavka = async () => {
      await kraj(/^(Prekinuto|Pogreška)/); const s = await stanje.innerText(); assert.match(await greska.innerText(), /dodatak uklonjen/);
      await page.waitForTimeout(1500); assert.equal(await stanje.innerText(), s); assert.equal(await broj('zivih'), 0); assert.ok(await gumb('Zaustavi').isDisabled());
    };
    const ukloni = async () => { await gumb('Ukloni dodatak').click(); await gumb('Preuzmi dodatak Python (13,4 MB)').waitFor(); };
    if (oznaka === 'desk') {
    await cekaUnos({}, 0); await ukloni(); await upisi('1'); await bezNastavka();
    await gumb('Preuzmi dodatak Python (13,4 MB)').click(); await preuzeto('Preuzmi dodatak s paketima (17,1 MB)');
    await prekidi({ kod: 1, drzi: true }); await kod.fill('while True:\n    pass\n'); await gumb('Pokreni').click(); await page.waitForFunction(() => window.pokretanja === 1, null, { timeout: 60000 });
    await ukloni(); await page.evaluate(() => window.prekini()); await bezNastavka();
    } else await ukloni();
    assert.deepEqual(await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('ductura-dodatak-'))), []);
    assert.deepEqual(greske, []);
    console.log('ok python', oznaka);
    await ctx.close(); await zatvori();
  }
} finally { await zatvori(); server.kill(); }
