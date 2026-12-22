import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePriceText, toSeedSql } from '../scripts/parse-prices.mjs';

test('líneas sueltas', () => {
  const { products, errors } = parsePriceText(
    'Precios\n\nEstante 1\nKiller 2850\nBolsas de basura 70 x 90 1350\n\f\n' +
    'Cooler congelados caja\nHamburguesas superbeef 2 x 1000\nCooler caja\nJamonada receta del abuelo 8900 kg\nYogurt 1+1 890');
  assert.deepEqual(errors, []);
  assert.deepEqual(products.map(p => [p.name, p.price, p.unit, p.section]), [
    ['Killer', 2850, null, 'estante-1'],
    ['Bolsas de basura 70 x 90', 1350, null, 'estante-1'],
    ['Hamburguesas superbeef', 1000, '2x', 'congelados'],
    ['Jamonada receta del abuelo', 8900, 'kg', 'cooler-caja'],
    ['Yogurt 1+1', 890, null, 'cooler-caja'],
  ]);
  assert.match(products[0].tags, /insecticida/);
});

test('línea sin precio que no es sección es error', () => {
  assert.deepEqual(parsePriceText('Estante 1\nCosa rara').errors, ['Cosa rara']);
});

test('lista real: 255 productos, 13 secciones, sin errores', () => {
  const { products, errors } = parsePriceText(readFileSync('data/precios.txt', 'utf8'));
  assert.deepEqual(errors, []);
  assert.equal(products.length, 255);
  const count = s => products.filter(p => p.section === s).length;
  assert.deepEqual(
    ['verduras', 'estante-1', 'cooler-bebidas', 'estante-2', 'estante-3', 'estante-4', 'pan-ideal', 'confites', 'congelados', 'helados', 'cooler-caja', 'mascotas', 'carbon'].map(count),
    [6, 42, 29, 51, 25, 13, 9, 16, 31, 10, 20, 2, 1]);
});

test('SQL escapa comillas', () => {
  assert.match(toSeedSql([{ name: "D'Onofrio", price: 1, unit: null, section: 'confites', tags: '' }]), /'D''Onofrio'/);
});
