// Reference cases from the accuracy audit of the published version (main 7f61841). Not part of `npm test`: some cases
// fail until the faults are fixed. Run: node test/provjera/racuni.mjs. All data is invented.
// Expected values come from hand derivation; the bulk random checks used scipy, statsmodels and own numpy solvers.
import { loadModules } from '../pomocno/moduli.mjs';

const { statjezgra: J, izraz14: I, analiza14: A, signals10: S } = loadModules().exports;
const zeros = (f, a = -10, b = 10) => A.study(I.parse(f), {}, a, b).zeros.map((x) => Math.round(x * 1e6) / 1e6);
const series = (...parts) => ({ parts: parts.map(([type, n]) => ({ type, n, x: 100, y: 100, r: 0 })), wires: parts.map((_, i) => [2 * i + 1, 2 * ((i + 1) % parts.length)]), selected: 0 });
const peak = (circuit, part, tEnd) => Math.max(...S.solveTransient(circuit, { tEnd, steps: 400 }).readings[part].u);

const CASES = [
  // name, got, expected, tolerance
  ['number 0.125 is not a thousands group', () => J.number('0.125'), 0.125],
  ['number 0.500 typed with a point', () => J.number('0.500'), 0.5],
  ['number with a decimal comma', () => J.number('1.000,5'), 1000.5],
  ['import keeps 0.125 next to decimal commas', () => J.parseTable('x;y\n0.125;1,5\n0.250;2,5').vars[0].x, [0.125, 0.25]],
  ['1/(3x-1) has no zero', () => zeros('1/(3x-1)'), []],
  ['(x+1)/(5x-3) has one zero', () => zeros('(x+1)/(5x-3)'), [-1]],
  ['(x^2-1)/(3x-1) has two zeros', () => zeros('(x^2-1)/(3x-1)'), [-1, 1]],
  ['(x^2-4)/(x-1) has two zeros', () => zeros('(x^2-4)/(x-1)'), [-2, 2]],
  ['oblique asymptote y = -x/3 - 10/9 is found', () => A.asymptotes(A.study(I.parse('(x^2+5x-5)/(-3x-5)'), {}, -10, 10)).filter((l) => 'k' in l).length, 2],
  ['zero next to a pole is not lost', () => zeros('(2x^3-4x^2-5x+4)/(3x^2+5x-4)').length, 3],
  ['RC charging never exceeds the source', () => peak(series(['V', 10], ['R', 100], ['C', 1e-8]), 2, 0.01) <= 10.001, true],
  // Series RLC step: peak = 10 (1 + exp(-pi z / sqrt(1 - z^2))), z = R/2 sqrt(C/L) = 0.0158
  ['RLC step peak with t = 1 s', () => peak(series(['V', 10], ['R', 1], ['H', 1e-3], ['C', 1e-6]), 3, 1), 19.515, 0.2],
];

let failed = 0;
for (const [name, run, expected, tolerance] of CASES) {
  const got = run(), ok = tolerance ? Math.abs(got - expected) <= tolerance : JSON.stringify(got) === JSON.stringify(expected);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${JSON.stringify(got)} (expected ${JSON.stringify(expected)})`);
}
console.log(`${CASES.length - failed} of ${CASES.length} pass`);
process.exit(failed ? 1 : 0);
