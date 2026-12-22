// Izmišljeni odgovori AI alata (P-091). Nisu snimljeni iz stvarnih alata: oblik slijedi ono što alati za razgovor uobičajeno dodaju.
const flow = `{
  "ductura": "crtez-1",
  "vrsta": "dijagram-toka",
  "naslov": "Prijava ispita",
  "elementi": [
    {"id": "e1", "tekst": "Početak prijave", "oblik": "pocetak"},
    {"id": "e2", "tekst": "Jesu li ispunjeni uvjeti za izlazak na ispit?", "oblik": "odluka"},
    {"id": "e3", "tekst": "Odaberi ispitni rok", "oblik": "korak"},
    {"id": "e4", "tekst": "Dopuni obveze iz kolegija", "oblik": "korak"},
    {"id": "e5", "tekst": "Potvrda prijave", "oblik": "podatak"},
    {"id": "e6", "tekst": "Kraj", "oblik": "kraj"}
  ],
  "veze": [
    {"od": "e1", "do": "e2"},
    {"od": "e2", "do": "e3", "tekst": "da"},
    {"od": "e2", "do": "e4", "tekst": "ne"},
    {"od": "e4", "do": "e2", "tekst": "ponovna provjera"},
    {"od": "e3", "do": "e5"},
    {"od": "e5", "do": "e6"}
  ]
}`;
const org = JSON.stringify({ ductura: 'crtez-1', vrsta: 'organigram', naslov: 'Izmišljena tvrtka', elementi: [
  { id: 1, tekst: 'Uprava', nadredeni: null }, { id: 2, tekst: 'Proizvodnja', nadredeni: 1 }, { id: 3, tekst: 'Nabava', nadredeni: 1 }, { id: 4, tekst: 'Istraživanje i razvoj', nadredeni: 1 },
  ...['Priprema rada', 'Strojna obrada', 'Montaža', 'Kontrola kvalitete', 'Održavanje'].map((tekst, i) => ({ id: 10 + i, tekst, nadredeni: 2 })),
  { id: 20, tekst: 'Elektrotehnika', nadredeni: 4 }, { id: 21, tekst: 'Strojarska konstrukcija', nadredeni: 4 }] }, null, 2);
const mind = JSON.stringify({ ductura: 'crtez-1', vrsta: 'mentalna-mapa', naslov: 'Industrijska revolucija', elementi: [
  { id: 'c', tekst: 'Industrijska revolucija', nadredeni: null },
  ...['Uzroci', 'Izumi', 'Društvo', 'Gospodarstvo', 'Okoliš'].flatMap((t, i) => [{ id: 'g' + i, tekst: t, nadredeni: 'c' }, ...[0, 1, 2].map((k) => ({ id: `g${i}-${k}`, tekst: ['Kapital i trgovina', 'Najduljeneprekinuteriječiuprirodoslovnomnazivlju', 'Radnički pokret'][k], nadredeni: 'g' + i }))])] }, null, 2);
const line = JSON.stringify({ ductura: 'crtez-1', vrsta: 'vremenska-crta', naslov: 'Razvoj računala', dogadaji: [
  ['1941.', 'Z3, programabilno računalo'], ['1945.', 'Izvještaj o EDVAC-u'], ['1947.', 'Tranzistor'], ['1958.', 'Integrirani sklop'], ['1971.', 'Prvi komercijalni mikroprocesor']].map(([vrijeme, tekst]) => ({ vrijeme, tekst })) }, null, 2);

export const valjani = { 'dijagram-toka': flow, organigram: org, 'mentalna-mapa': mind, 'vremenska-crta': line };
// Isti sadržaj onako kako ga student može zalijepiti.
export const omotani = {
  'ograda bloka koda': '```json\n' + flow + '\n```',
  'rečenica prije i poslije': 'Evo dijagrama prema tvom opisu:\n\n' + flow + '\n\nJavi ako želiš da nešto promijenim!',
  'tipografski navodnici': flow.replace(/"([^"]*)"/g, '“$1”'),
  'hrvatski navodnici': flow.replace(/"([^"]*)"/g, '„$1”'),
  'zarezi viška': flow.replace(/"\}\n/g, '"},\n').replace(/\]\n\}/, '],\n}'),
  'BOM, neprekidni razmaci i CRLF': '\ufeff' + flow.replace(/\n {2}/g, '\r\n\u00a0\u00a0'),
  'oznaka gumba za kopiranje': 'json\nKopiraj kôd\n' + flow,
  'podebljani natpisi i <br>': flow.replace('Odaberi ispitni rok', '**Odaberi** ispitni<br>rok'),
  'vitičaste zagrade u rečenici': 'Koristio sam {id} oznake.\n' + flow,
};
const put = (a, b) => flow.replace(a, b);
// [opis, odgovor, vrsta, očekivani dio poruke]
export const neispravni = [
  // Objekt ili popis ondje gdje zapis traži tekst ili "id".
  ['nadredeni je objekt', org.replace('"nadredeni": 4', '"nadredeni": {"id": "4"}'), 'organigram', /"nadredeni" mora biti "id" elementa .*a ne objekt/],
  ['oblik je objekt', put('"oblik": "korak"', '"oblik": {"naziv": "korak"}'), 'dijagram-toka', /"oblik" mora biti tekst, a ne objekt/],
  ['od je objekt', put('"od": "e1"', '"od": {"id": "e1"}'), 'dijagram-toka', /"od" mora biti "id" elementa .*a ne objekt/],
  ['ductura je objekt', put('"crtez-1"', '{}'), 'dijagram-toka', /"ductura" mora biti tekst .*objekt/],
  ['vrsta je objekt', put('"dijagram-toka"', '{}'), 'dijagram-toka', /"vrsta" mora biti tekst/],
  ['vrsta je popis', put('"dijagram-toka"', '[{}]'), 'dijagram-toka', /piše popis/],
  ['elementi su objekt', '{"ductura":"crtez-1","vrsta":"dijagram-toka","elementi":{"e1":{}},"veze":[]}', 'dijagram-toka', /"elementi" mora biti popis/],
  ['10 000 elemenata', JSON.stringify({ ductura: 'crtez-1', vrsta: 'organigram', elementi: Array.from({ length: 10000 }, (_, i) => ({ id: i, tekst: 'x' })) }), 'organigram', /predug/],
  ['1000 elemenata', JSON.stringify({ ductura: 'crtez-1', vrsta: 'organigram', elementi: Array.from({ length: 1000 }, (_, i) => ({ id: i, tekst: 'x' })) }), 'organigram', /ima 1000 elemenata/],
  ['40 000 otvorenih zagrada', '{'.repeat(40000), 'dijagram-toka', /navodnicima/],
  ['HTML bez razmaka', put('Kraj', '<svg/onload=alert(1)>'), 'dijagram-toka', /HTML/],
  ['prazno', '   ', 'dijagram-toka', /Zalijepi odgovor/],
  ['samo razgovor', 'Naravno! Dijagram ima šest koraka.', 'dijagram-toka', /nema zapisa/],
  ['Mermaid', '```mermaid\nflowchart TD\n A-->B\n```', 'dijagram-toka', /Mermaid/],
  ['SVG', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'dijagram-toka', /SVG/],
  ['prekinut odgovor', flow.slice(0, 420), 'dijagram-toka', /prekinut/],
  ['druga vrsta', org, 'dijagram-toka', /Odabrana je vrsta/],
  ['druga inačica', put('crtez-1', 'crtez-2'), 'dijagram-toka', /crtez-1/],
  ['bez oznake zapisa', put('  "ductura": "crtez-1",\n', ''), 'dijagram-toka', /nedostaje polje/],
  ['dva zapisa', flow + '\n' + flow, 'dijagram-toka', /dva zapisa/],
  ['dodano polje', put('"oblik": "korak"}', '"oblik": "korak", "x": 120}'), 'dijagram-toka', /„x”/],
  ['stil', put('"naslov"', '"css": "body{}", "naslov"'), 'dijagram-toka', /„css”/],
  ['nepoznat oblik', put('"podatak"', '"cilindar"'), 'dijagram-toka', /cilindar/],
  ['veza na nepostojeći element', put('"do": "e6"', '"do": "e9"'), 'dijagram-toka', /„e9”/],
  ['veza na sebe', put('"od": "e5", "do": "e6"', '"od": "e5", "do": "e5"'), 'dijagram-toka', /isti element/],
  ['ponovljena oznaka', put('"id": "e3"', '"id": "e2"'), 'dijagram-toka', /više puta/],
  ['ponovljeno polje', put('"id": "e3"', '"id": "e3", "id": "e8"'), 'dijagram-toka', /ponavlja/],
  ['HTML u natpisu', put('Kraj', '<img src=x onerror=alert(1)>'), 'dijagram-toka', /HTML/],
  ['skripta u natpisu', put('Kraj', '<script>alert(1)</script>'), 'dijagram-toka', /HTML/],
  ['poveznica', put('Kraj', 'vidi https://example.com'), 'dijagram-toka', /poveznicu/],
  ['javascript poveznica', put('Kraj', 'javascript:alert(1)'), 'dijagram-toka', /poveznicu/],
  ['predug natpis', put('Kraj', 'vrlo dug natpis '.repeat(12)), 'dijagram-toka', /predug/],
  ['tekst nije tekst', put('"tekst": "Kraj"', '"tekst": {"a": 1}'), 'dijagram-toka', /mora biti tekst/],
  ['__proto__', put('"naslov"', '"__proto__": {"a": 1}, "naslov"'), 'dijagram-toka', /__proto__/],
  ['nedostaje zarez', put('"e1", "tekst"', '"e1" "tekst"'), 'dijagram-toka', /Nedostaje zarez/],
  ['nezatvoren komentar', put('"veze"', '/* veze\n  "veze"'), 'dijagram-toka', /prekinut/],
  ['komentar druge vrste', put('"veze"', '# veze\n  "veze"'), 'dijagram-toka', /navodnicima/],
  ['kružni odnosi', org.replace('"nadredeni": null', '"nadredeni": 20'), 'organigram', /kružnom/],
  ['nepoznat nadređeni', org.replace('"nadredeni": 4', '"nadredeni": 99'), 'organigram', /„99”/],
  ['dva središta', mind.replace('"nadredeni": "c"', '"nadredeni": null'), 'mentalna-mapa', /točno jedan/],
  ['bez vremena', line.replace('"1947."', '""'), 'vremenska-crta', /vrijeme/],
  ['jedan događaj', '{"ductura":"crtez-1","vrsta":"vremenska-crta","dogadaji":[{"vrijeme":"1900.","tekst":"a"}]}', 'vremenska-crta', /od 2 do 24/],
  ['predug unos', 'a'.repeat(40001), 'dijagram-toka', /predug/],
  ['duboko gniježđenje', '{"ductura":' + '['.repeat(5000), 'dijagram-toka', /ugniježđenih/],
];
