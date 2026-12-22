import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitSize } from '../src/photo.js';

test('achica al lado mayor de 480 sin deformar', () => {
  assert.deepEqual(fitSize(4000, 3000), { w: 480, h: 360 });
  assert.deepEqual(fitSize(1000, 3000), { w: 160, h: 480 });
});

test('no agranda fotos chicas', () => {
  assert.deepEqual(fitSize(300, 200), { w: 300, h: 200 });
});
