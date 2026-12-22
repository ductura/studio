// Lijepljenje u bilješku (P-088): tablica iz Excela, Worda ili s weba i tekst s bojama iz Studija. Sadržaj je nepouzdan:
// DOMParser daje dokument bez skripti, stilova i učitavanja, iz njega se iznova grade samo poznate oznake, a rezultat prije
// editora još prolazi Draft.clean i Draft.safe.
import { MAX_COLS, MAX_ROWS, below, blank, caret, clearAcross, emptyCell, emptyP, hasHeader, host, isBox, make, newRow, range, setHeader, where } from './tablica.js';

const DROP = 'script,style,title,meta,link,template,noscript,svg,math,object,iframe,img,video,audio,canvas,select,textarea,input,button';
const BLOCKS = 'p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,table,section,article,pre,dl,dt,dd,header,footer,main,center';
const INLINE = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u' };

function inline(from, to) {
  for (const n of from.childNodes) {
    if (n.nodeType === 3) { to.append(n.data.replace(/[\s\u00a0]+/g, ' ')); continue; }
    if (n.nodeType !== 1) continue;
    if (n.dataset?.math !== undefined && n.localName === 'span') { const m = make('span', n.textContent); m.dataset.math = ''; to.append(m); continue; }
    if (n.localName === 'br') { to.append(make('br')); continue; }
    const tag = INLINE[n.localName], weight = n.style?.fontWeight || '';
    let dest = to;
    const wrap = (el) => { dest.append(el); dest = el; };
    if (tag && !(tag === 'b' && /^(normal|400)$/.test(weight))) wrap(make(tag));
    else if (weight === 'bold' || +weight >= 600) wrap(make('b'));
    if (n.dataset?.ink) { wrap(make('span')); dest.dataset.ink = n.dataset.ink; }
    if (n.dataset?.mark) { wrap(make('mark')); dest.dataset.mark = n.dataset.mark; }
    if (n.matches(BLOCKS) && !blank(to) && to.lastChild.nodeName !== 'BR') to.append(make('br'));
    inline(n, dest);
  }
}
function tidy(node) {
  if (node.firstChild?.nodeType === 3) node.firstChild.data = node.firstChild.data.trimStart();
  if (node.lastChild?.nodeType === 3) node.lastChild.data = node.lastChild.data.trimEnd();
  if (blank(node)) node.replaceChildren(make('br'));
  return node;
}
// Merged cells: the value stays in the first one and the others are empty, so every row has the same number of columns.
function tableFrom(table) {
  const rows = [...table.querySelectorAll('tr')].filter((tr) => tr.closest('table') === table), grid = rows.map(() => []);
  if (rows.length > MAX_ROWS) throw Error('size');
  rows.forEach((tr, y) => {
    let x = 0;
    for (const cell of tr.children) {
      if (!/^T[DH]$/.test(cell.nodeName)) continue;
      while (grid[y][x]) x++;
      const w = Math.min(MAX_COLS + 1, Math.max(1, +cell.getAttribute('colspan') || 1)), h = Math.min(rows.length - y, Math.max(1, +cell.getAttribute('rowspan') || 1));
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) grid[y + j][x + i] = i || j ? emptyCell() : cell;
      x += w;
    }
  });
  const cols = grid.reduce((m, g) => Math.max(m, g.length), 0);
  if (!cols) return null;
  if (cols > MAX_COLS) throw Error('size');
  const first = Array.from(grid[0]), out = make('table', make('tbody', ...grid.map((g) => make('tr', ...Array.from({ length: cols }, (_, i) => {
    const td = make('td'); if (g[i]) inline(g[i], td); return tidy(td);
  })))));
  setHeader(out, first.some((c) => c?.nodeName === 'TH') && first.every((c) => c?.nodeName === 'TH' || c && blank(c)));
  return out;
}
function build(from, to) {
  let run = null;
  const end = () => { if (run && blank(tidy(run))) run.remove(); run = null; };
  for (const n of from.childNodes) {
    if (n.nodeType !== 1 && n.nodeType !== 3) continue;
    if (n.nodeType === 3 || !n.matches(BLOCKS) && !n.querySelector(BLOCKS)) {
      if (!run) to.append(run = make('p'));
      inline(make('i', n.cloneNode(true)), run); continue;
    }
    end();
    const tag = n.localName, list = tag === 'ul' || tag === 'ol';
    if (tag === 'table') { const t = tableFrom(n); if (t) to.append(t); continue; }
    if (n.dataset.box) { const b = make('div'); b.dataset.box = n.dataset.box; build(n, b); if (b.firstChild) to.append(b); continue; }
    if (!list && n.querySelector(BLOCKS)) { build(n, to); continue; }
    const check = tag === 'ul' && n.dataset.check !== undefined;
    const box = make(list || tag === 'blockquote' ? tag : /^h[1-6]$/.test(tag) ? 'h' + Math.min(3, +tag[1]) : 'p');
    if (list) for (const li of n.querySelectorAll('li')) { const one = make('li'); inline(li, one);
      if (check) { box.dataset.check = ''; one.toggleAttribute('data-done', li.dataset.done !== undefined); if (one.firstChild?.nodeType === 3) one.firstChild.data = one.firstChild.data.replace(/^\s*[☐☑]\s*/, ''); }
      if (!blank(tidy(one))) box.append(one); }
    else { inline(n, box); tidy(box); }
    if (!blank(box)) to.append(box);
  }
  end();
}
// Tab-separated text: every line has the same number of columns and none starts with a tab (that would be indented code).
export function parseTabs(text) {
  const rows = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n').map((l) => l.split('\t')), n = rows[0].length;
  return n > 1 && rows.length > 1 && rows.every((r) => r.length === n && r[0].trim()) ? rows : null;
}
// Safe markup, or null when plain text is enough. Throws 'size' for a table over the limit.
export function fromClipboard(html, plain) {
  const out = make('section');
  if (html && html.length < 4000000 && /<table|data-(?:ink|mark|box|math|check)=/i.test(html)) {
    const dom = new DOMParser().parseFromString(html, 'text/html');
    for (const n of dom.querySelectorAll(DROP)) n.remove();
    build(dom.body, out);
  } else {
    const rows = plain && parseTabs(plain); if (!rows) return null;
    if (rows.length > MAX_ROWS || rows[0].length > MAX_COLS) throw Error('size');
    out.append(make('table', make('tbody', ...rows.map((r) => make('tr', ...r.map((t) => tidy(make('td', t.trim()))))))));
  }
  return out.firstChild ? Draft.safe(Draft.clean(out)) : null;
}
function fill(editor, at, table) {
  const src = [...table.rows], header = hasHeader(editor), cols = Math.max(at.row.cells.length, at.c + src[0].cells.length);
  if (at.r + src.length > MAX_ROWS || cols > MAX_COLS) throw Error('size');
  while (at.table.rows.length < at.r + src.length) at.row.parentNode.append(newRow(cols));
  for (const row of at.table.rows) while (row.cells.length < cols) row.append(emptyCell());
  src.forEach((row, y) => [...row.cells].forEach((cell, x) => at.table.rows[at.r + y].cells[at.c + x].replaceChildren(...cell.childNodes)));
  setHeader(at.table, header);
  caret(at.table.rows[at.r + src.length - 1].cells[at.c + src[0].cells.length - 1], true);
}
// True when the content was placed here; false leaves the plain text to the caller.
export function paste(editor, html) {
  clearAcross(editor);
  const r = range(editor); if (!r) return false;
  const t = document.createElement('template'); t.innerHTML = Draft.safe(html);
  const list = [...t.content.children], at = where(editor);
  if (at) { if (list.length !== 1 || list[0].nodeName !== 'TABLE') return false; fill(editor, at, list[0]); return true; }
  const first = r.collapsed ? null : host(editor, { endContainer: r.startContainer, endOffset: r.startOffset });
  r.deleteContents();
  let p = host(editor, r);
  if (!p) editor.append(p = emptyP());
  // Odabir preko više blokova ostavlja ispražnjeni prvi; inače bi ostao prazan naslov iznad zalijepljenog.
  if (first && first !== p && first.parentNode && first.nodeName !== 'TABLE' && blank(first)) first.remove();
  if (list.length === 1 && list[0].nodeName === 'P') {
    if (blank(p) && p.nodeName !== 'UL' && p.nodeName !== 'OL') { p.replaceChildren(); r.setStart(p, 0); r.collapse(true); }
    const last = list[0].lastChild; r.insertNode(list[0]); list[0].replaceWith(...list[0].childNodes);
    r.setStartAfter(last); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true;
  }
  const splits = /^(P|H[123]|BLOCKQUOTE)$/.test(p.nodeName);
  let tail = null;
  if (splits && !blank(p)) {
    const x = document.createRange(); x.setStart(r.startContainer, r.startOffset); x.setEnd(p, p.childNodes.length);
    tail = make('p', x.extractContents()); if (blank(tail)) tail = null;
  }
  p.after(...list, ...(tail ? [tail] : []));
  if (splits && blank(p)) p.remove();
  const last = list.at(-1), block = last.nodeName === 'TABLE' || isBox(last); if (block) below(last);
  const end = block ? last.nextElementSibling : last;
  caret(/^[UO]L$/.test(end.nodeName) ? end.lastElementChild : end, !block); return true;
}
