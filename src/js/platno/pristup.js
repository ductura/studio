// Jedina ulazna točka za buduće lijene pakete vala „Platno” (K8 i dalje; docs/PLAN-PLATNO.md 3.1 i 6): izvozi izričiti objekt
// `Platno` koji je postavio paket js/studio.js. Drugi ulazi uvoze samo ovo, nikad `studio.js` ni `stanje.js`, da se stanje ne sklopi dvaput.
export const Platno = globalThis.Platno;
