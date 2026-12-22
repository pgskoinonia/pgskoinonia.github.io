/* Service worker do Episkopos: faz o app abrir sem internet.
   Rede primeiro (sempre revalida, então atualização continua imediata); se não houver
   rede, serve a última cópia guardada. Fontes do Google ficam em cache também. */
const CACHE = 'episkopos-v1';
const chave = (url) => new Request(url.origin + url.pathname);

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./'])).catch(() => {}));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((res) => {
          if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(chave(url), copia)); }
          return res;
        })
        .catch(() => caches.match(chave(url)).then((r) => r || (req.mode === 'navigate' ? caches.match(chave(new URL('./', location.href))) : Response.error())))
    );
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(CACHE).then((c) => c.match(req).then((hit) => {
        const rede = fetch(req).then((res) => { c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || rede;
      }))
    );
  }
});
