// Registar zamjenjivih funkcija (P-048, val 2 „Platno”, K3; docs/PLAN-PLATNO.md 3.4).
// Druge skripte zamjenjuju (omataju) `modal` i `download` (pristup13, ux13, bilj13), pa „glava lanca” živi na jednom
// mjestu: `Kuke.x`. `globalThis.x` je accessor nad `Kuke.x` (jedina imena s setterom), pa klasične skripte
// (`window.modal = ...`, `modal = ...`, čitanje `window.download`) rade bez izmjene, a kod u paketu zove `Kuke.x(...)`
// i tako uvijek stigne do omotane inačice. Redoslijed omota određuje redoslijed izvršavanja skripti, isti kao prije.
import { modal, preuzmi } from './dijalog.js';

export const IMENA = ['modal', 'download'];
export const Kuke = {
  modal,
  download: preuzmi,
  // omotaj('modal', izvorni => function (...) { ... izvorni.apply(this, arguments) ... })
  omotaj(ime, tvornica) { Kuke[ime] = tvornica(Kuke[ime]); },
};

// Postavlja accessore na cilj (globalThis): čitanje i pisanje idu na Kuke. Poziva ga main.mjs.
export function izlozi(cilj) {
  for (const ime of IMENA) Object.defineProperty(cilj, ime, { get: () => Kuke[ime], set: (v) => { Kuke[ime] = v; }, configurable: true, enumerable: false });
}
