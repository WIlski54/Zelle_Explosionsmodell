import test from 'node:test';
import assert from 'node:assert/strict';
import { abschnitte } from '../src/tafel.js';

test('Absätze und Fettdruck werden zerlegt', () => {
  assert.deepEqual(abschnitte('Die **Kernhülle** hat zwei.\n\n**Lysosom:** sauer'), [
    [{ text: 'Die ', fett: false }, { text: 'Kernhülle', fett: true }, { text: ' hat zwei.', fett: false }],
    [{ text: 'Lysosom:', fett: true }, { text: ' sauer', fett: false }],
  ]);
});

test('Text ohne Markierung bleibt ein Stück', () => {
  assert.deepEqual(abschnitte('Nur Text.'), [[{ text: 'Nur Text.', fett: false }]]);
});
