"""Reference values for test/statjezgra.test.mjs, computed by independent tools (never by the studio itself).

    python -m venv v && v/bin/pip install scipy==1.18.1 statsmodels==0.15.0 pingouin==0.7.0 scikit-posthocs==0.20.0
    v/bin/python test/fixtures/statistika/referenca.py > test/fixtures/statistika/referenca.json

All samples are invented (seeded random numbers or typed by hand), except the two NIST StRD sets that the test itself holds.
"""
import json
import warnings
import numpy as np
import pandas as pd
import pingouin as pg
import scikit_posthocs as sp
import scipy
import statsmodels
import statsmodels.api as sm
from scipy import stats as st
from statsmodels.discrete.conditional_models import ConditionalLogit
from statsmodels.stats.anova import AnovaRM
from statsmodels.stats.contingency_tables import Table2x2, mcnemar
from statsmodels.stats.diagnostic import het_breuschpagan
from statsmodels.stats.multicomp import pairwise_tukeyhsd
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.oneway import anova_oneway
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.stats.stattools import durbin_watson

warnings.filterwarnings('ignore')
rng = np.random.default_rng(20261221)
L = lambda a: [float(v) for v in np.asarray(a).ravel()]
out = {'tools': {'scipy': scipy.__version__, 'statsmodels': statsmodels.__version__, 'pingouin': '0.7.0', 'scikit-posthocs': '0.20.0', 'numpy': np.__version__}}

# Distributions: [arguments..., value]
d = out['dist'] = {}
d['norm'] = [[x, float(st.norm.cdf(x))] for x in (-9, -6.2, -3, -1.1, -.3, 0, .2, .7, 1.96, 4, 7)]
d['ppf'] = [[p, float(st.norm.ppf(p))] for p in (1e-6, .025, .3, .5, .9, .999)]
d['chi'] = [[x, k, float(st.chi2.sf(x, k))] for x, k in ((.1, 1), (3.84, 1), (12, 4), (80, 30), (5, 60), (200, 3), (900, 950))]
d['f'] = [[f, a, b, float(st.f.sf(f, a, b))] for f, a, b in ((.4, 2, 10), (4.2, 2, 27), (3.1, 3, 11.37), (12, 1, 998), (60, 5, 400), (1.01, 40, 900))]
d['fppf'] = [[p, a, b, float(st.f.ppf(p, a, b))] for p, a, b in ((.975, 29, 87), (.025, 29, 87), (.95, 3, 12))]
d['t'] = [[t, k, float(2 * st.t.sf(abs(t), k))] for t, k in ((.01, 3), (2.31, 38), (-4.5, 7.3), (12, 1), (30, 900))]
d['tppf'] = [[p, k, float(st.t.ppf(p, k))] for p, k in ((.975, 1), (.975, 9), (.975, 17.42), (.995, 998), (.2, 5))]
d['nct'] = [[t, k, n, float(st.nct.cdf(t, k, n))] for t, k, n in ((2.3, 38, 1), (2.3, 38, 4), (-1, 5, .8), (0, 12, -1), (15, 60, 12))]
d['tukey'] = [[q, k, v, float(st.studentized_range.sf(q, k, v))] for q, k, v in ((3.5, 3, 27), (1.2, 4, 12), (4.4, 5, 9.63), (6, 3, 5), (3.3, 2, 40), (4.6, 12, 300))]
d['tukeyppf'] = [[p, k, v, float(st.studentized_range.ppf(p, k, v))] for p, k, v in ((.95, 3, 27), (.95, 5, 9.63), (.95, 12, 300), (.95, 2, 3))]

# Samples
r1 = lambda a, n=1: np.round(a, n)
S = {
    'a': r1(rng.normal(52, 9, 18)), 'b': r1(rng.normal(60, 14, 23)), 'c': r1(rng.normal(55, 6, 15)),
    'skewed': r1(rng.lognormal(1, .8, 40), 2), 'small': np.array([4.1, 5.3, 9.9]), 'four': np.array([2., 3.5, 3.9, 11]),
    'eight': r1(rng.normal(10, 2, 8), 2), 'eleven': r1(rng.gamma(2, 3, 11), 2), 'twelve': r1(rng.normal(0, 1, 12), 3),
    'big': r1(rng.standard_t(5, 900), 3), 'ties': rng.integers(1, 6, 30).astype(float),
}
out['samples'] = {k: L(v) for k, v in S.items()}
out['describe'] = {}
for k in ('a', 'skewed', 'four', 'ties'):
    x = S[k]
    ci = st.t.interval(.95, len(x) - 1, x.mean(), st.sem(x))
    out['describe'][k] = {'mean': x.mean(), 'sd': x.std(ddof=1), 'se': float(st.sem(x)), 'ci': L(ci), 'q1': np.quantile(x, .25), 'median': np.median(x), 'q3': np.quantile(x, .75), 'skew': float(st.skew(x, bias=False)), 'kurt': float(st.kurtosis(x, bias=False))}
out['shapiro'] = {k: L(st.shapiro(v)) for k, v in S.items()}

g = [S['a'], S['b'], S['c']]
lev = st.levene(*g, center='median')
out['levene'] = L(lev)


def ttest(x, y, paired=False, corr=False):
    if y is None or paired:
        r = st.ttest_rel(x, y) if paired else st.ttest_1samp(x, 50)
    else:
        r = st.ttest_ind(x, y, equal_var=not corr)
    ci = r.confidence_interval(.95)
    return {'t': float(r.statistic), 'df': float(r.df), 'p': float(r.pvalue), 'ci': [float(ci.low), float(ci.high)]}


def nct_ci(t, df, k):
    from scipy.optimize import brentq
    return [brentq(lambda n: st.nct.cdf(t, df, n) - p, t - 5, t + 5, xtol=1e-12) * k for p in (.975, .025)]


a, b = S['a'], S['b']
student = ttest(a, b)
k = np.sqrt(1 / len(a) + 1 / len(b))
out['t2'] = {'student': student, 'welch': ttest(a, b, corr=True), 'd': float(pg.compute_effsize(a, b, eftype='cohen')), 'dCi': nct_ci(student['t'], student['df'], k)}
one = ttest(a, None)
out['t1'] = {**one, 'd': float((a.mean() - 50) / a.std(ddof=1)), 'dCi': nct_ci(one['t'], one['df'], 1 / np.sqrt(len(a)))}
before = S['twelve'] * 5 + 50
before = r1(before)
after = r1(before + rng.normal(2.5, 3, 12), 2)
out['pair'] = {'x': L(before), 'y': L(after)}
pt = ttest(before, after, paired=True)
diff = before - after
out['tp'] = {**pt, 'd': float(diff.mean() / diff.std(ddof=1)), 'dCi': nct_ci(pt['t'], 11, 1 / np.sqrt(12))}

f = st.f_oneway(*g)
w = anova_oneway(g, use_var='unequal', welch_correction=True)
long = pd.DataFrame({'y': np.concatenate(g), 'g': np.repeat(['a', 'b', 'c'], [len(x) for x in g])})
an = pg.anova(data=long, dv='y', between='g', detailed=True, effsize='n2')
ssb, ssw = float(an.SS[0]), float(an.SS[1])
msw = ssw / (len(long) - 3)
out['anova'] = {'f': float(f.statistic), 'p': float(f.pvalue), 'between': ssb, 'within': ssw, 'eta2': float(an.iloc[0]['n2']), 'omega2': (ssb - 2 * msw) / (ssb + ssw + msw), 'welch': [float(w.statistic), float(w.df_denom), float(w.pvalue)]}
tk = st.tukey_hsd(*g)
ci = tk.confidence_interval(.95)
gh = pairwise_tukeyhsd(long.y, long.g, use_var='unequal')
out['tukey'] = [[float(tk.statistic[i, j]), float(tk.pvalue[i, j]), float(ci.low[i, j]), float(ci.high[i, j])] for i, j in ((0, 1), (0, 2), (1, 2))]
# statsmodels reports the second group minus the first: signs and limits are turned here.
out['games'] = [[-float(m), float(p), -float(c[1]), -float(c[0])] for m, p, c in zip(gh.meandiffs, gh.pvalues, gh.confint)]
hg = pg.pairwise_gameshowell(data=long, dv='y', between='g')
out['gamesP'] = L(hg['pval'])

# Ranks
x1, y1 = np.array([1.2, 3.4, 5.1, 7.7, 2.2, 9.3, 4.8]), np.array([3.1, 6.6, 8.2, 10.4, 11.9, 7.1, 12.5, 5.6])
mw = st.mannwhitneyu(x1, y1, method='exact')
ties = S['ties']
mt = st.mannwhitneyu(ties[:14], ties[14:], method='asymptotic', use_continuity=True)
out['mw'] = {'x': L(x1), 'y': L(y1), 'exact': L(mw), 'ties': L(mt), 'rbc': float(pg.mwu(x1, y1)['RBC'].iloc[0])}
wx = st.wilcoxon(before, after, method='exact')
t1, t2 = ties[:15], ties[15:]
wt = st.wilcoxon(t1, t2, zero_method='wilcox', correction=True, method='asymptotic')
out['wx'] = {'exact': L(wx), 'ties': L(wt), 'rbc': float(pg.wilcoxon(before, after)['RBC'].iloc[0])}
kg = [ties[:9], ties[9:20], ties[20:]]
kw, kt = st.kruskal(*g), st.kruskal(*kg)
dn = lambda q, adj: [float(sp.posthoc_dunn(q, p_adjust=adj).iloc[i, j]) for i, j in ((0, 1), (0, 2), (1, 2))]
out['kw'] = {'plain': L(kw), 'ties': L(kt), 'dunn': dn(kg, 'holm'), 'raw': dn(g, None)}

# Tables
t23 = np.array([[12, 5, 9], [4, 14, 10]])
t22 = np.array([[8, 2], [3, 11]])
c = st.chi2_contingency(t23, correction=False)
c2, y2 = st.chi2_contingency(t22, correction=False), st.chi2_contingency(t22, correction=True)
odds = Table2x2(t22)
out['chi'] = {
    't23': t23.tolist(), 't22': t22.tolist(), 'chi': [float(c.statistic), float(c.pvalue)], 'expected': c.expected_freq.tolist(),
    'v': float(st.contingency.association(t23, method='cramer')), 'residuals': sm.stats.Table(t23, shift_zeros=False).standardized_resids.tolist(),
    'two': [float(c2.statistic), float(c2.pvalue)], 'yates': [float(y2.statistic), float(y2.pvalue)],
    'fisher': float(st.fisher_exact(t22).pvalue), 'odds': [float(odds.oddsratio), *L(odds.oddsratio_confint(.05))]}

# Association and regression
n = 34
u = r1(rng.normal(20, 5, n))
v = r1(.5 * u + rng.normal(5, 3, n))
z = r1(rng.uniform(0, 1000, n), 0)
y = r1(3 + 1.4 * u - .8 * v + .01 * z + rng.normal(0, 4, n))
out['reg'] = {'u': L(u), 'v': L(v), 'z': L(z), 'y': L(y)}
pr = st.pearsonr(u, v)
ci = pr.confidence_interval(.95)
out['pearson'] = [float(pr.statistic), float(pr.pvalue), float(ci.low), float(ci.high)]
out['spearman'] = L(st.spearmanr(u, v))
out['spearmanTies'] = L(st.spearmanr(t1, t2))
for name, cols in (('simple', [u]), ('multiple', [u, v, z])):
    X = sm.add_constant(np.column_stack(cols))
    m = sm.OLS(y, X).fit()
    sdx = [q.std(ddof=1) for q in cols]
    out['reg'][name] = {
        'b': L(m.params), 'se': L(m.bse), 't': L(m.tvalues), 'p': L(m.pvalues), 'ci': m.conf_int(.05).tolist(), 'r2': m.rsquared, 'adj': m.rsquared_adj,
        'f': m.fvalue, 'pf': m.f_pvalue, 's': float(np.sqrt(m.scale)), 'dw': float(durbin_watson(m.resid)), 'beta': [float(q * s / y.std(ddof=1)) for q, s in zip(m.params[1:], sdx)],
        'vif': [float(variance_inflation_factor(X, i)) for i in range(1, X.shape[1])], 'bp': L(het_breuschpagan(m.resid, X)[:2])}

# Reliability: five invented items answered by 26 people
base = rng.normal(3, .9, 26)
items = np.clip(np.round(base[:, None] + rng.normal(0, .8, (26, 5))), 1, 5)
df = pd.DataFrame(items)
al, aci = pg.cronbach_alpha(df)
drop = [float(pg.cronbach_alpha(df.drop(columns=i))[0]) for i in range(5)]
item = [float(st.pearsonr(df[i], df.drop(columns=i).sum(axis=1)).statistic) for i in range(5)]
rr = df.corr().values
rbar = rr[np.triu_indices(5, 1)].mean()
out['alpha'] = {'items': [L(items[:, i]) for i in range(5)], 'alpha': float(al), 'without': drop, 'r': item, 'standard': float(5 * rbar / (1 + 4 * rbar))}
# Feldt's interval from the F distribution, unrounded (pingouin rounds to three decimals; both are kept).
out['alpha']['ciRounded'] = L(aci)
out['alpha']['ci'] = [float(1 - (1 - al) * st.f.ppf(p, 25, 100)) for p in (.975, .025)]

# Repeated measures: four measurements of twelve people, and three rated 1 to 5 (with ties)
person = rng.normal(50, 8, 12)
rm = r1(np.column_stack([person + rng.normal(m, s, 12) for m, s in ((0, 3), (3, 2), (6, 7), (5, 4))]))
wide = pd.DataFrame(rm, columns=list('abcd'))
tidy = wide.reset_index().melt(id_vars='index', var_name='m', value_name='y')
an = pg.rm_anova(data=tidy, dv='y', within='m', subject='index', correction=True, detailed=True, effsize='np2')
sa = AnovaRM(tidy, 'y', 'index', within=['m']).fit().anova_table.iloc[0]
sph = pg.sphericity(wide)
pw = pg.pairwise_tests(data=tidy, dv='y', within='m', subject='index', padjust='holm')
out['rm'] = {
    'cols': [L(rm[:, i]) for i in range(4)], 'f': float(sa['F Value']), 'p': float(sa['Pr > F']), 'ss': [float(an.SS[0]), float(an.SS[1])],
    'gg': float(pg.epsilon(wide, correction='gg')), 'hf': float(pg.epsilon(wide, correction='hf')), 'pGG': float(st.f.sf(sa['F Value'], 3 * pg.epsilon(wide), 33 * pg.epsilon(wide))),
    'pGGpingouin': float(an.iloc[0][[c for c in an.columns if 'GG' in c][0]]), 'mauchly': [float(sph.W), float(sph.chi2), int(sph.dof), float(sph.pval)],
    'np2': float(an.iloc[0]['np2']), 'ng2': float(pg.rm_anova(data=tidy, dv='y', within='m', subject='index', effsize='ng2').iloc[0]['ng2']),
    'pairs': [[float(t), float(q)] for t, q in zip(pw['T'], pw[[c for c in pw.columns if c.replace('_', '-') == 'p-corr'][0]])]}
fr = np.clip(np.round(rng.normal(3, 1, (14, 3)) + [0, .4, 1]), 1, 5)
fw = pd.DataFrame(fr, columns=list('abc')).reset_index().melt(id_vars='index', var_name='m', value_name='y')
wp = [float(st.wilcoxon(fr[:, i], fr[:, j], zero_method='wilcox', correction=True, method='asymptotic').pvalue) for i, j in ((0, 1), (0, 2), (1, 2))]
out['friedman'] = {'cols': [L(fr[:, i]) for i in range(3)], 'q': L(st.friedmanchisquare(*fr.T)), 'w': float(pg.friedman(data=fw, dv='y', within='m', subject='index')['W'].iloc[0]), 'pairs': L(multipletests(wp, method='holm')[1])}

# Paired yes/no answers. The odds ratio and its interval come from conditional logistic regression on the pairs.
out['mcnemar'] = []
for b, c in ((12, 3), (6, 7), (0, 5), (210, 160)):
    q = [b, c, float(mcnemar([[20, b], [c, 9]], exact=True).pvalue), *map(float, (mcnemar([[20, b], [c, 9]], exact=False, correction=True).statistic, mcnemar([[20, b], [c, 9]], exact=False, correction=True).pvalue))]
    if b and c:
        cl = ConditionalLogit(np.array([1, 0] * b + [0, 1] * c), np.array([1., 0.] * (b + c))[:, None], groups=np.repeat(np.arange(b + c), 2)).fit(disp=0, gtol=1e-12)
        q += [float(np.exp(cl.params[0])), *L(np.exp(cl.conf_int()[0]))]
    out['mcnemar'].append(q)
print('{\n' + ',\n'.join(json.dumps(k) + ': ' + json.dumps(v, default=float) for k, v in out.items()) + '\n}')
