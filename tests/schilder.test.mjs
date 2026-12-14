import test from 'node:test';
import assert from 'node:assert/strict';
import { seitenLayout, schildDeckkraft } from '../src/schilder.js';

const feld = { breite: 800, hoehe: 600 };
const it = (id, ay, h = 20, w = 120) => ({ id, ax: 400, ay, w, h });
const keineUeberlappung = (l, abstand = 6) => {
  const s = [...l].sort((a, b) => a.y - b.y);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].y >= s[i - 1].y + s[i - 1].h + abstand - 1e-9);
};

test('freie Schilder stehen mittig auf Höhe ihres Ankers, links am Rand', () => {
  const l = seitenLayout([it('a', 100), it('b', 300), it('c', 500)], feld);
  assert.deepEqual(l.map((e) => e.y), [90, 290, 490]);
  for (const e of l) { assert.equal(e.x, 12); assert.equal(e.lx, 12 + 120); assert.equal(e.ly, e.y + 10); }
});

test('gleiche Anker werden untereinander geschoben', () => {
  const l = seitenLayout([it('a', 200), it('b', 200), it('c', 200)], feld);
  assert.deepEqual(l.map((e) => e.y), [190, 216, 242]);
});

test('Ausgabe folgt der Ankerhöhe, nicht der Eingabe', () => {
  const l = seitenLayout([it('unten', 500), it('oben', 50), it('mitte', 300)], feld);
  assert.deepEqual(l.map((e) => e.id), ['oben', 'mitte', 'unten']);
});

test('am unteren Rand wird nach oben ausgewichen', () => {
  const l = seitenLayout([it('a', 290), it('b', 290), it('c', 290)], { breite: 800, hoehe: 300 });
  assert.deepEqual(l.map((e) => e.y), [216, 242, 268]);
  keineUeberlappung(l);
});

test('Kopf- und Leistenbereich bleiben frei', () => {
  const l = seitenLayout([it('a', 0), it('b', 590)], { breite: 800, hoehe: 600, oben: 80, unten: 120 });
  assert.ok(l[0].y >= 80 + 12);
  assert.ok(l[1].y + l[1].h <= 600 - 120 - 12);
});

test('Membranschilder immer, innere Schilder erst beim Öffnen', () => {
  assert.equal(schildDeckkraft(1, 0), 1);
  assert.equal(schildDeckkraft(10, 0), 1);
  assert.equal(schildDeckkraft(5, 0), 0);
  assert.equal(schildDeckkraft(5, 0.5), 1);
  const mitte = schildDeckkraft(5, 0.19);
  assert.ok(mitte > 0 && mitte < 1);
});
