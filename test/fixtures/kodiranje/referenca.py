"""Reference values for test/kodiranje.test.mjs, computed by independent tools (never by the studio itself).

    python -m venv v && v/bin/pip install scipy==1.18.1 statsmodels==0.15.0
    v/bin/python test/fixtures/kodiranje/referenca.py > test/fixtures/kodiranje/referenca.json

Texts are random words and the passages random places (seeded). Ratings are laid out as plain 0/1 columns, one row per unit, and
statsmodels computes kappa from the table; counts come from brute force over single characters.
"""
import json
import random
from statsmodels.stats.inter_rater import cohens_kappa

rnd = random.Random(20261222)
WORDS = 'rad studij novac vrijeme umor podrška kolegij stan prijatelj smjena ispit grad pitanje razgovor dan'.split()


def table(x, y):
    t = [[0, 0], [0, 0]]
    for p, q in zip(x, y):
        t[p][q] += 1
    return t


def case(seed_docs, codes, marks):
    docs = []
    for _ in range(seed_docs):
        docs.append([' '.join(rnd.choice(WORDS) for _ in range(rnd.randint(3, 14))) for _ in range(rnd.randint(8, 16))])
    texts = ['\n'.join(d) for d in docs]
    who = [[i % 2 for i in range(len(d))] for d in docs]
    out = []
    for by in (0, 1):
        for _ in range(marks):
            d = rnd.randrange(seed_docs)
            t = texts[d]
            starts = [i for i in range(len(t)) if i == 0 or t[i - 1] in ' \n']
            i = rnd.randrange(len(starts))
            j = min(len(starts) - 1, i + rnd.randint(0, 12))
            a = starts[i]
            b = starts[j]
            while b < len(t) and t[b] not in ' \n':
                b += 1
            out.append([d, rnd.randrange(codes), a, b, by])
    cover = {}  # (doc, code, coder) -> set of characters
    for d, c, a, b, by in out:
        cover.setdefault((d, c, by), set()).update(range(a, b))
    both = [d for d in range(seed_docs) if all(any(m[0] == d and m[4] == by for m in out) for by in (0, 1))]
    res = {}
    for unit in ('para', 'char'):
        for skip in (False, True):
            rows = []
            for c in range(codes):
                x, y = [], []
                for d in both:
                    at = 0
                    for k, p in enumerate(docs[d]):
                        span = range(at, at + len(p))
                        at += len(p) + 1
                        if skip and who[d][k] == 0:
                            continue
                        r = [[int(i in cover.get((d, c, by), ())) for i in span] for by in (0, 1)]
                        if unit == 'para':
                            x.append(int(any(r[0])))
                            y.append(int(any(r[1])))
                        else:
                            x += r[0]
                            y += r[1]
                t = table(x, y)
                k = cohens_kappa(t)
                n = len(x)
                # Expected agreement from kappa's own definition, by the two margins.
                pe = sum((sum(t[i]) / n) * ((t[0][i] + t[1][i]) / n) for i in (0, 1))
                rows.append({'counts': [t[1][1], t[1][0], t[0][1], t[0][0]], 'po': (t[0][0] + t[1][1]) / n, 'pe': pe, 'kappa': float(k.kappa)})
            po = sum(r['po'] for r in rows) / codes
            pe = sum(r['pe'] for r in rows) / codes
            res[unit + ('_skip' if skip else '')] = {'units': n, 'rows': rows, 'po': po, 'pe': pe, 'kappa': (po - pe) / (1 - pe)}

    # Counts for coder 0: a passage is a maximal run of covered characters built from overlapping (not touching) marks.
    def passages(d, c, by):
        m = sorted([a, b] for e, f, a, b, g in out if (e, f, g) == (d, c, by))
        r = []
        for a, b in m:
            if r and a < r[-1][1]:
                r[-1][1] = max(r[-1][1], b)
            else:
                r.append([a, b])
        return r
    P = [[passages(d, c, 0) for d in range(seed_docs)] for c in range(codes)]
    matrix = [[len(q) for q in r] for r in P]
    pairs = [[len([1 for q in P[i] for _ in q]) if i == j else sum(1 for d in range(seed_docs) for p in P[i][d] for q in P[j][d] if set(range(*p)) & set(range(*q))) for j in range(codes)] for i in range(codes)]
    return {'docs': [{'text': t, 'who': w} for t, w in zip(texts, who)], 'codes': codes, 'marks': out, 'agree': res, 'matrix': matrix, 'pairs': pairs}


print(json.dumps({'cases': [case(2, 3, 9), case(3, 5, 25), case(4, 6, 60)]}, ensure_ascii=False, indent=0))
