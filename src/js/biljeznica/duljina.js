// Duljina vidljivog teksta u HTML-u do zadane točke (P-048, Platno K14): položaj pokazivača reprodukcije. Zamjenjuje
// `.replace(/<[^>]*>?/g,'')` znakovnim prolazom s istim rezultatom: oznaka počinje s `<` i traje do prvog `>` (uključivo) ili do
// kraja niza ako nije dovršena; entiteti `&amp;`, `&lt;`, `&gt;` i `&#8203;` broje se kao jedan znak.
export function visibleText(html) {
  let out = '', i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { out += html.slice(i); break; }
    out += html.slice(i, lt);
    const gt = html.indexOf('>', lt);
    i = gt < 0 ? html.length : gt + 1;
  }
  return out.replace(/&(?:amp|lt|gt|#8203);/g, 'x');
}
