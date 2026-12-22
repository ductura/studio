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

// Dio 2: električna shema i nosač. Zadaci i vrijednosti su izmišljeni.
const krug = (elementi) => JSON.stringify({ ductura: 'crtez-1', vrsta: 'elektricna-shema', naslov: 'Izmišljeni krug', elementi }, null, 2);
const e = (id, vrsta, iznos, od, na) => vrsta === 'sklopka' ? { id, vrsta, stanje: iznos, od, do: na } : { id, vrsta, iznos, od, do: na };
const nosac = (cvorovi, stapovi, opterecenja) => JSON.stringify({ ductura: 'crtez-1', vrsta: 'shema-nosaca', naslov: 'Izmišljeni nosač', cvorovi, stapovi, opterecenja }, null, 2);
const c = (id, x, y, oslonac, more) => ({ id, x, y, ...(oslonac ? { oslonac } : {}), ...more });
const s = (od, na, presjek) => ({ od, do: na, ...(presjek ? { presjek } : {}) });

export const krugovi = {
  serija: krug([e('V1', 'izvor', 9, 'A', '0'), e('R1', 'otpornik', 100, 'A', 'B'), e('R2', 'otpornik', 200, 'B', '0')]),
  mjesovito: krug([e('V1', 'izvor', 12, 'A', '0'), e('R1', 'otpornik', 100, 'A', 'B'), e('R2', 'otpornik', 220, 'B', '0'), e('R3', 'otpornik', 330, 'B', '0')]),
  most: krug([e('V1', 'izvor', 10, 'A', '0'), e('R1', 'otpornik', 100, 'A', 'B'), e('R2', 'otpornik', 200, 'B', '0'), e('R3', 'otpornik', 300, 'A', 'C'), e('R4', 'otpornik', 400, 'C', '0'), e('R5', 'otpornik', 500, 'B', 'C')]),
  dvaIzvora: krug([e('V1', 'izvor', 12, 'A', '0'), e('V2', 'izvor', 6, 'C', '0'), e('R1', 'otpornik', 100, 'A', 'B'), e('R2', 'otpornik', 100, 'C', 'B'), e('R3', 'otpornik', 50, 'B', '0')]),
  sklopka: krug([e('S1', 'sklopka', 'zatvorena', 'A', 'B'), e('Izvor', 'izvor', '9', 'A', 0), e('L1', 'zaruljica', 220, 'B', 0), e('C1', 'kondenzator', 0.000001, 'B', 0)]),
  strujni: krug([e('V1', 'izvor', 5, 'A', '0'), e('R1', 'otpornik', 100, 'A', '0'), e('I1', 'strujni-izvor', 0.02, 'B', '0'), e('R2', 'otpornik', 50, 'B', '0')]),
};
// Deset elemenata, svih vrsta: najgušće što zapis dopušta.
export const gustiKrug = krug([e('V1', 'izvor', 12, 'A', '0'), e('R1', 'otpornik', 100, 'A', 'B'), e('R2', 'otpornik', 220, 'B', 'C'), e('R3', 'otpornik', 330, 'C', '0'), e('R4', 'otpornik', 470000, 'B', '0'), e('L1', 'zaruljica', 100, 'B', 'D'), e('S1', 'sklopka', 'zatvorena', 'D', '0'), e('C1', 'kondenzator', 0.000001, 'C', '0'), e('R5', 'otpornik', 1000, 'A', 'D'), e('I1', 'strujni-izvor', 0.02, 'C', '0')]);
export const nosaci = {
  prosta: nosac([c('A', 0, 0, 'nepomicni'), c('F', 2, 0), c('B', 6, 0, 'pomicni')], [s('A', 'F'), s('B', 'F')],
    [{ vrsta: 'kontinuirano', od: 'A', do: 'F', iznos: 10 }, { vrsta: 'kontinuirano', od: 'B', do: 'F', iznos: 10 }, { vrsta: 'sila', cvor: 'F', iznos: 12, smjer: 'dolje' }]),
  konzola: nosac([c('A', 0, 0, 'uklijesteno'), c('B', 3, 0)], [s('B', 'A', 'IPE 200')], [{ vrsta: 'kontinuirano', od: 'A', do: 'B', iznos: 9, iznosKraj: 0 }]),
  gerber: nosac([c('A', 0, 0, 'nepomicni'), c('B', 5, 0, 'pomicni'), c('G', 6.5, 0, null, { zglob: true }), c('F', 8.5, 0), c('C', 10.5, 0, 'pomicni')], [s('A', 'B'), s('B', 'G'), s('G', 'F'), s('F', 'C')],
    [{ vrsta: 'sila', cvor: 'F', iznos: 24, smjer: 'dolje' }]),
  moment: nosac([c('A', 0, 0, 'nepomicni'), c('B', 4, 0, 'pomicni')], [s('A', 'B')], [{ vrsta: 'moment', cvor: 'B', iznos: 8 }]),
};
const k = JSON.parse(krugovi.serija), n = JSON.parse(nosaci.prosta);
const put2 = (o, fn) => { const q = structuredClone(o); fn(q); return JSON.stringify(q); };
// [naziv, vrsta, tekst, poruka]; prvi dio odbija čitač, drugi proračun studija.
export const neispravneSheme = [
  ['jedinica u iznosu', 'elektricna-shema', put2(k, (q) => { q.elementi[1].iznos = '100 Ω'; }), /broj bez jedinice/],
  ['decimalni zarez', 'elektricna-shema', put2(k, (q) => { q.elementi[1].iznos = '2,5'; }), /decimalnom točkom/],
  ['iznos je objekt', 'elektricna-shema', put2(k, (q) => { q.elementi[1].iznos = { v: 1 }; }), /a piše objekt/],
  ['napon izvan granice', 'elektricna-shema', put2(k, (q) => { q.elementi[0].iznos = 230; }), /od 0\.1 do 48/],
  ['negativan otpor', 'elektricna-shema', put2(k, (q) => { q.elementi[1].iznos = -5; }), /dopušteno je od 1/],
  ['nepoznata vrsta', 'elektricna-shema', put2(k, (q) => { q.elementi[1].vrsta = 'dioda'; }), /Dopušteno: izvor/],
  ['vrsta iz prototipa', 'elektricna-shema', put2(k, (q) => { q.elementi[1].vrsta = 'constructor'; }), /Dopušteno: izvor/],
  ['bez izvora', 'elektricna-shema', put2(k, (q) => { q.elementi.shift(); }), /nema naponski izvor/],
  ['oba kraja u istom čvoru', 'elektricna-shema', put2(k, (q) => { q.elementi[1].do = 'A'; }), /kratko spojen/],
  ['položaji nisu dio zapisa', 'elektricna-shema', put2(k, (q) => { q.elementi[1].x = 5; }), /nije dio zapisa/],
  ['previše elemenata', 'elektricna-shema', put2(k, (q) => { for (let i = 0; i < 12; i++) q.elementi.push({ ...q.elementi[1], id: 'X' + i }); }), /od 2 do 10/],
  ['stap bez čvora', 'shema-nosaca', put2(n, (q) => { q.stapovi[0].do = 'Z'; }), /takvog čvora nema/],
  ['cvor je objekt', 'shema-nosaca', put2(n, (q) => { q.stapovi[0].do = { id: 'F' }; }), /mora biti "id" čvora/],
  ['nepoznat oslonac', 'shema-nosaca', put2(n, (q) => { q.cvorovi[0].oslonac = 'lezaj'; }), /Dopušteno: uklijesteno/],
  ['opterećenje preko dva štapa', 'shema-nosaca', put2(n, (q) => { q.opterecenja[0].do = 'B'; }), /nema štapa.*za svaki posebno/],
  ['golema sila', 'shema-nosaca', put2(n, (q) => { q.opterecenja[2].iznos = 1e9; }), /dopušteno je od 0 do/],
  ['HTML u presjeku', 'shema-nosaca', put2(n, (q) => { q.stapovi[0].presjek = '<b onclick=x>'; }), /HTML/],
];
export const neispravniProracuni = [
  ['otvoren krug', 'elektricna-shema', put2(k, (q) => { q.elementi[2].do = 'D'; }), /samo jedan priključak/],
  ['kratki spoj sklopkom', 'elektricna-shema', put2(k, (q) => { q.elementi.push({ id: 'S1', vrsta: 'sklopka', stanje: 'zatvorena', od: 'A', do: '0' }); }), /kratki spoj/],
  ['dva različita izvora paralelno', 'elektricna-shema', put2(k, (q) => { q.elementi.push({ id: 'V2', vrsta: 'izvor', iznos: 5, od: 'A', do: '0' }); }), /kratki spoj ili izvore/],
  ['odvojeni krug', 'elektricna-shema', put2(k, (q) => { q.elementi.push({ id: 'R8', vrsta: 'otpornik', iznos: 5, od: 'X', do: 'Y' }, { id: 'R9', vrsta: 'otpornik', iznos: 5, od: 'X', do: 'Y' }); }), /nije u jednom dijelu/],
  ['labilan nosač', 'shema-nosaca', put2(n, (q) => { q.cvorovi[0].oslonac = 'pomicni'; }), /labilna/],
  ['čvor na štapu', 'shema-nosaca', put2(n, (q) => { q.stapovi = [{ od: 'A', do: 'B' }]; q.opterecenja.splice(0, 2); }), /leži na štapu A-B/],
  ['isti položaj', 'shema-nosaca', put2(n, (q) => { q.cvorovi[1].x = 0; }), /isti položaj/],
  ['nepoznat presjek', 'shema-nosaca', put2(n, (q) => { q.stapovi[0].presjek = 'IPE 999'; }), /nije u studiju/],
  ['moment u zglobu', 'shema-nosaca', put2(n, (q) => { q.cvorovi[1].zglob = true; q.opterecenja = [{ vrsta: 'moment', cvor: 'F', iznos: 5 }]; }), /Moment djeluje na zglob u čvoru „F”/],
];
