import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { saveProduct, fetchProducts, deleteProduct } from '../src/api.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const respond = (status, body) => async () => ({ ok: status < 300, status, json: async () => body });

test('código incorrecto es bad-pin', async () => {
  globalThis.fetch = respond(401, { code: '28P01', message: 'codigo_incorrecto' });
  await assert.rejects(saveProduct('x', { id: 1, price: 5 }), { message: 'bad-pin' });
  await assert.rejects(deleteProduct('x', 1), { message: 'bad-pin' });
});

test('sin red es offline', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(saveProduct('x', { id: 1, price: 5 }), { message: 'offline' });
  await assert.rejects(fetchProducts(), { message: 'offline' });
});

test('otro error del servidor es server', async () => {
  globalThis.fetch = respond(500, { message: 'boom' });
  await assert.rejects(fetchProducts(), { message: 'server' });
});

test('guardar devuelve la fila y envía pin y producto', async () => {
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return { ok: true, status: 200, json: async () => ({ id: 1, price: 5 }) }; };
  assert.deepEqual(await saveProduct('123456', { id: 1, price: 5 }), { id: 1, price: 5 });
  assert.match(sent.url, /\/rest\/v1\/rpc\/save_product$/);
  assert.deepEqual(sent.body, { pin: '123456', p: { id: 1, price: 5 } });
});
