import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formToProduct } from '../src/form.js';

const base = { name: ' Killer ', price: '2.990', unit: '', section: 'estante-1', tags: 'insecticida' };

test('arma el producto para guardar', () => {
  assert.deepEqual(formToProduct(base, 7),
    { product: { id: 7, name: 'Killer', price: 2990, unit: null, section: 'estante-1', tags: 'insecticida' } });
  assert.equal(formToProduct({ ...base, unit: 'kg' }, 7).product.unit, 'kg');
});

test('producto nuevo va sin id', () => {
  assert.equal('id' in formToProduct(base, null).product, false);
});

test('precio inválido', () => {
  assert.deepEqual(formToProduct({ ...base, price: '18,50' }, 7), { error: 'Escribe solo el número, por ejemplo 1850.', field: 'price' });
});

test('nombre vacío', () => {
  assert.deepEqual(formToProduct({ ...base, name: '   ' }, 7), { error: 'Escribe el nombre del producto.', field: 'name' });
});

test('guardar solo el precio no pisa nombre, sección ni palabras cambiadas en otro teléfono', () => {
  assert.deepEqual(formToProduct({ ...base, name: 'viejo' }, 7, { onlyPrice: true }), { product: { id: 7, price: 2990 } });
  assert.equal(formToProduct({ ...base, price: 'x' }, 7, { onlyPrice: true }).field, 'price');
});
