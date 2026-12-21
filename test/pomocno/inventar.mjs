// Inventar globalnih imena klasičnih skripti (P-048, plan Platno, docs/PLAN-PLATNO.md odjeljak 2).
//
// Metoda: svaka klasična skripta iz src/index.html (uz lijene skupine iz #skupine17) parsira se s espree i
// analizira s eslint-scope; estraverse nosi kontekst (imenovane funkcije oko mjesta). Izvještava:
//   1. tuđa pisanja: pisanje imena `let`/`var`/`const` koje je na vrhu deklarirala druga datoteka
//      (`ime = ...`, `ime++`, `window.ime = ...` kad ime nije funkcija); posebno za studio.js i notebook.js
//      (`pisanjaStudioBiljeznica`) i za sve ostale datoteke (`pisanjaOstalih`);
//   2. omote: zamjena globalne funkcije iz druge datoteke (`modal = function...`, `window.download = ...`),
//      i dinamičke zamjene (`window[ime] = ...`, `globalThis[ime] = ...`);
//   3. dodatke na `window`: `window.novo = ...` za ime koje nitko ne deklarira na vrhu.
//
// Stabilnost snimke: stavka se ne veže uz broj retka nego uz (ime, datoteka, kontekst), gdje je kontekst lanac
// imenovanih funkcija oko mjesta (npr. `omotaj`, `(vrh)` bez funkcije), uz broj pojavljivanja. Redak bi se
// mijenjao pri svakom nepovezanom uređivanju iste datoteke i snimka bi se obarala bez razloga.
//
// Pokretanje: node test/pomocno/inventar.mjs            ispis sažetka
//             node test/pomocno/inventar.mjs --json     cijeli inventar kao JSON
//             node test/pomocno/inventar.mjs --zapisi   ažurira test/globalna-imena.json
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import * as eslintScope from 'eslint-scope';
import estraverse from 'estraverse';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SNIMKA = join(root, 'test', 'globalna-imena.json');
const PLATNO = ['studio.js', 'olovka.js', 'notebook.js'];
// Skripte iz index.html čiji je izlaz paket ES modula, a izvor je modul (Platno K6 i K7): naziv skripte -> izvor u src/js.
// Analiza ih vodi pod nazivom skripte (studio.js, notebook.js), kao i prije selidbe, pa snimka ostaje usporediva.
export const IZVORI_PAKETA = { 'studio.js': 'platno/studio.js', 'notebook.js': 'biljeznica/biljeznica.js' };
// Dodatni moduli paketa js/studio.js (Platno K10): dio istog paketa, analiziraju se kao zasebne datoteke ispod naziva `olovka.js`.
// Svaki mora biti prijavljen u DODATNI_MODULI da ga inventar, test mostova i test kuka obuhvate.
export const DODATNI_MODULI = { 'studio.js': { 'olovka.js': 'platno/olovka.js' } };
const SKRIPTE = /<script[^>]* src="js\/([^"?]+\.js)/g;

// Datoteke klasičnih skripti: one iz index.html i lijene skupine; paketi (main.js) nisu izvorne datoteke.
export function popisSkripti(rootDir = root) {
  const html = readFileSync(join(rootDir, 'src', 'index.html'), 'utf8');
  const lazy = JSON.parse(html.match(/id="skupine17">(.*?)<\/script>/s)[1]);
  const lijene = Object.values(lazy).flat().map((p) => p.replace(/^js\//, '').replace(/\?.*$/, ''));
  const neposredne = [...html.matchAll(SKRIPTE)].map((m) => m[1]);
  const imena = new Set([...neposredne, ...lijene]);
  const postoje = new Set(readdirSync(join(rootDir, 'src', 'js')).filter((n) => n.endsWith('.js')));
  for (const n of Object.keys(IZVORI_PAKETA)) postoje.add(n); // izvor je modul u podmapi
  const bundle = [...imena].filter((n) => !postoje.has(n)); // js/main.js: paket modula, bez izvorne datoteke
  return { datoteke: [...imena].filter((n) => postoje.has(n)).sort(), bundle, nenavedene: [...postoje].filter((n) => !imena.has(n)).sort() };
}

function nazivFunkcije(n, p) {
  if (n.type === 'FunctionDeclaration' && n.id) return n.id.name;
  if (n.type === 'FunctionExpression' && n.id) return n.id.name;
  if (!p) return null;
  if (p.type === 'VariableDeclarator' && p.id.type === 'Identifier' && p.init === n) return p.id.name;
  if ((p.type === 'Property' || p.type === 'MethodDefinition' || p.type === 'PropertyDefinition') && !p.computed && p.key.type === 'Identifier' && p.value === n) return p.key.name;
  if (p.type === 'AssignmentExpression' && p.right === n) {
    if (p.left.type === 'Identifier') return p.left.name;
    if (p.left.type === 'MemberExpression' && !p.left.computed && p.left.property.type === 'Identifier') return p.left.property.name;
  }
  return null;
}

const jeFunkcija = (n) => n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';

// Vrhnji opseg izvora: za klasičnu skriptu globalni, za ES modul (ima import ili export) opseg modula, jer su njegova vrhnja imena
// privatna, a nerazriješena imena (`through`) su ona koja čita ili piše kao globale.
export function vrhnjiOpseg(izvor) {
  const analiza = (sourceType) => {
    const ast = espree.parse(izvor, { ecmaVersion: 'latest', sourceType, loc: true, range: true });
    return { ast, globalni: eslintScope.analyze(ast, { ecmaVersion: 2024, sourceType }).globalScope };
  };
  try {
    const { ast, globalni } = analiza('script');
    return { ast, g: globalni, modul: false };
  } catch (e) {
    if (!/'import' and 'export' may appear only with 'sourceType: module'/.test(e.message)) throw e;
    const { ast, globalni } = analiza('module');
    return { ast, g: globalni.childScopes[0], modul: true };
  }
}

// Jedna datoteka: deklaracije na vrhu, pisanja (opseg i window) s kontekstom.
function analizirajDatoteku(ime, izvor) {
  const { ast, g } = vrhnjiOpseg(izvor);
  const deklaracije = new Map(); // ime -> 'function' | 'varijabla'
  for (const v of g.variables) if (v.defs.length) deklaracije.set(v.name, v.defs[0].type === 'FunctionName' ? 'function' : 'varijabla');
  const pisanjaOpsega = new Map(); // Identifier -> {ime, lokalno}
  for (const v of g.variables) for (const r of v.references) if (r.isWrite() && !r.init) pisanjaOpsega.set(r.identifier, { ime: v.name, lokalno: true });
  for (const r of g.through) if (r.isWrite()) pisanjaOpsega.set(r.identifier, { ime: r.identifier.name, lokalno: false });
  const pisanja = []; // {ime, kontekst, vrsta: 'golo'|'window'|'dinamicki', izraz?}
  let otvaraci = null; // imena iz `OPENERS = [...]` (ux13.js): dinamički omot window[name] omata upravo ta imena
  const stog = [];
  estraverse.traverse(ast, {
    fallback: 'iteration',
    enter(n, p) {
      if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.id.name === 'OPENERS' && n.init && n.init.type === 'ArrayExpression') {
        otvaraci = n.init.elements.filter((e) => e && e.type === 'Literal' && typeof e.value === 'string').map((e) => e.value).sort();
      }
      if (jeFunkcija(n)) { const c = nazivFunkcije(n, p); if (c) stog.push(c); n.__pushed = !!c; }
      const kontekst = stog.length ? stog.join('>') : '(vrh)';
      if (n.type === 'Identifier' && pisanjaOpsega.has(n)) {
        const w = pisanjaOpsega.get(n);
        pisanja.push({ ime: w.ime, kontekst, vrsta: 'golo', lokalno: w.lokalno });
      } else if (n.type === 'MemberExpression' && n.object.type === 'Identifier' && (n.object.name === 'window' || n.object.name === 'globalThis') && p) {
        const pisanje = (p.type === 'AssignmentExpression' && p.left === n) || p.type === 'UpdateExpression';
        if (!pisanje) return;
        if (!n.computed && n.property.type === 'Identifier') pisanja.push({ ime: n.property.name, kontekst, vrsta: 'window' });
        else pisanja.push({ ime: null, kontekst, vrsta: 'dinamicki', izraz: izvor.slice(n.property.range[0], n.property.range[1]) });
      }
    },
    leave(n) { if (jeFunkcija(n) && n.__pushed) stog.pop(); },
  });
  for (const w of pisanja) if (w.vrsta === 'dinamicki' && otvaraci && /(^|>)omotaj(>postavi)?$/.test(w.kontekst)) w.imena = otvaraci;
  return { deklaracije, pisanja };
}

const brojeci = (lista, kljuc) => {
  const m = new Map();
  for (const x of lista) { const k = kljuc(x); m.set(k, (m.get(k) || 0) + 1); }
  return m;
};
const poredak = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// izvori: { 'studio.js': '...kod...' }. Vraća inventar u obliku snimke (sortirano, bez brojeva redaka).
export function inventar(izvori) {
  const po = {};
  const deklarirao = new Map(); // ime -> {datoteka, vrsta}
  for (const [f, src] of Object.entries(izvori)) {
    po[f] = analizirajDatoteku(f, src);
    for (const [ime, vrsta] of po[f].deklaracije) if (!deklarirao.has(ime)) deklarirao.set(ime, { datoteka: f, vrsta });
  }
  const tudaPisanja = [], omoti = [], dinamicki = [], dodaci = [];
  for (const [f, { pisanja }] of Object.entries(po)) {
    for (const w of pisanja) {
      if (w.vrsta === 'dinamicki') { dinamicki.push({ datoteka: f, kontekst: w.kontekst, izraz: w.izraz, imena: (w.imena || []).join(' ') }); continue; }
      const d = deklarirao.get(w.ime);
      if (!d) { if (w.vrsta === 'window') dodaci.push({ ime: w.ime, datoteka: f, kontekst: w.kontekst }); continue; }
      if (d.datoteka === f && w.vrsta === 'golo') continue; // pisanje u vlastitu datoteku nije tuđe
      if (d.datoteka === f) continue; // window.X= u datoteci koja X sama deklarira
      const stavka = { ime: w.ime, deklaracija: d.datoteka, pisac: f, kontekst: w.kontekst };
      if (d.vrsta === 'function') omoti.push({ ...stavka, oblik: w.vrsta === 'window' ? 'window' : 'golo' });
      else tudaPisanja.push(stavka);
    }
  }
  const zbij = (lista, polja) => [...brojeci(lista, (x) => JSON.stringify(polja.map((k) => x[k]))).entries()]
    .map(([k, broj]) => ({ ...Object.fromEntries(polja.map((p, i) => [p, JSON.parse(k)[i]])), broj }))
    .sort((a, b) => poredak(polja.map((p) => a[p]).join('|'), polja.map((p) => b[p]).join('|')));
  const tuda = zbij(tudaPisanja, ['ime', 'deklaracija', 'pisac', 'kontekst']);
  const studio = tuda.filter((x) => PLATNO.includes(x.deklaracija));
  const ostali = tuda.filter((x) => !PLATNO.includes(x.deklaracija));
  return {
    pisanaImenaStudioBiljeznica: [...new Set(studio.map((x) => x.ime))].sort(),
    pisanjaStudioBiljeznica: studio,
    pisanjaOstalih: ostali,
    omoti: zbij(omoti, ['ime', 'deklaracija', 'pisac', 'kontekst', 'oblik']),
    dinamickiOmoti: zbij(dinamicki, ['datoteka', 'kontekst', 'izraz', 'imena']),
    dodaciWindow: zbij(dodaci, ['ime', 'datoteka', 'kontekst']),
  };
}

export function ucitajIzvore(rootDir = root) {
  const { datoteke } = popisSkripti(rootDir);
  const dodatni = datoteke.flatMap((f) => Object.entries(DODATNI_MODULI[f] || {}));
  return Object.fromEntries([...datoteke.map((f) => [f, IZVORI_PAKETA[f] || f]), ...dodatni]
    .map(([f, putanja]) => [f, readFileSync(join(rootDir, 'src', 'js', putanja), 'utf8')]));
}

const zbroj = (l) => l.reduce((a, x) => a + x.broj, 0);
export function sazetak(inv) {
  return {
    pisanaImenaStudioBiljeznica: inv.pisanaImenaStudioBiljeznica.length,
    pisanjaStudioBiljeznica: zbroj(inv.pisanjaStudioBiljeznica),
    imenaOstalihPisanaIzTudeDatoteke: new Set(inv.pisanjaOstalih.map((x) => x.ime)).size,
    pisanjaOstalih: zbroj(inv.pisanjaOstalih),
    omotanaImena: new Set(inv.omoti.map((x) => x.ime)).size,
    omoti: zbroj(inv.omoti),
    dinamickiOmoti: zbroj(inv.dinamickiOmoti),
    dodaciWindow: zbroj(inv.dodaciWindow),
  };
}

export const OPIS = 'Snimka inventara globalnih imena klasičnih skripti (docs/PLAN-PLATNO.md odjeljak 2). Bez brojeva redaka: stavka je (ime, datoteka, kontekst) s brojem pojavljivanja. Ažuriranje: node test/pomocno/inventar.mjs --zapisi';

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inv = inventar(ucitajIzvore());
  const arg = process.argv[2];
  if (arg === '--zapisi') {
    writeFileSync(SNIMKA, JSON.stringify({ opis: OPIS, sazetak: sazetak(inv), ...inv }, null, 1) + '\n');
    console.log('Zapisano: test/globalna-imena.json', sazetak(inv));
  } else if (arg === '--json') console.log(JSON.stringify(inv, null, 1));
  else console.log(sazetak(inv));
}
