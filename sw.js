// Abre la app sin señal. Con señal trae siempre los archivos nuevos (así una actualización
// nunca mezcla archivos viejos y nuevos); si la red falla o tarda más de 3 s, usa la copia guardada.
const CACHE = 'almacen-v6';
const TIMEOUT = 3000;
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'src/app.js', 'src/edit.js', 'src/api.js', 'src/config.js', 'src/store.js', 'src/search.js',
  'src/format.js', 'src/form.js', 'src/sections.js', 'src/map.js', 'src/photo.js', 'src/install.js',
  'src/cart.js', 'src/cart-ui.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function fromNetwork(request) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const res = await fetch(request, { signal: ctrl.signal, cache: 'no-cache' });
    if (res.ok) await (await caches.open(CACHE)).put(request, res.clone());
    return res;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Supabase (precios, fotos, guardados) va directo a la red; la app tiene su propia caché de precios.
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fromNetwork(e.request).catch(async () =>
    (await caches.match(e.request, { ignoreSearch: true })) ?? Response.error()));
});
