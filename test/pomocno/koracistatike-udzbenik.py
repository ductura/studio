#!/usr/bin/env python3
"""Textbook cases for test/koracistatike.test.mjs: python3 koracistatike-udzbenik.py

Closed formulas as printed in textbooks (J. M. Gere, B. J. Goodno, Mechanics of Materials: beam tables; R. C. Hibbeler,
Structural Analysis: fixed-end moments and trusses). Every beam is also solved here by integrating EI w'''' = q in SymPy and
the formula must agree, so a misremembered formula cannot enter the fixture. Nothing here uses the code of the studio.
Row: [title, model, right lines, wrong lines]; every wrong line stands alone.
"""
import json
from sympy import Rational as Q, symbols, solve, integrate, sqrt, diff, nsimplify, simplify, Piecewise

x = symbols('x')
SEC = dict(E=210, A=28.48, I=1943)
out = []


def txt(v):
    v = nsimplify(v)
    if v == int(v): return str(int(v))
    for d in (1, 2):
        if v * 10 ** d == int(v * 10 ** d): return f'{float(v):.{d}f}'.replace('.', ',')
    return f'{float(v):.3f}'.replace('.', ',')


def beam(L, supports, loads):
    """Reactions and M(x) by integration. supports {x: 'fixed'|'pin'}; loads ('F', a, P) down, ('q', a, b, q1, q2), ('M', a, m) ccw."""
    R = {}; un = []
    for a, k in supports.items():
        R[a] = symbols(f'R{len(un)}'); un.append(R[a])
        if k == 'fixed': R[(a, 'm')] = symbols(f'm{len(un)}'); un.append(R[(a, 'm')])
    marks = sorted({Q(0), Q(L)} | {Q(a) for a in supports} | {Q(v) for l in loads for v in (l[1:3] if l[0] == 'q' else l[1:2])})
    def M(at):                                        # moment of everything left of the section
        m = 0
        for a in supports:
            if a <= at: m += R[a] * (x - a) - R.get((a, 'm'), 0)
        for l in loads:
            if l[1] > at: continue
            if l[0] == 'F': m -= l[2] * (x - l[1])
            elif l[0] == 'M': m -= l[2]
            else:
                a, b, q1, q2 = l[1:]; s = symbols('s'); q = q1 + (q2 - q1) * (s - a) / Q(b - a)
                m -= integrate(q * (x - s), (s, a, x if at < b else b))
        return m
    eq, C = [], []; W = []
    for i, (a, b) in enumerate(zip(marks, marks[1:])):
        c, d = symbols(f'c{i} d{i}'); C += [c, d]; m = M(a); t = integrate(m, x) + c; w = integrate(t, x) + d; W.append((a, b, m, t, w))
        if i: p = W[i - 1]; eq += [(t - p[3]).subs(x, a), (w - p[4]).subs(x, a)]
    for a, k in supports.items():
        p = next(p for p in W if p[0] <= a <= p[1]); eq.append(p[4].subs(x, a))
        if k == 'fixed': eq.append(p[3].subs(x, a))
    last = W[-1]; end = (supports.get(L) and R[L]) or 0
    eq += [(last[2].subs(x, L) - R.get((L, 'm'), 0) - sum(l[2] for l in loads if l[0] == 'M' and l[1] == L)), diff(last[2], x).subs(x, L) + end + sum(-l[2] for l in loads if l[0] == 'F' and l[1] == L)]
    sol = solve(eq, un + C, dict=True)[0]
    return {k: sol[v] for k, v in R.items()}, [(a, b, simplify(m.subs(sol)), simplify(w.subs(sol))) for a, b, m, _, w in W]


def case(title, L, supports, loads, right, wrong):
    """right: [(text name, value from the formula, check(R, M) from the integration)]"""
    R, M = beam(L, supports, loads)
    at = lambda v: next(m for a, b, m, _ in M if a <= v <= b).subs(x, v)
    lines = []
    sag = lambda v: abs(next(w for a, b, _, w in M if a <= v <= b).subs(x, v))
    for name, value, what in right:
        if what[0] == 'w':                            # deflection: EI w in kNm³, printed in mm for the profile SEC
            place = what[1] if what[1] is not None else max((r for a, b, _, w in M for r in [a, b] + [r for r in solve(diff(w, x), x) if r.is_real and a <= r <= b]), key=lambda v: float(sag(v)))
            assert abs(float(sag(place) - value)) < 1e-9, (title, name, sag(place), value)
            lines.append(f"{name} = {float(value) / (SEC['E'] * SEC['I'] * 1e-2) * 1000:.2f} mm".replace('.', ',')); continue
        if isinstance(what, str): mine = max((abs(at(c)) for a, b, m, _ in M for c in [a, b] + [r for r in solve(diff(m, x), x) if r.is_real and a <= r <= b]), key=float)
        elif what[0] == 'M' and len(what) == 2: mine = at(what[1])
        else: mine = R[what[0]] if len(what) == 1 else R[(what[0], 'm')]
        assert abs(float(mine - value)) < 1e-9, (title, name, mine, value)
        lines.append(f'{name} = {txt(value)}')
    pts = sorted({Q(0), Q(L)} | {Q(a) for a in supports} | set()); idx = {p: i for i, p in enumerate(pts)}
    kind = {'pin': 3, 'fixed': 1}; first = True; nodes = []
    for p in pts:
        s = kind.get(supports.get(p), 0) if p in supports else 0
        if s == 3 and first: s = 2
        if p in supports: first = False
        nodes.append(dict(x=float(p), y=0, s=s, g=0))
    if any(v == 'fixed' for v in supports.values()):
        for n in nodes:
            if n['s'] == 2: n['s'] = 3
    def place(v):
        i = max(i for i, p in enumerate(pts[:-1]) if p <= v); return i, float(v - pts[i])
    js = []
    for l in loads:
        if l[0] == 'q':
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                lo, hi = max(a, l[1]), min(b, l[2])
                if lo < hi: f = lambda v: float(l[3] + (l[4] - l[3]) * (v - l[1]) / Q(l[2] - l[1])); js.append(dict(k='q', i=i, d1=float(lo - a), d2=float(hi - a), q1=f(lo), q2=f(hi), dir=0))
        else:
            i, d = place(Q(l[1])); js.append(dict(k='F', at='m', i=i, d=d, v=float(l[2]), g=-90) if l[0] == 'F' else dict(k='M', at='m', i=i, d=d, v=float(l[2])))
    out.append([title, dict(nodes=nodes, members=[dict(a=i, b=i + 1, **SEC) for i in range(len(pts) - 1)], loads=js), lines, wrong])


pin, fix = 'pin', 'fixed'
P, L, w, a, b, m = Q(12), Q(6), Q(8), Q(2), Q(4), Q(18)
A, B, top = (0,), (L,), 'max'
case('prosta greda, sila u sredini: P/2, PL/4', L, {0: pin, L: pin}, [('F', L/2, P)], [('A_y', P/2, A), ('B_y', P/2, B), ('M_max', P*L/4, top)], ['A_y = 12', 'M_max = 36', 'M_max = 9'])
case('prosta greda, sila na mjestu a: Pb/L, Pa/L, Pab/L', L, {0: pin, L: pin}, [('F', a, P)], [('A_y', P*b/L, A), ('B_y', P*a/L, B), ('M_max', P*a*b/L, top)], ['A_y = 4', 'B_y = 8', 'M_max = 18'])
case('prosta greda, dvije jednake sile: P, Pa', L, {0: pin, L: pin}, [('F', 1, P), ('F', 5, P)], [('A_y', P, A), ('B_y', P, B), ('M(3)', P*1, ('M', Q(3)))], ['A_y = 24', 'M(3) = 36'])
case('prosta greda, jednoliko: wL/2, wL²/8', L, {0: pin, L: pin}, [('q', 0, L, w, w)], [('A_y', w*L/2, A), ('B_y', w*L/2, B), ('M_max', w*L**2/8, top)], ['A_y = 48', 'M_max = 72', 'M_max = 24'])
case('prosta greda, jednoliko na dijelu a: wa(2L−a)/2L, wa²/2L', L, {0: pin, L: pin}, [('q', 0, a, w, w)], [('A_y', w*a*(2*L-a)/(2*L), A), ('B_y', w*a**2/(2*L), B)], ['B_y = 8', 'A_y = 8', 'B_y = 5,33'])
case('prosta greda, trokut prema desno: wL/6, wL/3, wL²/(9√3)', L, {0: pin, L: pin}, [('q', 0, L, 0, w)], [('A_y', w*L/6, A), ('B_y', w*L/3, B), ('M_max', w*L**2/(9*sqrt(3)), top)], ['A_y = 16', 'B_y = 24', 'M_max = 36'])
case('prosta greda, trokut do sredine: wL/4, wL²/12', L, {0: pin, L: pin}, [('q', 0, L/2, 0, w), ('q', L/2, L, w, 0)], [('A_y', w*L/4, A), ('B_y', w*L/4, B), ('M_max', w*L**2/12, top)], ['A_y = 24', 'M_max = 36'])
case('prosta greda, moment na lijevom kraju: M/L', L, {0: pin, L: pin}, [('M', 0, m)], [('A_y', m/L, A), ('B_y', -m/L, B)], ['A_y = -3', 'B_y = 3', 'A_y = 18'])
case('prosta greda, moment na mjestu a: M/L', L, {0: pin, L: pin}, [('M', a, m)], [('A_y', m/L, A), ('B_y', -m/L, B), ('M(1)', m/L, ('M', Q(1)))], ['A_y = 9', 'B_y = -4,5'])
case('konzola, sila na kraju: P, PL', L, {0: fix}, [('F', L, P)], [('A_y', P, A), ('M_A', P*L, (0, 'm')), ('M(0)', -P*L, ('M', Q(0)))], ['M_A = 36', 'A_y = 6', 'M_A = -72'])
case('konzola, sila na mjestu a: P, Pa', L, {0: fix}, [('F', a, P)], [('A_y', P, A), ('M_A', P*a, (0, 'm'))], ['M_A = 72', 'M_A = 48'])
case('konzola, jednoliko: wL, wL²/2', L, {0: fix}, [('q', 0, L, w, w)], [('A_y', w*L, A), ('M_A', w*L**2/2, (0, 'm'))], ['M_A = 288', 'A_y = 24', 'M_A = 36'])
case('konzola, trokut najveći u uklještenju: wL/2, wL²/6', L, {0: fix}, [('q', 0, L, w, 0)], [('A_y', w*L/2, A), ('M_A', w*L**2/6, (0, 'm'))], ['M_A = 96', 'A_y = 48'])
case('konzola, trokut najveći na slobodnom kraju: wL/2, wL²/3', L, {0: fix}, [('q', 0, L, 0, w)], [('A_y', w*L/2, A), ('M_A', w*L**2/3, (0, 'm'))], ['M_A = 48', 'M_A = 144'])
case('konzola, moment na kraju: M', L, {0: fix}, [('M', L, m)], [('A_y', Q(0), A), ('M_A', -m, (0, 'm'))], ['M_A = 18', 'A_y = 3'])
o = Q(2)
case('greda s prepustom, sila na kraju prepusta: −Pa/L, P(L+a)/L, −Pa', L+o, {0: pin, L: pin}, [('F', L+o, P)], [('A_y', -P*o/L, A), ('B_y', P*(L+o)/L, B), ('M(6)', -P*o, ('M', L))], ['A_y = 4', 'B_y = 12', 'M(6) = -72'])
case('greda s prepustom, jednoliko cijelom duljinom: w(L²−a²)/2L, w(L+a)²/2L', L+o, {0: pin, L: pin}, [('q', 0, L+o, w, w)], [('A_y', w*(L*L-o*o)/(2*L), A), ('B_y', w*(L+o)**2/(2*L), B), ('M(6)', -w*o*o/2, ('M', L))], ['A_y = 32', 'B_y = 32', 'M(6) = -32'])
case('poduprta konzola, jednoliko: 5wL/8, 3wL/8, wL²/8', L, {0: fix, L: pin}, [('q', 0, L, w, w)], [('A_y', 5*w*L/8, A), ('B_y', 3*w*L/8, B), ('M_A', w*L**2/8, (0, 'm'))], ['B_y = 24', 'A_y = 24', 'M_A = 24'])
case('poduprta konzola, sila u sredini: 11P/16, 5P/16, 3PL/16', L, {0: fix, L: pin}, [('F', L/2, P)], [('A_y', 11*P/16, A), ('B_y', 5*P/16, B), ('M_A', 3*P*L/16, (0, 'm'))], ['B_y = 6', 'M_A = 9'])
case('obostrano upeta, jednoliko: wL/2, wL²/12, u sredini wL²/24', L, {0: fix, L: fix}, [('q', 0, L, w, w)], [('A_y', w*L/2, A), ('M_A', w*L**2/12, (0, 'm')), ('M(3)', w*L**2/24, ('M', Q(3)))], ['M_A = 36', 'M(3) = 36', 'M(3) = 24'])
case('obostrano upeta, sila u sredini: P/2, PL/8', L, {0: fix, L: fix}, [('F', L/2, P)], [('A_y', P/2, A), ('M_A', P*L/8, (0, 'm')), ('M(3)', P*L/8, ('M', Q(3)))], ['M_A = 18', 'M(3) = 18'])
case('obostrano upeta, sila na mjestu a: Pab²/L², Pa²b/L²', L, {0: fix, L: fix}, [('F', a, P)], [('M_A', P*a*b**2/L**2, (0, 'm')), ('A_y', P*b**2*(3*a+b)/L**3, A)], ['M_A = 5,33', 'A_y = 8'])
case('kontinuirana greda, dva jednaka polja: 3wl/8, 10wl/8, −wl²/8', 2*L, {0: pin, L: pin, 2*L: pin}, [('q', 0, 2*L, w, w)], [('A_y', 3*w*L/8, A), ('B_y', 10*w*L/8, (L,)), ('C_y', 3*w*L/8, (2*L,)), ('M(6)', -w*L**2/8, ('M', L))], ['A_y = 24', 'B_y = 48', 'M(6) = -24'])
# deflections (Gere, Goodno: beam deflection tables)
d = lambda v, k=1: f"{float(v) / (SEC['E'] * SEC['I'] * 1e-2) * 1000 * k:.2f} mm".replace('.', ',')
q = Q(3); F = Q(6)
case('progib, prosta greda, jednoliko: 5qL⁴/384EI', L, {0: pin, L: pin}, [('q', 0, L, q, q)], [('w_max', 5*q*L**4/384, ('w', None)), ('w(3)', 5*q*L**4/384, ('w', Q(3)))], ['w_max = ' + d(q*L**4/8), 'w_max = ' + d(5*q*L**4/384, 10), 'w_max = ' + d(5*q*L**4/384, 1.05)])
case('progib, prosta greda, sila u sredini: PL³/48EI', L, {0: pin, L: pin}, [('F', L/2, F)], [('w_max', F*L**3/48, ('w', None))], ['w_max = ' + d(F*L**3/3), 'w_max = ' + d(F*L**3/192)])
case('progib, prosta greda, sila na mjestu a: Pa²b²/3EIL', L, {0: pin, L: pin}, [('F', a, F)], [('w(2)', F*a*a*b*b/(3*L), ('w', a))], ['w(2) = ' + d(F*L**3/48), 'w(4) = ' + d(F*a*a*b*b/(3*L))])
case('progib, konzola, sila na kraju: PL³/3EI', L, {0: fix}, [('F', L, F)], [('w_max', F*L**3/3, ('w', None)), ('w_B', F*L**3/3, ('w', L))], ['w_max = ' + d(F*L**3/48), 'w_B = ' + d(F*L**3/8)])
case('progib, konzola, jednoliko: qL⁴/8EI', L, {0: fix}, [('q', 0, L, q, q)], [('w_max', q*L**4/8, ('w', None))], ['w_max = ' + d(5*q*L**4/384), 'w_max = ' + d(q*L**4/6)])
case('progib, konzola, moment na kraju: ML²/2EI', L, {0: fix}, [('M', L, m)], [('w_max', m*L**2/2, ('w', None))], ['w_max = ' + d(m*L**2/3)])
case('progib, obostrano upeta, jednoliko: qL⁴/384EI', L, {0: fix, L: fix}, [('q', 0, L, q, q)], [('w_max', q*L**4/384, ('w', None))], ['w_max = ' + d(5*q*L**4/384)])
case('progib, obostrano upeta, sila u sredini: PL³/192EI', L, {0: fix, L: fix}, [('F', L/2, F)], [('w_max', F*L**3/192, ('w', None))], ['w_max = ' + d(F*L**3/48)])
case('progib, greda s prepustom, sila na kraju: Pa²(L+a)/3EI', L+o, {0: pin, L: pin}, [('F', L+o, F)], [('w(8)', F*o*o*(L+o)/3, ('w', L+o)), ('w_C', F*o*o*(L+o)/3, ('w', L+o))], ['w_C = ' + d(F*o**3/3)])
print('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]')
