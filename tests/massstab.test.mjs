import test from 'node:test';
import assert from 'node:assert/strict';
import { massstab, bildpunkteProMikrometer } from '../src/massstab.js';

test('Bildpunkte je µm aus Bildhöhe, Blickwinkel und Entfernung', () => {
  assert.ok(Math.abs(bildpunkteProMikrometer(1000, 90, 5) - 100) < 1e-9);
});

test('runde Länge, höchstens 160 Bildpunkte', () => {
  assert.deepEqual(massstab(20), { um: 5, px: 100, text: '5 µm' });
  assert.equal(massstab(100).um, 1);
  assert.equal(massstab(400).text, '0,2 µm');
});

test('Balken bleibt bei jeder Vergrößerung zwischen 60 und 160 Bildpunkten', () => {
  for (let f = 3.2; f <= 800; f *= 1.07) {
    const { px } = massstab(f);
    assert.ok(px >= 60 && px <= 160, `${f}: ${px}`);
  }
});
