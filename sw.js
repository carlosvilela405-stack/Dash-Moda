// Rede primeiro, cópia local quando não há internet. Só arquivos do próprio site.
const CACHE = 'dash-moda-3';
const FILES = ['app.html', 'css/fonts.css', 'css/style.css', 'fonts/bodoni-moda.woff2', 'fonts/jost.woff2', 'img/estampa.svg', 'js/engine.js', 'js/art.js', 'js/store.js', 'js/weather.js', 'js/demo.js', 'js/app.js', 'img/icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('dash-moda-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok && r.status === 200) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
