# Random rational functions with exact zeros, poles, holes, extrema and inflections (SymPy), for test/racionalne14.test.mjs.
# Run: python3 test/pomocno/racionalne14.py > test/fixtures/racionalne14.json   (needs: pip install sympy)
# Row: [text, a, b, zeros, poles, holes, extrema, inflections]. Extrema and inflections count strictly inside (a, b).
import json, random
import sympy as sp

x = sp.Symbol('x', real=True)
rng = random.Random(14)
VIEWS = [(-10, 10)]*4 + [(-3, 3), (-5, 5), (-20, 20), (0, 5), (-2, 6)]

def factors(count, quadratic):
    out = [(rng.choice([1, 1, 2, 3, 3, 5, 6, 7])*x - rng.randint(-12, 12), rng.choice([1, 1, 1, 2, 3])) for _ in range(count)]
    return out + ([(x**2 + rng.choice([1, 2, -2, -3, 5]), 1)] if rng.random() < quadratic else [])

def text(fs, expanded):
    s = str(sp.expand(sp.prod([a**m for a, m in fs]))) if expanded else '·'.join(f'({a})' + (f'^{m}' if m > 1 else '') for a, m in fs)
    return (s or '1').replace('**', '^').replace('*', '·')

def turning(p):  # real roots where the sign changes
    return {r for q, m in p.sqf_list()[1] if m % 2 for r in sp.Poly(q, x).real_roots()} if not p.is_zero else set()

def row():
    top, low = factors(rng.randint(0, 2), .3), factors(rng.randint(1, 2), .2)
    if rng.random() < .2:
        top.append((low[0][0], rng.choice([1, 1, 2])))
    c, form = rng.choice([1, 1, 2, -1, -3]), rng.randrange(3)
    P, Q = [sp.Poly(sp.prod([a**m for a, m in fs]), x) for fs in (top, low)]
    g = sp.gcd(P, Q)
    p, q = c*sp.quo(P, g), sp.quo(Q, g)
    if p.degree() == q.degree() == 0:
        return None
    real = lambda f: set(f.real_roots()) if f.degree() > 0 else set()
    undefined, poles = real(Q), real(q)
    d1 = p.diff(x)*q - p*q.diff(x)
    d2 = d1.diff(x)*q - 2*d1*q.diff(x)
    a, b = rng.choice(VIEWS)
    n = lambda l: sorted(float(sp.N(v, 25)) for v in l if a <= v <= b)
    inner = lambda l: n(v for v in l - undefined if v != a and v != b)
    return [f'{c}·({text(top, form > 0)})/({text(low, form > 1)})', a, b, n(real(P) - undefined), n(poles), n(undefined - poles), inner(turning(d1)), inner(turning(d2))]

rows = []
while len(rows) < 540:
    r = row()
    if r and r[0] not in [q[0] for q in rows]:
        rows.append(r)
print('[' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + ']')
