#!/usr/bin/env python3
"""Drugi, neovisni generator za "Gdje sam pogriješio?". Pokretanje: python3 koraci14-drugi.py [sjeme] [redaka po razredu] > koraci14-drugi.json

Sudac je SymPy: svaki se redak čita SymPyjevim parserom, a skupovi rješenja računaju se iz točnih korijena brojnika i nazivnika,
za trigonometriju iz razlomaka broja π kroz cijeli zajednički period. Ništa se ne uzima iz studija ni iz prvog generatora.
Razredi namjerno gađaju mjesta koja prvi generator nije pokrio: zajednički faktori, pomaci daleko od nule, znak : s razlomcima,
veliki i negativni brojevi, periodi dulji od 2π, višak rješenja i postupci od više redaka s jednom ubačenom pogreškom.
Redak izlaza: [razred, vrsta, zadatak, [redci], indeks prvog pogrešnog retka ili -1, uvjet].
"""
import json, random, re, sys
from fractions import Fraction as F
from math import gcd, lcm
import sympy as sp
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication, convert_xor

SEED, N = int(sys.argv[1]) if len(sys.argv) > 1 else 1, int(sys.argv[2]) if len(sys.argv) > 2 else 60
rnd = random.Random(SEED)
x, a, b, k = sp.symbols('x a b k', real=True)
T = standard_transformations + (implicit_multiplication, convert_xor)
rows, seen = [], set()

# ---------- čitanje i suđenje ----------
def E(s):
    s = re.sub(r'\|([^|]+)\|', r'Abs(\1)', s).replace('√', 'sqrt')
    return parse_expr(s, local_dict={'x': x, 'a': a, 'b': b, 'k': k, 'Abs': sp.Abs, 'sqrt': sp.sqrt, 'ln': sp.log}, transformations=T)
def q(v):
    v = sp.Rational(v); return str(v.p) if v.q == 1 else f'{v.p}/{v.q}'
def par(v): return f'({q(v)})' if v < 0 or sp.Rational(v).q != 1 else q(v)
REL = {'=': lambda v: v == 0, '<': lambda v: v < 0, '>': lambda v: v > 0, '≤': lambda v: v <= 0, '≥': lambda v: v >= 0}
def split(s):
    m = re.search('[=<>≤≥]', s); return E(s[:m.start()]), m.group(), E(s[m.end():])
def denominators(s):
    """Nazivnici čitani iz samog teksta: SymPy već pri čitanju skrati 2x²/(8x), pa bi izgubio uvjet x ≠ 0."""
    out = []
    for m in re.finditer('/', s):
        i = m.end()
        if s[i] == '(':
            d, j = 0, i
            while True:
                d += (s[j] == '(') - (s[j] == ')'); j += 1
                if not d: break
            out.append(E(s[i:j]))
        elif s[i] == 'x': out.append(x)
    return [d for d in out if d.has(x)]
def edges(s):
    """Točke na kojima se istinitost racionalnog odnosa može promijeniti (točni korijeni brojnika i nazivnika, i djelomičnih nazivnika)."""
    l, _, r = split(s); n, d = sp.fraction(sp.together(l - r)); out = set()
    parts = [n, d] + [sp.denom(t) for t in sp.preorder_traversal(l) if t.is_Pow and t.exp.is_negative] + [1 / t for t in sp.preorder_traversal(l - r) if t.is_Pow and t.exp.is_negative]
    for p in parts + denominators(s):
        p = sp.numer(sp.together(p))
        if p.has(x): out |= set(sp.real_roots(sp.Poly(sp.expand(p), x)))
    return out
def holds(s, v):
    l, o, r = split(s)
    if any(d.subs(x, v) == 0 for d in denominators(s)): return False
    for t in sp.preorder_traversal(sp.Tuple(l, r)):
        if t.is_Pow and t.exp.is_negative and sp.simplify(t.base.subs(x, v)) == 0: return False
    w = sp.nsimplify(sp.simplify((l - r).subs(x, v)))
    return bool(REL[o](w))
def atoms(line): return [p for alt in line.split(' ili ') for p in alt.split(' i ')]
def true(line, v):
    if line == 'nema rješenja': return False
    if line == 'x ∈ R': return True
    return any(all(chain(p, v) for p in alt.split(' i ')) for alt in line.split(' ili '))
def chain(p, v):
    m = re.fullmatch(r'(.+?)([<≤])x([<≤])(.+)', p)
    return holds(m[1] + m[2] + 'x', v) and holds('x' + m[3] + m[4], v) if m else holds(p, v)
def cells(*lines):
    e = set()
    for l in lines:
        for p in atoms(l):
            if p in ('nema rješenja', 'x ∈ R'): continue
            m = re.fullmatch(r'(.+?)([<≤])x([<≤])(.+)', p)
            for z in ([m[1] + '=x', 'x=' + m[4]] if m else [p]): e |= edges(z)
    e = sorted(e, key=lambda t: sp.N(t, 40)); out = list(e)
    if not e: return [sp.Integer(0)]
    out += [sp.floor(e[0]) - 1, sp.ceiling(e[-1]) + 1]
    for l, r in zip(e, e[1:]): out.append(sp.Rational(str(sp.N((l + r) / 2, 25))))
    return out
def same(p, r): return all(true(p, v) == true(r, v) for v in cells(p, r))
def equal(p, r): return sp.simplify(E(p) - E(r)) == 0

def add(kind, name, task, lines, first=-1, given=''):
    key = (kind, task, tuple(lines), given)
    if key in seen: return
    seen.add(key); rows.append([name, kind, task, lines, first, given])
def judged(name, task, line):
    """Jedan redak nakon zadatka; istinitost određuje sudac, ne onaj tko je redak složio."""
    add('jednadzba', name, task, [line], -1 if same(task, line) else 0)
def fill(n, f):
    want = len(rows) + n; tries = 0
    while len(rows) < want and tries < 40 * n:
        tries += 1
        try: f()
        except (ZeroDivisionError, ValueError, NotImplementedError): pass
R = lambda m: rnd.choice([-1, 1]) * rnd.randint(1, m)
def lin(p, c): # px + c
    h = {1: 'x', -1: '-x'}.get(p, f'{p}x'); return h if not c else f'{h}{c:+d}'
def pol(cs): # od najviše potencije
    n = len(cs) - 1; s = ''
    for i, c in enumerate(cs):
        if not c: continue
        d = n - i; m = '' if d == 0 else 'x' if d == 1 else f'x^{d}'
        s += ('+' if c > 0 and s else '-' if c < 0 else '') + (str(abs(c)) if abs(c) != 1 or not m else '') + m
    return s or '0'
def sols(vs): return ' ili '.join('x=' + q(v) for v in sorted(vs)) or 'nema rješenja'

# ---------- razredi ----------
def content_eq():
    """(k(px+q))/(m(px+q)) i slično: brojnik i nazivnik imaju različite brojčane faktore."""
    r = rnd.randint(-9, 9); k1, k2 = rnd.choice([2, 3, 4, 5, 6, 10]), rnd.choice([1, 2, 3, 4, 8]); c = R(9); t = rnd.randint(0, 5)
    s = rnd.randint(-9, 9)
    if t == 0: task = f'({pol([k1, -k1*(r+s), k1*r*s])})/({lin(k2, -k2*r)})={c}'
    elif t == 1: task = f'({lin(k1, -k1*r)})/({lin(k2, -k2*r)})={rnd.choice([c, q(sp.Rational(k1, k2))])}'
    elif t == 2: task = f'{k1}x^2/({k2}x)={c}' if k2 > 1 else f'{k1}x^2/x={c}'
    elif t == 3: task = f'{k1}/({lin(1, -r)})-{k2+k1}/({lin(1, -r)})={c}'
    elif t == 4: task = f'({pol([k1, 0, -k1*s*s])})/({lin(k2, -k2*s)}){rnd.choice("<>≤≥")}{c}'
    else: task = f'{k1}/({lin(k2, -k2*r)})={k2}/({lin(k1, -k1*s)})'
    l, o, rr = split(task); good = sols([v for v in edges(task) if holds(task, v)]) if o == '=' else None
    if good and good != 'nema rješenja' and '√' in good: return
    if o == '=':
        vs = [v for v in edges(task) if holds(task, v)]
        if any(not v.is_rational for v in vs): return
        judged('zajednički faktor', task, sols(vs))
        wrong = [v * rnd.choice([sp.Rational(k1, k2), sp.Rational(k2, k1), k1, sp.Rational(1, k1)]) for v in vs] or [sp.Integer(r)]
        judged('zajednički faktor', task, sols(set(wrong)))
        n, d = sp.fraction(sp.together(l)); line = f'{str(sp.expand(n))}={str(sp.expand(rr*d))}'.replace('**', '^').replace('*', '').replace(' ', '')
        # množenje nazivnikom smije dodati samo nultočku nazivnika (studio tada upozorava na uvjet)
        poles = {v for p in denominators(task) for v in sp.real_roots(sp.Poly(p, x))}
        ok = all(true(task, v) == true(line, v) or true(line, v) and v in poles for v in cells(task, line))
        add('jednadzba', 'zajednički faktor', task, [line], -1 if ok else 0)
    else:
        e = -s + sp.Rational(c * k2, k1) # k1(x+s)/k2 o c, x ≠ s
        for z in (e, e + 1, sp.Rational(c) - s):
            judged('zajednički faktor', task, f'x{o}{q(z)} i x≠{q(s)}'.replace(f' i x≠{q(s)}', '') if not REL[o](s - z) else (f'x<{q(s)} ili {q(s)}<x{o}{q(z)}' if o in '<≤' else f'{q(z)}{ {">":"<","≥":"≤"}[o] }x<{q(s)} ili x>{q(s)}'))
def content_expr():
    p, m, r = rnd.randint(2, 9), rnd.randint(2, 12), R(15); s = rnd.randint(-15, 15)
    task = f'({pol([p, -p*(r+s), p*r*s])})/({lin(m, -m*r)})'
    c = sp.Rational(p, m)
    for v in (c, sp.Rational(1), sp.Rational(1, m), sp.Rational(p), c * rnd.choice([-1, 2])):
        line = f'{q(v)}({lin(1, -s)})' if v != 1 else lin(1, -s)
        if '/' in q(v): line = f'{v.p}({lin(1, -s)})/{v.q}'
        add('izraz', 'zajednički faktor u izrazu', task, [line], -1 if equal(task, line) else 0)
def colon():
    fr = lambda: (rnd.randint(1, 12), rnd.randint(2, 12))
    (n1, d1), (n2, d2) = fr(), fr(); t = rnd.randint(0, 5); sp1 = rnd.choice([':', ' : '])
    A, B = F(n1, d1), F(n2, d2); C = F(n1 * d2 * 0 + 1, 1)
    if t == 0: task, v, w = f'{n1}/{d1}{sp1}{n2}/{d2}', A / B, F(n1, d1) / n2 / d2
    elif t == 1: task, v, w = f'{n1}{sp1}{n2}/{d2}', n1 / B, F(n1, n2 * d2)
    elif t == 2: task, v, w = f'{n1}/{d1}{sp1}{n2}', A / n2, A * n2
    elif t == 3: task, v, w = f'{n1}/{d1}+{n2}/{d2}{sp1}{n1}/{d2}', A + B / F(n1, d2), A + B / n1 / d2
    elif t == 4: task, v, w = f'{n1}/{d1}{sp1}(-{n2}/{d2})', -A / B, A / B
    else: # jednadžba (n1/d1) x = B, x = B : A
        task = f'{n1}/{d1} x={n2}/{d2}'
        for line, val in ((f'x={n2}/{d2}{sp1}{n1}/{d1}', B / A), (f'x={n1}/{d1}{sp1}{n2}/{d2}', A / B), (f'x={q(sp.Rational(str(B/A)))}', B / A), (f'x={q(sp.Rational(str(B/A/2)))}', B / A / 2)):
            add('jednadzba', 'znak : s razlomcima', task, [line], -1 if A * val == B else 0)
        return
    for z in (v, w, 1 / v): add('izraz', 'znak : s razlomcima', task, [q(sp.Rational(str(z)))], -1 if z == v else 0)
def far_abs():
    c, p = R(rnd.choice([12, 60, 400, 5000])), rnd.choice([1, 1, 2, 3]); e = lin(p, -c); m = lin(-p, c); t = rnd.randint(0, 5); name = 'apsolutna vrijednost i korijen daleko od nule'
    B = sp.Rational(c, p)
    if t == 0:
        task = f'|{e}|'
        for l in (e, m, f'√(({e})^2)', f'|{m}|'): add('izraz', name, task, [l], -1 if '|' in l or '√' in l else 0)
    elif t == 1:
        task = f'√({pol([p*p, -2*p*c, c*c])})'
        for l in (e, m, f'|{e}|'): add('izraz', name, task, [l], -1 if '|' in l else 0)
    elif t == 2:
        d = c + rnd.randint(1, 9); task = f'|{lin(1, -c)}|+|{lin(1, -d)}|'
        for l in (pol([2, -(c + d)]), pol([-2, c + d]), str(d - c), f'|{lin(-1, d)}|+|{lin(-1, c)}|'): add('izraz', name, task, [l], -1 if '|' in l else 0)
    elif t == 3:
        g = rnd.choice(['>', '<']); z = q(B + (3 if g == '>' else -3))
        for l in (e, m): add('izraz', name, f'|{e}|', [l], -1 if (l == e) == (g == '>') else 0, f'x{g}{z}')
    elif t == 4:
        h = rnd.randint(1, 40); task = f'|{e}|={h}'
        for vs in ({sp.Rational(c+h, p), sp.Rational(c-h, p)}, {sp.Rational(c+h, p)}, {sp.Rational(c-h, p)}, {sp.Rational(c+h, p), -sp.Rational(c+h, p)}):
            add('jednadzba', name, task, [sols(vs)], -1 if vs == {sp.Rational(c+h, p), sp.Rational(c-h, p)} else 0)
    else:
        add('derivacija', name, f'|{e}|', [str(p)], 0); add('derivacija', name, f'|{e}|', [str(-p)], 0)
        add('derivacija', name, f'|{e}|', [f'{p}({e})/|{e}|' if p > 1 else f'({e})/|{e}|'], -1)
        add('neodredeni', name, f'∫ |{e}| dx', [f'{c}x-{p}x^2/2+C' if c > 0 else f'-{-c}x-{p}x^2/2+C'], 0)
def far_roots():
    M = rnd.choice([30, 150, 900, 12000]); r, s = R(M), R(M); p = rnd.choice([1, 2, 3, -1, 6]); o = rnd.choice(['=', '=', '<', '≥'])
    task = f'{pol([p, -p*(r+s), p*r*s])}{o}0'; name = 'korijeni daleko od nule'
    if r == s: return
    l, h = min(r, s), max(r, s)
    if o == '=': cand = [sols({r, s}), sols({r, s+1}), sols({-r, -s}), sols({r}), f'(x{-r:+d})(x{-s:+d})=0', f'(x{r:+d})(x{-s:+d})=0', f'x^2{-(r+s):+d}x{r*s:+d}=0', f'x^2{-(r+s):+d}x{r*s+p:+d}=0']
    else:
        i, j = ('<', '>') if o == '<' else ('≤', '≥'); cand = [f'{l}{i}x{i}{h}', f'x{i}{l} ili x{j}{h}', f'{l}{i}x{i}{h+1}', f'x{i}{l-1} ili x{j}{h}']
    for c in cand:
        if '+0x' in c or '-0x' in c: continue
        judged(name, task, c)
def big():
    m = rnd.choice([10**3, 10**5, 10**7]); p, c, d, e = R(m), R(m), R(m), R(m); name = 'veliki i negativni brojevi'
    if p == d: return
    task = f'{lin(p, c)}={lin(d, e)}'; v = sp.Rational(e - c, p - d)
    for l in (f'{lin(p-d, 0)}={e-c}', f'{lin(p+d, 0) if p+d else "0"}={e-c}', f'{lin(p-d, 0)}={e+c}', 'x=' + q(v), 'x=' + q(-v), 'x=' + q(v + 1)): judged(name, task, l)
    n, z = -rnd.randint(2, 30), R(50); t2 = f'{lin(n, z)}<{c}'; w = sp.Rational(c - z, n)
    for l in (f'x>{q(w)}', f'x<{q(w)}', f'{lin(n, 0)}<{c-z}', f'{lin(-n, 0)}<{z-c}', f'{lin(-n, 0)}>{z-c}'): judged(name, t2, l)
def trig():
    """trig(x/m) = v; obitelji se uspoređuju kao skupovi razlomaka broja π kroz cijeli zajednički period."""
    f, v, base, per = rnd.choice([('sin', '0', [F(0)], F(1)), ('cos', '0', [F(1, 2)], F(1)), ('sin', '1', [F(1, 2)], F(2)), ('cos', '1', [F(0)], F(2)), ('cos', '-1', [F(1)], F(2)), ('tg', '0', [F(0)], F(1)), ('tg', '1', [F(1, 4)], F(1)),
        ('sin', '1/2', [F(1, 6), F(5, 6)], F(2)), ('cos', '1/2', [F(1, 3), F(-1, 3)], F(2)), ('cos', '-1/2', [F(2, 3), F(-2, 3)], F(2)), ('sin', '-1', [F(-1, 2)], F(2))])
    m = rnd.choice([F(1), F(1, 2), F(1, 3), F(2), F(3), F(4), F(5), F(7), F(10), F(12)]); arg = 'x' if m == 1 else f'x/{m}' if m > 1 else f'{m.denominator}x'
    pi = lambda t: '0' if t == 0 else (lambda n, d: ('-' if n < 0 else '') + ('' if abs(n) == 1 else str(abs(n))) + 'π' + ('' if d == 1 else f'/{d}'))(t.numerator, t.denominator)
    def fam(bs, pr): return ' ili '.join('x=' + (pi(z) + '+' if z else '') + ('kπ' if pr == 1 else (f'{pr.numerator}' if pr.numerator != 1 else '') + 'kπ' + (f'/{pr.denominator}' if pr.denominator != 1 else '')) for z in bs)
    def points(bs, pr, L): return {(z + i * pr) % L for z in bs for i in range(int(L / pr))}
    B, P = [z * m for z in base], per * m
    for bs, pr in ((B, P), (B, P * 2), (B, P / 2), (B, P * 3), (B, F(2)), (B, F(1)), (B[:1], P), ([z + P for z in B], P), ([z + P / 2 for z in B], P)):
        L = F(lcm(P.numerator * pr.denominator, pr.numerator * P.denominator), P.denominator * pr.denominator)
        if L / min(P, pr) > 400: continue
        add('jednadzba', 'trigonometrijske obitelji', f'{f} {arg}={v}' if m == 1 else f'{f}({arg})={v}', [fam(bs, pr)], -1 if points(B, P, L) == points(bs, pr, L) else 0)
def extra():
    n = rnd.randint(1, 12); name = 'višak rješenja'; t = rnd.randint(0, 6); J = lambda task, ls, f: add('jednadzba', name, task, ls, f)
    if t == 0: J(f'x^2=-{n*n}', [f'x=±{n}'], 0); J(f'x^2=-{n*n}', ['nema rješenja'], -1)
    elif t == 1: J(f'x^3={n**3}', [f'x=±{n}'], 0); J(f'x^3={n**3}', [f'x={n}'], -1); J(f'x^3=-{n**3}', [f'x=-{n}'], -1)
    elif t == 2: J(f'2^x=-{2**n}', [f'x={n}'], 0); J(f'2^x={2**n}', [f'x={n}'], -1); J(f'2^x={2**n}', [f'x=±{n}'], 0)
    elif t == 3: J(f'√x={n}', [f'x={n*n}'], -1); J(f'√x=-{n}', [f'x={n*n}'], 0); J(f'√x={n}', [f'x=±{n*n}'], 0)
    elif t == 4: # √(x + c) = x + d ima jedno pravo i jedno lažno rješenje
        r, d = rnd.randint(2, 12), R(8) # x + d = r
        X = r - d; c = r * r - X; other = [v for v in sp.solve((x + d) ** 2 - x - c, x) if v != X]
        if not other or not other[0].is_rational or other[0] + d >= 0: return
        task = f'√({lin(1, c)})={lin(1, d)}'; sq = f'{lin(1, c)}=({lin(1, d)})^2'
        J(task, [sq, sols({X, other[0]}), f'x={X}'], -1); J(task, [sols({X, other[0]})], 0); J(task, [f'x={X}'], -1); J(task, [sq, sols({X, other[0]})], 1)
    elif t == 5: J(f'|x|=-{n}', [f'x=±{n}'], 0); J(f'|x|={n}', [f'x=±{n}'], -1); J(f'|x|={n}', [f'x={n}'], 0)
    else:
        s = R(9)
        if s == n: return
        task = f'({pol([1, -(n+s), n*s])})/({lin(1, -n)})=0'; J(task, [f'x={s}'], -1); J(task, [sols({n, s})], 0); J(task, [f'(x{-n:+d})(x{-s:+d})=0', sols({n, s}), f'x={s}'], -1)
def beside():
    r, s = rnd.randint(-9, 9), rnd.randint(-9, 9)
    if r == s: return
    task = f'{pol([1, -(r+s), r*s])}=0'; form = rnd.choice(['x1={} x2={}', 'x={} x={}', 'x={} / x={}', 'x1={}, x2={}', 'x_1={} x_2={}', 'x₁={} x₂={}'])
    for u, w in ((r, s), (r, s + 1), (-r, -s)): add('jednadzba', 'dva rješenja u retku', task, [form.format(u, w)], -1 if {u, w} == {r, s} else 0)
def multi():
    """Više redaka i jedna ubačena pogreška; redci iza nje slijede iz pogrešnog retka."""
    name = 'postupak s ubačenom pogreškom'; t = rnd.randint(0, 3)
    if t == 0: # a(x+b) - c(x+d) = e
        p, c = rnd.randint(2, 9), rnd.randint(2, 9); m, d, e = R(40), R(40), R(90)
        if p == c: return
        def work(bad):
            s2 = -c * d + (2 * c * d if bad == 0 else 0); l1 = f'{lin(p, p*m)}{lin(-c, s2)}={e}'; u, w = p - c + (2 * c if bad == 1 else 0), p * m + s2
            z = e - w + (2 * w if bad == 2 else 0); v = sp.Rational(z, u) * (-1 if bad == 3 else 1)
            return [l1, f'{lin(u, w)}={e}', f'{lin(u, 0)}={z}', 'x=' + q(v)]
        task = f'{p}({lin(1, m)})-{c}({lin(1, d)})={e}'
    elif t == 1: # kvadratna s vodećim koeficijentom
        p, r, s = rnd.choice([2, 3, 4, -2]), R(25), R(25)
        if r == s: return
        def work(bad):
            S, Pp = r + s, r * s + (1 if bad == 0 else 0)
            if bad == 0: return [pol([1, -S, Pp]) + '=0']
            r2 = r + (1 if bad == 1 else 0); f = f'(x{-r2:+d})(x{-s:+d})=0'
            return [pol([1, -S, r * s]) + '=0', f, sols({r2, -s if bad == 2 else s})]
        task = pol([p, -p*(r+s), p*r*s]) + '=0'
    elif t == 2: # razlomačka s nesvedenim koeficijentima
        g, m, c, r = rnd.randint(2, 6), rnd.randint(2, 6), R(9), R(12) # g(x+r)/(m x) = c
        if g == m * c: return
        def work(bad):
            rhs = m * c if bad != 0 else c; v = sp.Rational(-g * r * (-1 if bad == 2 else 1), g - rhs) if g != rhs else None
            if v is None: raise ValueError
            return [f'{lin(g, g*r)}={rhs}x', f'{lin(g-rhs, 0)}={-g*r if bad != 1 else g*r}', 'x=' + q(v if bad != 1 else -v)]
        task = f'({lin(g, g*r)})/({m}x)={c}'
    else: # nejednadžba s negativnim koeficijentom
        p, m, e = rnd.randint(2, 9), R(60), R(60); o, fl = rnd.choice([('<', '>'), ('≤', '≥'), ('>', '<')])
        def work(bad):
            z = e - m + (2 * m if bad == 0 else 0); return [f'{lin(-p, 0)}{o}{z}', f'x{o if bad == 1 else fl}{q(sp.Rational(z, -p))}']
        task = f'{lin(-p, m)}{o}{e}'
    for bad in (-1, 0, 1, 2, 3):
        ls = work(bad); 
        if bad >= len(ls): continue
        if t == 0 and '--' in ls[0]: return
        first = -1; prev = task # sudac potvrđuje i gdje je pogreška
        for i, l in enumerate(ls):
            if not same(prev, l) and first < 0: first = i
            prev = l
        if first != bad: continue
        add('jednadzba', name, task, ls, bad)
def calc():
    c, p, n = R(200), rnd.randint(2, 9), rnd.randint(2, 5); name = 'derivacije i integrali s pomakom'; e = lin(p, -c); f = sp.Pow(p * x - c, n)
    add('derivacija', name, f'({e})^{n}', [f'{n*p}({e})^{n-1}'], -1); add('derivacija', name, f'({e})^{n}', [f'{n}({e})^{n-1}'], 0); add('derivacija', name, f'({e})^{n}', [f'{n*p}({lin(p, c)})^{n-1}'], 0)
    add('neodredeni', name, f'∫ ({e})^{n} dx', [f'({e})^{n+1}/{p*(n+1)}+C'], -1); add('neodredeni', name, f'∫ ({e})^{n} dx', [f'({e})^{n+1}/{n+1}+C'], 0)
    add('neodredeni', name, f'∫ {p}/({e}) dx', [f'ln|{e}|+C'], -1); add('neodredeni', name, f'∫ 1/({e}) dx', [f'ln|{e}|+C'], 0)
    lo, hi = sorted((R(20), R(20) + 1)); v = sp.integrate(sp.expand(f), (x, lo, hi))
    if lo < hi: add('odredeni', name, f'∫_({lo})^({hi}) ({e})^{n} dx', [q(v)], -1); add('odredeni', name, f'∫_({lo})^({hi}) ({e})^{n} dx', [q(v * p)], 0 if v else -1)
def letters_():
    g, m = rnd.randint(2, 9), rnd.randint(2, 9); c = R(80); name = 'ostala slova'
    add('jednadzba', name, f'{g}a x={g*m}b', [f'x={m}b/a'], -1); add('jednadzba', name, f'{g}a x={g*m}b', [f'x={g*m}b/a'], 0); add('jednadzba', name, f'({g}x-{g*m}a)/{m}=b', [f'x=({m}b+{g*m}a)/{g}'], -1); add('jednadzba', name, f'({g}x-{g*m}a)/{m}=b', [f'x={m}b+{m}a'], 0)
    e = lin(1, -c).replace('x', 'a')
    add('jednadzba', name, f'x=√(({e})^2)', [f'x=|{e}|'], -1); add('jednadzba', name, f'x=√(({e})^2)', [f'x={e}'], 0); add('izraz', name, f'|{e}|+b', [f'{e}+b'], 0)
    add('izraz', name, f'({g*m}a^2-{g*m}b^2)/({g}a-{g}b)', [f'{m}(a+b)'], -1); add('izraz', name, f'({g*m}a^2-{g*m}b^2)/({g}a-{g}b)', ['a+b'], 0)

for f in (content_eq, content_expr, colon, far_abs, far_roots, big, trig, extra, beside, multi, calc, letters_): fill(N, f)
print('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n]')
