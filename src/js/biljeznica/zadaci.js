// Formule i popisi za označavanje u tekstu bilješke (P-088). Zapis drži samo upisani izraz (`data-math`), a crtež formule
// radi formula14.js, koji se učita kad ga bilješka prvi put zatreba. Crtež je u shadow rootu, pa svaki čitatelj teksta
// (zapis, pretraga, brojač riječi, reprodukcija) i dalje vidi upisani izraz. Skriveni <slot> drži taj izraz među prikazanim
// tekstom, inače bi ga kopiranje i izrezivanje u pregledniku preskočili.
import { range } from './tablica.js';

let sheet = null;
function style() {
  if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(':host{position:relative}span{position:absolute;left:0;top:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}math{font-size:1.08em}.mat14cases{border-left:1.5px solid;border-radius:9px;padding-left:5px;margin-left:3px;text-align:left}'); }
  return sheet;
}
const widths = typeof ResizeObserver === 'function' ? new ResizeObserver((list) => { for (const { target } of list) fit(target); }) : null;
// Samo formula šira od stupca dobiva vlastito pomicanje; ostale ostaju na crti teksta.
function fit(root) { for (const n of root.querySelectorAll('[data-math]')) { n.classList.remove('wide14'); if (n.offsetWidth > root.clientWidth) n.classList.add('wide14'); } }
function draw(n, editing) {
  const source = Draft.mathText(n);
  let say = source;
  try { const m = Formula14.draw(source); say = Formula14.say(source); m.setAttribute('aria-hidden', 'true'); const s = n.attachShadow({ mode: 'open' }); s.adoptedStyleSheets = [style()]; const typed = document.createElement('span'); typed.append(document.createElement('slot')); typed.setAttribute('aria-hidden', 'true'); s.append(m, typed); } catch { n.classList.add('plain14'); }
  n.setAttribute('aria-label', (editing ? 'Uredi formulu: ' : 'Formula: ') + say);
}
export function showFormulas(root) {
  const editing = root.isContentEditable, list = [...root.querySelectorAll('[data-math]')].filter((n) => !n.shadowRoot && !n.classList.contains('plain14'));
  if (!list.length) return;
  for (const n of list) { n.setAttribute('role', editing ? 'button' : 'math'); if (editing) { n.contentEditable = 'false'; n.tabIndex = 0; } }
  const all = () => { for (const n of list) if (!n.shadowRoot) draw(n, editing); fit(root); widths?.observe(root); };
  if (Ucitavanje.spremno('formula')) all(); else Ucitavanje.treba('formula').then(all, () => toast('Formule se nisu mogle učitati. Vidi se njihov zapis.'));
}
// Odabrani tekst u jednom odlomku postaje zapis formule; inače se formula umeće na kraj odabira.
export async function editFormula(editor, host, node = null) {
  host.focus();
  const r = range(editor), text = !node && r && !r.collapsed && !/\n/.test(getSelection().toString().trim()) ? Draft.mathText(r.cloneContents()) : '';
  try { await Ucitavanje.treba('formula'); } catch { toast('Formule se nisu mogle učitati. Pokušaj ponovno.'); return; }
  const done = () => { Platno.changed = true; host.record('format'); };
  Formula14.edit(node ? Draft.mathText(node) : text, (source) => {
    if (node?.isConnected) { const at = document.createRange(); at.selectNode(node); editor.focus({ preventScroll: true }); getSelection().removeAllRanges(); getSelection().addRange(at); }
    else { host.focus(); if (!text) getSelection().collapseToEnd(); }
    // Nevidljivi znak daje točki umetanja mjesto iza formule na kraju retka; u zapis ne ulazi.
    Rich.insertHTML(editor, Draft.math(source) + '\u200b'); done();
  }, node && (() => { node.remove(); editor.focus({ preventScroll: true }); done(); }));
}

const itemAt = (n) => (n?.nodeType === 1 ? n : n?.parentElement)?.closest('ul[data-check]>li') || null;
export const currentItem = (editor) => { const r = range(editor); return r && itemAt(r.startContainer); };
export function toggleItem(li, host) { li.toggleAttribute('data-done'); Platno.changed = true; host.record('check'); }
export function setupTasks(editor, host) {
  // Rad otvoren u drugoj kartici samo se čita (kartice13).
  const locked = () => document.body.classList.contains('citanje13');
  const boxOf = (e) => { const li = itemAt(e.target); return li && editor.contains(li) && e.clientX < li.getBoundingClientRect().left + parseFloat(getComputedStyle(li).paddingLeft) ? li : null; };
  // Pritisak na kućicu ne premješta točku umetanja i ne otvara tipkovnicu.
  editor.addEventListener('mousedown', (e) => { if (boxOf(e)) e.preventDefault(); });
  editor.addEventListener('click', (e) => {
    if (locked()) return;
    const math = e.target.closest?.('[data-math]'), li = !math && boxOf(e);
    if (math) editFormula(editor, host, math); else if (li) toggleItem(li, host);
  });
  editor.addEventListener('keydown', (e) => {
    if (locked()) return;
    const math = e.target.closest?.('[data-math]');
    if (math && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); editFormula(editor, host, math); return; }
    const li = e.key === 'Enter' && (e.ctrlKey || e.metaKey) && currentItem(editor);
    if (li) { e.preventDefault(); toggleItem(li, host); toast(li.hasAttribute('data-done') ? 'Stavka je označena.' : 'Stavka nije označena.'); }
  });
}
