import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice, parsePriceInput, timeAgo } from '../src/format.js';

test('formatPrice', () => {
  assert.equal(formatPrice(1850, null), '$1.850');
  assert.equal(formatPrice(100, null), '$100');
  assert.equal(formatPrice(8900, 'kg'), '$8.900 / kg');
  assert.equal(formatPrice(1000, '2x'), '2 × $1.000');
});

test('parsePriceInput acepta formatos chilenos', () => {
  for (const [s, n] of [['1850', 1850], ['1.850', 1850], ['$1.850', 1850], [' 1850 ', 1850], ['0', 0], ['$ 12.500', 12500]]) {
    assert.equal(parsePriceInput(s), n, s);
  }
});

test('parsePriceInput rechaza lo que no es precio', () => {
  for (const s of ['', '  ', '-50', 'abc', '18,50', '1.85', '1.85.0x', '99999999']) {
    assert.equal(parsePriceInput(s), null, s);
  }
});

test('timeAgo', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  assert.equal(timeAgo('2026-12-22T08:00:00Z', now), 'hoy');
  assert.equal(timeAgo('2026-12-21T08:00:00Z', now), 'ayer');
  assert.equal(timeAgo('2026-12-19T08:00:00Z', now), 'hace 3 días');
  assert.equal(timeAgo('2026-09-01T08:00:00Z', now), 'hace 4 meses');
});
