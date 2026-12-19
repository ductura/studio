// Mali parser za CSS ovog repoa (ravna pravila, @media/@supports, @font-face, @keyframes).
// Služi testu test/css.test.mjs: pravila i deklaracije izvlači iz izvornog teksta bez ovisnosti o paketima.
export function parseCss(source, file = '') {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const rules = [];
  const quoteSkip = (j, c) => { for (j++; j < text.length && text[j] !== c; j++) if (text[j] === '\\') j++; return j; };
  const closeOf = (from) => {
    let depth = 0;
    for (let j = from; j < text.length; j++) {
      const c = text[j];
      if (c === '"' || c === "'") j = quoteSkip(j, c);
      else if (c === '(') depth++;
      else if (c === ')') depth--;
      else if (c === '{' && depth === 0) j = closeOf(j + 1);
      else if (c === '}' && depth === 0) return j;
    }
    throw new Error(`${file}: neuravnotežene zagrade`);
  };
  const openOf = (from) => {
    let depth = 0;
    for (let j = from; j < text.length; j++) {
      const c = text[j];
      if (c === '"' || c === "'") j = quoteSkip(j, c);
      else if (c === '(') depth++;
      else if (c === ')') depth--;
      else if (depth === 0 && (c === '{' || c === ';' || c === '}')) return j;
    }
    return -1;
  };
  const split = (s, sep) => {
    const out = []; let cur = ''; let depth = 0;
    for (let j = 0; j < s.length; j++) {
      const c = s[j];
      if (c === '"' || c === "'") { const e = quoteSkip(j, c); cur += s.slice(j, e + 1); j = e; continue; }
      if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      if (c === sep && depth === 0) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out.map((x) => x.trim()).filter(Boolean);
  };
  const declarations = (body) => split(body, ';').flatMap((d) => {
    const k = d.indexOf(':');
    if (k < 0) return [];
    const m = d.slice(k + 1).match(/\s*!\s*important\s*$/i);
    return [{ prop: d.slice(0, k).trim().toLowerCase(), value: d.slice(k + 1).replace(/\s*!\s*important\s*$/i, '').trim(), important: !!m }];
  });
  const walk = (from, to, media) => {
    let p = from;
    while (p < to) {
      while (p < to && /\s/.test(text[p])) p++;
      if (p >= to) break;
      const o = openOf(p);
      if (o < 0 || o >= to) break;
      const head = text.slice(p, o).trim();
      const e = closeOf(o + 1);
      if (/^@(media|supports)/.test(head)) walk(o + 1, e, media ? `${media} and ${head}` : head);
      else if (head.startsWith('@')) rules.push({ file, media, at: head });
      else rules.push({ file, media, selectors: split(head, ','), declarations: declarations(text.slice(o + 1, e)) });
      p = e + 1;
    }
  };
  walk(0, text.length, '');
  return rules;
}
export const compact = (s) => s.replace(/\s+/g, ' ').trim();
