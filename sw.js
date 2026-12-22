// Abre la app sin señal: sirve los archivos propios desde caché y los actualiza por detrás.
// Subir el número en cada publicación para tirar la caché vieja.
const CACHE = 'almacen-v1';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'src/app.js', 'src/edit.js', 'src/api.js', 'src/config.js', 'src/store.js', 'src/search.js',
  'src/format.js', 'src/form.js', 'src/sections.js', 'src/map.js', 'src/photo.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Supabase (precios, fotos, guardados) siempre va a la red; la app tiene su propia caché de precios.
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request)
      .then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; })
      .catch(() => cached);
    if (cached) e.waitUntil(fresh);
    return cached ?? fresh;
  }));
});
