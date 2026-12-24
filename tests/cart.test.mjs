import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qtyOf, setQty, addWeighed, removeLine, lineTotal, cartTotal, cartCount,
  parseQty, parseWeightInput, formatWeight, scaleFill, readCart, saveCart } from '../src/cart.js';

const yogur = { id: 1, name: 'Yogur', price: 450, unit: null };
const pack = { id: 2, name: 'Galletas', price: 1000, unit: '2x' };
const tomate = { id: 3, name: 'Tomate', price: 1800, unit: 'kg' };

test('setQty crea, cambia y quita', () => {
  let c = setQty([], yogur, 4);
  assert.equal(qtyOf(c, 1), 4);
  c = setQty(c, yogur, 2);
  assert.equal(c.length, 1);
  assert.equal(qtyOf(c, 1), 2);
  assert.deepEqual(setQty(c, yogur, 0), []);
  assert.equal(qtyOf([], 1), 0);
});

test('pack 2x se cobra por pack', () => {
  assert.equal(cartTotal(setQty([], pack, 3)), 3000);
});

test('la línea guarda nombre y precio del momento', () => {
  const c = setQty([], yogur, 2);
  assert.equal(cartTotal(c), 900);
  assert.equal(c[0].name, 'Yogur');
  // Cambiar la cantidad después de que cambió el precio no cambia el precio de la línea.
  assert.equal(cartTotal(setQty(c, { ...yogur, price: 999 }, 3)), 1350);
});

test('kilo: cada pesada es una línea; total y cantidad', () => {
  let c = addWeighed([], tomate, { grams: 1250, amount: 2250 }, 'k1');
  c = addWeighed(c, tomate, { grams: 500, amount: 900 }, 'k2');
  c = setQty(c, yogur, 2);
  assert.equal(cartTotal(c), 2250 + 900 + 900);
  assert.equal(cartCount(c), 4);
  assert.equal(lineTotal(c[0]), 2250);
  assert.equal(cartTotal(removeLine(c, 'k1')), 1800);
  assert.equal(qtyOf(c, 3), 0); // las pesadas no cuentan como unidades del control − / +
});

test('parseQty', () => {
  for (const [s, n] of [['4', 4], [' 12 ', 12], ['0', 0], ['999', 999]]) assert.equal(parseQty(s), n, s);
  for (const s of ['', 'abc', '-1', '1,5', '1000']) assert.equal(parseQty(s), null, s);
});

test('parseWeightInput: coma o punto son decimales, en kilos', () => {
  for (const [s, g] of [['1,250', 1250], ['1.250', 1250], ['1.25', 1250], ['0,5', 500], ['2', 2000], [' 0,075 ', 75]]) {
    assert.equal(parseWeightInput(s), g, s);
  }
  for (const s of ['', '0', 'abc', '1,2345', '51', '-1']) assert.equal(parseWeightInput(s), null, s);
});

test('formatWeight', () => {
  assert.equal(formatWeight(1250), '1,250 kg');
  assert.equal(formatWeight(500), '0,500 kg');
});

test('scaleFill: una casilla calcula la otra; con las dos manda el precio', () => {
  assert.deepEqual(scaleFill(1800, { weight: '1,250', amount: '' }), { grams: 1250, amount: 2250 });
  assert.deepEqual(scaleFill(1800, { weight: '', amount: '900' }), { grams: 500, amount: 900 });
  assert.deepEqual(scaleFill(1800, { weight: '1', amount: '1.750' }), { grams: 1000, amount: 1750 });
  assert.ok(scaleFill(1800, { weight: '', amount: '' }).error);
  assert.ok(scaleFill(1800, { weight: 'abc', amount: '' }).error);
  assert.ok(scaleFill(0, { weight: '', amount: '900' }).error);
  assert.ok(scaleFill(0, { weight: '1', amount: '' }).error);
  assert.ok(scaleFill(1800, { weight: '', amount: '0' }).error);
});

test('readCart / saveCart', () => {
  const m = new Map();
  const storage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.deepEqual(readCart(storage), []);
  const c = setQty([], yogur, 2);
  saveCart(storage, c);
  assert.deepEqual(readCart(storage), c);
  m.set('carrito', '{roto');
  assert.deepEqual(readCart(storage), []);
  m.set('carrito', '{"a":1}');
  assert.deepEqual(readCart(storage), []);
});
