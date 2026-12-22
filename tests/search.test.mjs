import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePriceText } from '../scripts/parse-prices.mjs';
import { normalize, buildIndex, search } from '../src/search.js';

const products = parsePriceText(readFileSync('data/precios.txt', 'utf8')).products.map((p, id) => ({ ...p, id }));
const NAMES = { 'cooler-bebidas': 'Cooler bebidas', helados: 'Cooler helados', 'pan-ideal': 'Stand Pan Ideal' };
const index = buildIndex(products, id => NAMES[id] ?? id);
const names = q => search(index, q).items.map(p => p.name);

test('normalize', () => {
  assert.equal(normalize('  Jabón   LÍQUIDO '), 'jabon liquido');
  assert.equal(normalize('Champiñon'), 'champinon');
});

test('sin tildes ni mayúsculas', () => {
  assert.deepEqual(names('JABON'), ['Jabón líquido ballerina', 'Jabón popeye']);
  assert.equal(names('champinon').length, 2);
});

test('varias palabras con espacios de más', () => {
  assert.deepEqual(names('  coca   2l '), ['Bebida retornable coca cola 2L']);
});

test('plural', () => {
  assert.ok(names('galletas').includes('Galleta soda grande'));
});

test('palabras de búsqueda (tags)', () => {
  assert.ok(names('papel higienico').includes('Confort'));
});

test('los que empiezan con la palabra van primero', () => {
  assert.ok(names('pan').slice(0, 3).every(n => n.startsWith('Pan')), names('pan').slice(0, 3).join());
});

test('nombre de sección', () => {
  assert.ok(names('helados').length >= 10);
});

test('vacío o sin coincidencias', () => {
  assert.deepEqual(names(''), []);
  assert.deepEqual(names('   '), []);
  assert.deepEqual(names('zzzz'), []);
});

test('rápido: 100 búsquedas en menos de 200 ms', () => {
  const t = performance.now();
  for (let i = 0; i < 100; i++) search(index, i % 2 ? 'coca' : 'galleta grande');
  assert.ok(performance.now() - t < 200);
});

test('con errores de tipeo devuelve lo más parecido', () => {
  assert.ok(names('jabom').includes('Jabón popeye'));
  assert.equal(names('detergnte')[0], 'Detergente Bio 2.5kg'); // parecido en el nombre antes que en las palabras de búsqueda
  assert.ok(names('mallonesa').some(n => n.startsWith('Mayonesa')));
  assert.equal(names('galeta soda')[0], 'Galleta soda grande');
  assert.equal(search(index, 'jabom').fuzzy, true);
});

test('palabras pegadas', () => {
  assert.ok(names('cocacola').includes('Bebida retornable coca cola 2L'));
  assert.equal(search(index, 'cocacola').fuzzy, false);
});

test('si hay coincidencias exactas no mezcla parecidos', () => {
  assert.equal(search(index, 'pan').fuzzy, false);
  assert.ok(!names('arroz').includes('Atún San José'));
});

test('lo que no se parece a nada sigue sin resultados', () => {
  assert.deepEqual(names('zzzz'), []);
  assert.deepEqual(names('xqw'), []);
});

test('búsqueda aproximada también es rápida', () => {
  const t = performance.now();
  for (let i = 0; i < 50; i++) search(index, i % 2 ? 'mallonesa helmanz' : 'detergnte');
  assert.ok(performance.now() - t < 250);
});

test('plurales terminados en -es', () => {
  for (const [q, n] of [['jabones', 'Jabón popeye'], ['panes', 'Pan de completo'], ['limones', 'Jugo de limon'], ['champiñones', 'Champiñon en tarro']]) {
    const r = search(index, q);
    assert.equal(r.fuzzy, false, q);
    assert.ok(r.items.some(p => p.name === n), q);
  }
});
