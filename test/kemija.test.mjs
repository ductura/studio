// Studio Kemija prema neovisnim izvorima, ne prema vlastitom ispisu:
//   RDKit 2026.09.3 (formule, vodikovi atomi, MOL), periodictable 2.1.0 (molarne mase), chempy 0.10.2 (koeficijenti),
//   mpmath 1.3.0 (pH kao korijen polinoma bilance naboja na 60 znamenaka); vrijednosti je zapisao test/kemija/reference.py.
// Mase elemenata: IUPAC/CIAAW, Abridged Standard Atomic Weights 2024. pKa i indikatori: CRC Handbook of Chemistry and Physics.
// Udžbeničke vrijednosti: D. C. Harris, Quantitative Chemical Analysis; Atkins, Physical Chemistry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = (file, globals = {}) => {
  const module = { exports: {} };
  new Function('module', ...Object.keys(globals), readFileSync(join(root, 'src', 'js', file), 'utf8'))(module, ...Object.values(globals));
  return module.exports;
};
const F = load('kemformula.js'), S = load('kemstruktura.js', { KemFormula: F }), O = load('kemotopina.js', { KemFormula: F });
const P = load('kemplatno.js', { KemFormula: F, KemStruktura: S, KemOtopina: O });
const ref = JSON.parse(readFileSync(join(root, 'test', 'kemija', 'reference.json'), 'utf8'));
const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} umjesto ${b}`);
const calc = (id, o = {}) => { const c = O.CALCS.find((x) => x.id === id), v = Object.fromEntries(c.fields.map((f) => [f[0], f[2]])); return c.run({ ...v, k: 0, ...o }); };
const value = (r, i = 0) => F.plain(r.out[i][1]);

test('atomske mase: nasumično odabrane vrijednosti iz tablice IUPAC 2024 i zapis izvora', () => {
  assert.match(F.VERSION, /IUPAC\/CIAAW 2024/);
  for (const [e, m] of [['H', 1.008], ['C', 12.011], ['N', 14.007], ['O', 15.999], ['Na', 22.99], ['Cl', 35.45], ['Fe', 55.845], ['Ba', 137.33]]) assert.equal(F.MASS[e], m, e);
});

test('strukture: formula, vodikovi atomi i molarna masa kao RDKit i periodictable', () => {
  for (const q of ref.mols) {
    const { mol } = S.readMol(q.mol);
    assert.ok(S.valid(mol), q.smiles);
    assert.deepEqual({ ...S.total(mol).counts }, q.counts, q.smiles);
    assert.deepEqual(mol.atoms.map((_, i) => S.state(mol, i).h), q.h, q.smiles);
    assert.equal(S.problems(mol).length, 0, q.smiles);
    // Skraćene mase odstupaju od punih najviše za zaokruživanje: do 0,01 % po molekuli.
    near(F.molar(S.total(mol).counts), q.M, q.M * 1e-4, q.smiles);
    const charge = q.formula.match(/[+-]\d*$/)?.[0] || '';
    assert.equal(S.formula(mol).replace(/_\{(\d+)\}/g, '$1').replace(/\^\{.*?\}/g, ''), charge ? q.formula.slice(0, -charge.length) : q.formula, q.smiles);
  }
});

test('MOL V2000: zapis i ponovno čitanje te uređivanje čuvaju atome, veze, naboje i klinove', () => {
  const shape = (m) => ({ a: m.atoms.map((a, i) => [a.e, a.q, a.r, S.state(m, i).h]), b: m.bonds.map((b) => [b.a, b.b, b.o, b.s]) });
  for (const q of ref.mols) {
    const { mol } = S.readMol(q.mol), text = S.writeMol(mol);
    assert.match(text, /V2000/);
    assert.deepEqual(shape(S.readMol(text).mol), shape(mol), q.smiles);
    const c = S.clean(mol);
    if (!c.ok) continue;
    assert.deepEqual(shape(c.mol).a, shape(mol).a, q.smiles);
    for (const b of c.mol.bonds) near(S.dist(c.mol.atoms[b.a], c.mol.atoms[b.b]), 1, 0.12, 'duljina veze ' + q.smiles);
  }
  assert.throws(() => S.readMol('nije mol'), /V2000/);
  assert.throws(() => S.readMol(ref.mols[0].mol.replace('V2000', 'V3000')));
});

test('MOL uvoz: ono što se ne prenosi prijavljuje se u napomenama', () => {
  const line = (e) => '    0.0000    0.0000    0.0000 ' + e.padEnd(3) + ' 0  0  0  0  0  0  0  0  0  0  0  0';
  const file = (bond, props = []) => ['', '', '', '  2  1  0  0  0  0  0  0  0  0999 V2000', line('C'), line('C').replace('    0.0000', '    1.5000'), bond, ...props, 'M  END', ''].join('\n');
  const plain = file('  1  2  1  0'), notes = (t) => S.readMol(t).notes.join(' ');
  assert.equal(notes(plain), '');
  // Druga molekula u SDF datoteci ne uvozi se, a korisnik to mora doznati.
  assert.match(notes(plain + '$$$$\n' + plain + '$$$$\n'), /više molekula/);
  assert.equal(notes(plain + '$$$$\n'), '', 'jedna molekula u SDF-u nema napomenu');
  // Redak iza "A  1" tekst je skraćenice, pa se ne čita kao svojstvo ni kao kraj.
  const alias = S.readMol(file('  1  2  1  0', ['A    1', 'M  END', 'M  CHG  1   2   1']));
  assert.match(alias.notes.join(' '), /Skraćenice/); assert.equal(alias.mol.atoms[1].q, 1);
  assert.match(notes(file('  1  2  2  3')), /dvostruke veze/);
});

test('crtanje: kutovi od 120°, spojeni prsten i upozorenje na valenciju', () => {
  const m = { atoms: [S.atom(0, 0)], bonds: [] };
  const i = S.extend(m, 0, 'C', 1, 0), j = S.extend(m, i, 'O', 1, 0);
  const v = (a, b) => Math.atan2(m.atoms[b].y - m.atoms[a].y, m.atoms[b].x - m.atoms[a].x);
  near(Math.cos(v(i, 0) - v(i, j)), -0.5, 1e-4, 'kut');
  assert.equal(F.plain(S.formula(m)), 'C₂H₆O');
  const r = { atoms: [], bonds: [] };
  S.addRing(r, S.RINGS[0], { x: 0, y: 0 });
  assert.equal(F.plain(S.formula(r)), 'C₆H₆');
  S.addRing(r, S.RINGS[0], { bond: 1 });
  assert.equal(F.plain(S.formula(r)), 'C₁₀H₈');
  const five = { atoms: [S.atom(0, 0), ...[0, 1, 2, 3, 4].map((k) => S.atom(Math.cos(k * 1.2566), Math.sin(k * 1.2566)))], bonds: [1, 2, 3, 4, 5].map((k) => S.bond(0, k, 1, 0)) };
  assert.equal(S.problems(five).length, 1); assert.equal(S.state(five, 0).h, 0);
});

test('izjednačavanje: koeficijenti kao chempy, i očuvani atomi i naboj', () => {
  const ion = (t) => t.replace(/([+-])(\d*)$/, (_, s, n) => '^' + n + s);
  for (const q of ref.eqs) {
    const text = q.left.map(ion).join(' + ') + ' -> ' + q.right.map(ion).join(' + '), r = F.balance(text);
    assert.equal(r.ok, true, text + ' ' + r.error);
    assert.deepEqual(r.coef.map(Number), q.coef, text);
    for (const [, a, b] of r.check) assert.equal(String(a), String(b), text);
  }
});

test('izjednačavanje: tražene pogreške dobivaju poruku', () => {
  for (const t of ['', 'H2 + O2', 'H2 + O2 -> Xx', 'H2 -> O2', 'NaCl -> KCl']) { const r = F.balance(t); assert.equal(r.ok, false, t); assert.ok(r.error.length > 5, t); }
  assert.equal(F.balance('MnO4^- + H2O2 + H^+ -> Mn^2+ + O2 + H2O').many, true);
  assert.equal(F.balance('2 H2 + O2 -> 2 H2O').typed, 'ok');
  assert.equal(F.balance('4 H2 + 2 O2 -> 4 H2O').typed, 'multiple');
  assert.equal(F.balance('H2 + O2 -> H2O').typed ?? 'none', 'none');
});

test('zapis naboja i hidrata s tipkovnice: Fe+2, SO4-2, CuSO4.5H2O', () => {
  for (const [t, f, q] of [['Fe+2', 'Fe²⁺', 2], ['SO4-2', 'SO₄²⁻', -2], ['Cr2O7-2', 'Cr₂O₇²⁻', -2]]) { const s = F.species(t); assert.equal(F.plain(s.rich), f, t); assert.equal(s.charge, q, t); }
  assert.equal(F.plain(F.balance('Fe+2 + Cl2 -> Fe+3 + Cl-').rich), '2 Fe²⁺ + Cl₂ → 2 Fe³⁺ + 2 Cl⁻');
  assert.equal(F.plain(F.balance('Fe+2+Ce+4 -> Fe+3+Ce+3').rich), 'Fe²⁺ + Ce⁴⁺ → Fe³⁺ + Ce³⁺');
  // Plus ispred koeficijenta i dalje razdvaja tvari.
  assert.equal(F.plain(F.balance('Na+2 H2O -> NaOH + H2').rich), '2 Na + 2 H₂O → 2 NaOH + H₂');
  // CuSO4·5H2O: 249,68 g/mol. Točka unutar formule bez vode i dalje je pogreška.
  near(F.molar(F.species('CuSO4.5H2O').counts), 249.68, 0.01, 'hidrat');
  assert.throws(() => F.species('Fe1.5O'));
});

test('polureakcije: permanganat s peroksidom u kiselom i sulfitom u lužnatom (Harris)', () => {
  const a = F.redox('MnO4^- -> Mn^2+', 'H2O2 -> O2', false), b = F.redox('MnO4^- -> MnO2', 'SO3^2- -> SO4^2-', true);
  assert.equal(F.plain(a.rich), '2 MnO₄⁻ + 5 H₂O₂ + 6 H⁺ → 2 Mn²⁺ + 5 O₂ + 8 H₂O');
  assert.equal(F.plain(b.rich), '2 MnO₄⁻ + 3 SO₃²⁻ + H₂O → 2 MnO₂ + 3 SO₄²⁻ + 2 OH⁻');
});

test('mjerodavni reaktant i iskorištenje', () => {
  // 2,50 g BaCl2 (208,23) = 12,006 mmol, 2,00 g Na2SO4 (142,04) = 14,08 mmol; BaSO4 233,39 g/mol: 2,802 g.
  const e = F.balance('BaCl2 + Na2SO4 -> BaSO4 + NaCl'), a = F.amounts(e, [{ u: 1, v: 2.5, c: 0.1 }, { u: 1, v: 2, c: 0.1 }], { p: 0, m: 2.6 });
  assert.equal(a.ok, true); near(a.result.theory, 2.5 / 208.23 * 233.39, 0.001, 'teorijska masa'); near(a.result.pct, 100 * 2.6 / (2.5 / 208.23 * 233.39), 0.05, 'iskorištenje');
  assert.match(a.lines.join(' '), /Mjerodavni reaktant je BaCl/);
});

test('titracija i pH: točni korijeni bilance naboja (mpmath) za slabe kiseline i baze', () => {
  for (const q of ref.titr) near(O.pHat({ t: q.t, pk: q.pk, c: q.c, V: q.V, ct: q.ct }, q.v), q.pH, 2e-5, JSON.stringify(q));
  for (const q of ref.strong) assert.equal(value(calc('jaka', { c: Number(q.c) })), F.fixed(q.pH), 'HCl ' + q.c);
});

test('pH otopina i pufera: točni korijeni bilance naboja (mpmath), i kad je pufer potrošen', () => {
  for (const q of ref.weak) assert.equal(value(calc('slaba', { t: q.t, c: q.c, n: q.pk.length - 1, ...Object.fromEntries(q.pk.map((x, i) => ['p' + (i + 1), x])) })), F.fixed(q.pH), JSON.stringify(q));
  for (const q of ref.buffer) assert.equal(value(calc('pufer', q)), F.fixed(q.pH), JSON.stringify(q));
  // Harris, primjer s puferom tris: 12,43 g tris i 4,67 g tris-hidroklorida u 1 L, pKa 8,07, pH 8,61; uz 12,0 mL HCl 1,00 mol/L pH 8,41.
  const tris = { p: 8.07, ca: 2 * 4.67 / 157.596, Va: 500, cb: 2 * 12.43 / 121.135, Vb: 500 };
  assert.equal(value(calc('pufer', { ...tris, t: 0 })), '8,61'); assert.equal(value(calc('pufer', { ...tris, t: 1, m: 12 })), '8,41');
});

test('atomske mase: cijela tablica prema paketu periodictable', () => {
  let n = 0;
  for (const [e, m] of Object.entries(ref.masses)) if (F.MASS[e]) { n++; near(F.MASS[e], m, Math.max(m * 2e-4, 0.0011), e); }
  assert.ok(n >= 80, String(n));
});

test('titracija: točke ekvivalencije i indikatori iz udžbenika', () => {
  const one = (t, pk) => O.titrate({ t, pk, c: 0.1, V: 25, ct: 0.1 });
  const a = one(1, [4.756]), b = one(3, [9.25]), c = one(1, [2.16, 7.21, 12.32]);
  // c(sol) = 0,05: pH = 7 + (pKa + log c)/2 = 8,73 i 7 - (4,75 + log c)/2 = 5,27.
  near(a.points[0].v, 25, 1e-6, 'V'); near(a.points[0].pH, 7 + (4.756 + Math.log10(0.05)) / 2, 0.01, 'octena'); near(b.points[0].pH, 7 - (4.75 + Math.log10(0.05)) / 2, 0.01, 'amonijak');
  assert.ok(a.indicators.find((i) => i.name === 'Fenolftalein').fits); assert.ok(!a.indicators.find((i) => i.name.startsWith('Metiloran')).fits);
  assert.equal(c.points.length, 3); assert.deepEqual(c.points.map((p) => p.clear), [true, true, false]);
});

test('otopine: udžbeničke vrijednosti i granice', () => {
  near(parseFloat(value(calc('krutina', { f: 'CuSO4·5H2O', c: 0.1, V: 100, w: 100 })).replace(',', '.')), 2.497, 0.001, 'modra galica 249,68 g/mol');
  assert.match(value(calc('udio')), /12,0[78]/); // 37 %-tna HCl, 1,19 g/mL
  assert.match(value(calc('slaba', { k: 0 })), /2,88/); assert.match(value(calc('slaba', { k: 0, t: 1, p1: 9.25 })), /11,12/);
  assert.match(value(calc('pufer')), /4,76/);
  assert.throws(() => calc('krutina', { f: 'Nacl' })); assert.throws(() => calc('pufer', { Va: 0, Vb: 0 }));
});

test('slika: SVG je zatvoren, bez skripte i vanjskih poveznica; prazna ploča nema SVG', () => {
  const svg = P.svg(S.readMol(ref.mols[3].mol).mol, 1);
  assert.match(svg, /^<svg[^]*<\/svg>\s*$/); assert.doesNotMatch(svg, /<script|href|on\w+=/i);
  assert.ok(!P.svg({ atoms: [], bonds: [] }, 1));
});

test('unos se ne čita prešutno krivo: razmak prije vode je hidrat, ostali razmaci između brojeva se odbijaju', () => {
  // Ručno iz tablice IUPAC 2024.
  for (const [text, M] of [['CuSO4 5H2O', 249.677], ['CaCl2 2H2O', 147.008], ['Na2CO3 10H2O', 286.138], ['CuSO4 · 5 H2O', 249.677], ['CuSO4 . 5H2O', 249.677]]) near(F.molar(F.species(text).counts), M, 0.01, text);
  for (const text of ['(NH4)2 SO4', 'H2 O2', 'C2 H6']) assert.throws(() => F.species(text), /razmak/i, text);
  for (const [text, charge] of [['SO4 2-', -2], ['Fe 3+', 3], ['SO4 ^2-', -2]]) assert.equal(F.species(text).charge, charge, text);
});

test('znamenka 0 i indeks iza kojeg bi ostalo 1 nisu naboj', () => {
  for (const [text, key, charge] of [['C4H10+', { C: 4, H: 10 }, 1], ['C60-', { C: 60 }, -1], ['C6H12+', { C: 6, H: 12 }, 1], ['SO42-', { S: 1, O: 4 }, -2], ['PO43-', { P: 1, O: 4 }, -3]]) {
    const q = F.species(text); assert.deepEqual({ ...q.counts }, key, text); assert.equal(q.charge, charge, text);
  }
});

test('minus iona se ne gubi u strelici bez pitanja', () => {
  for (const text of ['Ag++Cl-->AgCl', 'Fe^3++e-->Fe^2+']) { const r = F.balance(text); assert.equal(r.ok, false, text); assert.match(r.error, /razmak/i, text); }
  assert.equal(F.balance('Ag+ + Cl- -> AgCl').ok, true);
  assert.equal(F.balance('H2+O2-->H2O').ok, true);
});

test('molarna masa: broj ispred formule se odbija, Co dobiva napomenu', () => {
  for (const f of ['2CaSO4·H2O', '14CO2']) assert.throws(() => calc('krutina', { f }), /bez broja ispred/, f);
  assert.match(calc('krutina', { f: 'CaCo3' }).warn.join(' '), /kobalt/);
  assert.doesNotMatch(calc('krutina', { f: 'Co3O4' }).warn.join(' '), /kobalt/);
});

test('pufer: potrošen oblik daje nulu i suvišak, nikad negativne množine', () => {
  const step = (o) => calc('pufer', o).steps.map(F.plain).join(' | ');
  // 5 mmol HA + 5 mmol A⁻ (100 mL) i 10 mmol OH⁻: 0 i 10 mmol, suvišak 5 mmol, c(OH⁻) = 0,05 mol/L, pH 12,70.
  const base = calc('pufer', { t: 2, m: 10 });
  assert.equal(value(base), '12,70');
  assert.match(step({ t: 2, m: 10 }), /n\(HA\) = 0 mmol, +n\(A⁻\) = 10 mmol, +suvišak OH⁻ = 5 mmol/);
  assert.match(step({ t: 1, m: 10 }), /n\(HA\) = 10 mmol, +n\(A⁻\) = 0 mmol, +suvišak H⁺ = 5 mmol/);
  assert.doesNotMatch(step({ t: 2, m: 10 }), /−5/);
  assert.match(step({ t: 2, m: 1 }), /nema volumen/);
  const only = calc('pufer', { Vb: 0 });
  assert.doesNotMatch(only.steps.join(' ') + only.warn.join(' '), /potrošen|premašen/);
  assert.match(only.warn.join(' '), /nije pufer/);
});

test('količine, ispis brojeva i postupak', () => {
  const eq = F.balance('H2 + O2 -> H2O');
  const zero = F.amounts(eq, [{ u: 3, v: 0 }, { u: 3, v: 1 }]);
  assert.equal(zero.rows[2].end, 0); assert.equal(zero.rows[1].end, 1);
  // Ispisana M daje prikazani rezultat: 10 g / 2,016 g/mol = 4,96 mol (s 2,02 ispalo bi 4,95).
  assert.match(F.amounts(eq, [{ u: 1, v: 10 }]).lines[0], /2,016 g\/mol = 4,96 mol/);
  assert.equal(F.fixed(-0), '0,00'); assert.equal(F.fixed(-0.001), '0,00');
  assert.doesNotMatch(calc('slaba', { p1: -2 }).steps.join(' '), /−−/);
  // Oksalna kiselina: prvi stupanj je prejak da bi pH na polovici bio pKa.
  const t = { t: 1, pk: [1.25, 3.81], c: 0.1, V: 25, ct: 0.1 }, lines = O.titrationSteps(t, O.titrate(t)).filter((x) => /^Polovica/.test(x));
  assert.doesNotMatch(lines[0], /približno/);
});

test('strukture: ion s punom ljuskom ne dobiva vodik, sam atom H ostaje H, polimerne oznake se javljaju', () => {
  const two = (a, b) => ({ atoms: [S.atom(0, 0, a[0], a[1] || 0), S.atom(1, 0, b[0])], bonds: [S.bond(0, 1)] });
  assert.equal(S.state(two(['Cl', -1], ['C']), 0).h, 0); assert.equal(S.state(two(['Cl', -1], ['C']), 0).ok, false);
  assert.equal(F.plain(S.formula({ atoms: [S.atom(0, 0, 'H')], bonds: [] })), 'H');
  const mol = S.writeMol({ atoms: [S.atom(0, 0, 'C')], bonds: [] }).replace('M  END', 'M  STY  1   1 SRU\nM  END');
  assert.match(S.readMol(mol).notes.join(' '), /polimer/i);
});

test('naboj odvojen razmakom čita se kao naboj, a indeks vodika ne postaje naboj', () => {
  for (const [text, counts, charge] of [['NO3 1-', { N: 1, O: 3 }, -1], ['NH4 1+', { N: 1, H: 4 }, 1], ['SO4 2-', { S: 1, O: 4 }, -2], ['C10H22+', { C: 10, H: 22 }, 1]]) {
    const q = F.species(text); assert.deepEqual({ ...q.counts }, counts, text); assert.equal(q.charge, charge, text);
  }
});

test('pogađanje se uvijek kaže: hidrat iz razmaka, u jednadžbi i polureakciji', () => {
  assert.match(F.species('Na2CO3 H2O').guess, /Na₂CO₃ · H₂O/);
  assert.deepEqual({ ...F.species('Na2CO3 H2O').counts }, { Na: 2, C: 1, O: 4, H: 2 });
  assert.equal(F.species('CuSO4·5H2O').guess, '');
  const eq = F.balance('CH4 + 2O2 -> CO2 2H2O'); assert.equal(eq.typed, null); assert.match(eq.guesses.join(' '), /\+/);
  assert.match(calc('krutina', { f: 'CuSO4 5H2O' }).warn.join(' '), /Pročitano kao/);
  assert.match(F.redox('MnO4- -> Mn2+', 'Fe2+ -> Fe3+').notes.join(' '), /Mn/);
  assert.throws(() => F.species('CaSO4 0.5 H2O'), (e) => e.message.includes('CaSO4 0.5 H2O') && /\(CaSO4\)2·H2O/.test(e.message));
  assert.throws(() => calc('krutina', { f: '2CaSO4·H2O' }), /\(CaSO4\)2·H2O/);
  assert.match(F.species('2CaSO4·H2O').hint, /\(CaSO4\)2·H2O/);
});

test('slijepljena strelica uz ione dobiva uputu, a teorijska masa slijedi iz ispisanih brojeva', () => {
  for (const text of ['HCl+OH-->H2O+Cl-', '2Cl-->Cl2+2e-']) { const r = F.balance(text); assert.equal(r.ok, false, text); assert.match(r.error, /razmak/i, text); }
  const eq = F.balance('Fe2O3 + CO -> Fe + CO2');
  const line = F.amounts(eq, [{ u: 1, v: 93.75 }], { p: 0, m: 1 }).lines.find((l) => l.startsWith('m_{teor.}'));
  const [n, M, m] = [...line.matchAll(/= ([\d,.]+) mol · ([\d,]+) g\/mol = ([\d,]+) g/g)][0].slice(1).map((x) => Number(x.replace(',', '.')));
  near(n * M, m, 0.005, line);
});

test('znamenka ispred odvojenog predznaka: kao slijepljeno i s napomenom, osim superoksida', () => {
  for (const [text, charge, count] of [['S2 -', -2, ['S', 1]], ['N3 -', -3, ['N', 1]], ['SO42 -', -2, ['O', 4]], ['[Fe(CN)6] 4 -', -4, ['C', 6]], ['O2 -', -1, ['O', 2]], ['NO3 -', -1, ['O', 3]]]) {
    const q = F.species(text); assert.equal(q.charge, charge, text); assert.equal(q.counts[count[0]], count[1], text);
  }
  // Napomena ispisuje pročitanu vrstu, ne samo da postoji.
  for (const [text, read] of [['S2 -', 'S²⁻'], ['N3 -', 'N³⁻'], ['NO3 -', 'NO₃⁻'], ['MnO4 -', 'MnO₄⁻'], ['SO4 2 -', 'SO₄²⁻']]) assert.equal(F.species(text).note, read, text);
  assert.deepEqual(F.balance('Ag^+ + NO3 - -> AgNO3').notes, ['NO₃⁻']);
  assert.equal(F.balance('S + 2e- -> S2 -').ok, true);
  assert.equal(F.species('2CuSO4·H2O').hint, ''); assert.match(F.species('2CaSO4·H2O').hint, /\(CaSO4\)2/);
});
