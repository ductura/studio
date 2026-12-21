// Registar zamjenjivih funkcija (P-048, val 2 „Platno”, K3; docs/PLAN-PLATNO.md 3.4).
// Druge skripte zamjenjuju (omataju) `modal` i `download` (pristup13, ux13, bilj13), pa „glava lanca” živi na jednom
// mjestu: `Kuke.x`. `globalThis.x` je accessor nad `Kuke.x` (jedina imena s setterom), pa klasične skripte
// (`window.modal = ...`, `modal = ...`, čitanje `window.download`) rade bez izmjene, a kod u paketu zove `Kuke.x(...)`
// i tako uvijek stigne do omotane inačice. Redoslijed omota određuje redoslijed izvršavanja skripti, isti kao prije.
import { modal, preuzmi } from './dijalog.js';

// IMENA: kuke čija je glava lanca u `Kuke` (globalno ime je accessor, `izlozi`). Prve dvije su od početka u paketu main.js;
// ostale registrira paket js/studio.js na vrhu (`Object.assign(Kuke, ...)`), pa su do tada `null` (nijedna skripta ih ne čita prije
// 11. mjesta u nizu). KLASICNA: kuke koje su još deklaracije klasičnih skripti (notebook.js; profiles.js ih samo omata): `Kuke.x`
// je getter/setter nad golim globalnim imenom. Kad skripta postane modul (K7), ime prelazi u IMENA (samo mjesto pohrane).
// `strokePreview` nije među devet imena iz plana: dodan jer ga omata profiles.js (P-058).
export const IMENA = ['modal', 'download', 'updateInfo', 'useDoc', 'storeDoc', 'plan', 'timeUI', 'settingsMenu', 'strokePreview'];
export const KLASICNA = ['exportNote'];
export const Kuke = {
  modal,
  download: preuzmi,
  updateInfo: null, useDoc: null, storeDoc: null, plan: null, timeUI: null, settingsMenu: null, strokePreview: null,
  // omotaj('modal', izvorni => function (...) { ... izvorni.apply(this, arguments) ... })
  omotaj(ime, tvornica) { Kuke[ime] = tvornica(Kuke[ime]); },
};
for (const ime of KLASICNA) Object.defineProperty(Kuke, ime, { get: () => globalThis[ime], set: (v) => { globalThis[ime] = v; }, enumerable: true, configurable: true });

// Postavlja accessore na cilj (globalThis): čitanje i pisanje idu na Kuke. Poziva ga main.mjs.
export function izlozi(cilj) {
  for (const ime of IMENA) Object.defineProperty(cilj, ime, { get: () => Kuke[ime], set: (v) => { Kuke[ime] = v; }, configurable: true, enumerable: false });
}
