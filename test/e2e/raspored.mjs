// Zajedničke provjere rasporeda gumba za trake.mjs i dodirom.mjs. `check` i `reachable` izvode se u stranici.
// Vraća popis problema među vidljivim gumbima unutar `scope`.
export const check = (scope) => {
  const EPS = 1, found = [];
  const name = (b) => (b.getAttribute('aria-label') || b.textContent.trim() || b.id || b.className).slice(0, 32);
  const px = (...v) => v.map((x) => Math.round(x)).join('..');
  const shown = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[inert]');
  const fixed = (e) => getComputedStyle(e).position === 'fixed'; // takav element roditelji ne režu
  // Vidljivi dio gumba: ono što roditelji koji režu ili se pomiču ostavljaju na zaslonu.
  const seen = (b) => {
    const r = b.getBoundingClientRect(), v = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (let p = b.parentElement, c = b; p && p !== document.body && !fixed(c); c = p, p = p.parentElement) {
      if (getComputedStyle(p).overflowX === 'visible') continue;
      const a = p.getBoundingClientRect();
      v.left = Math.max(v.left, a.left); v.right = Math.min(v.right, a.right); v.top = Math.max(v.top, a.top); v.bottom = Math.min(v.bottom, a.bottom);
    }
    return v;
  };
  const buttons = [...document.querySelectorAll(scope + ' button')].filter((b) => shown(b) && b.getBoundingClientRect().width >= 1);
  for (const b of buttons) {
    const r = b.getBoundingClientRect();
    // Odrezan: roditelj koji reže ili rub zaslona. Roditelj koji se pomiče dopušten je samo ako mu je gumb u dohvatu pomaka.
    let left = r.left, right = r.right, bad = '';
    for (let p = b.parentElement, c = b; p && p !== document.documentElement && !bad && !fixed(c); c = p, p = p.parentElement) {
      const how = getComputedStyle(p).overflowX;
      if (how === 'visible' || p === document.body) continue;
      const a = p.getBoundingClientRect(), x0 = a.left + p.clientLeft, x1 = x0 + p.clientWidth;
      if ((how === 'auto' || how === 'scroll') && p.scrollWidth > p.clientWidth) {
        if (left - x0 + p.scrollLeft < -EPS || right - x0 + p.scrollLeft > p.scrollWidth + EPS) bad = 'izvan dohvata pomaka u #' + (p.id || p.className);
        left = Math.max(left, x0); right = Math.min(right, x1);
        if (right <= left) { left = x0; right = x1; }
      } else if (left < x0 - EPS || right > x1 + EPS) bad = 'odrezan u #' + (p.id || p.className);
    }
    if (!bad && (left < -EPS || right > innerWidth + EPS)) bad = 'odrezan rubom zaslona';
    if (bad) found.push(`${bad}: "${name(b)}" ${px(r.left, r.right)}`);
    // Natpis: stvarni pravokutnici teksta. Namjerno skraćen tekst (text-overflow: ellipsis) nije izlaz iz gumba.
    const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const e = t.parentElement, cs = getComputedStyle(e);
      if (!t.data.trim() || !shown(e) || cs.textOverflow === 'ellipsis' || cs.clipPath !== 'none' || e.closest('.srOnly13')) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const q = range.getBoundingClientRect();
      if (q.width && (q.left < r.left - EPS || q.right > r.right + EPS || q.top < r.top - EPS || q.bottom > r.bottom + EPS)) found.push(`natpis izlazi iz gumba: "${t.data.trim().slice(0, 32)}" ${px(q.left, q.right)} x ${px(q.top, q.bottom)} u ${px(r.left, r.right)} x ${px(r.top, r.bottom)}`);
    }
  }
  for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) {
    const a = buttons[i], b = buttons[j];
    if (a.contains(b) || b.contains(a)) continue;
    const p = seen(a), q = seen(b);
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > EPS && h > EPS) found.push(`preklapanje ${Math.round(w)}x${Math.round(h)}: "${name(a)}" i "${name(b)}"`);
  }
  return { found, count: buttons.length };
};

// Gumb se dovede u vidljivi dio svoje trake; na njegovoj sredini mora biti on sam, a ne nešto preko njega.
export const reachable = ({ scope, min }) => {
  const found = [], ids = [];
  for (const b of document.querySelectorAll(scope + ' button')) {
    if (!b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || b.closest('[inert]')) continue;
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = b.getBoundingClientRect(), name = b.id || b.getAttribute('aria-label') || b.textContent.trim().slice(0, 32);
    // offsetWidth: bez smanjenja koje gumb ima dok je pritisnut
    if (b.offsetWidth < min || b.offsetHeight < min) found.push(`cilj ${b.offsetWidth}x${b.offsetHeight}: "${name}"`);
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || !(b.contains(hit) || hit.closest('label')?.contains(b))) found.push(`nedohvatljiv: "${name}" na ${Math.round(r.left)},${Math.round(r.top)} pokriva ${hit ? '#' + (hit.closest('[id]')?.id || hit.tagName) : 'rub zaslona'}`);
    else ids.push(b.id);
  }
  return { found, ids };
};

// Omjer kontrasta gumba prema prvoj neprozirnoj podlozi iza njega (WCAG); isključeni gumbi se ne mjere.
export const contrast = (scope) => {
  const rgba = (v) => { const n = v.match(/[\d.]+/g).map(Number); return [...n.slice(0, 3), n[3] ?? 1]; };
  const lum = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  // Traka alata ima podlogu u prijelazu: mjeri se prema njegovoj prvoj neprozirnoj boji.
  const back = (e) => { const cs = getComputedStyle(e), g = cs.backgroundImage.startsWith('linear-gradient') && rgba(cs.backgroundImage.match(/rgba?\([^)]*\)/)?.[0] || '0,0,0,0'); if (g && g[3] === 1) return g.slice(0, 3); const c = rgba(cs.backgroundColor); return c[3] === 1 || !e.parentElement ? c.slice(0, 3) : over(c, back(e.parentElement)); };
  const found = [];
  for (const b of document.querySelectorAll(`${scope} :is(button,#words)`)) {
    if (b.disabled || !(b.textContent.trim() || b.querySelector('svg')) || !b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const bg = back(b), [x, y] = [lum(over(rgba(getComputedStyle(b).color), bg)), lum(bg)].sort((p, q) => q - p), ratio = (x + 0.05) / (y + 0.05);
    if (ratio < 4.5) found.push(`kontrast ${ratio.toFixed(2)}: "${b.getAttribute('aria-label') || b.id || b.textContent.trim()}"`);
  }
  return found;
};

export const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
