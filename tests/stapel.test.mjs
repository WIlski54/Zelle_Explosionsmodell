import test from 'node:test';
import assert from 'node:assert/strict';
import { STAPEL, schichtT, stapelZiel, versatzBei } from '../src/stapel.js';

const ohneMinusNull = (v) => v.map((x) => x || 0);

test('jede Schicht ist bei 0 geschlossen und bei 1 ganz geöffnet', () => {
  for (let o = 1; o <= 10; o++) {
    assert.equal(schichtT(0, o), 0);
    assert.equal(schichtT(1, o), 1);
  }
});

test('obere Schichten heben zuerst ab', () => {
  assert.ok(schichtT(0.2, 1) > 0);
  assert.equal(schichtT(0.2, 10), 0);
  for (let o = 1; o < 10; o++) assert.ok(schichtT(0.5, o) >= schichtT(0.5, o + 1));
});

test('die letzte Schicht kommt genau bei 1 an', () => {
  assert.ok(STAPEL.staffelung * 9 + STAPEL.dauer <= 1 + 1e-12);
  assert.ok(schichtT(0.99, 10) < 1);
});

test('Stapelplätze sind symmetrisch und fallen von oben nach unten', () => {
  assert.equal(stapelZiel(1), 4.5 * STAPEL.abstand);
  assert.equal(stapelZiel(10), -4.5 * STAPEL.abstand);
  for (let o = 1; o < 10; o++) assert.ok(stapelZiel(o) > stapelZiel(o + 1));
});

test('Versatz: 0 in Ruhe, im Stapel genau zentriert auf dem Platz', () => {
  const ruhe = [-2, 0.3, -0.5];
  assert.deepEqual(ohneMinusNull(versatzBei(ruhe, 3, 0)), [0, 0, 0]);
  const v = versatzBei(ruhe, 3, 1);
  const ende = ruhe.map((r, i) => r + v[i]);
  [0, stapelZiel(3), 0].forEach((soll, i) => assert.ok(Math.abs(ende[i] - soll) < 1e-12));
});

test('beliebiges Hin- und Herschieben erzeugt keine Abweichung', () => {
  const ruhe = [1.5, -2, 4];
  const ende = versatzBei(ruhe, 7, 1);
  for (let i = 0; i < 500; i++) versatzBei(ruhe, 7, (Math.sin(i) + 1) / 2);
  assert.deepEqual(versatzBei(ruhe, 7, 1), ende);
});
