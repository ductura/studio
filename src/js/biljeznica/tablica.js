// Tablice u tekstu bilješke (P-088): umetanje, redci i stupci, kretanje tipkom Tab i brisanje preko ćelija. Sve radi nad
// editorom kroz Selection i Range; zapis čisti Draft.clean, a u povijest ga upisuje pozivatelj.
export const MAX_ROWS = 200, MAX_COLS = 20;
export const make = (tag, ...kids) => { const n = document.createElement(tag); n.append(...kids); return n; };
export const emptyP = () => make('p', make('br'));
export const emptyCell = () => make('td', make('br'));
export const newRow = (n) => make('tr', ...Array.from({ length: n }, emptyCell));
export const isBox = (n) => !!n?.dataset?.box;
const elem = (n) => (n?.nodeType === 1 ? n : n?.parentElement);
const cellOf = (n) => elem(n)?.closest('td,th') || null;
const textOf = (n) => (n.textContent || '').replace(/\u200b/g, '');
export const blank = (n) => !textOf(n).trim() && !n.querySelector?.('[data-fig]');

export function range(editor) {
  const s = getSelection();
  return s?.rangeCount && editor.contains(s.anchorNode) && editor.contains(s.focusNode) ? s.getRangeAt(0).cloneRange() : null;
}
export function caret(node, end = false) {
  const r = document.createRange();
  r.selectNodeContents(node);
  if (end && node.lastChild?.nodeName === 'BR') r.setEndBefore(node.lastChild);
  r.collapse(!end);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  elem(node).scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
export function where(editor) {
  const r = range(editor), cell = r && cellOf(r.startContainer), table = cell?.closest('table');
  if (!table || !editor.contains(table)) return null;
  return { cell, table, row: cell.parentNode, r: [...table.rows].indexOf(cell.parentNode), c: [...cell.parentNode.cells].indexOf(cell) };
}
export const inTable = (editor) => !!where(editor);
export const hasHeader = (editor) => where(editor)?.table.rows[0].cells[0].nodeName === 'TH';

// Only the first row can be a header, and then all of it is.
export function setHeader(table, on) {
  [...table.rows].forEach((row, i) => {
    const tag = on && !i ? 'TH' : 'TD';
    for (const cell of [...row.cells]) if (cell.nodeName !== tag) cell.replaceWith(make(tag.toLowerCase(), ...cell.childNodes));
  });
}
// The writer can always get below a table that ends the note or a box.
export function below(node) { if (!node.nextElementSibling) node.after(emptyP()); }
// Top-level block (of the note or of a box) that holds the caret.
export function host(editor, r) {
  let n = r.endContainer;
  if (n === editor || isBox(n)) n = n.childNodes[Math.min(r.endOffset, n.childNodes.length - 1)] || null;
  while (n && n.parentNode !== editor && !isBox(n.parentNode)) n = n.parentNode;
  return n?.nodeType === 1 && !isBox(n) ? n : null;
}
export function insertTable(editor, rows = 3, cols = 3) {
  const r = range(editor), at = r && host(editor, r);
  const table = make('table', make('tbody', ...Array.from({ length: rows }, () => newRow(cols))));
  if (!at) editor.append(table);
  else if (at.nodeName === 'P' && blank(at)) at.replaceWith(table);
  else at.after(table);
  setHeader(table, true); below(table); caret(table.rows[0].cells[0]);
}
export const ACTIONS = [['rowAbove', 'Redak iznad'], ['rowBelow', 'Redak ispod'], ['colLeft', 'Stupac lijevo'], ['colRight', 'Stupac desno'],
  ['rowDelete', 'Obriši redak'], ['colDelete', 'Obriši stupac'], ['header', 'Redak zaglavlja'], ['tableDelete', 'Obriši tablicu']];
// Returns a message when the action is not possible.
export function edit(editor, action) {
  const at = where(editor); if (!at) return '';
  const { table, row, r, c } = at, header = hasHeader(editor), body = row.parentNode;
  let nr = r, nc = c;
  const remove = () => { below(table); const next = table.nextElementSibling; table.remove(); caret(next.querySelector('td,th,li') || next); return ''; };
  if (action === 'rowAbove' || action === 'rowBelow') {
    if (table.rows.length >= MAX_ROWS) return `Tablica može imati najviše ${MAX_ROWS} redaka.`;
    const fresh = newRow(row.cells.length);
    if (action === 'rowAbove') row.before(fresh); else { row.after(fresh); nr++; }
  } else if (action === 'colLeft' || action === 'colRight') {
    if (row.cells.length >= MAX_COLS) return `Tablica može imati najviše ${MAX_COLS} stupaca.`;
    for (const line of table.rows) { const ref = line.cells[c]; if (action === 'colLeft') ref.before(emptyCell()); else ref.after(emptyCell()); }
    if (action === 'colRight') nc++;
  } else if (action === 'rowDelete') {
    if (table.rows.length === 1) return remove();
    row.remove(); nr = Math.min(r, table.rows.length - 1);
  } else if (action === 'colDelete') {
    if (row.cells.length === 1) return remove();
    for (const line of [...table.rows]) line.cells[c]?.remove();
    nc = Math.min(c, body.rows[0].cells.length - 1);
  } else if (action === 'tableDelete') return remove();
  setHeader(table, action === 'header' ? !header : header);
  caret(table.rows[nr].cells[nc], action === 'header');
  return '';
}
// Tab goes to the next cell and adds a row at the end; Shift+Tab goes back. An empty result leaves the key its usual meaning.
export function tab(editor, back) {
  const at = where(editor); if (!at) return '';
  const cells = [...at.table.querySelectorAll('td,th')], i = cells.indexOf(at.cell) + (back ? -1 : 1);
  if (i < 0) return '';
  if (i < cells.length) { caret(cells[i], true); return 'moved'; }
  if (edit(editor, 'rowBelow')) return '';
  caret([...at.table.rows].at(-1).cells[0]); return 'changed';
}
function part(cell, r, before) {
  const x = document.createRange(); x.selectNodeContents(cell);
  if (before) x.setEnd(r.startContainer, r.startOffset); else x.setStart(r.endContainer, r.endOffset);
  return x.cloneContents();
}
const nothing = (frag) => !textOf(frag) && !frag.querySelector('br,[data-fig]');
// Arrow up at the very start of a table or box that opens the note makes room above it.
export function roomAbove(editor) {
  const r = range(editor), first = editor.firstElementChild;
  if (!r?.collapsed || !first?.contains(r.startContainer) || first.nodeName !== 'TABLE' && !isBox(first) || !nothing(part(first, r, true))) return false;
  first.before(emptyP()); caret(editor.firstElementChild); return true;
}
// A selection that starts or ends in a table and is not inside one cell: cells are emptied, never removed one by one.
export function clearAcross(editor) {
  const r = range(editor); if (!r || r.collapsed) return false;
  const a = cellOf(r.startContainer), b = cellOf(r.endContainer);
  if (a === b) return false;
  const ta = a?.closest('table'), tb = b?.closest('table');
  const wipe = (table, from, to) => {
    const cells = [...table.querySelectorAll('td,th')];
    for (const x of cells.slice(from ? cells.indexOf(from) : 0, to ? cells.indexOf(to) + 1 : cells.length)) x.replaceChildren(make('br'));
  };
  if (ta && ta === tb) { wipe(ta, a, b); caret(a); return true; }
  if (ta) { wipe(ta, a, null); r.setStartAfter(ta); }
  if (tb) { wipe(tb, null, b); r.setEndBefore(tb); }
  r.deleteContents();
  for (const p of [ta?.nextElementSibling, tb?.previousElementSibling]) if (p && !p.firstChild) p.append(make('br'));
  if (ta) { below(ta); caret(a); return true; }
  const p = tb.previousElementSibling;
  if (p && p.nodeName !== 'TABLE') caret(p, true); else caret(b);
  return true;
}
// Keys the browsers handle differently around cells. 'changed': done here, record it. 'stop': nothing to delete.
export function beforeInput(editor, e) {
  const type = e.inputType || '', r = e.cancelable ? range(editor) : null; if (!r) return '';
  if (!r.collapsed) {
    if (!/^(delete|insertText|insertParagraph|insertLineBreak)/.test(type) || !clearAcross(editor)) return '';
    if (type === 'insertText' && e.data) Rich.insertText(editor, e.data);
    return 'changed';
  }
  const cell = cellOf(r.startContainer), back = /^delete.*Backward$/.test(type), forward = /^delete.*Forward$/.test(type);
  if (cell) {
    if (type === 'insertParagraph' || type === 'insertLineBreak') { Rich.insertText(editor, '\n'); return 'changed'; }
    if (back && nothing(part(cell, r, true))) return 'stop';
    if (forward) { const rest = part(cell, r, false); if (!textOf(rest) && rest.querySelectorAll('br').length < 2) return 'stop'; }
    return '';
  }
  if (!back && !forward) return '';
  const p = host(editor, r), next = back ? p?.previousElementSibling : p?.nextElementSibling;
  if (next?.nodeName !== 'TABLE' || !blank(p) && !nothing(part(p, r, back))) return '';
  const cells = next.querySelectorAll('td,th'), drop = blank(p) && p.nodeName !== 'UL' && p.nodeName !== 'OL' && (forward || !!p.nextElementSibling);
  if (drop) p.remove();
  caret(cells[back ? cells.length - 1 : 0], back);
  return drop ? 'changed' : 'stop';
}
