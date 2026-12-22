import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, sectionName } from '../src/sections.js';
import { renderMap } from '../src/map.js';

test('verduras primero (cambia a diario), luego el orden del PDF', () => {
  assert.deepEqual(SECTIONS.map(s => s.id),
    ['verduras', 'estante-1', 'cooler-bebidas', 'estante-2', 'estante-3', 'estante-4', 'pan-ideal', 'confites', 'congelados', 'helados', 'cooler-caja', 'mascotas', 'carbon']);
  assert.equal(sectionName('pan-ideal'), 'Stand Pan Ideal');
});

test('plano interactivo marca la zona activa y enlaza cada sección', () => {
  const svg = renderMap('estante-2', { interactive: true });
  assert.equal((svg.match(/data-section=/g) || []).length, 13);
  assert.match(svg, /data-section="estante-2"[^>]*etiqueta/);
  assert.doesNotMatch(svg, /data-section="estante-1"[^>]*etiqueta/);
  assert.match(svg, /href="#sec-helados"/);
});

test('confites se dibuja encima de cooler caja', () => {
  const svg = renderMap(null, { interactive: false });
  assert.ok(svg.indexOf('data-section="confites"') > svg.indexOf('data-section="cooler-caja"'));
});

test('el texto de zonas angostas se achica para caber', () => {
  assert.match(renderMap(null, { interactive: false }), /font-size:1[0-9](\.\d+)?px[^>]*>Congelados</);
});

test('mini plano sin enlaces', () => {
  assert.doesNotMatch(renderMap(null, { interactive: false }), /<a /);
});
