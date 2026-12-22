// Most paketa js/notebook.js prema klasičnim skriptama (P-048, val 2 „Platno”, K7; docs/PLAN-PLATNO.md 3.3). Isti oblik kao
// platno/most.js: jedini izvor popisa imena iz biljeznica.js koja druge skripte čitaju kao globale; iz njega se postavljaju
// svojstva na `globalThis` (`ugradi`), računa popis za ESLint i provjerava test/moduli.test.mjs. Čist podatak i funkcija bez uvoza.
//   cita       `let` u biljeznica.js: getter bez settera (nitko izvana ne piše); od K14 nema takvih imena
//   stanje     svojstvo objekta `T` iz biljeznica/stanje.js (K14): getter bez settera koji čita `T.x`
//   vrijednost `const` i funkcije: nepisivo svojstvo
//   kuka       zamjenjiva funkcija (`exportNote`): accessor nad `Kuke` postavlja `izlozi` iz ljuska/kuke.js, ovdje se preskače
// Svojstva su `configurable: true, enumerable: false`. Kad zadnja klasična skripta koja čita ime postane modul, ime se briše.
export const MOST_BILJEZNICA = {
  view: 'stanje',
  app: 'vrijednost', editor: 'vrijednost', textFrame: 'vrijednost', scrollText: 'vrijednost', countWords: 'vrijednost',
  noteSummary: 'vrijednost', changeView: 'vrijednost', createNote: 'vrijednost', loadWriting: 'vrijednost',
  showReplayView: 'vrijednost', updateWriting: 'vrijednost', renderWriting: 'vrijednost', focusSaved: 'vrijednost',
  recordText: 'vrijednost', sketchCanvas: 'vrijednost', refreshArt: 'vrijednost', showFormulas: 'vrijednost', transfer: 'vrijednost', backup: 'vrijednost',
  plainCopy8: 'vrijednost', requestedView: 'vrijednost', startBoth: 'vrijednost',
  exportNote: 'kuka',
};

// B: imenski prostor paketa (`import * as B from './biljeznica.js'`; živa vezanja). stanje: objekt `T` iz stanje.js. cilj: globalThis.
export function ugradi(B, stanje, cilj) {
  for (const [ime, vrsta] of Object.entries(MOST_BILJEZNICA)) {
    if (vrsta === 'kuka') continue;
    if (vrsta === 'stanje') {
      if (!(ime in stanje)) throw new Error(`stanje.js nema ${ime}`);
      Object.defineProperty(cilj, ime, { get: () => stanje[ime], configurable: true, enumerable: false });
      continue;
    }
    if (!(ime in B)) throw new Error(`biljeznica.js ne izvozi ${ime}`);
    Object.defineProperty(cilj, ime, vrsta === 'cita'
      ? { get: () => B[ime], configurable: true, enumerable: false }
      : { value: B[ime], configurable: true, enumerable: false });
  }
}
