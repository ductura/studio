// Boje, marker i okviri u tekstu bilješke (P-088): traka s bojama ispod trake za tekst, popis okvira u „Stil odlomka” i prečac.
// Imena boja i okvira dolaze iz Draft.INKS, Draft.MARKERS i Draft.BOXES; oblikovanje radi Rich, a zapis `format` iz biljeznica.js.
const LIST = { ink: ['Boja teksta', () => Draft.INKS], mark: ['Marker', () => Draft.MARKERS] };
let lastMark = 'yellow';

// Gumb u traci i ploča ispod nje. Dodir izvan ploče i Escape je zatvaraju; pritisak na ploču ne uzima točku umetanja iz teksta.
export function panel(menuId, panelId, opened = () => {}) {
  const menu = $(menuId), box = $(panelId);
  const set = (open) => { box.hidden = !open; menu.setAttribute('aria-expanded', String(open)); };
  box.onmousedown = (e) => e.preventDefault();
  menu.onclick = () => { set(box.hidden); if (!box.hidden) opened(); };
  document.addEventListener('pointerdown', (e) => { if (!box.hidden && !box.contains(e.target) && !menu.contains(e.target)) set(false); });
  $('writing').addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || box.hidden) return;
    e.preventDefault(); e.stopPropagation(); const inside = box.contains(document.activeElement); set(false); if (inside) menu.focus();
  });
  return set;
}
export function syncColors(editor) {
  const letter = $('colorMenu').firstElementChild;
  for (const key of ['ink', 'mark']) {
    const now = Rich.color(editor, key);
    if ((letter.dataset[key] || '') !== now) { if (now) letter.dataset[key] = now; else delete letter.dataset[key]; }
    if ($('colors14').hidden) continue;
    for (const b of $('colors14').querySelectorAll(`[data-set=${key}]`)) b.setAttribute('aria-pressed', String(b.value === now));
  }
}
export function setupColors(editor, format) {
  const box = $('colors14'), setOpen = panel('colorMenu', 'colors14', () => syncColors(editor));
  const apply = (key, name) => { if (key === 'mark' && name) lastMark = name; format(key, name); };
  for (const [key, [title, list]] of Object.entries(LIST)) {
    const row = el('div', '', box, 'row14'), id = 'colors14' + key;
    row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', id);
    el('small', title, row).id = id;
    for (const [name, [label]] of [['', [key === 'ink' ? 'Bez boje' : 'Bez markera']], ...Object.entries(list())]) {
      const b = btn('', () => { apply(key, name); setOpen(false); }, 'swatch14', row);
      b.dataset.set = key; b.value = name;
      b.title = label; b.setAttribute('aria-label', name ? `${title}: ${label.toLowerCase()}` : label);
      const a = el('span', 'A', b); a.setAttribute('aria-hidden', 'true'); if (name) a.dataset[key] = name;
    }
  }
  editor.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'h') { e.preventDefault(); apply('mark', Rich.color(editor, 'mark') ? '' : lastMark); }
  });
}
// Popis okvira u dijalogu „Stil odlomka”.
export function boxOptions(editor, format) {
  const now = Rich.box(editor), pick = (name) => () => { close(); format('box', name); };
  el('h3', 'Okvir').className = 'boxHead14';
  for (const [name, [label]] of Object.entries(Draft.BOXES)) {
    const b = opt('rect', label, '', now === name ? close : pick(name), undefined, now === name);
    b.dataset.box = name; if (now === name) b.setAttribute('aria-current', 'true');
  }
  if (now) opt('close', 'Ukloni okvir', 'Tekst ostaje u bilješci', pick(''));
}
