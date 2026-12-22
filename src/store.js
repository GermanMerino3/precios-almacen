const KEY = 'precios-v1';

export function cacheProducts(storage, products) {
  try {
    storage.setItem(KEY, JSON.stringify({ at: Date.now(), products }));
  } catch { /* caché llena o bloqueada: la app sigue con lo que tiene en memoria */ }
}

function readCache(storage) {
  try {
    return JSON.parse(storage.getItem(KEY))?.products ?? null;
  } catch {
    return null;
  }
}

// Red primero; si falla, lo último guardado en el teléfono (stale: true).
export async function loadCatalog({ fetchProducts, storage }) {
  try {
    const products = await fetchProducts();
    cacheProducts(storage, products);
    return { products, stale: false };
  } catch (err) {
    const cached = readCache(storage);
    if (cached) return { products: cached, stale: true };
    throw err;
  }
}

export const readCachedProducts = readCache;
