# Correct and wrong steps for test/koraci14.test.mjs. The truth of every step comes from SymPy and from mpmath with 40 digits,
# never from the studio. Run: python3 test/pomocno/koraci14.py 30 7 > test/fixtures/koraci14.json   (needs: pip install sympy)
# Arguments: number of tasks per kind, seed. Output: [kind, task, line, truth, tag]; truth: 1 follows, 0 does not follow.
import json, random, signal, sys
import mpmath as mp
import sympy as sp

N, SEED = int(sys.argv[1]), int(sys.argv[2])
rnd = random.Random(SEED)
mp.mp.dps = 40
x = sp.Symbol('x', real=True)
R = sp.Rational
NAMES = {'sin': 'sin', 'cos': 'cos', 'tan': 'tg', 'log': 'ln', 'atan': 'arctg', 'asin': 'arcsin'}


def out(e):  # SymPy expression as a student would type it
    if e.is_Rational:
        return str(e.p) if e.q == 1 else f'{e.p}/{e.q}'
    if e == sp.pi:
        return 'π'
    if e == sp.E:
        return 'e'
    if e.is_Symbol:
        return e.name
    if e.is_Add:
        s = ''
        for t in sorted(e.args, key=lambda t: rnd.random()) if rnd.random() < .3 else e.as_ordered_terms():
            q = out(t)
            s += q if not s else (q if q[0] == '-' else '+' + q)
        return s
    if e.is_Mul:
        n, d = sp.fraction(e, exact=True)
        if d != 1:
            m = '-' if out(n).startswith('-') and not n.is_Add else ''
            n = -n if m else n
            u = out(n)
            v = out(d)
            return m + (f'({u})' if n.is_Add else u) + '/' + (v if d.is_Symbol or d.is_Integer else f'({v})')
        c, rest = e.as_coeff_Mul()
        f = [q if not (q.is_Add) else None for q in sp.Mul.make_args(rest)]
        parts = [out(q) if not q.is_Add else f'({out(q)})' for q in sp.Mul.make_args(rest)]
        del f
        s = (' · ' if rnd.random() < .3 else '*').join(parts)
        return s if c == 1 else '-' + s if c == -1 else f'{out(c)}*{s}'
    if e.is_Pow or isinstance(e, sp.exp):
        b, p = e.as_base_exp()
        if p == R(1, 2):
            return f'√({out(b)})'
        if p.is_Rational and p < 0:
            return f'1/({out(sp.Pow(b, -p))})'
        w = out(b) if b.is_Symbol or b == sp.E or b.is_Integer and b > 0 else f'({out(b)})'
        return w + '^' + (out(p) if p.is_Integer and p > 0 or p.is_Symbol else f'({out(p)})')
    if isinstance(e, sp.Abs):
        return f'|{out(e.args[0])}|'
    return NAMES[type(e).__name__] + '(' + out(e.args[0]) + ')'


class Slow(Exception):
    pass


def slow(*_):
    raise Slow()


signal.signal(signal.SIGALRM, slow)


def tidy(f, *a):  # a SymPy call that may take too long or fail
    signal.alarm(4)
    try:
        return f(*a)
    except Exception:
        return None
    finally:
        signal.alarm(0)


PTS = [mp.mpf(p) / 97 for p in (-911, -733, -511, -377, -201, -120, -83, -41, -13, 19, 37, 64, 90, 131, 170, 255, 342, 487, 713, 1009)]


def equal(a, b):  # 1 equal wherever both are defined, 0 different, None too few common points or a difference on one half only
    f, g = sp.lambdify(x, a, 'mpmath'), sp.lambdify(x, b, 'mpmath')
    seen, off = 0, []
    for p in PTS:
        try:
            u, v = mp.mpmathify(f(p)), mp.mpmathify(g(p))
        except Exception:
            continue
        if any(mp.im(q) != 0 or not mp.isfinite(q) for q in (u, v)):
            continue
        seen += 1
        if abs(u - v) > mp.mpf(10)**-25 * max(1, abs(u), abs(v)):
            off.append(p)
    if seen < 6:
        return None
    if not off:
        return 1
    return 0 if any(p > 0 for p in off) else None


k = lambda a=-6, b=6: rnd.choice([q for q in range(a, b + 1) if q])


def poly(n, a=-6, b=6):
    return sum(rnd.randint(a, b) * x**i for i in range(n)) + k(a, b) * x**n


def atom():
    u = rnd.choice([x, x, 2*x, 3*x, x + k(), x**2 + rnd.randint(1, 4)])
    return rnd.choice([sp.sin(u), sp.cos(u), sp.exp(u), sp.log(u), sp.sqrt(u), sp.atan(u)])


def expression():
    j = rnd.randrange(8)
    if j == 0:
        return (x + k())**rnd.choice([2, 2, 3]) + k() * (x + k())
    if j == 1:
        return poly(1) * poly(rnd.randint(1, 2)) - poly(1)
    if j == 2:
        a = k()
        return sp.Mul(sp.expand((x - a) * poly(1)), 1 / (x - a), evaluate=False)
    if j == 3:
        return k() / (x + k()) + k() * x / (x + k())
    if j == 4:
        return (sp.sin(x) + k() * sp.cos(x))**2
    if j == 5:
        return sp.sqrt(k(2, 60)) * k() + sp.sqrt(k(2, 60)) * (1 + sp.sqrt(k(2, 9))) + x
    if j == 6:
        return sp.exp(k(1, 3) * x) * (sp.exp(x) + k()) + sp.log(x**2 + k(1, 4)) * k()
    return atom() * poly(1) + (atom() + k())**2


def forms(e):
    for f in (sp.expand, sp.factor, sp.together, sp.cancel, sp.apart, sp.simplify, sp.trigsimp, sp.expand_trig, lambda q: sp.collect(sp.expand(q), x), sp.nsimplify, sp.radsimp, sp.powsimp, sp.logcombine):
        q = tidy(f, e)
        if q is not None and not q.has(sp.zoo, sp.nan, sp.I, sp.Piecewise, sp.sec, sp.csc, sp.cot, sp.sinh, sp.cosh, sp.tanh):
            yield q


def mutate(e):  # one small slip: a number, a sign, an exponent, a function or a lost term
    nodes = [q for q in sp.preorder_traversal(e)]
    for _ in range(12):
        q = rnd.choice(nodes)
        if q.is_Rational:
            w = rnd.choice([q + 1, q - 1, -q, q * 2])
        elif q.is_Add:
            a = list(q.args)
            i = rnd.randrange(len(a))
            w = q - a[i] if rnd.random() < .3 else q - 2 * a[i]
        elif isinstance(q, sp.sin):
            w = sp.cos(q.args[0])
        elif isinstance(q, sp.cos):
            w = sp.sin(q.args[0])
        elif q.is_Pow and q.exp.is_Integer:
            w = q.base**(q.exp + 1)
        elif q.is_Mul:
            w = -q
        else:
            continue
        try:
            r = e.xreplace({q: w}) if q != e else w
        except Exception:
            continue
        if r != e and not r.has(sp.zoo, sp.nan, sp.oo, sp.I):
            return r
    return None


rows = []


def put(kind, task, line, truth, tag):
    if truth is not None and max(len(task), len(line)) < 300 and not any(q in task + line for q in ('zoo', 'nan', 'oo')):
        rows.append([kind, task, line, truth, tag])


def text(e):
    try:
        return out(e)
    except (KeyError, RecursionError):
        return None


def pair(kind, task, a, good, tag, wrap=lambda s: s):  # correct forms of `good` and slips in them
    seen = set()
    for q in good:
        s = text(q)
        if s is None or s in seen:
            continue
        seen.add(s)
        put(kind, task, wrap(s), equal(a, q), tag)
        for _ in range(2):
            m = mutate(q)
            t = m is not None and text(m)
            if t:
                put(kind, task, wrap(t), equal(a, m), tag + ', pogrešno')


def decimals(v, d):  # half away from zero, like a calculator display
    s = mp.nstr(mp.floor(abs(v) * 10**d + mp.mpf(1) / 2) / 10**d, d + 8 + int(abs(v) > 1e4) * 4, strip_zeros=False)
    a, b = (s.split('.') + [''])[:2]
    return ('-' if v < 0 else '') + a + ',' + (b + '0' * d)[:d]


for _ in range(N):
    e = expression()
    pair('izraz', text(e), e, forms(e), 'izraz')

for _ in range(N):  # numbers and rounding
    e = rnd.choice([R(k(), k(2, 9)) + R(k(), k(2, 9)), sp.sqrt(k(2, 40)) * R(k(), k(1, 5)), sp.log(k(2, 9)) + k(), sp.pi * R(k(1, 9), k(1, 9)), sp.exp(R(k(-3, 3), 2))])
    v, d = mp.mpf(sp.N(e, 40)), rnd.randint(1, 5)
    s = decimals(v, d)
    if abs(v) < 0.2 or not any(c in '123456789' for c in s):
        continue
    put('izraz', text(e), s, 1, 'zaokruživanje')
    off = v + rnd.choice([-1, 1]) * mp.mpf(10)**-d * rnd.uniform(1.2, 9)
    put('izraz', text(e), decimals(off, d), int(abs(mp.mpf(decimals(off, d).replace(',', '.')) - v) <= mp.mpf(10)**-d / 2), 'zaokruživanje, pogrešno')

# ---------- equations and inequalities: truth from the sets of real solutions ----------
OPS = {'=': sp.Eq, '<': sp.Lt, '>': sp.Gt, '≤': sp.Le, '≥': sp.Ge}


def solutions(l, r, op='='):
    d = sp.together(l - r)
    if op == '=':
        n, q = sp.fraction(sp.cancel(d))
        q0 = sp.lcm([sp.fraction(sp.together(t))[1] for t in sp.Add.make_args(l) + sp.Add.make_args(-r)])
        if not n.has(x):
            return sp.S.Reals if n == 0 else sp.S.EmptySet
        return sp.FiniteSet(*[s for s in sp.real_roots(sp.Poly(n, x)) if q0.subs(x, s) != 0])
    return tidy(lambda: sp.solve_univariate_inequality(OPS[op](l, r), x, relational=False))


def same(a, b):
    if a is None or b is None:
        return None
    if a == b:
        return 1
    if isinstance(a, sp.FiniteSet) and isinstance(b, sp.FiniteSet):
        u, v = [sorted(mp.mpf(sp.N(q, 40)) for q in s) for s in (a, b)]
        return int(len(u) == len(v) and all(abs(p - q) < 1e-25 for p, q in zip(u, v)))
    d = tidy(lambda: sp.SymmetricDifference(a, b).doit())
    return None if d is None else int(d == sp.S.EmptySet or bool(d.is_empty))


def roots_text(l):
    l = [text(q) for q in l]
    rnd.shuffle(l)
    j = rnd.randrange(3)
    if j == 0 and len(l) > 1:
        return ', '.join(f'x{i + 1} = {q}' for i, q in enumerate(l))
    return ' ili '.join(f'x = {q}' for q in l) if j else 'x ∈ {' + '; '.join(l) + '}'


for _ in range(N):
    j = rnd.randrange(5)
    a, b, c = k(), k(), k()
    if j == 0:
        l, r = k() * x + k(), k() * x + k() + R(1, 7)
    elif j == 1:
        l, r = sp.expand(c * (x - a) * (x - b)) - poly(1) * 0 + x, x
    elif j == 2:
        l, r = x**2 + 2 * a * x, sp.Integer(b)
    elif j == 3:
        l, r = a / (x - b), c / (x + b + 7)
    else:
        l, r = sp.expand((x - a) * (x - b) * (x - c)), sp.Integer(0)
    if sp.simplify(l - r) == 0:
        continue
    S, t = solutions(l, r), f'{text(l)} = {text(r)}'
    if S in (sp.S.EmptySet, sp.S.Reals):
        continue
    d = sp.expand(l - r)
    p = poly(1)
    lines = [(d, 0), (l + p, r + p), (sp.expand(l * c), sp.expand(r * c)), (sp.factor(sp.fraction(sp.together(d))[0]), 0), (l - r + x, x), (r, l)]
    for u, v in lines:
        u, v = sp.sympify(u), sp.sympify(v)
        put('jednadzba', t, f'{text(u)} = {text(v)}', same(S, solutions(u, v)), 'jednadžba')
        for s in (0, 1):
            m = mutate(u if s else v)
            if m is None or (m - (v if s else u)).is_number:
                continue
            w = solutions(m, v) if s else solutions(u, m)
            q = same(S, w)
            # a line that only gains solutions may be a legitimate implication; its verdict is checked by hand-written cases
            if q == 0 and sp.S(S).is_subset(w):
                q = None
            if q == 1 and S == sp.S.EmptySet:
                q = None
            put('jednadzba', t, f'{text(m)} = {text(v)}' if s else f'{text(u)} = {text(m)}', q, 'jednadžba, pogrešno')
    L = list(S)
    put('jednadzba', t, roots_text(L), 1, 'rješenja')
    if len(L) > 1:
        put('jednadzba', t, roots_text(L[1:]), 0, 'izgubljeno rješenje')
    put('jednadzba', t, roots_text(L[:-1] + [L[-1] + k(1, 3)]), int(L[-1] + 1 in L and False), 'rješenja, pogrešno')
    v = [mp.mpf(sp.N(q, 40)) for q in L]
    if all(abs(q) > .1 for q in v) and len({decimals(q, 2) for q in v}) == len(v):
        put('jednadzba', t, ' ili '.join('x = ' + decimals(q, 2) for q in v), 1, 'zaokružena rješenja')
        put('jednadzba', t, ' ili '.join('x = ' + decimals(q + mp.mpf('.02'), 2) for q in v), 0, 'zaokružena rješenja, pogrešno')

for _ in range(N):  # equations with roots, logarithms and exponentials built around a known solution
    a, b, c = k(1, 6), k(1, 6), k(2, 5)
    base, sol = rnd.choice([(f'√(x + {a}) = {b}', [b * b - a]), (f'ln(x - {a}) = {b}', [a + sp.exp(b)]), (f'e^({c}x) = {b + 1}', [sp.log(b + 1) / c]), (f'{c}^x = {c**b}', [sp.Integer(b)]),
                             (f'{c}√x = x', [sp.Integer(0), sp.Integer(c * c)]), (f'√(x + {a}) = x', [(1 + sp.sqrt(1 + 4 * a)) / 2]), (f'|x - {a}| = {b}', [sp.Integer(a - b), sp.Integer(a + b)])])
    sol = [sp.sympify(q) for q in sol]
    put('jednadzba', base, roots_text(sol), 1, 'transcendentna')
    put('jednadzba', base, roots_text(sol[:-1] + [sol[-1] + R(k(1, 4), 5)]), 0, 'transcendentna, pogrešno')
    if len(sol) > 1:
        put('jednadzba', base, roots_text(sol[:1]), 0, 'transcendentna, izgubljeno')

for _ in range(N):
    op = rnd.choice('<>≤≥')
    a, b = k(), k()
    l, r = rnd.choice([(k() * x + k(), k() * x + R(k(), 3)), (sp.expand((x - a) * (x - b)), sp.Integer(0)), ((x - a) / (x - b - 7), sp.Integer(0)), (sp.Abs(x - a), sp.Integer(abs(b)))])
    if not sp.simplify(l - r).has(x):
        continue
    S, t = solutions(l, r, op), f'{text(l)} {op} {text(r)}'
    if S is None or S in (sp.S.EmptySet, sp.S.Reals):
        continue
    turn = {'<': '>', '>': '<', '≤': '≥', '≥': '≤'}
    m = k(2, 5)
    for u, v, o in [(l - r, 0, op), (l * m, r * m, op), (-l, -r, turn[op]), (-l, -r, op), (l, r, turn[op]), (l, r, {'<': '≤', '≤': '<', '>': '≥', '≥': '>'}[op])]:
        put('jednadzba', t, f'{text(sp.sympify(u))} {o} {text(sp.sympify(v))}', same(S, solutions(sp.sympify(u), sp.sympify(v), o)), 'nejednadžba')
    parts = S.args if isinstance(S, sp.Union) else [S]
    if any(isinstance(q, sp.FiniteSet) for q in parts):
        continue
    show = lambda q, z=0: ('⟨' if q.left_open else '[') + ('-∞' if q.start == -sp.oo else text(q.start + z)) + '; ' + ('+∞' if q.end == sp.oo else text(q.end + (z if q.start == -sp.oo else 0))) + ('⟩' if q.right_open else ']')
    put('jednadzba', t, 'x ∈ ' + ' ∪ '.join(map(show, parts)), 1, 'intervali')
    put('jednadzba', t, 'x ∈ ' + ' ∪ '.join(show(q, k(1, 2)) for q in parts), 0, 'intervali, pogrešno')

# ---------- calculus ----------
for _ in range(N):
    f = rnd.choice([poly(3), atom() * poly(1), atom() + k() * atom(), poly(1) / (x + k()), (x**2 + k(1, 5))**3, atom() * atom(), sp.exp(x) * poly(2), sp.sqrt(x**2 + k(1, 5)) * k(), atom() / poly(1)])
    d = sp.diff(f, x)
    pair('derivacija', text(f), d, [d, *list(forms(d))[:4]], 'derivacija', rnd.choice([lambda s: s, lambda s: "f'(x) = " + s]))

for _ in range(N):
    f = rnd.choice([poly(3), poly(1) * sp.exp(k(1, 3) * x), poly(1) * sp.sin(k(1, 3) * x), poly(1) * sp.cos(x), k() / (x + k()), x / (x**2 + k(1, 6)), 2 * x * (x**2 + k(1, 4))**2, sp.sin(x)**2, 1 / (x**2 + k(1, 3)**2), x * sp.log(x), sp.sqrt(x + k(1, 4)) * k()])
    F = tidy(sp.integrate, f, x)
    if F is None or F.has(sp.Integral, sp.Piecewise, sp.I):
        continue
    s = '∫ ' + (f'({text(f)})' if f.is_Add else text(f)) + ' dx'
    for q in [F + k(), *list(forms(F))[:3]]:
        t = text(q)
        if t is None:
            continue
        put('neodredeni', s, t + ' + C', equal(sp.diff(q, x), f), 'integral')
        for _ in range(2):
            m = mutate(q)
            t = m is not None and text(m)
            if t:
                put('neodredeni', s, t + ' + C', equal(sp.diff(m, x), f), 'integral, pogrešno')
    a, b = sorted((rnd.randint(0, 3), rnd.randint(4, 5)))
    if f.subs(x, a).is_finite is False or f.has(sp.log) and a == 0 or isinstance(sp.fraction(f)[1], sp.Add) and any(a - 1 < q < b + 1 for q in sp.real_roots(sp.fraction(f)[1])):
        continue
    v = F.subs(x, b) - F.subs(x, a)
    if v.has(sp.zoo, sp.nan) or abs(sp.N(v)) > 1e5 or text(v) is None:
        continue
    s = f'∫_{a}^{b} ({text(f)}) dx'
    put('odredeni', s, f'[{text(F)}]_{a}^{b}', 1, 'granice')
    put('odredeni', s, text(v), 1, 'vrijednost')
    n = mp.mpf(sp.N(v, 40))
    if abs(n) > .1:
        put('odredeni', s, decimals(n, 3), 1, 'zaokružena vrijednost')
        put('odredeni', s, decimals(n * (1 + mp.mpf(k(1, 9)) / 100) + mp.mpf('.002'), 3), 0, 'vrijednost, pogrešno')
    m = mutate(v)
    if m is not None and text(m) and m.is_finite and not sp.N(m).has(sp.I):
        put('odredeni', s, text(m), int(abs(mp.mpf(sp.N(m, 40)) - n) < 1e-25), 'vrijednost, pogrešno')

for _ in range(N):
    a, b, c = k(), k(1, 5), k(1, 5)
    f, p = rnd.choice([(sp.Mul(sp.expand((x - a) * (x + b)), 1 / (x - a), evaluate=False), a), (sp.sin(b * x) / (c * x), 0), ((sp.exp(b * x) - 1) / (c * x), 0), ((1 - sp.cos(b * x)) / x**2, 0), ((b * x**2 + a) / (c * x**2 + x + 1), sp.oo),
                       ((sp.sqrt(x + b * b) - b) / x, 0), ((1 + R(b) / x)**x, sp.oo), (sp.log(x) / x, sp.oo), ((x**2 + a) / (x + b), sp.oo), (sp.atan(b * x), sp.oo)])
    L = tidy(sp.limit, f, x, p)
    if L is None or text(f) is None:
        continue
    t = 'lim x→' + ('∞' if p == sp.oo else str(p)) + ' ' + text(f)
    put('limes', t, '∞' if L == sp.oo else text(L), 1, 'limes')
    put('limes', t, text(L + k(1, 3)) if L.is_finite else str(k()), 0, 'limes, pogrešno')
    if L.is_finite:
        put('limes', t, decimals(mp.mpf(sp.N(L, 40)), 3) if abs(sp.N(L)) > .01 else '0', 1, 'zaokružen limes')

# ---------- linear algebra ----------
for _ in range(N):
    n = rnd.choice([2, 3, 3])
    A = sp.Matrix(n, n + 1, lambda i, j: rnd.randint(-5, 5))
    show = lambda M, z='; ': z.join(' '.join(text(q) for q in M.row(i)[:n]) + ' | ' + text(M[i, n]) for i in range(n))
    B, i, j = A.copy(), *rnd.sample(range(n), 2)
    w = rnd.randrange(3)
    if w == 0:
        B[i, :] = A[i, :] + R(k(), k(1, 3)) * A[j, :]
    elif w == 1:
        B[i, :] = A[i, :] * R(k(), k(1, 3))
    else:
        B.row_swap(i, j)
    put('matrica', show(A), show(B), 1, 'operacija')
    C = B.copy()
    C[i, rnd.randrange(n + 1)] += k(-3, 3)
    put('matrica', show(A), show(C), int(A.rref()[0] == C.rref()[0]), 'operacija, pogrešno')
    v = sp.symbols('x y z')[:n]
    line = lambda r: text(sum(r[q] * v[q] for q in range(n))) + ' = ' + text(r[n])
    if all(any(A[q, p] for p in range(n)) for q in range(n)):
        t = '; '.join(line(A.row(q)) for q in range(n))
        r = A.row(i) * k() + A.row(j) * k()
        if any(r[:n]):
            put('sustav', t, line(r), 1, 'posljedica')
            r = r.copy()
            r[rnd.randrange(n + 1)] += k(-3, 3)
            put('sustav', t, line(r), int(A.col_join(r).rank() == A.rank()), 'posljedica, pogrešno')
        if A[:, :n].rank() == n:
            q = A[:, :n].LUsolve(A[:, n])
            put('sustav', t, '; '.join(f'{v[p]} = {text(q[p])}' for p in range(n)), 1, 'rješenje')
            q[0] += R(k(), 4)
            put('sustav', t, '; '.join(f'{v[p]} = {text(q[p])}' for p in range(n)), 0, 'rješenje, pogrešno')

print('[')
print(',\n'.join(json.dumps(r, ensure_ascii=False) for r in rows))
print(']')
