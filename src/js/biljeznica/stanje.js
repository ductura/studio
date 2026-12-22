// Stanje teksta bilježnice paketa js/notebook.js (P-048, val 2 „Platno”, K14; docs/PLAN-PLATNO.md 3.2).
// `T` je običan objekt s podatkovnim svojstvima; moduli čitaju i pišu `T.x`, ne vežu imena. Druge skripte čitaju samo `view`,
// kroz most (biljeznica/most.js, vrsta 'stanje'), bez settera. Smije ga sklopiti samo ulaz biljeznica.mjs.
export const T = {
  // prikaz bilježnice: 'ink', 'text' ili 'both'
  view: 'ink',
  // tekst: zapisani tekst reprodukcije, položaj u njemu i spremljeni odabir uređivača
  written: '', idx: 0, selection: null,
  // povijest tekstualnih izmjena (poništi i ponovi)
  redoWriting: [], undoWriting: [],
  // unos: vrijeme zadnjeg unosa, sastavljanje (IME), lijepljenje i zadnja vrsta unosa
  lastInput: 0, composing: false, pasting: false, previousType: '',
  // reprodukcija: zadnji prikazani položaj i dokument s kojim se uspoređuje
  lastReplay: -1, previousDoc: null,
};
