# Reference values for test/matematika14.test.mjs, computed independently of the studio with SymPy and mpmath.
# Run: python3 test/pomocno/matematika14.py > test/fixtures/matematika14.json   (needs: pip install sympy)
import json, random
import mpmath
import sympy as sp

x = sp.Symbol('x', real=True)
E, pi = sp.E, sp.pi
S = sp.Rational
sin, cos, tan, exp, ln, sqrt, Abs = sp.sin, sp.cos, sp.tan, sp.exp, sp.log, sp.sqrt, sp.Abs
cbrt = lambda u: sp.sign(u) * Abs(u) ** S(1, 3)
num = lambda v: float(sp.N(v, 25))

# (what the student types, the same function in SymPy, points where it is defined and smooth)
FUNCTIONS = [
    ('x^3 - 2x^2 + 0,5x - 7', x**3 - 2*x**2 + x/2 - 7, [-2, -.5, 0, 1.25, 3]),
    ('(x^2+1)/(x-2)', (x**2 + 1)/(x - 2), [-3, 0, 1.5, 2.5, 6]),
    ('x/(x^2+1)^2', x/(x**2 + 1)**2, [-2, 0, .3, 1, 4]),
    ('(x+1)^3/(x-2)^2', (x + 1)**3/(x - 2)**2, [-4, 0, 1, 3, 8]),
    ('sin 2x cos^2 x', sin(2*x)*cos(x)**2, [-2, -.4, .1, 1, 5]),
    ('tg(x)/x', tan(x)/x, [-1, .2, .9, 2, 4]),
    ('ctg(2x)', sp.cot(2*x), [-1, .2, .9, 2, 4]),
    ('arcsin(x/3) + arccos(x/4)', sp.asin(x/3) + sp.acos(x/4), [-2, -.5, 0, 1, 2.5]),
    ('arctg(1/x)', sp.atan(1/x), [-3, -.5, .25, 1, 5]),
    ('arcctg(x^2)', pi/2 - sp.atan(x**2), [-3, -.5, .25, 1, 5]),
    ('e^(-x^2/2)', exp(-x**2/2), [-3, -1, 0, .5, 2]),
    ('x^2 e^(-3x) sin x', x**2*exp(-3*x)*sin(x), [-1, 0, .5, 1, 2]),
    ('2^x - x^0,5', 2**x - sqrt(x), [.1, .5, 1, 2, 4]),
    ('x^x', x**x, [.1, .5, 1, 2, 3]),
    ('ln(x + sqrt(x^2+1))', ln(x + sqrt(x**2 + 1)), [-2, -.3, 0, 1, 7]),
    ('ln|x^2-4|', ln(Abs(x**2 - 4)), [-5, -1, 0, 1.5, 3]),
    ('log(x^2+1) + log(2; x+5)', ln(x**2 + 1)/ln(10) + ln(x + 5)/ln(2), [-3, -1, 0, 1.5, 3]),
    ('sh(x) ch(2x) - th x', sp.sinh(x)*sp.cosh(2*x) - sp.tanh(x), [-1, -.3, 0, .5, 2]),
    ('arsh x + arch(x+3) + arth(x/5)', sp.asinh(x) + sp.acosh(x + 3) + sp.atanh(x/5), [-1.5, -.3, 0, .5, 4]),
    ('cbrt(x^2-1)', cbrt(x**2 - 1), [-3, -.5, .25, 2, 5]),
    ('|x-1| - 2|x+1|', Abs(x - 1) - 2*Abs(x + 1), [-3, -.5, .25, 2, 5]),
    ('sqrt(1+sqrt(1+x^2))', sqrt(1 + sqrt(1 + x**2)), [-3, -.5, 0, 2, 5]),
    ('1/(1+e^(-x))', 1/(1 + exp(-x)), [-3, -.5, 0, 2, 5]),
    ('(sin x)^2/(1+cos x)', sin(x)**2/(1 + cos(x)), [-2, -.5, .1, 2, 5]),
    ('sec(x) + csc(x)', 1/cos(x) + 1/sin(x), [-2, -.5, .1, 2, 5]),
]

def derivatives():
    out = []
    for text, f, pts in FUNCTIONS:
        rows = []
        for p in pts:
            q = S(str(p))
            # one-sided formulas of Abs and sign are evaluated away from their corners, so plain differentiation is valid
            rows.append([p] + [num(sp.diff(f, x, k).subs(x, q).doit()) for k in range(3)])
        out.append([text, rows])
    return out

TAYLOR = [('sin x', sin(x), '0', 7), ('e^x', exp(x), '1', 5), ('ln x', ln(x), '2', 5), ('tg x', tan(x), '0', 9), ('sqrt(1+x)', sqrt(1 + x), '0', 6),
          ('cos x', cos(x), 'π/3', 5), ('arctg x', sp.atan(x), '1', 4), ('e^(sin x)', exp(sin(x)), '0', 7), ('x^x', x**x, '1', 5), ('1/(x^2+1)', 1/(x**2 + 1), '0,5', 5),
          ('arcsin x', sp.asin(x), '0', 7), ('ln(1+x)/(1-x)', ln(1 + x)/(1 - x), '0', 6), ('ch(x) cos(x)', sp.cosh(x)*cos(x), '0', 8), ('x^3-2x', x**3 - 2*x, '-1', 5)]
POINT = {'0': S(0), '1': S(1), '2': S(2), 'π/3': pi/3, '0,5': S(1, 2), '-1': S(-1)}

def taylor():
    return [[t, a, n, [num(sp.diff(f, x, k).subs(x, POINT[a])/sp.factorial(k)) for k in range(n + 1)]] for t, f, a, n in TAYLOR]

oo = sp.oo
LIMITS = [('sin(x)/x', sin(x)/x, 0, '+'), ('(1-cos x)/x^2', (1 - cos(x))/x**2, 0, '+'), ('(1+1/x)^x', (1 + 1/x)**x, oo, '-'), ('(e^x-1-x)/x^2', (exp(x) - 1 - x)/x**2, 0, '-'),
          ('(tg x-sin x)/x^3', (tan(x) - sin(x))/x**3, 0, '+'), ('x^x', x**x, 0, '+'), ('x ln x', x*ln(x), 0, '+'), ('ln(x)/x', ln(x)/x, oo, '-'),
          ('sqrt(x^2+x)-x', sqrt(x**2 + x) - x, oo, '-'), ('x^2 e^(-x)', x**2*exp(-x), oo, '-'), ('(sqrt(1+x)-1)/x', (sqrt(1 + x) - 1)/x, 0, '+'),
          ('(x^3-8)/(x-2)', (x**3 - 8)/(x - 2), 2, '+'), ('ln x', ln(x), 0, '+'), ('arctg x', sp.atan(x), -oo, '+'), ('(2x^2+1)/(3x^2-x)', (2*x**2 + 1)/(3*x**2 - x), oo, '-'),
          ('(x-1)/ln x', (x - 1)/ln(x), 1, '+'), ('1/x', 1/x, 0, '-'), ('1/x', 1/x, 0, '+'), ('e^(1/x)', exp(1/x), 0, '-'), ('e^(1/x)', exp(1/x), 0, '+'),
          ('(x^2-1)/(x+1)', (x**2 - 1)/(x + 1), -1, '+'), ('x^3-100x^2', x**3 - 100*x**2, oo, '-'), ('ln(1+3x)/sin(2x)', ln(1 + 3*x)/sin(2*x), 0, '+')]

def limits():
    out = []
    for t, f, a, side in LIMITS:
        v = sp.limit(f, x, a, side)
        out.append([t, 'inf' if a == oo else '-inf' if a == -oo else a, side, 'inf' if v == oo else '-inf' if v == -oo else num(v)])
    return out

# zeros, extrema and inflections on [-10, 10]: roots of f, f' and f'' solved by SymPy
STUDY = [('x^3-3x', x**3 - 3*x), ('x^4-4x^2+3', x**4 - 4*x**2 + 3), ('x/(x^2+1)', x/(x**2 + 1)), ('x^2 e^(-x)', x**2*exp(-x)), ('(x^2+1)/(x-1)', (x**2 + 1)/(x - 1)),
         ('e^(-x^2/2)', exp(-x**2/2)), ('x^5-5x', x**5 - 5*x), ('(x-1)^2(x+2)', (x - 1)**2*(x + 2)), ('x^3-6x^2+9x-4', x**3 - 6*x**2 + 9*x - 4)]

def study():
    def real(g):
        r = sp.solve(sp.together(g), x)
        return sorted(num(v) for v in set(r) if v.is_real and -10 <= num(v) <= 10)
    out = []
    for t, f in STUDY:
        d, d2 = sp.diff(f, x), sp.diff(f, x, 2)
        ext = [[v, num(f.subs(x, v)), 'max' if num(d2.subs(x, v)) < 0 else 'min'] for v in real(d) if abs(num(d2.subs(x, v))) > 1e-9]
        out.append([t, real(f), ext, [v for v in real(d2) if num(d2.subs(x, v - 1e-3))*num(d2.subs(x, v + 1e-3)) < 0]])
    return out

INTEGRALS = [('x^2 - 2x', lambda t: t**2 - 2*t, 0, 3), ('sin x', mpmath.sin, 0, 2.5), ('e^(-x^2)', lambda t: mpmath.exp(-t*t), -1, 2), ('1/(1+x^2)', lambda t: 1/(1 + t*t), 0, 5),
             ('sqrt(4-x^2)', lambda t: mpmath.sqrt(abs(4 - t*t)), -2, 2), ('sin(x)/x', lambda t: mpmath.sin(t)/t if t else 1, 0, 6), ('ln x', mpmath.log, 1, 4), ('x ln x', lambda t: t*mpmath.log(t) if t else 0, 0, 2),
             ('|x^2-1|', lambda t: abs(t*t - 1), -2, 3), ('cos(10x)', lambda t: mpmath.cos(10*t), 0, 3)]

def integrals():
    mpmath.mp.dps = 30
    return [[t, a, b, float(mpmath.quad(f, mpmath.linspace(a, b, 21)))] for t, f, a, b in INTEGRALS]

def matrices():
    random.seed(14)
    out = []
    entry = lambda: S(random.randint(-6, 6), random.choice([1, 1, 1, 2, 3]))
    text = lambda M: [[str(M[i, j]) for j in range(M.cols)] for i in range(M.rows)]
    for n in (1, 2, 3, 4, 5):
        for kind in ('regular', 'dependent'):
            A = sp.Matrix(n, n, lambda i, j: entry())
            if kind == 'dependent' and n > 1:
                A[n - 1, :] = 2*A[0, :] - (A[1, :] if n > 2 else 0*A[0, :])
            B = sp.Matrix(n, n, lambda i, j: entry())
            d = A.det()
            out.append({'A': text(A), 'B': text(B), 'sum': text(A + B), 'product': text(A*B), 'det': str(d), 'rank': A.rank(), 'inverse': text(A.inv()) if d != 0 else None})
    systems = []
    for rows, cols in ((2, 2), (3, 3), (3, 4), (4, 3), (4, 5), (5, 5)):
        for kind in range(3):
            A = sp.Matrix(rows, cols, lambda i, j: entry())
            if kind:
                A[rows - 1, :] = A[0, :] + 3*A[1, :]
            b = A*sp.Matrix(cols, 1, lambda i, j: entry()) if kind < 2 else sp.Matrix(rows, 1, lambda i, j: entry())
            ra, rb = A.rank(), A.row_join(b).rank()
            systems.append({'A': text(A), 'b': [r[0] for r in text(b)], 'rref': text(A.row_join(b).rref()[0]), 'kind': 'none' if rb > ra else 'one' if ra == cols else 'many'})
    return {'square': out, 'systems': systems}

print(json.dumps({'source': 'SymPy %s, mpmath %s' % (sp.__version__, mpmath.__version__), 'derivatives': derivatives(), 'taylor': taylor(), 'limits': limits(), 'study': study(), 'integrals': integrals(), 'matrices': matrices()}, ensure_ascii=False, separators=(',', ':')))
