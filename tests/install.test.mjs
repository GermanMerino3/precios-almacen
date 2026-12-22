import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectPlatform, installHelp } from '../src/install.js';

test('detectPlatform reconoce iPhone, iPad, Android y PC', () => {
  assert.equal(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari'), 'iphone');
  assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5), 'iphone'); // iPad
  assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0), 'pc');
  assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 14; SM-A145M) Chrome/131 Mobile'), 'android');
  assert.equal(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131'), 'pc');
});

test('installHelp da los pasos de cada equipo', () => {
  assert.match(installHelp('iphone'), /Agregar a inicio/);
  assert.match(installHelp('android'), /Instalar app/);
  assert.match(installHelp('pc'), /barra de direcciones/);
});
