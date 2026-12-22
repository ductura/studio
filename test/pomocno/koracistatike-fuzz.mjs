// Seeded workings for Statika nosača: correct ones as a student writes them, rounding every step and carrying the rounded
// numbers on, and wrong ones with a value or a load at least 5 % off. Its own statics, no code of the studio.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const trim = (s) => s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
const MODES = {
  d1: (v) => v.toFixed(1), d2: (v) => v.toFixed(2),
  s3: (v) => Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2),
};
export const KINDS = ['simple', 'cantilever', 'overhang', 'inclined', 'truss', 'frame', 'gerber', 'continuous'];

const member = (a, b, more) => ({ a, b, E: 210, A: 28.48, I: 1943, ...more });
const node = (x, y, s = 0, more) => ({ x, y, s, ...more });
const uniform = (i, L, q) => ({ k: 'q', i, d1: 0, d2: L, q1: q, q2: q, dir: 0 });
const force = (i, d, v, g = -90) => ({ k: 'F', at: 'm', i, d, v, g });

export function cases(seed, count, kinds = KINDS) {
  const r = rng(seed), pick = (list) => list[Math.floor(r() * list.length)], tenth = (lo, hi) => Math.round((lo + r() * (hi - lo)) * 10) / 10;
  const halfMetre = (L) => Math.min(L - 0.5, Math.max(0.5, Math.round(r() * L * 2) / 2)), out = [];
  for (let n = 0; n < count; n++) {
    const kind = kinds[n % kinds.length], mode = pick(Object.keys(MODES));
    const R = (v) => +trim(MODES[mode](v)), t = (v) => trim(MODES[mode](v)).replace('.', ','), c = (v) => trim(v.toFixed(3)).replace('.', ',');
    const lines = [];
    // a line, the true value it states (when it states one) and lines that are wrong
    const add = (line, ...wrong) => lines.push([line, wrong.filter(Boolean)]);
    // a value at least 5 % off the true one, written as the student writes numbers
    const miss = (v) => { for (let k = 0; k < 9; k++) { const w = R(v * (r() < 0.5 ? 1.06 + r() * 0.2 : 0.94 - r() * 0.2)); if (Math.abs(w - v) >= 0.05 * Math.abs(v)) return w; } return null; };
    const value = (name, v, shown = R(v), work = '') => { if (Math.abs(v) < 0.2) return; const a = miss(v), b = miss(v);
      // what the student's own rounding gives is not a mistake
      const other = (w) => w !== null && t(w) !== t(shown) && t(w) !== t(v) && Math.abs(w - v) > 0.5 * 10 ** -(trim(MODES[mode](w)).split('.')[1] || '').length * 1.001 && `${name} = ${t(w)}`;
      add(`${name} = ${work}${t(shown)}`, other(a), other(b)); };
    const wrongLoad = (F) => Math.round((F * (r() < 0.5 ? 1.05 + r() * 0.15 : 0.95 - r() * 0.15) + (F > 20 ? 0 : 0.05)) * 10) / 10;
    const far = (F, G) => Math.abs(G - F) >= 0.05 * F;
    const loads = new Set(), load = (line) => (loads.add(line), line);
    // a wrong line that quotes the student's own rounded result, at least 5 % off
    const quoting = (line, stated, truth) => Math.abs(stated - truth) >= 0.05 * Math.abs(truth) && Math.abs(truth) >= 0.2 && lines.at(-1)?.[1].push(line);
    let s;
    if (kind === 'simple' || kind === 'overhang') {
      const L = pick([3, 4, 4.4, 4.5, 5, 5.5, 6, 6.1, 7, 7.5, 8, 9]), e = kind === 'overhang' ? pick([1, 1.5, 2]) : 0, total = L + e;
      const q = tenth(2, 14), F = tenth(4, 40), a = e ? total : halfMetre(L);
      s = { nodes: [node(0, 0, 2), node(L, 0, 3), ...(e ? [node(total, 0)] : [])], members: [member(0, 1), ...(e ? [member(1, 2)] : [])],
        loads: [uniform(0, L, q), ...(e ? [uniform(1, e, q), force(1, e, F)] : [force(0, a, F)])] };
      const B = (q * total * total / 2 + F * a) / L, A = q * total + F - B;
      const W = R(q * total), arm = R(total / 2), Mq = R(W * arm), MF = R(F * a), S = R(Mq + MF), B_ = R(S / L), V = R(W + F), A_ = R(V - B_);
      add(`${c(q)}*${c(total)} = ${t(W)}`, `${c(q)}*${c(total)} = ${t(miss(q * total))}`);
      const G = wrongLoad(F);
      add(`ΣM_A = 0: ${c(L)}B_y - ${t(Mq)} - ${t(MF)} = 0`, far(F, G) && load(`ΣM_A = 0: ${c(L)}B_y - ${t(Mq)} - ${c(G)}*${c(a)} = 0`), `ΣM_A = 0: ${c(L)}B_y - ${t(miss(S))} = 0`);
      add(`ΣM_A = 0: ${c(L)}B_y - ${t(W)}*${t(arm)} - ${c(F)}*${c(a)} = 0`, far(F, G) && load(`ΣM_A = 0: ${c(L)}B_y - ${t(W)}*${t(arm)} - ${c(G)}*${c(a)} = 0`));
      add(`ΣM_A = 0: - ${c(L)}*B_y + ${t(S)} = 0`, far(F, G) && load(`ΣM_A = 0: - ${c(L)}*B_y + ${t(Mq)} + ${c(G)}*${c(a)} = 0`));
      value('B_y', B, B_, `${t(S)}/${c(L)} = `);
      add(`ΣF_y = 0: A_y + B_y - ${t(W)} - ${c(F)} = 0`, far(F, G) && G - F > 0.05 * (q * total + F) && load(`ΣF_y = 0: A_y + B_y - ${t(W)} - ${c(G)} = 0`));
      add(`ΣF_y = 0: A_y + ${t(B_)} - ${t(V)} = 0`, `ΣF_y = 0: A_y + ${t(B_)} - ${t(miss(q * total + F))} = 0`);
      value('A_y', A, A_, `${t(V)} - ${t(B_)} = `);
      quoting(`A_y = ${t(V)} + ${t(B_)} = ${t(R(V + B_))}`, V + B_, A);
      quoting(`M(${c(L)}) = ${t(A_)}*${c(L)} = ${t(R(A_ * L))}`, A_ * L, e ? -(q * e * e / 2 + F * e) : 0.0001);
      const x = Math.min(a, L, Math.round(r() * Math.min(a, L) * 2) / 2 || 0.5), M = A * x - q * x * x / 2;
      value(`M(${c(x)})`, M, R(R(A_ * x) - R(R(q / 2) * x * x)), `${t(A_)}*${c(x)} - ${t(R(q / 2))}*${c(x)}^2 = `);
      value(`M(${c(x)})`, M, R(A_ * x - R(q / 2) * x * x));
      // the same moment taken from the right-hand part
      const xr = Math.max(a, Math.round(r() * L * 2) / 2), d = L - xr;
      if (d > 0) value(`M(${c(xr)})`, B * d - q * d * d / 2, R(R(B_ * d) - R(R(q * d) * (d / 2))), `${t(B_)}*${c(d)} - ${c(q)}*${c(d)}*${c(d / 2)} = `);
    } else if (kind === 'cantilever') {
      const L = pick([2, 2.5, 3, 3.5, 4, 5]), q = tenth(2, 14), F = tenth(4, 40), a = halfMetre(L);
      s = { nodes: [node(0, 0, 1), node(L, 0)], members: [member(0, 1)], loads: [uniform(0, L, q), force(0, a, F)] };
      const M = q * L * L / 2 + F * a, A = q * L + F, W = R(q * L), arm = R(L / 2), Mq = R(W * arm), MF = R(F * a), S = R(Mq + MF), V = R(W + F), G = wrongLoad(F);
      add(`ΣM_A = 0: M_A - ${t(Mq)} - ${t(MF)} = 0`, far(F, G) && load(`ΣM_A = 0: M_A - ${t(Mq)} - ${c(G)}*${c(a)} = 0`), `ΣM_A = 0: M_A - ${t(miss(M))} = 0`);
      add(`ΣM_A = 0: M_A - ${t(W)}*${t(arm)} - ${c(F)}*${c(a)} = 0`, far(F, G) && load(`ΣM_A = 0: M_A - ${t(W)}*${t(arm)} - ${c(G)}*${c(a)} = 0`));
      value('M_A', M, S, `${t(Mq)} + ${t(MF)} = `);
      add(`ΣF_y = 0: A_y - ${t(V)} = 0`, `ΣF_y = 0: A_y - ${t(miss(A))} = 0`);
      value('A_y', A, V);
      quoting(`M_A = ${t(V)}*${c(L)} = ${t(R(V * L))}`, V * L, M);
      const x = Math.round(r() * a * 2) / 2 || 0.5, m = -M + A * x - q * x * x / 2;
      value(`M(${c(x)})`, m, R(-S + R(V * x) - R(R(q / 2) * x * x)), `-${t(S)} + ${t(V)}*${c(x)} - ${t(R(q / 2))}*${c(x)}^2 = `);
      value(`M(${c(x)})`, m, R(-S + V * x - R(q / 2) * x * x));
      const xr = Math.round(r() * a * 2) / 2 || 0.5, d = L - xr, df = a - xr;
      if (d > 0) value(`M(${c(xr)})`, -F * df - q * d * d / 2, R(-R(F * df) - R(R(q * d) * (d / 2))), `-${c(F)}*${c(df)} - ${c(q)}*${c(d)}*${c(d / 2)} = `);
    } else if (kind === 'inclined') {
      const L = pick([4, 5, 6, 7, 8]), F = tenth(6, 40), a = halfMetre(L), angle = pick([30, 45, 60]), q = r() < 0.5 ? tenth(2, 9) : 0;
      s = { nodes: [node(0, 0, 2), node(L, 0, 3)], members: [member(0, 1)], loads: [force(0, a, F, -angle), ...(q ? [uniform(0, L, q)] : [])] };
      const rad = angle * Math.PI / 180, fx = F * Math.cos(rad), fy = F * Math.sin(rad), B = (fy * a + q * L * L / 2) / L, A = fy + q * L - B;
      // sines and cosines as they are written: 0,5, 0,71 or 0,707, 0,87 or 0,866
      const places = pick([1, 2, 3]), k = +Math.sin(rad).toFixed(places), fy_ = R(F * k), fx_ = R(F * +Math.cos(rad).toFixed(places)), arm = R(L / 2), Mq = R(R(q * L) * arm), P = R(fy_ * a), S = R(P + Mq), B_ = R(S / L), V = R(fy_ + R(q * L)), G = wrongLoad(F);
      add(`${c(F)}*${c(k)} = ${t(fy_)}`, `${c(F)}*${t(k)} = ${t(miss(fy))}`);
      add(`ΣF_x = 0: A_x + ${t(fx_)} = 0`, `ΣF_x = 0: A_x + ${t(miss(fx))} = 0`);
      value('A_x', -fx, -fx_);
      add(`ΣM_A = 0: ${c(L)}B_y - ${t(fy_)}*${c(a)}${q ? ' - ' + t(Mq) : ''} = 0`, far(F, G) && load(`ΣM_A = 0: ${c(L)}B_y - ${c(G)}*${c(k)}*${c(a)}${q ? ' - ' + t(Mq) : ''} = 0`));
      add(`ΣM_A = 0: ${c(L)}B_y - ${t(S)} = 0`, `ΣM_A = 0: ${c(L)}B_y - ${t(miss(fy * a + q * L * L / 2))} = 0`);
      value('B_y', B, B_, `${t(S)}/${c(L)} = `);
      add(`ΣF_y = 0: A_y + B_y - ${t(V)} = 0`, `ΣF_y = 0: A_y + B_y - ${t(miss(fy + q * L))} = 0`);
      value('A_y', A, R(V - B_), `${t(V)} - ${t(B_)} = `);
      quoting(`A_y = ${t(V)} + ${t(B_)} = ${t(R(V + B_))}`, V + B_, A);
    } else if (kind === 'truss') {
      const L = pick([4, 5, 6, 8]), x = halfMetre(L), h = pick([1.5, 2, 2.5, 3]), F = tenth(5, 40);
      s = { nodes: [node(0, 0, 2, { h: true }), node(L, 0, 3, { h: true }), node(x, h, 0, { h: true })], members: [member(0, 1), member(0, 2), member(1, 2)], loads: [{ k: 'F', at: 'n', i: 2, v: F, g: -90 }] };
      const B = F * x / L, A = F - B, sin = h / Math.hypot(x, h), sin2 = h / Math.hypot(L - x, h), cot = x / h;
      const B_ = R(R(F * x) / L), A_ = R(F - B_), places = pick([1, 2, 3]), k = +sin.toFixed(places), k2 = +sin2.toFixed(places), ct = +cot.toFixed(places), G = wrongLoad(F);
      add(`ΣM_A = 0: ${c(L)}B_y - ${t(R(F * x))} = 0`, far(F, G) && load(`ΣM_A = 0: ${c(L)}B_y - ${c(G)}*${c(x)} = 0`));
      value('B_y', B, B_); value('A_y', A, A_, `${c(F)} - ${t(B_)} = `);
      value('S_AB', A * cot, R(A_ * ct), `${t(A_)}*${c(ct)} = `);
      value('S_AC', -A / sin, -R(A_ / k), `-${t(A_)}/${c(k)} = `);
      value('S_BC', -B / sin2, -R(B_ / k2));
      quoting(`S_AB = ${t(A_)}*${c(+(h / x).toFixed(3))} = ${t(R(A_ * h / x))}`, A_ * h / x, A * cot);
      quoting(`S_AC = -${t(A_)}*${c(k)} = ${t(-R(A_ * k))}`, -A_ * k, -A / sin);
      quoting(`S_BC = -${t(B_)}`, -B_, -B / sin2);
    } else if (kind === 'frame') {
      const h = pick([2, 2.5, 3, 4]), w = pick([4, 4.4, 5, 6, 7]), q = tenth(3, 14), F = tenth(4, 30);
      s = { nodes: [node(0, 0, 2), node(0, h), node(w, h), node(w, 0, 3)], members: [member(0, 1), member(1, 2), member(2, 3)], loads: [uniform(1, w, q), { k: 'F', at: 'n', i: 1, v: F, g: 0 }] };
      const D = (q * w * w / 2 + F * h) / w, A = q * w - D;
      const W = R(q * w), arm = R(w / 2), Mq = R(W * arm), MF = R(F * h), S = R(Mq + MF), D_ = R(S / w), G = wrongLoad(F);
      add(`ΣF_x = 0: A_x + ${c(F)} = 0`, far(F, G) && load(`ΣF_x = 0: A_x + ${c(G)} = 0`));
      add(`ΣM_A = 0: ${c(w)}D_y - ${t(Mq)} - ${t(MF)} = 0`, far(F, G) && load(`ΣM_A = 0: ${c(w)}D_y - ${t(Mq)} - ${c(G)}*${c(h)} = 0`), `ΣM_A = 0: ${c(w)}D_y - ${t(miss(q * w * w / 2 + F * h))} = 0`);
      add(`ΣM_A = 0: ${c(w)}D_y - ${t(W)}*${t(arm)} - ${c(F)}*${c(h)} = 0`, far(F, G) && load(`ΣM_A = 0: ${c(w)}D_y - ${t(W)}*${t(arm)} - ${c(G)}*${c(h)} = 0`));
      value('D_y', D, D_, `${t(S)}/${c(w)} = `);
      add(`ΣF_y = 0: A_y + D_y - ${t(W)} = 0`, `ΣF_y = 0: A_y + D_y - ${t(miss(q * w))} = 0`);
      value('A_y', A, R(W - D_), `${t(W)} - ${t(D_)} = `);
      quoting(`A_y = ${t(W)} + ${t(D_)} = ${t(R(W + D_))}`, W + D_, A);
    } else if (kind === 'gerber') {
      const a = pick([1.5, 2, 2.5, 3]), b = pick([3, 4, 4.4, 5, 6]), p = halfMetre(b), F = tenth(6, 40), q = tenth(2, 9);
      s = { nodes: [node(0, 0, 1), node(a, 0, 0, { h: true }), node(a + b, 0, 3)], members: [member(0, 1), member(1, 2)], loads: [uniform(0, a, q), force(1, p, F)] };
      const C = F * p / b, A = F + q * a - C, M = F * (a + p) + q * a * a / 2 - C * (a + b);
      const FP = R(F * p), C_ = R(FP / b), V = R(F + R(q * a)), A_ = R(V - C_), M1 = R(F * (a + p)), M2 = R(R(q * a) * R(a / 2)), M3 = R(C_ * (a + b)), G = wrongLoad(F);
      add(`ΣM_B = 0: ${c(b)}C_y - ${t(FP)} = 0`, far(F, G) && load(`ΣM_B = 0: ${c(b)}C_y - ${c(G)}*${c(p)} = 0`));
      value('C_y', C, C_, `${t(FP)}/${c(b)} = `);
      add(`ΣF_y = 0: A_y + C_y - ${t(V)} = 0`, `ΣF_y = 0: A_y + C_y - ${t(miss(F + q * a))} = 0`);
      value('A_y', A, A_, `${t(V)} - ${t(C_)} = `);
      value('M_A', M, R(M1 + M2 - M3), `${t(M1)} + ${t(M2)} - ${t(M3)} = `);
      quoting(`M_A = ${t(A_)}*${c(a + b)} = ${t(R(A_ * (a + b)))}`, A_ * (a + b), M);
    } else {
      const L = pick([3, 4, 4.4, 5, 6, 7]), q = tenth(3, 14);
      s = { nodes: [node(0, 0, 2), node(L, 0, 3), node(2 * L, 0, 3)], members: [member(0, 1), member(1, 2)], loads: [uniform(0, L, q), uniform(1, L, q)] };
      const A = 3 * q * L / 8, B = 10 * q * L / 8, qL = R(q * L), A_ = R(R(3 * qL) / 8), B_ = R(R(2 * qL) - R(2 * A_));
      value('A_y', A, A_, `3*${t(qL)}/8 = `);
      value('B_y', B, B_, `2*${t(qL)} - 2*${t(A_)} = `);
      value('C_y', A, A_);
      quoting(`B_y = ${t(qL)} - ${t(A_)} = ${t(R(qL - A_))}`, qL - A_, B);
      add(`ΣF_y = 0: ${t(A_)} + B_y + ${t(A_)} - ${t(R(2 * qL))} = 0`, `ΣF_y = 0: ${t(A_)} + B_y + ${t(A_)} - ${t(miss(2 * q * L))} = 0`);
      const x = Math.min(L, Math.round(r() * L * 2) / 2 || 0.5);
      value(`M(${c(x)})`, A * x - q * x * x / 2, R(R(A_ * x) - R(R(q / 2) * x * x)), `${t(A_)}*${c(x)} - ${t(R(q / 2))}*${c(x)}^2 = `);
    }
    out.push({ s, kind, mode, lines, loads });
  }
  return out;
}

// Every line of every correct working, and every wrong line in the place of its line. Counts per kind of structure.
export function measure(check, list) {
  const kinds = {};
  for (const { s, kind, lines, loads } of list) {
    const k = kinds[kind] ||= { lines: 0, unknown: 0, bad: [], carried: [], wrong: 0, caught: 0, open: 0, accepted: [], load: 0, loadAccepted: 0 };
    const right = lines.map((q) => q[0]), verdicts = check({ s, lines: right }).lines;
    k.lines += right.length;
    verdicts.forEach((v, i) => { if (v.state === 'bad') k.bad.push({ s, lines: right.slice(0, i + 1) }); else if (v.after) k.carried.push({ s, lines: right.slice(0, i + 1) }); else if (v.state === 'unknown') k.unknown++; });
    lines.forEach(([, wrong], i) => {
      for (const line of wrong) {
        const v = check({ s, lines: [...right.slice(0, i), line] }).lines[i], wrongLoad = loads.has(line);
        k.wrong++; k.load += wrongLoad;
        if (v.state === 'bad' || v.after) k.caught++; else if (v.state === 'unknown') k.open++; else { k.accepted.push({ s, line, right: right[i], before: right.slice(0, i) }); k.loadAccepted += wrongLoad; }
      }
    });
  }
  return kinds;
}
export const total = (kinds) => Object.values(kinds).reduce((a, k) => Object.fromEntries(Object.entries(k).map(([n, v]) => [n, Array.isArray(v) ? (a[n] || []).concat(v) : (a[n] || 0) + v])), {});
