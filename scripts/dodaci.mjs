#!/usr/bin/env node
// Dodaci za izvršavanje koda (docs/IZVRSAVANJE.md): preuzima datoteke s adresa izdanja u node_modules/.cache/dodaci
// i prihvaća ih samo ako se veličina i SHA-256 podudaraju s popisom u src/js/py-dodaci.js. Datoteke ne idu u git.
// build.mjs ih zatim kopira u dist/app/dodaci. Bez mreže build radi bez dodataka; u CI-ju je to pogreška.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { crc32, inflateRawSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const spremiste = join(root, 'node_modules', '.cache', 'dodaci');
const sha = (b) => createHash('sha256').update(b).digest('hex');

// Klasična skripta aplikacije je jedini popis: isti otisci vrijede za build i za provjeru na uređaju.
export function popis() {
  const m = { exports: {} };
  vm.runInNewContext(readFileSync(join(root, 'src', 'js', 'py-dodaci.js'), 'utf8'), { module: m });
  return m.exports.POPIS;
}
// Datoteke koje su već preuzete i ispravne: [putanja u dist/app, putanja u spremištu].
export function spremne() {
  const izlaz = [];
  for (const [kljuc, d] of Object.entries(popis())) {
    const dio = d.datoteke.map((f) => [`dodaci/${kljuc}/${d.inacica}/${f.ime}`, join(spremiste, f.sha256), f]);
    if (dio.every(([, p, f]) => ispravna(p, f))) izlaz.push(...dio.map(([a, p]) => [a, p]));
  }
  return izlaz;
}
const ispravna = (p, f) => existsSync(p) && sha(readFileSync(p)) === f.sha256;
function provjereno(b, f, odakle) {
  if (b.length !== f.bajtova || sha(b) !== f.sha256) throw new Error(`${odakle}: sadržaj se ne podudara s otiskom (${b.length} B, ${sha(b)})`);
  return b;
}
// Kotač bez navedenih datoteka (`mapa/` znači cijelu mapu) i bez njihovih redaka u gotovom popisu fontova matplotliba (fontlist.json). Ostali zapisi
// prepisuju se bajt po bajt, a izmijenjeni i sažetak izmjena idu nesažeti,
// pa izlaz ne ovisi o inačici Nodea ni zliba. Sažetak je u samom kotaču jer ga traži licenca matplotliba (točka 3).
export function bezDatoteka(b, bez) {
  const kraj = b.length - 22, maknut = (ime) => bez.some((m) => (m.endsWith('/') ? ime.startsWith(m) : ime === m));
  if (b.readUInt32LE(kraj) !== 0x06054b50) throw new Error('Kotač nema očekivani završetak.');
  const zapisi = [];
  for (let i = 0, p = b.readUInt32LE(kraj + 16); i < b.readUInt16LE(kraj + 10); i++) {
    const duljina = 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32), o = b.readUInt32LE(p + 42);
    if (b.readUInt32LE(p) !== 0x02014b50 || b.readUInt32LE(o) !== 0x04034b50 || b.readUInt16LE(p + 8) & 8) throw new Error('Kotač nema očekivani oblik.');
    const podaci = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28);
    zapisi.push({ ime: b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28)), opis: Buffer.from(b.subarray(p, p + duljina)), lokalno: b.subarray(o, podaci + b.readUInt32LE(p + 20)), sazeto: b.readUInt16LE(p + 10), sadrzaj: b.subarray(podaci, podaci + b.readUInt32LE(p + 20)) });
    p += duljina;
  }
  const record = zapisi.find((z) => z.ime.endsWith('.dist-info/RECORD')), napomena = record.ime.replace(/RECORD$/, 'IZMJENE.txt');
  for (const ime of bez) if (!zapisi.some((z) => (ime.endsWith('/') ? z.ime.startsWith(ime) : z.ime === ime))) throw new Error('U kotaču nema datoteke ' + ime);
  const tekst = (z) => (z.sazeto ? inflateRawSync(z.sadrzaj) : z.sadrzaj).toString('utf8');
  const otisak = (ime, s) => `${ime},sha256=${createHash('sha256').update(s).digest('base64url')},${s.length}`;
  const fontovi = zapisi.find((z) => z.ime === 'matplotlib/fontlist.json');
  let popisFontova = null;
  if (fontovi) {
    const j = JSON.parse(tekst(fontovi)), mapa = 'matplotlib/mpl-data/';
    for (const k of ['ttflist', 'afmlist']) j[k] = j[k].filter((f) => !maknut(mapa + f.fname));
    popisFontova = Buffer.from(JSON.stringify(j, null, 2));
  }
  const opis = Buffer.from('Changes made by Ductura Studio to the original wheel:\n' + bez.map((ime) => '- removed ' + ime + '\n').join('') + (fontovi ? `- removed entries of these files from ${fontovi.ime}\n` : '') + '- updated RECORD and added this file\nEverything else is unmodified.\n');
  const redci = tekst(record).split('\n').filter((r) => !maknut(r.slice(0, r.indexOf(','))))
    .map((r) => (fontovi && r.startsWith(fontovi.ime + ',') ? otisak(fontovi.ime, popisFontova) : r));
  redci.splice(redci.findIndex((r) => r.startsWith(record.ime + ',')), 0, otisak(napomena, opis));
  const nesazet = (ime, sadrzaj) => {
    const n = Buffer.from(ime), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x0314, 4); c.writeUInt32LE(0o100644 * 65536, 38);
    // Isto zaglavlje na oba mjesta: inačica 2.0, bez zastavica, bez sažimanja, 1. 1. 1980.
    for (const [z, o] of [[l, 4], [c, 6]]) {
      z.writeUInt16LE(20, o); z.writeUInt16LE(0x21, o + 8); z.writeUInt32LE(crc32(sadrzaj), o + 10);
      z.writeUInt32LE(sadrzaj.length, o + 14); z.writeUInt32LE(sadrzaj.length, o + 18); z.writeUInt16LE(n.length, o + 22);
    }
    return { ime, opis: Buffer.concat([c, n]), lokalno: Buffer.concat([l, n, sadrzaj]) };
  };
  const novi = zapisi.filter((z) => z !== record && !maknut(z.ime)).map((z) => (z === fontovi ? nesazet(z.ime, popisFontova) : z)).concat(nesazet(napomena, opis), nesazet(record.ime, Buffer.from(redci.join('\n'))));
  let mjesto = 0;
  for (const z of novi) { z.opis.writeUInt32LE(mjesto, 42); mjesto += z.lokalno.length; }
  const popisZapisa = Buffer.concat(novi.map((z) => z.opis)), zavrsetak = Buffer.from(b.subarray(kraj));
  zavrsetak.writeUInt16LE(novi.length, 8); zavrsetak.writeUInt16LE(novi.length, 10); zavrsetak.writeUInt32LE(popisZapisa.length, 12); zavrsetak.writeUInt32LE(mjesto, 16);
  return Buffer.concat([...novi.map((z) => z.lokalno), popisZapisa, zavrsetak]);
}
async function jedna(f, dohvati) {
  const p = join(spremiste, f.sha256);
  if (!ispravna(p, f)) {
    if (f.bez) { // najprije provjeren izvornik, zatim provjeren rezultat
      const izvornik = readFileSync(await jedna({ ime: f.ime + ' (izvornik)', izvor: f.izvor, ...f.izvorno }, dohvati));
      writeFileSync(p, provjereno(bezDatoteka(izvornik, f.bez), f, f.ime));
      return p;
    }
    const r = await dohvati(f.izvor);
    if (!r.ok) throw new Error(`${f.izvor}: ${r.status}`);
    writeFileSync(p, provjereno(Buffer.from(await r.arrayBuffer()), f, f.izvor));
    console.log(`${f.ime}  ${f.bajtova} B`);
  }
  return p;
}
export async function preuzmi(dohvati = fetch) {
  mkdirSync(spremiste, { recursive: true });
  for (const f of Object.values(popis()).flatMap((d) => [...d.datoteke])) await jedna(f, dohvati);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { await preuzmi(); } catch (e) {
    console.error('Dodaci nisu preuzeti: ' + e.message);
    if (process.env.CI) process.exit(1);
  }
}
