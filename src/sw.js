'use strict';
// Service worker Ductura Studija: predmemorira ljusku aplikacije da Studio radi i bez mreže.
// Ne šalje ništa na mrežu osim zahtjeva za vlastite datoteke i ne dira ništa izvan svog scopea.
// VERSION mijenja build (scripts/build.mjs) prema sadržaju ljuske; u src/ ostaje 'dev'.
// Popis SHELL drži usklađenim test/pwa.test.mjs: svaka datoteka iz index.html mora biti ovdje.
const VERSION = 'dev';
const PREFIX = 'ductura-studio-';
const CACHE = PREFIX + VERSION;
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'css/fonts.css',
  'fonts/dm-sans-400.woff2',
  'fonts/dm-sans-700.woff2',
  'fonts/literata-400.woff2',
  'fonts/literata-600-700.woff2',
  'css/studio.css',
  'css/notebook.css',
  'css/shelf.css',
  'css/sheets.css',
  'css/workshop.css',
  'css/campus.css',
  'css/seven.css',
  'css/eight.css',
  'css/nine.css',
  'css/ten.css',
  'css/engineering10.css',
  'css/visualarts10.css',
  'css/signals10.css',
  'css/fields10.css',
  'css/canvas10.css',
  'css/bridge10.css',
  'css/peer10.css',
  'css/curate10.css',
  'css/home11.css',
  'css/replay11.css',
  'css/tree11.css',
  'css/sync11.css',
  'css/share11.css',
  'css/recovery11.css',
  'css/izvoz12.css',
  'css/privacy12.css',
  'js/pogreske13.js',
  'css/pristup13.css',
  'css/ux13.css',
  'js/format13.js',
  'css/podaci13.css',
  'js/studiji.js',
  'js/labs.js',
  'js/board.js',
  'js/mesh.js',
  'js/media.js',
  'js/design.js',
  'js/ink.js',
  'js/example.js',
  'js/draft.js',
  'js/word.js',
  'js/versions.js',
  'js/papers.js',
  'js/studio.js',
  'js/shelf.js',
  'js/rich13.js',
  'js/sheets-ui.js',
  'js/studies.js',
  'js/desk.js',
  'js/imports.js',
  'js/profiles.js',
  'js/moments.js',
  'js/hub.js',
  'js/connect.js',
  'js/viewer.js',
  'js/defense.js',
  'js/devices.js',
  'js/mentor.js',
  'js/compact11.js',
  'js/pro10.js',
  'js/engineering10.js',
  'js/visualarts10.js',
  'js/signals10.js',
  'js/fields10.js',
  'js/bridge10.js',
  'js/revise.js',
  'js/projects10.js',
  'js/peer10.js',
  'js/curate10.js',
  'js/home11.js',
  'js/replay11.js',
  'js/tree11.js',
  'js/sync11.js',
  'js/share11.js',
  'js/recovery11.js',
  'js/notebook.js',
  'js/paket12.js',
  'js/izvoz12.js',
  'js/sigurnost12.js',
  'js/pristup13.js',
  'js/ux13.js',
  'js/snimke13.js',
  'js/pohrana13.js',
  'js/migracije13.js',
  'js/radnik13.js',
  'js/kartice13.js',
  'js/bilj13.js',
  'js/pwa12.js',
];

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  const scope = new URL(self.registration ? self.registration.scope : './', self.location.href).href;

  self.addEventListener('install', (event) => {
    // cache: 'reload' zaobilazi HTTP predmemoriju preglednika da ljuska bude svježa.
    event.waitUntil(
      caches.open(CACHE)
        .then((cache) => cache.addAll(SHELL.map((path) => new Request(new URL(path, scope), { cache: 'reload' }))))
        // Nova verzija čeka potvrdu korisnika (poruka SKIP_WAITING), ne zamjenjuje se usred rada (P-071).
        .then(() => (self.registration && self.registration.active ? undefined : self.skipWaiting())),
    );
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys()
        .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
        .then(() => self.clients.claim()),
    );
  });

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET' || !req.url.startsWith(scope)) return;
    const url = new URL(req.url);
    const path = url.pathname.slice(new URL(scope).pathname.length);
    const navigate = req.mode === 'navigate';
    if (!navigate && !SHELL.includes(path)) return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      // Otvaranje Studija (i s ?primjer=...) uvijek dobiva index.html iz predmemorije.
      const hit = navigate && (path === '' || path === 'index.html')
        ? await cache.match(new URL('index.html', scope).href)
        : await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (e) {
        if (navigate) {
          const shell = await cache.match(new URL('index.html', scope).href);
          if (shell) return shell;
        }
        throw e;
      }
    })());
  });
}

// P-071: osvježavanje tek na potvrdu i prijava verzije stranici.
if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  self.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.type === 'SKIP_WAITING') self.skipWaiting();
    else if (data.type === 'VERSION' && event.ports && event.ports[0]) event.ports[0].postMessage({ version: VERSION });
  });
}

// P-072: primanje dijeljenja iz sustavnog izbornika (share_target). Datoteke ostaju u predmemoriji
// preglednika samo dok ih Studio ne preuzme; ništa ne ide na mrežu.
if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'POST') return;
    const scope = new URL(self.registration ? self.registration.scope : './', self.location.href).href;
    if (req.url !== new URL('dijeli', scope).href) return;
    event.respondWith((async () => {
      const cache = await caches.open('ductura-share');
      for (const key of await cache.keys()) await cache.delete(key);
      try {
        const form = await req.formData();
        let i = 0;
        for (const f of form.getAll('datoteke')) {
          if (typeof f === 'string' || i >= 5 || f.size > 20000000) continue;
          await cache.put(new URL('dijeljeno/' + i++, scope).href, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'datoteka') } }));
        }
        const text = ['title', 'text', 'url'].map((k) => form.get(k)).filter((v) => typeof v === 'string' && v).join('\n');
        if (text) await cache.put(new URL('dijeljeno/tekst', scope).href, new Response(text.slice(0, 20000)));
      } catch (e) { /* prazno dijeljenje: Studio se otvara normalno */ }
      return Response.redirect(new URL('./?podijeljeno=1', scope).href, 303);
    })());
  });
}

if (typeof module !== 'undefined') module.exports = { SHELL, VERSION };
