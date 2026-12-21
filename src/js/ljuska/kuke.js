// Registar zamjenjivih funkcija (P-048, val 2 „Platno”, K3; docs/PLAN-PLATNO.md 3.4).
// Druge skripte zamjenjuju (omataju) `modal` i `download` (pristup13, ux13, bilj13), pa „glava lanca” živi na jednom
// mjestu: `Kuke.x`. `globalThis.x` je accessor nad `Kuke.x` (jedina imena s setterom), pa klasične skripte
// (`window.modal = ...`, `modal = ...`, čitanje `window.download`) rade bez izmjene, a kod u paketu zove `Kuke.x(...)`
// i tako uvijek stigne do omotane inačice. Redoslijed omota određuje redoslijed izvršavanja skripti, isti kao prije.
import { modal, preuzmi } from './dijalog.js';

// IMENA: kuke čija je glava lanca u `Kuke` (globalno ime je accessor, `izlozi`). Prve dvije su od početka u paketu main.js;
// ostale registriraju paketi js/studio.js i js/notebook.js na vrhu (`Object.assign(Kuke, ...)`), pa su do tada `null` (nijedna skripta
// ih ne čita prije svog paketa u nizu). `strokePreview` nije među devet imenima iz plana: dodan jer ga omata profiles.js (P-058).
// `exportNote` je ušao s K7 (prije toga je bio deklaracija u klasičnoj notebook.js, pa je `Kuke.exportNote` bio accessor nad golim imenom).
export const IMENA = ['modal', 'download', 'updateInfo', 'useDoc', 'storeDoc', 'plan', 'timeUI', 'settingsMenu', 'strokePreview', 'exportNote'];
export const Kuke = {
  modal,
  download: preuzmi,
  updateInfo: null, useDoc: null, storeDoc: null, plan: null, timeUI: null, settingsMenu: null, strokePreview: null, exportNote: null,
  // omotaj('modal', izvorni => function (...) { ... izvorni.apply(this, arguments) ... })
  omotaj(ime, tvornica) { Kuke[ime] = tvornica(Kuke[ime]); },
};

// Postavlja accessore na cilj (globalThis): čitanje i pisanje idu na Kuke. Poziva ga main.mjs.
export function izlozi(cilj) {
  for (const ime of IMENA) Object.defineProperty(cilj, ime, { get: () => Kuke[ime], set: (v) => { Kuke[ime] = v; }, configurable: true, enumerable: false });
}
