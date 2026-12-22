#!/usr/bin/env python3
"""Reference workings for test/koracistatike.test.mjs: python3 koracistatike.py <structures> <seed>

Statically determinate structures solved here with exact fractions from the equilibrium equations, without any code of the
studio. Every row is [model, earlier lines, line, truth (1 correct, 0 wrong), tag]; a wrong line is kept only when the exact
solution contradicts it. Internal forces come from the forces to the left of the section. All structures are invented.
"""
import json, random, sys
from fractions import Fraction as Q

COUNT, SEED = int(sys.argv[1]), int(sys.argv[2])
rnd = random.Random(SEED)
out = []


def txt(v, dec=False):
    v = Q(v)
    if v.denominator == 1: return str(v)
    f = v
    for d in range(1, 4):
        if (f * 10 ** d).denominator == 1: return f'{float(f):.{d}f}'.replace('.', ',')
    return f'({v.numerator}/{v.denominator})' if not dec else f'{float(v):.2f}'.replace('.', ',')


def solve(A, b):
    n = len(b); M = [r[:] + [c] for r, c in zip(A, b)]
    for i in range(n):
        p = next((r for r in range(i, n) if M[r][i]), None)
        if p is None: return None
        M[i], M[p] = M[p], M[i]; k = M[i][i]; M[i] = [x / k for x in M[i]]
        for r in range(n):
            if r != i and M[r][i]: f = M[r][i]; M[r] = [x - f * y for x, y in zip(M[r], M[i])]
    return [r[-1] for r in M]


SEC = dict(n='IPE 200', E=210, A=28.5, I=1943)
half = lambda a, b: Q(rnd.randint(2 * a, 2 * b), 2)


def structure():
    """nodes, supports (index, name, direction or 'M'), members, point loads (member, place, down), moments, uniform loads"""
    kind = rnd.choice(['simple', 'simple', 'overhang', 'cantilever', 'gerber', 'frame'])
    if kind == 'frame':
        h, L = half(2, 4), half(3, 8)
        return kind, [(0, 0), (0, h), (L, h), (L, 0)], {0: 2, 3: 3}, [], [(0, 1), (1, 2), (2, 3)]
    a, b, c = half(2, 5), half(1, 3), half(2, 5)
    if kind == 'simple': return kind, [(0, 0), (a, 0)], {0: 2, 1: 3}, [], [(0, 1)]
    if kind == 'cantilever': return kind, [(0, 0), (a, 0)], {0: 1}, [], [(0, 1)]
    if kind == 'overhang': return kind, [(0, 0), (a, 0), (a + b, 0)], {0: 2, 1: 3}, [], [(0, 1), (1, 2)]
    return kind, [(0, 0), (a, 0), (a + b, 0), (a + b + c, 0)], {0: 2, 1: 3, 3: 3}, [2], [(0, 1), (1, 2), (2, 3)]


def case():
    kind, nodes, sup, hinge, mem = structure()
    L = 'ABCDEFG'; ln = [abs(nodes[b][0] - nodes[a][0]) + abs(nodes[b][1] - nodes[a][1]) for a, b in mem]
    loads, js = [], []                                    # (x, y, fx, fy, m, member, text size)
    spread = []
    for _ in range(rnd.randint(1, 3)):
        i = rnd.randrange(len(mem)); a, b = mem[i]; flat = nodes[a][1] == nodes[b][1]; t = rnd.choice([Q(1, 2), Q(1, 4), Q(1), Q(3, 4)])
        what = rnd.choice('FFqM'); v = rnd.choice([2, 4, 5, 6, 8, 10, 12, 15, 20])
        if hinge and what == 'M' and t in (0, 1): t = Q(1, 2)
        px = nodes[a][0] + (nodes[b][0] - nodes[a][0]) * t; py = nodes[a][1] + (nodes[b][1] - nodes[a][1]) * t; d = ln[i] * t
        if what == 'F' or not flat and what == 'q':
            if flat: loads.append((px, py, 0, -v, 0, i)); g = -90
            else: loads.append((px, py, v, 0, 0, i)); g = 0
            js.append(dict(k='F', at='m', i=i, d=float(d), v=v, g=g))
        elif what == 'M':
            s = rnd.choice([1, -1]); loads.append((px, py, 0, 0, s * v, i)); js.append(dict(k='M', at='m', i=i, d=float(d), v=s * v))
        else:
            loads.append((nodes[a][0] + ln[i] / 2, nodes[a][1], 0, -v * ln[i], 0, i)); spread.append((i, v)); js.append(dict(k='q', i=i, d1=0, d2=float(ln[i]), q1=v, q2=v, dir=0))
    U = []
    for i, s in sup.items():
        if s in (1, 2): U += [(i, L[i] + '_x', (1, 0)), (i, L[i] + '_y', (0, 1))]
        if s == 3: U.append((i, L[i] + '_y', (0, 1)))
        if s == 1: U.append((i, 'M_' + L[i], None))
    cross = lambda o, p, d: (p[0] - o[0]) * d[1] - (p[1] - o[1]) * d[0]

    def moment(o, members=None):
        ns = None if members is None else {n for m in members for n in mem[m]}
        return ([Q(0) if ns is not None and i not in ns else Q(1) if d is None else Q(cross(nodes[o], nodes[i], d)) for i, _, d in U],
                [Q(m if m else cross(nodes[o], (x, y), (fx, fy))) for x, y, fx, fy, m, k in loads if members is None or k in members])

    def force(k): return [Q(0) if d is None else Q(d[k]) for _, _, d in U], [Q(l[2 + k]) for l in loads]
    first = min(sup); eqs = [force(0), force(1), moment(first)] + [moment(h, [0, 1]) for h in hinge]
    X = solve([e[0] for e in eqs], [-sum(e[1], Q(0)) for e in eqs])
    if X is None: return
    model = dict(nodes=[dict(x=float(x), y=float(y), s=sup.get(i, 0), g=0, **({'h': True} if i in hinge else {})) for i, (x, y) in enumerate(nodes)],
                 members=[dict(a=a, b=b, **SEC) for a, b in mem], loads=js)
    names = [u[1] for u in U]

    def write(label, row, sign=1, known=()):
        """One equation as a student writes it; the reactions in `known` stand as numbers."""
        a, l = row; t = []
        arm = (lambda f, k: f if abs(k) == 1 else f'{f}*{txt(abs(k))}') if 'M' in label else (lambda f, k: f)
        for v in l:
            if v: t.append((v * sign, txt(abs(v))))
        for j, k in enumerate(a):
            if not k or j in known and not X[j]: continue
            if j in known: t.append((k * X[j] * sign, arm(txt(abs(X[j])), k)))
            else: t.append((k * sign, arm(names[j], k)))
        rnd.shuffle(t)
        if not t: return None
        s = ''.join((' - ' if v < 0 else ' + ' if i else '') + q for i, (v, q) in enumerate(t)).strip()
        return f'{label}{rnd.choice([" = 0: ", ": "])}{s} = 0'

    def holds(row, base):
        """Is `row` a multiple of `base` once X is used for the reactions it does not contain?"""
        return sum((k * x for k, x in zip(row[0], X)), sum(row[1], Q(0))) == 0
    put = lambda before, line, truth, tag: line and out.append([model, before, line, int(truth), kind + ' ' + tag])
    rows = [('ΣF_x', force(0)), ('ΣF_y', force(1))] + [('ΣM_' + L[o], moment(o)) for o in range(len(nodes))]
    if hinge: rows += [('ΣM_C', moment(2, [0, 1])), ('ΣM_C', moment(2, [2]))]
    for label, row in rows:
        if not any(row[0]): continue
        put([], write(label, row, rnd.choice([1, -1])), 1, 'equation')
        live = [j for j, k in enumerate(row[0]) if k]
        if len(live) > 1:
            j = rnd.choice(live)
            if X[j] == 0 or len(txt(X[j])) < 7 and '/' not in txt(X[j]): put([], write(label, row, 1, (j,)), 1, 'substituted')
        for tag in ('loadsign', 'missing', 'support', 'arm', 'direction', 'label'):
            a, l = row[0][:], row[1][:]
            nz = [i for i, v in enumerate(l) if v]
            if tag in ('loadsign', 'missing'):
                if not nz: continue
                i = rnd.choice(nz); l[i] = -l[i] if tag == 'loadsign' else Q(0)
            elif tag == 'support': a[rnd.choice(live)] = Q(0)
            elif tag == 'arm':
                if 'M' not in label: continue
                a[rnd.choice(live)] *= rnd.choice([Q(1, 2), 2, Q(3, 2)])
            elif tag == 'direction': j = rnd.choice(live); a[j] = -a[j]
            else: continue
            if any(a) and not holds((a, l), row): put([], write(label, (a, l), 1), 0, 'equation ' + tag)
    for j, n in enumerate(names):
        unit = rnd.choice(['', ' kN' if U[j][2] else ' kNm'])
        put([], f'{n} = {txt(X[j])}{unit}', 1, 'reaction')
        if X[j].denominator > 1: put([], f'{n} = {float(X[j]):.2f}'.replace('.', ','), 1, 'reaction rounded')
        for w in {X[j] + 1, -X[j], X[j] * 2, X[j] / 2} - {X[j]}: put([], f'{n} = {txt(w)}{unit}', 0, 'reaction')
        # a wrong value after a right equation, and values that follow from it
        rest = [k for k in range(len(U)) if k != j]
        row = next((r for q, r in rows if [bool(k) for k in r[0]] == [k == j for k in range(len(U))] and any(r[1])), None)
        if row: put([write('ΣM_A' if row is rows[2][1] else 'ΣF_y', row)] if False else [], f'{n} = {txt(X[j] + Q(1, 2))}', 0, 'reaction')
    # one wrong moment equation, then everything that follows from it: only the first line is wrong (truth 2: follows)
    if kind in ('simple', 'overhang') and nodes[1] and sum(force(1)[1], Q(0)):
        a, l = moment(0); w = l[:]; nz = [i for i, v in enumerate(w) if v]
        if nz:
            i = rnd.choice(nz); w[i] = rnd.choice([-w[i], Q(0), w[i] * 2]); jb = names.index('B_y'); ja = names.index('A_y')
            B = -sum(w, Q(0)) / a[jb]; A = -sum(force(1)[1], Q(0)) - B; e0 = write('ΣM_A', (a, w))
            if B != X[jb] and B > 0 and e0:
                loads_ = ''.join((' - ' if v < 0 else ' + ') + txt(abs(v)) for v in force(1)[1] if v)
                for dec in (False, True):
                    b, c = txt(B, dec), txt(A, dec); chain = [e0, f'B_y = {b}', f'ΣF_y = 0: A_y + {b}{loads_} = 0', f'A_y = {c}']
                    if dec and '/' not in txt(B): continue
                    if dec and abs(A - Q(c.replace(',', '.'))) > Q(1, 200): continue
                    put([], chain[0], 0, 'chain start')
                    for q in range(1, 4): out.append([model, chain[:q], chain[q], 2, kind + ' chain ' ])
                    if not dec:                       # section near the left support, with the student's own A_y
                        t = Q(1, 4); V, M_ = A, A * t; clear = all(l[0] > t for l in loads)
                        for i, v in spread:
                            if i == 0: V -= v * t; M_ -= v * t * t / 2
                        if clear:
                            for q_, val in (('V', V), ('M', M_)): out.append([model, chain, f'{q_}({txt(t)}) = {txt(val)}', 2, kind + ' own'])
                            for z in (V + 1, V - 2):
                                if z not in (X[ja] + V - A, -(X[ja] + V - A), -V): out.append([model, chain, f'V({txt(t)}) = {txt(z)}', 3, kind + ' own-end'])
                    if A + 1 != X[ja]: out.append([model, chain[:3], f'A_y = {txt(A + 1, dec)}', 3, kind + ' chain-end'])
    if kind == 'frame': return
    # N, V, M from the forces to the left of the section, the student's x from the left end
    end = nodes[-1][0]
    marks = sorted({Q(0), Q(end)} | {Q(n[0]) for n in nodes} | {Q(l[0]) for l in loads if not any(l is q for q in ())} )
    udl = {i: sum(v for k, v in spread if k == i) for i in range(len(mem))}
    points = [l for l in loads if not (l[4] == 0 and any(l[5] == i and l[3] == -v * ln[i] and l[0] == nodes[mem[i][0]][0] + ln[i] / 2 for i, v in spread))]
    if len(points) + len(spread) != len(loads): return      # a point load that looks like a resultant: skip the diagrams
    marks = sorted({Q(0), Q(end)} | {Q(n[0]) for n in nodes} | {Q(l[0]) for l in points})
    polys = []
    for x0, x1 in zip(marks, marks[1:]):
        mid = (x0 + x1) / 2; V = [Q(0)] * 2; M = [Q(0)] * 3
        for (i, _, d), v in zip(U, X):
            if nodes[i][0] > x0: continue
            if d is None: M[0] -= v
            elif d[1]: V[0] += v; M[0] -= v * nodes[i][0]; M[1] += v
        for x, _, _, fy, m, _ in points:
            if x > x0: continue
            V[0] += fy; M[0] -= fy * x + m; M[1] += fy
        for i, w in udl.items():
            s, e = Q(nodes[mem[i][0]][0]), Q(nodes[mem[i][1]][0])
            if not w or s > x0: continue
            if e <= x0: V[0] -= w * (e - s); M[1] -= w * (e - s); M[0] += w * (e - s) * (s + e) / 2
            else: V[0] += w * s; V[1] -= w; M[0] -= Q(w) * s * s / 2; M[1] += w * s; M[2] -= Q(w, 2)
        polys.append((x0, x1, M[:]))
        poly = lambda c: ''.join((' - ' if v < 0 else ' + ' if i else '') + (txt(abs(v)) if p == 0 else (txt(abs(v)) + '*x' if abs(v) != 1 else 'x') + ('^2' if p == 2 else '')) for i, (p, v) in enumerate((p, v) for p, v in enumerate(c) if v)).strip() or '0'
        at = lambda c, x: sum(v * x ** p for p, v in enumerate(c))
        for key, c in (('V', V), ('M', M)):
            span = f' za {txt(x0)} ≤ x ≤ {txt(x1)}'
            if '/' in span: span = ''
            put([], f'{key}(x) = {poly(c)}{span}', 1, 'formula')
            put([], f'{key}({txt(mid)}) = {txt(at(c, mid))}', 1, 'section')
            w = c[:]; p = rnd.randrange(len(c)); w[p] += rnd.choice([1, 2, -1, -3])
            if span: put([], f'{key}(x) = {poly(w)}{span}', 0, 'formula')
            put([], f'{key}({txt(mid)}) = {txt(at(c, mid) + rnd.choice([1, -2, 5]))}', 0, 'section')
            if at(c, mid): put([], f'{key}({txt(mid)}) = {txt(at(c, mid) * 2)}', 0, 'section')


    # stress |M|max / W with W = I / (h / 2) for IPE 200, and the deflection from EI w'' = M, w(supports) = 0
    ev = lambda c, t: sum(v * t ** p for p, v in enumerate(c))
    peak = max(abs(ev(c, t)) for a, b, c in polys for t in [a, b] + ([-c[1] / (2 * c[2])] if c[2] and a <= -c[1] / (2 * c[2]) <= b else []))
    W = 1943 / 10
    com = lambda v, n=2: f'{float(v):.{n}f}'.replace('.', ',')
    if float(peak) > .5:
        sigma = float(peak) * 1000 / W
        put([], f'σ_max = {com(sigma)} MPa', 1, 'stress'); put([], f'σ_max = {txt(peak, True)} kNm / 194,3 cm³ = {com(sigma, 1)} MPa', 1, 'stress')
        for k in (.5, 1.1, 2, 10, .98): put([], f'σ_max = {com(sigma * k)} MPa', 0, 'stress')
    if kind == 'gerber': return
    integ = lambda c: [Q(0)] + [v / (p + 1) for p, v in enumerate(c)]
    th, w0, seg = Q(0), Q(0), []
    for a, b, c in polys:
        t = integ(c); t[0] = th - ev(t, a); w_ = integ(t); w_[0] = w0 - ev(w_, a); seg.append((a, b, w_)); th, w0 = ev(t, b), ev(w_, b)
    raw = lambda t: next(ev(w_, t) for a, b, w_ in seg if a <= t <= b)
    C = Q(0) if kind == 'cantilever' else -raw(nodes[1][0]) / nodes[1][0]
    EI = 210 * 1943 * .01
    grid = [abs(float(raw(Q(end) * i / 400) + C * Q(end) * i / 400)) for i in range(401)]
    for t in (Q(end) / 4, Q(end) / 2, Q(end)):
        v = abs(float(raw(t) + C * t)) / EI * 1000
        if v < .5 or '/' in txt(t): continue
        put([], f'w({txt(t)}) = {com(v)} mm', 1, 'sag')
        for k in (.5, 1.1, 1.6, 10, .97): put([], f'w({txt(t)}) = {com(v * k)} mm', 0, 'sag')
    v = max(grid) / EI * 1000
    if v > .5:
        put([], f'w_max = {com(v)} mm', 1, 'sag')
        for k in (.5, 1.1, 1.6, .97): put([], f'w_max = {com(v * k)} mm', 0, 'sag')


for _ in range(COUNT): case()
print('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]')
