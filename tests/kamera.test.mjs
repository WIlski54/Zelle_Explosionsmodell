import test from 'node:test';
import assert from 'node:assert/strict';
import { passendeEntfernung, mische } from '../src/kamera.js';

const nah = (a, b) => Math.abs(a - b) < 1e-9;

test('Kugel mit Radius 1 bei 90° und quadratischem Bild', () => {
  assert.ok(nah(passendeEntfernung(1, 90, 1, 1), Math.SQRT2));
});

test('Hochformat braucht mehr Abstand als Querformat', () => {
  assert.ok(passendeEntfernung(10, 35, 0.5) > passendeEntfernung(10, 35, 1.6));
});

test('doppelter Radius ergibt doppelten Abstand', () => {
  assert.ok(nah(passendeEntfernung(2, 35, 1.2), 2 * passendeEntfernung(1, 35, 1.2)));
});

test('mische blendet linear', () => {
  assert.equal(mische(2, 6, 0.25), 3);
  assert.equal(mische(2, 6, 0), 2);
  assert.equal(mische(2, 6, 1), 6);
});
