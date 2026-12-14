import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHICHTEN, schicht } from '../src/teile.js';

test('zehn Schichten in der Reihenfolge des Entwurfs', () => {
  assert.deepEqual(SCHICHTEN.map((s) => s.id), [
    'membran_oben', 'zytoskelett', 'kern', 'rer', 'ser',
    'golgi', 'mitochondrien', 'blaeschen', 'zentrosom', 'membran_unten',
  ]);
  SCHICHTEN.forEach((s, i) => assert.equal(s.ordnung, i + 1));
});

test('IDs sind eindeutig und als Knotennamen geeignet', () => {
  assert.equal(new Set(SCHICHTEN.map((s) => s.id)).size, SCHICHTEN.length);
  for (const s of SCHICHTEN) assert.match(s.id, /^[a-z_]+$/);
  for (const s of SCHICHTEN) assert.ok(s.name.length > 2);
});

test('schicht() findet Einträge und liefert sonst null', () => {
  assert.equal(schicht('kern').name, 'Zellkern');
  assert.equal(schicht('gibtsnicht'), null);
});

test('die Liste ist unveränderlich', () => {
  assert.ok(Object.isFrozen(SCHICHTEN));
  assert.ok(Object.isFrozen(SCHICHTEN[0]));
});
