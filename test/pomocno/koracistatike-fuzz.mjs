// Seeded workings for Statika nosača: correct ones in several ways of rounding, and the same lines with one mistake each.
// Its own statics (simple beam and cantilever), no code of the studio.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const trim = (s) => s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
export const MODES = {
  d1: (v) => v.toFixed(1), d2: (v) => v.toFixed(2),
  s3: (v) => Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2),
};
const member = { a: 0, b: 1, E: 210, A: 28.48, I: 1943 };

export function cases(seed, count) {
  const r = rng(seed), pick = (list) => list[Math.floor(r() * list.length)], tenth = (lo, hi) => Math.round((lo + r() * (hi - lo)) * 10) / 10, out = [];
  for (let n = 0; n < count; n++) {
    const L = pick([3, 4, 4.5, 5, 5.5, 6, 6.1, 7, 7.5, 8, 9]), cant = r() < 0.25, mode = pick(Object.keys(MODES));
    const q = r() < 0.7 ? tenth(2, 14) : 0, F = !q || r() < 0.5 ? tenth(4, 40) : 0, a = F ? Math.round((0.2 + r() * 0.6) * L * 2) / 2 : 0;
    const s = { nodes: [{ x: 0, y: 0, s: cant ? 1 : 2 }, { x: L, y: 0, s: cant ? 0 : 3 }], members: [{ ...member }],
      loads: [...(q ? [{ k: 'q', i: 0, d1: 0, d2: L, q1: q, q2: q, dir: 0 }] : []), ...(F ? [{ k: 'F', at: 'm', i: 0, d: a, v: F, g: -90 }] : [])] };
    const R = MODES[mode], c = (v) => trim(R(v)).replace('.', ','), back = (v) => +trim(R(v));
    const terms = [...(q ? [q * L * L / 2] : []), ...(F ? [F * a] : [])], S = terms.reduce((x, y) => x + y, 0), W = q * L + F;
    const B = cant ? 0 : S / L, A = W - B, MA = cant ? S : 0, S_ = back(terms.map(back).reduce((x, y) => x + y, 0)), W_ = back(W);
    const B_ = cant ? 0 : back(S_ / L), A_ = cant ? W_ : back(W_ - B_), num = (v) => trim(v.toFixed(4)).replace('.', ',');
    const at = Math.round(r() * (F ? a : L) * 2) / 2 || (F ? a : L) / 2, M = -MA + A * at - q * at * at / 2 - (F && at > a ? F * (at - a) : 0);
    const M_ = -(cant ? S_ : 0) + A_ * at - back(q / 2) * at * at;
    // [line, mistaken lines]
    const lines = [], add = (line, ...wrong) => lines.push([line, wrong]);
    const sum = terms.map(c).join(' - '), off = (v) => v * 1.12 + 0.7, big = (v) => Math.abs(v) >= 2;
    if (terms.every(big)) {
      if (cant) {
        add(`ΣM_A = 0: M_A - ${c(S)} = 0`, `ΣM_A = 0: M_A - ${c(off(S))} = 0`, `ΣM_A = 0: M_A + ${c(S)} = 0`);
        add(`ΣM_A = 0: M_A - ${sum} = 0`, `ΣM_A = 0: M_A - ${terms.map((t, i) => c(i ? t : t * 2)).join(' - ')} = 0`);
        add(`M_A = ${c(S_)}`, `M_A = ${c(off(S))}`, `M_A = ${c(S * 0.9)}`);
      } else {
        add(`ΣM_A = 0: ${num(L)}B_y - ${c(S)} = 0`, `ΣM_A = 0: ${num(L)}B_y - ${c(off(S))} = 0`, `ΣM_A = 0: ${num(L)}B_y + ${c(S)} = 0`, `ΣM_A = 0: ${num(L + 1)}B_y - ${c(S)} = 0`);
        add(`ΣM_A = 0: B_y*${num(L)} - ${sum} = 0`, `ΣM_A = 0: B_y*${num(L)} - ${terms.map((t, i) => c(i ? t : t * 2)).join(' - ')} = 0`);
        if (big(B)) add(`B_y = ${c(S_)}/${num(L)} = ${c(B_)}`, `B_y = ${c(off(B))}`, `B_y = ${c(B * 0.9)}`, `B_y = ${c(-B)}`);
      }
    }
    if (big(W)) {
      add(cant ? `ΣF_y = 0: A_y - ${c(W)} = 0` : `ΣF_y = 0: A_y + B_y - ${c(W)} = 0`, cant ? `ΣF_y = 0: A_y - ${c(off(W))} = 0` : `ΣF_y = 0: A_y + B_y - ${c(off(W))} = 0`);
      if (big(A)) add(cant ? `A_y = ${c(W_)}` : `A_y = ${c(W_)} - ${c(B_)} = ${c(A_)}`, `A_y = ${c(off(A))}`, `A_y = ${c(A * 0.9)}`);
    }
    if (big(M) && big(M_)) add(`M(${num(at)}) = ${c(M_)}`, `M(${num(at)}) = ${c(off(M))}`, `M(${num(at)}) = ${c(M * 0.85)}`);
    if (q && big(A) && big(q / 2)) add(`M(x) = ${cant ? '-' + c(S_) + ' + ' : ''}${c(A_)}x - ${c(q / 2)}x^2 za 0 <= x <= ${num(F ? a : L)}`, `M(x) = ${cant ? '-' + c(S) + ' + ' : ''}${c(off(A))}x - ${c(q / 2)}x^2 za 0 <= x <= ${num(F ? a : L)}`, `M(x) = ${cant ? '-' + c(S) + ' + ' : ''}${c(A)}x - ${c(q)}x^2 za 0 <= x <= ${num(F ? a : L)}`);
    if (q && big(q * L)) add(`${num(q)}*${num(L)} = ${c(q * L)}`, `${num(q)}*${num(L)} = ${c(off(q * L))}`);
    if (big(S / 3)) add(`${c(S)}/3 = ${c(back(S) / 3)}`, `${c(S)}/3 = ${c(off(back(S) / 3))}`);
    out.push({ s, mode, lines });
  }
  return out;
}

// Every line of every correct working, and every mistake in the place of its line
export function measure(check, list) {
  const out = { lines: 0, bad: [], mistakes: 0, caught: 0, accepted: [] };
  for (const { s, lines } of list) {
    const right = lines.map((q) => q[0]), verdicts = check({ s, lines: right }).lines;
    out.lines += right.length;
    verdicts.forEach((v, i) => { if (v.state === 'bad' || v.after) out.bad.push({ s, lines: right.slice(0, i + 1), v: v.after ? 'carry' : 'bad' }); });
    lines.forEach(([, wrong], i) => {
      for (const line of wrong) {
        const v = check({ s, lines: [...right.slice(0, i), line] }).lines[i];
        out.mistakes++; if (v.state === 'bad') out.caught++; else if (v.state === 'ok' && !v.after) out.accepted.push({ s, line, right: lines[i][0] });
      }
    });
  }
  return out;
}
