// Ploče „Umetni” i „Tablica” u traci za tekst (P-088) i tipke u tablici. Rad s tablicom je u tablica.js, lijepljenje u lijepljenje.js.
import { panel } from './oblik.js';
import { ACTIONS, MAX_COLS, MAX_ROWS, beforeInput, clearAcross, edit, hasHeader, inTable, insertTable, roomAbove, tab } from './tablica.js';
import { currentItem, editFormula, setupTasks, toggleItem } from './zadaci.js';
import { fromClipboard, paste } from './lijepljenje.js';

let record, wasIn = false, leave = false;

export function setupInsert(editor, host) {
  record = host.record;
  const setInsert = panel('insertMenu', 'insert14', () => {
    const li = currentItem(editor);
    list.setAttribute('aria-pressed', String(!!li)); tick.hidden = !li; tick.setAttribute('aria-pressed', String(!!li?.hasAttribute('data-done')));
  }), setTable = panel('tableMenu', 'table14', () => syncTable(editor));
  const run = (fn) => { host.focus(); Platno.changed = true; const say = fn(); if (say) toast(say); record('format'); syncTable(editor); };
  const item = (box, glyph, label, fn) => { const b = btn('', fn, 'item14', $(box)); if (glyph) b.append(iconEl(glyph)); b.append(label); return b; };
  item('insert14', 'grid', 'Tablica', () => { setInsert(false); run(() => insertTable(editor)); });
  item('insert14', 'math', 'Formula', () => { setInsert(false); editFormula(editor, host); });
  const list = item('insert14', 'check', 'Popis za označavanje', () => { setInsert(false); host.format('checklist'); });
  const tick = item('insert14', 'check', 'Označi stavku', () => { setInsert(false); host.focus(); const li = currentItem(editor); if (li) toggleItem(li, host); });
  setupTasks(editor, host);
  for (const [action, label] of ACTIONS) {
    const b = item('table14', '', label, (e) => {
      run(() => edit(editor, action));
      if (!inTable(editor)) setTable(false); else if (!e.detail) b.focus();
    });
    b.dataset.action = action;
  }
  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { leave = true; return; }
    const free = leave; if (e.key !== 'Shift') leave = false;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.key === 'Tab' && !free) { const done = tab(editor, e.shiftKey); if (done) e.preventDefault(); if (done === 'changed') record('format'); }
    if (e.key === 'ArrowUp' && !e.shiftKey && roomAbove(editor)) { e.preventDefault(); record('format'); }
  });
  editor.addEventListener('compositionstart', () => clearAcross(editor), true);
}
export function syncTable(editor) {
  const now = inTable(editor);
  if (now !== wasIn) {
    wasIn = now; $('tableMenu').hidden = !now;
    if (!now) { $('table14').hidden = true; $('tableMenu').setAttribute('aria-expanded', 'false'); }
  }
  if (now && !$('table14').hidden) $('table14').querySelector('[data-action=header]').setAttribute('aria-pressed', String(hasHeader(editor)));
}
// Unos koji se rješava ovdje; istina znači da ga pozivatelj više ne obrađuje.
export function tableInput(editor, e) {
  const done = beforeInput(editor, e); if (!done) return false;
  e.preventDefault(); if (done === 'changed') record(e.inputType);
  return true;
}
// Istina znači da je sadržaj umetnut s oblikovanjem; inače pozivatelj lijepi običan tekst.
export function pasteRich(editor, data) {
  if (!data) return false;
  try {
    const html = fromClipboard(data.getData('text/html'), data.getData('text/plain'));
    if (html && paste(editor, html)) { Platno.changed = true; record('paste'); return true; }
  } catch (e) {
    toast((e.message === 'size' ? `Tablica je prevelika: najviše ${MAX_ROWS} redaka i ${MAX_COLS} stupaca.` : 'Oblikovanje nije pročitano.') + ' Zalijepljen je samo tekst.');
  }
  clearAcross(editor); return false;
}
