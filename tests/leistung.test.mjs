import test from 'node:test';
import assert from 'node:assert/strict';
import { Bildzeitmesser } from '../src/leistung.js';

const melde = (m, ms, mal) => { let r = null; for (let i = 0; i < mal; i++) r = m.melde(ms) ?? r; return r; };

test('Aufwärmbilder zählen nicht, schnelles Gerät ist gut', () => {
  const m = new Bildzeitmesser({ aufwaermen: 10, proben: 20, grenze: 34 });
  assert.equal(melde(m, 200, 10), null);
  assert.equal(melde(m, 16, 20), 'gut');
  assert.equal(m.urteil, 'gut');
});

test('langsames Gerät ist schwach; das Urteil kommt genau einmal', () => {
  const m = new Bildzeitmesser({ aufwaermen: 0, proben: 20, grenze: 34 });
  assert.equal(melde(m, 50, 19), null);
  assert.equal(m.melde(50), 'schwach');
  assert.equal(m.melde(50), null);
  assert.equal(m.urteil, 'schwach');
});

test('einzelne Ruckler entscheiden nicht (Median)', () => {
  const m = new Bildzeitmesser({ aufwaermen: 0, proben: 20, grenze: 34 });
  melde(m, 16, 15);
  assert.equal(melde(m, 300, 5), 'gut');
});
