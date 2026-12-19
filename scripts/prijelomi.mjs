#!/usr/bin/env node
// P-031: svodi sve @media upite u CSS-u na nekoliko kanonskih prijeloma.
//
//   node scripts/prijelomi.mjs                      prepisuje src/css/*.css (idempotentno)
//   node scripts/prijelomi.mjs --provjera           samo izvještaj; izlaz 1 ako ostane nekanonski upit
//   node scripts/prijelomi.mjs <mapa|datoteka> ...  isto nad drugim putanjama (npr. nakon P-050)
//
// Kanonski prijelomi (tablica je u docs/PRIJELOMI.md):
//   širina: 380 (uski mobitel), 735 (veliki mobitel i mali tablet), 850 (uspravni tablet), 1050 (vodoravni tablet), 1280 (uski stolni)
//   visina: 370 (vrlo niski vodoravni mobitel), 500 (niski vodoravni mobitel), 700 (niski uspravni mobitel), 800 (visoki zaslon)
// Upit s drugom vrijednošću preslikava se na najbliži prijelom prema PRAGOVIMA niže.
// max-X: V -> C. min-X: V -> C' + 1, gdje je C' prijelom za V - 1 (komplement upita max-X: V - 1),
// pa par max-width:735 / min-width:736 ostaje komplementaran.
// Susjedni @media blokovi s istim upitom spajaju se u jedan (samo kad među njima nema ničega drugog,
// pa redoslijed kaskade ostaje isti). Nema ovisnosti: vlastiti parser koji poznaje komentare,
// stringove i zagrade (url(data:...;base64,...)).
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SIRINE = [380, 735, 850, 1050, 1280];
export const VISINE = [370, 500, 700, 800];
// [najveća vrijednost koja ide na prijelom, prijelom]; zadnji red hvata sve veće.
export const PRAGOVI = {
  width: [[557, 380], [792, 735], [920, 850], [1165, 1050], [Infinity, 1280]],
  height: [[435, 370], [600, 500], [760, 700], [Infinity, 800]],
};

const kanonski = (os, v) => PRAGOVI[os].find(([gore]) => v <= gore)[1];
const sviPrijelomi = (os) => (os === 'width' ? SIRINE : VISINE);
const jeKanonskaVrijednost = (vrsta, os, v) => (vrsta === 'max' ? sviPrijelomi(os).includes(v) : sviPrijelomi(os).includes(v - 1));

// ---------- parser ----------
// Dijeli tijelo na čvorove: { t: 'tekst', raw } ili { t: 'pravilo', prelude, body }.
function preskoci(s, i) {
  // Vraća indeks iza komentara ili stringa koji počinje na i, ili i ako ga nema.
  const c = s[i];
  if (c === '/' && s[i + 1] === '*') {
    const e = s.indexOf('*/', i + 2);
    return e < 0 ? s.length : e + 2;
  }
  if (c === '"' || c === "'") {
    let j = i + 1;
    while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1;
    return j + 1;
  }
  return i;
}

function nadiZatvaranje(s, i) {
  // i je indeks iza '{'; vraća indeks odgovarajuće '}'.
  let dubina = 1;
  let j = i;
  while (j < s.length) {
    const k = preskoci(s, j);
    if (k !== j) { j = k; continue; }
    if (s[j] === '{') dubina++;
    else if (s[j] === '}' && --dubina === 0) return j;
    j++;
  }
  throw new Error('Nezatvorena zagrada { u CSS-u');
}

export function razdvoji(s) {
  const cvorovi = [];
  let pocetak = 0;
  let i = 0;
  let zagrade = 0;
  while (i < s.length) {
    const k = preskoci(s, i);
    if (k !== i) { i = k; continue; }
    const c = s[i];
    if (c === '(') zagrade++;
    else if (c === ')') zagrade = Math.max(0, zagrade - 1);
    else if (!zagrade && c === ';') {
      cvorovi.push({ t: 'tekst', raw: s.slice(pocetak, i + 1) });
      pocetak = i + 1;
    } else if (!zagrade && c === '{') {
      const kraj = nadiZatvaranje(s, i + 1);
      cvorovi.push({ t: 'pravilo', prelude: s.slice(pocetak, i), body: s.slice(i + 1, kraj) });
      pocetak = kraj + 1;
      i = kraj;
    }
    i++;
  }
  if (pocetak < s.length) cvorovi.push({ t: 'tekst', raw: s.slice(pocetak) });
  return cvorovi;
}

const slozi = (cvorovi) => cvorovi.map((c) => (c.t === 'tekst' ? c.raw : `${c.prelude}{${c.body}}`)).join('');
const MEDIA = /^((?:\s|\/\*[\s\S]*?\*\/)*)(@media)(\s*)([\s\S]*?)(\s*)$/i;

// ---------- upiti ----------
const OSOBINA = /\(\s*(?:(min|max)-)?(width|height)\s*:\s*([0-9.]+)\s*px\s*\)/gi;
const BILO_KOJA_MJERA = /\(\s*[^)]*\b(?:width|height)\b[^)]*\)/gi;

export const normaliziraj = (q) => q.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*:\s*/g, ':').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*,\s*/g, ', ').trim().toLowerCase();

// Rastavlja popis upita na zareze izvan zagrada.
function popisUpita(q) {
  const out = [];
  let d = 0;
  let od = 0;
  for (let i = 0; i < q.length; i++) {
    if (q[i] === '(') d++;
    else if (q[i] === ')') d--;
    else if (q[i] === ',' && !d) { out.push(q.slice(od, i)); od = i + 1; }
  }
  out.push(q.slice(od));
  return out;
}

// Preslikava jedan upit (bez zareza). Vraća { tekst, greska }.
function preslikajUpit(q) {
  const mjere = q.match(BILO_KOJA_MJERA) ?? [];
  const razumljive = q.match(OSOBINA) ?? [];
  if (mjere.length !== razumljive.length) return { tekst: q, greska: `ručno (mjera koja nije <min|max>-<width|height> u px): ${normaliziraj(q)}` };
  const granice = {};
  const tekst = q.replace(OSOBINA, (m, vrsta = '', os, broj) => {
    os = os.toLowerCase();
    vrsta = vrsta.toLowerCase();
    let v = Number(broj);
    if (vrsta === 'min') v = kanonski(os, v - 1) + 1;
    else if (vrsta === 'max') v = kanonski(os, v);
    else return m; // točna širina/visina: ne diramo, javlja se kao nekanonski
    granice[`${vrsta}-${os}`] = v;
    return m.replace(broj, String(v));
  });
  for (const os of ['width', 'height']) {
    if (granice[`min-${os}`] !== undefined && granice[`max-${os}`] !== undefined && granice[`min-${os}`] > granice[`max-${os}`]) {
      return { tekst: q, greska: `prazan raspon nakon preslikavanja: ${normaliziraj(q)} (dodaj iznimku ili promijeni PRAGOVE)` };
    }
  }
  return { tekst, greska: null };
}

export function preslikajUpite(q) {
  const greske = [];
  const dijelovi = popisUpita(q).map((d) => {
    const r = preslikajUpit(d);
    if (r.greska) greske.push(r.greska);
    return r.tekst;
  });
  // Isti upit u popisu ne treba dvaput.
  const vidjeno = new Set();
  const jedinstveni = dijelovi.filter((d) => { const k = normaliziraj(d); if (vidjeno.has(k)) return false; vidjeno.add(k); return true; });
  return { tekst: jedinstveni.join(','), greske };
}

// Je li upit već kanonski? Vraća popis razloga (prazan = kanonski).
export function nekanonskiRazlozi(q) {
  const razlozi = [];
  for (const d of popisUpita(q)) {
    const mjere = d.match(BILO_KOJA_MJERA) ?? [];
    const razumljive = [...d.matchAll(OSOBINA)];
    if (mjere.length !== razumljive.length) razlozi.push('mjera koja nije u px ili nije <min|max>-<width|height>');
    for (const [, vrsta = '', os, broj] of razumljive) {
      const v = Number(broj);
      if (!vrsta) razlozi.push(`točna mjera ${os}:${v}px`);
      else if (!jeKanonskaVrijednost(vrsta.toLowerCase(), os.toLowerCase(), v)) razlozi.push(`${vrsta.toLowerCase()}-${os.toLowerCase()}:${v}px`);
    }
  }
  return razlozi;
}

// ---------- prolaz nad tijelom ----------
function obradiTijelo(s, ctx) {
  const cvorovi = razdvoji(s);
  for (const c of cvorovi) {
    if (c.t !== 'pravilo') continue;
    c.body = obradiTijelo(c.body, ctx);
    const m = MEDIA.exec(c.prelude);
    if (!m) continue;
    const [, lead, kw, razmak, upit, rep] = m;
    ctx.upiti.push(normaliziraj(upit));
    const r = preslikajUpite(upit);
    r.greske.forEach((g) => ctx.greske.add(g));
    const novi = r.greske.length ? upit : r.tekst;
    c.prelude = `${lead}${kw}${razmak}${novi}${rep}`;
    c.kljuc = normaliziraj(novi);
    c.lead = lead;
  }
  // Spajanje susjednih blokova s istim upitom (među njima nema teksta ni komentara).
  const out = [];
  for (const c of cvorovi) {
    const p = out[out.length - 1];
    if (c.kljuc && p && p.kljuc === c.kljuc && !/\S/.test(c.lead)) {
      const kraj = p.body.trimEnd();
      p.body = /[};]$/.test(kraj) || !kraj ? p.body + c.body : `${kraj};${c.body}`;
      ctx.spojeno++;
    } else out.push(c);
  }
  return slozi(out);
}

export function obradi(css) {
  const ctx = { upiti: [], greske: new Set(), spojeno: 0 };
  let tekst = css;
  // Dok se ne ustali (spajanje može otkriti nove susjede).
  for (let i = 0; i < 5; i++) {
    const sljedeci = obradiTijelo(tekst, ctx);
    if (sljedeci === tekst) break;
    tekst = sljedeci;
  }
  return { css: tekst, greske: [...ctx.greske], spojeno: ctx.spojeno };
}

export function popisUpitaIzCssa(css) {
  const ctx = { upiti: [], greske: new Set(), spojeno: 0 };
  obradiTijelo(css, ctx); // samo za popis; rezultat se odbacuje
  return ctx.upiti;
}

// ---------- CLI ----------
function datoteke(putanje) {
  return putanje.flatMap((p) => (statSync(p).isDirectory() ? readdirSync(p).filter((f) => extname(f) === '.css').sort().map((f) => join(p, f)) : [p]));
}

function brojiPo(upiti) {
  const m = new Map();
  for (const u of upiti) m.set(u, (m.get(u) ?? 0) + 1);
  return m;
}

function izvjestaj(naslov, brojevi) {
  console.log(`${naslov}: ${brojevi.size} različitih upita, ${[...brojevi.values()].reduce((a, b) => a + b, 0)} blokova`);
  for (const [q, n] of [...brojevi].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    const r = nekanonskiRazlozi(q);
    console.log(`  ${String(n).padStart(3)}  ${q}${r.length ? `   <-- nekanonski (${[...new Set(r)].join(', ')})` : ''}`);
  }
}

export function pokreni(argv) {
  const provjera = argv.includes('--provjera');
  const korijen = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const putanje = argv.filter((a) => !a.startsWith('--'));
  const popis = datoteke(putanje.length ? putanje : [join(korijen, 'src', 'css')]);
  const prije = [];
  const poslije = [];
  const greske = new Set();
  let izmijenjeno = 0;
  let spojeno = 0;
  for (const f of popis) {
    const izvor = readFileSync(f, 'utf8');
    prije.push(...popisUpitaIzCssa(izvor));
    if (provjera) { poslije.push(...popisUpitaIzCssa(izvor)); continue; }
    const r = obradi(izvor);
    r.greske.forEach((g) => greske.add(`${f}: ${g}`));
    spojeno += r.spojeno;
    if (r.css !== izvor) { writeFileSync(f, r.css); izmijenjeno++; }
    poslije.push(...popisUpitaIzCssa(r.css));
  }
  const nekanonskih = [...brojiPo(poslije).keys()].filter((q) => nekanonskiRazlozi(q).length).length;
  if (provjera) {
    izvjestaj('Upiti', brojiPo(prije));
    console.log(nekanonskih ? `\nNekanonskih upita: ${nekanonskih}. Pokreni: node scripts/prijelomi.mjs` : '\nSvi upiti su kanonski.');
    return nekanonskih ? 1 : 0;
  }
  izvjestaj('Prije', brojiPo(prije));
  izvjestaj('Poslije', brojiPo(poslije));
  console.log(`\nDatoteka: ${popis.length}, izmijenjeno: ${izmijenjeno}, spojenih blokova: ${spojeno}`);
  greske.forEach((g) => console.error('UPOZORENJE ' + g));
  return greske.size || nekanonskih ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(pokreni(process.argv.slice(2)));
