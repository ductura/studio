// Stanje prikaza i reprodukcije paketa js/studio.js (P-048, val 2 „Platno”, K8; docs/PLAN-PLATNO.md 3.2).
// `S` je običan objekt s podatkovnim svojstvima; moduli čitaju i pišu `S.x`, ne vežu imena. Druge skripte čitaju kroz most
// (platno/most.js, vrsta 'cita') i pišu samo kroz fasadu `Platno`. Smije ga sklopiti samo ulaz platno.mjs (nikad lijeni paketi).
export const S = {
  // prikaz: veličina platna, mjerilo, zoom listova, prekrivač poteza u tijeku
  width: 0, height: 0, scale: 1, ratio: 1, offset: 0, sheetView: { k: 1, x: 0, y: 0 }, dirtyOverlay: false,
  // reprodukcija: brzina, ponavljanje, položaj i vremenski slijed (timeline postavlja studio.js nakon učitanog primjera)
  rate: 1, repeat: false, playing: false, review: false, position: 0, frame: 0, last: 0, timeline: null, completed: 0,
  seekPointer: false, wasPlaying: false,
};
