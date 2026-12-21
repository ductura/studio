// Most paketa js/studio.js prema klasičnim skriptama (P-048, val 2 „Platno”, K6; docs/PLAN-PLATNO.md 3.3).
// Ovo je jedini izvor popisa imena iz studio.js koja druge skripte čitaju kao globale: iz njega se postavljaju svojstva na
// `globalThis` (`ugradi`), računa popis za ESLint (eslint.config.mjs) i provjerava test/moduli.test.mjs. Datoteka je čist
// podatak i funkcija bez uvoza, pa je smiju učitati ESLint i testovi u Nodeu.
//   cita       `let` u studio.js: getter bez settera (pisanje ide kroz `Platno.x = ...`, drugo baca TypeError u strogom načinu)
//   stanje     svojstvo objekta `S` iz platno/stanje.js (K8): getter bez settera koji čita `S.x`, inače isto kao `cita`
//   vrijednost `const`, funkcija i `Platno`: nepisivo svojstvo
//   kuka       zamjenjiva funkcija: accessor nad `Kuke` postavlja `izlozi` iz ljuska/kuke.js, ovdje se preskače
// Svojstva su `configurable: true, enumerable: false`. Kad zadnja klasična skripta koja čita ime postane modul, ime se briše.
export const MOST_PLATNO = {
  completed: 'stanje', db: 'stanje', doc: 'stanje', draft: 'stanje', redo: 'stanje', tool: 'stanje',
  offset: 'stanje', playing: 'stanje', position: 'stanje', ratio: 'stanje', review: 'stanje', scale: 'stanje',
  sheetView: 'stanje', timeline: 'stanje',
  Platno: 'vrijednost', palette: 'vrijednost', toolNames: 'vrijednost', options: 'vrijednost', surface: 'vrijednost', ctx: 'vrijednost',
  live: 'vrijednost', sample: 'vrijednost', docs: 'vrijednost', dialog: 'vrijednost', memory: 'vrijednost', pending: 'vrijednost',
  session: 'vrijednost', colors: 'vrijednost', displayCount: 'vrijednost', applyTools: 'vrijednost', viewScale: 'vrijednost',
  originX: 'vrijednost', originY: 'vrijednost', prepare: 'vrijednost', clear: 'vrijednost', resize: 'vrijednost',
  resetActive: 'vrijednost', render: 'vrijednost', displayTime: 'vrijednost', pause: 'vrijednost', play: 'vrijednost',
  seekTo: 'vrijednost', toEdit: 'vrijednost', newDoc: 'vrijednost', finish: 'vrijednost', remember: 'vrijednost', png: 'vrijednost',
  startStudio: 'vrijednost',
  updateInfo: 'kuka', useDoc: 'kuka', storeDoc: 'kuka', plan: 'kuka', timeUI: 'kuka', settingsMenu: 'kuka', strokePreview: 'kuka',
};

// M: imenski prostor paketa (`import * as M from './studio.js'`; živa vezanja). stanje: objekt `S` iz stanje.js. cilj: globalThis.
export function ugradi(M, stanje, cilj) {
  for (const [ime, vrsta] of Object.entries(MOST_PLATNO)) {
    if (vrsta === 'kuka') continue;
    if (vrsta === 'stanje') {
      if (!(ime in stanje)) throw new Error(`stanje.js nema ${ime}`);
      Object.defineProperty(cilj, ime, { get: () => stanje[ime], configurable: true, enumerable: false });
      continue;
    }
    if (!(ime in M)) throw new Error(`studio.js ne izvozi ${ime}`);
    Object.defineProperty(cilj, ime, vrsta === 'cita'
      ? { get: () => M[ime], configurable: true, enumerable: false }
      : { value: M[ime], configurable: true, enumerable: false });
  }
}
