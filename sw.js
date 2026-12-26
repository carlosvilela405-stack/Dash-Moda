// Rede primeiro, cópia local quando não há internet. Só arquivos do próprio site.
const CACHE = 'dash-moda-5';
const FILES = ['app.html', 'css/fonts.css', 'css/look.css', 'css/style.css', 'fonts/anybody.woff2', 'fonts/instrument-sans.woff2', 'js/engine.js', 'js/art.js', 'js/store.js', 'js/weather.js', 'js/demo.js', 'js/cut.js', 'js/app.js', 'img/icon.svg', 'manifest.webmanifest',
  ...'camiseta camisa blusa trico regata calca jeans saia short legging vestido macacao blazer jaqueta casaco capa tenis sapato bota sandalia bolsa cachecol'.split(' ').map((n) => `img/base/${n}.webp`),
  ...'camiseta-branca camiseta-menta top-preto camisa-azul camisa-branca camisa-rosa blusa-babado blusa-florida regata-cetim trico-laranja gola-marinho gola-branca calca-preta pantalona-agua calca-marinho pantalona-lilas calca-cinza jeans-flare jeans-reto short-jeans legging-preta saia-caramelo saia-azul saia-dourada saia-onca vestido-folhas vestido-cereja vestido-preto vestido-rosa blazer-bege blazer-creme casaquinho-tweed jaqueta-jeans jaqueta-couro casaco-cinza casaco-tweed capa-chuva tenis-branco tenis-rosa mocassim-preto scarpin-creme scarpin-marinho sandalia-rose sandalia-fita sandalia-pink bota-preta bota-vinho bolsa-laranja bolsa-bege bolsa-camurca bolsa-rosa bolsa-vermelha bolsa-preta'.split(' ').map((n) => `img/roupas/${n}.webp`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('dash-moda-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok && r.status === 200) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
