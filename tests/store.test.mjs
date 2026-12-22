import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog, cacheProducts } from '../src/store.js';

const memStorage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const P1 = { id: 1, name: 'Killer', price: 2850, unit: null, section: 'estante-1', tags: '', image_url: null, updated_at: '2026-12-22T00:00:00Z' };
const offline = async () => { throw new Error('offline'); };

test('con red guarda en caché', async () => {
  const storage = memStorage();
  assert.deepEqual(await loadCatalog({ fetchProducts: async () => [P1], storage }), { products: [P1], stale: false });
  assert.deepEqual(await loadCatalog({ fetchProducts: offline, storage }), { products: [P1], stale: true });
});

test('sin red y sin caché lanza el error', async () => {
  await assert.rejects(loadCatalog({ fetchProducts: offline, storage: memStorage() }), { message: 'offline' });
});

test('caché dañada cuenta como sin caché', async () => {
  const storage = memStorage();
  storage.setItem('precios-v1', '{roto');
  await assert.rejects(loadCatalog({ fetchProducts: offline, storage }), { message: 'offline' });
});

test('cacheProducts actualiza lo que se lee sin red', async () => {
  const storage = memStorage();
  cacheProducts(storage, [{ ...P1, price: 3000 }]);
  assert.equal((await loadCatalog({ fetchProducts: offline, storage })).products[0].price, 3000);
});
