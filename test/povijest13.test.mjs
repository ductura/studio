// P-040 (popravak): Povijest13 nikad ne smije izaći iz zapisa koje je sama dodala.
// Lažna povijest vjerno oponaša preglednik: pushState je sinkron, a go() se primjenjuje asinkrono
// u odnosu na zapis koji je tada aktualan i okida popstate; izlaz ispod temelja je "izlazak iz aplikacije".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = {};
vm.runInNewContext(readFileSync(new URL('../src/js/povijest13.js', import.meta.url), 'utf8') + '\nthis.Povijest13 = Povijest13;', ctx);
const Povijest13 = ctx.Povijest13;

function preglednik() {
  let keys = 0; const entry = (o) => ({ key: 'k' + keys++, ...o });
  const entries = [entry({ state: null, outside: true }), entry({ state: null })]; // 0 je prethodni dokument, 1 je temelj aplikacije
  let index = 1; let left = false; const queue = []; const listeners = new Set(); let dropGo = 0;
  const win = { addEventListener: (t, f) => t === 'popstate' && listeners.add(f), removeEventListener: (t, f) => listeners.delete(f) };
  const history = {
    get state() { return entries[index].state; },
    get length() { return entries.length; },
    pushState(state) { entries.length = index + 1; entries.push(entry({ state })); index++; },
    replaceState(state) { entries[index].state = state; },
    go(n) { queue.push(n); },
  };
  // jedan korak asinkronog preglednika: izvrši najstariji go()
  const step = () => {
    if (!queue.length) return false;
    const n = queue.shift();
    if (dropGo > 0) { dropGo--; return true; }
    const target = typeof n === 'object' ? entries.findIndex((e) => e.key === n.key) : index + n;
    if (target < 0 || target >= entries.length) return true; // preglednik ignorira
    index = target;
    if (entries[index].outside) left = true;
    for (const f of [...listeners]) f({ state: entries[index].state });
    return true;
  };
  // Navigation API: traverseTo je apsolutan, za razliku od go()
  const navigation = {
    get currentEntry() { return { index, key: entries[index].key }; },
    entries: () => entries.map((e) => ({ key: e.key })), // getState() nema pristup history.state
    traverseTo(key) { queue.push({ key }); return { committed: Promise.resolve(), finished: Promise.resolve() }; },
  };
  const timers = []; const clock = { setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout: (id) => { timers[id - 1] = null; } };
  const settle = () => { for (let i = 0; i < 50; i++) { if (step()) continue; const t = timers.find(Boolean); if (!t) return; timers[timers.indexOf(t)] = null; t(); } };
  return { entries, history, win, navigation, clock, step, settle, left: () => left, index: () => index, queue, dropNext: (n = 1) => { dropGo = n; }, fire: (n) => { const t = index + n; index = Math.max(0, t); if (entries[index].outside) left = true; for (const f of [...listeners]) f({ state: entries[index].state }); } };
}
const nova = (b, extra = {}) => Povijest13.create({ history: b.history, win: b.win, navigation: null, setTimeout: b.clock.setTimeout, clearTimeout: b.clock.clearTimeout, ...extra });

test('pushState se radi odmah, a vraćanje tek na settle; položaj je u history.state', () => {
  const b = preglednik(); const p = nova(b);
  p.want(3);
  assert.equal(b.history.state.ux13, 3);
  assert.equal(b.index(), 4);
  p.want(0); assert.deepEqual({ ...p.state() }, { real: 3, want: 0, pending: 3, dead: false });
  b.settle();
  assert.equal(b.index(), 1); assert.equal(p.state().real, 0); assert.equal(b.left(), false);
});

test('ponovno otvaranje dok go() čeka ne radi pushState (inače bi go() pogodio krivi zapis)', () => {
  const b = preglednik(); const p = nova(b);
  p.want(2); p.want(0); p.want(1); // Escape pa odmah novi dijalog
  assert.equal(b.history.length, 4, 'nema novog zapisa dok traje vlastiti go()');
  b.settle();
  assert.equal(b.history.state.ux13, 1); assert.equal(b.index(), 2); assert.equal(b.left(), false);
  p.want(0); b.settle();
  assert.equal(b.index(), 1); assert.equal(b.left(), false);
});

test('slučajni nizovi otvaranja, zatvaranja, povratka i ponovnog otvaranja nikad ne izlaze iz aplikacije', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const b = preglednik(); const p = nova(b);
    let s = seed * 9301 % 233280; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    let want = 0;
    for (let i = 0; i < 80; i++) {
      const r = rnd();
      if (r < .3) want = want ? want : 1; else if (r < .5) want++; else if (r < .65) want = Math.max(0, want - 1); else if (r < .8) want = 0; else if (r < .9) b.step();
      else if (p.state().real > 0 && !p.state().pending) b.fire(-1); // korisnikova tipka Natrag unutar aplikacije
      if (r < .8) p.want(want);
      assert.equal(b.left(), false, `seed ${seed}, korak ${i}`);
      if (rnd() < .5) b.step();
    }
    p.want(0); b.settle();
    assert.equal(b.left(), false, `seed ${seed}`);
    assert.equal(b.index(), 1, `seed ${seed}: položaj nakon zatvaranja je temelj`);
    assert.equal(p.state().real, 0);
  }
});

test('tipka Natrag preglednika javlja se pretplatniku i usklađuje položaj', () => {
  const b = preglednik(); const p = nova(b); const seen = [];
  p.onUser((now, old) => { seen.push([now, old]); p.want(now); });
  p.want(3); b.fire(-1);
  assert.deepEqual(seen, [[2, 3]]); assert.equal(p.state().real, 2);
  p.want(2); assert.equal(b.index(), 3, 'want slijedi stvarno stanje, bez dodatnog pomaka');
  p.want(0); b.settle(); assert.equal(b.index(), 1);
});

test('Naprijed na stari zapis kad je dijalog zatvoren vraća na temelj', () => {
  const b = preglednik(); const p = nova(b);
  p.want(2); p.want(0); b.settle(); b.fire(+2);
  assert.equal(p.state().real, 2); b.settle();
  assert.equal(b.index(), 1); assert.equal(b.left(), false);
});

test('go() koji preglednik ne izvrši: nakon isteka čita se položaj i pokušava se ponovno, najviše tri puta', () => {
  const b = preglednik(); const p = nova(b);
  p.want(2); p.want(0); b.dropNext(1); b.settle();
  assert.equal(b.index(), 1); assert.equal(b.left(), false);
  const c = preglednik(); const q = nova(c);
  q.want(2); q.want(0); c.dropNext(99); c.settle();
  assert.equal(c.left(), false); assert.equal(q.state().pending, 0);
  assert.ok(c.index() >= 1);
});

test('spor go(): zakašnjeli popstate nije korisnikov Natrag, a pravi Natrag poslije toga jest', () => {
  const b = preglednik(); const p = nova(b); const user = []; p.onUser((now) => user.push(now));
  p.want(1); p.want(0); p.want(1); // dijalog zatvoren, pa odmah otvoren novi
  const slow = b.queue.splice(0); b.settle(); // istek prije nego što je go() izvršen
  b.queue.push(...slow); b.settle();
  assert.deepEqual(user, []); assert.equal(b.history.state.ux13, 1); assert.equal(p.state().real, 1); assert.equal(b.left(), false);
  b.fire(-1);
  assert.deepEqual(user, [0]);
});

test('relativni go() čeka dulje od apsolutnog povratka, da se spor pomak ne udvostruči', () => {
  for (const [navigation, ms] of [[false, 10000], [true, 1500]]) {
    const b = preglednik(); const waits = [];
    const p = nova(b, { navigation: navigation ? b.navigation : null, setTimeout: (f, t) => { waits.push(t); return b.clock.setTimeout(f); } });
    p.want(1); p.want(0);
    assert.deepEqual(waits, [ms]); b.settle(); assert.equal(b.left(), false);
  }
});

test('replaceState drugih skripti čuva oznaku zapisa; zapis iz prethodnog učitavanja postaje temelj', () => {
  const b = preglednik(); const p = nova(b);
  p.want(1); b.history.replaceState(null, '', '/');
  assert.equal(b.history.state.ux13, 1);
  b.history.replaceState({ a: 1 }, '');
  assert.deepEqual({ ...b.history.state }, { a: 1, ux13: 1 });
  p.destroy();
  const q = nova(b); // nova stranica na zapisu s oznakom (osvježavanje)
  assert.equal(b.history.state, null); assert.equal(q.state().real, 0);
  q.want(0); b.settle(); assert.equal(b.index(), 2);
});

test('ako pushState baci, aplikacija ne dira povijest', () => {
  const b = preglednik(); b.history.pushState = () => { throw new Error('x'); };
  const p = nova(b); p.want(2); p.want(0); b.settle();
  assert.equal(p.state().dead, true); assert.equal(b.left(), false); assert.equal(b.queue.length, 0);
});

// Istodobna korisnikova tipka Natrag (go(-1) je već u redu) dok aplikacija zatvara dijalog: bez Navigation APIja
// relativni go() bi završio ispod temelja, s njim je povratak apsolutan.
test('Navigation API: zatvaranje u utrci s korisnikovim Natrag ne izlazi iz aplikacije', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const b = preglednik(); const p = nova(b, { navigation: b.navigation });
    let s = seed * 9301 % 233280; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    p.onUser((now) => { p.want(Math.min(now, p.state().want)); });
    for (let i = 0; i < 60; i++) {
      const r = rnd();
      if (r < .3) p.want(1 + Math.floor(rnd() * 3)); else if (r < .5) p.want(0);
      else if (r < .7) { if (!b.queue.length && p.state().real > 0) b.queue.push(-1); } // korisnikov history.back() stigao prije našeg povratka
      else b.step();
      assert.equal(b.left(), false, `seed ${seed}, korak ${i}`);
    }
    p.want(0); b.settle();
    assert.equal(b.left(), false, `seed ${seed}`);
    assert.equal(b.index(), 1, `seed ${seed}`);
  }
});

test('WebKit: traverseTo se nikad ne zove, vraća se s go(-n); drugi motori ostaju na apsolutnom povratku', () => {
  for (const [vendor, zove] of [['Apple Computer, Inc.', false], ['Google Inc.', true], ['', true]]) {
    const b = preglednik(); let calls = 0;
    const traverse = b.navigation.traverseTo;
    b.navigation.traverseTo = (key) => { calls++; return traverse(key); };
    Object.assign(b.win, { navigation: b.navigation, navigator: { vendor } });
    const p = nova(b, { navigation: undefined });
    p.want(2); p.want(0); b.settle();
    assert.equal(calls > 0, zove, vendor); assert.equal(b.index(), 1); assert.equal(p.state().real, 0); assert.equal(b.left(), false);
  }
});

test('bez Navigation APIja istodobni korisnikov Natrag može odvesti ispod temelja (zato je apsolutni povratak primarni)', () => {
  const b = preglednik(); const p = nova(b);
  p.want(1); b.queue.push(-1); p.want(0); b.settle();
  assert.equal(b.left(), true);
});
