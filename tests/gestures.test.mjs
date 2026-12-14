import test from 'node:test';
import assert from 'node:assert/strict';
import { twoFingerStep } from '../src/gestures.js';

test('parallel bewegte Finger öffnen, ohne zu zoomen', () => {
  const s = twoFingerStep({ y: 300, distance: 120 }, { y: 260, distance: 120 });
  assert.equal(s.mode, 'explode');
  assert.equal(s.movement, 40);
  assert.equal(s.zoomRatio, 1);
});

test('Pinch zoomt, ohne zu öffnen', () => {
  const s = twoFingerStep({ y: 300, distance: 120 }, { y: 302, distance: 160 });
  assert.equal(s.mode, 'pinch');
  assert.equal(s.zoomRatio, 0.75);
  assert.equal(s.movement, 0);
});

test('kleine oder uneindeutige Bewegungen wählen keine Geste', () => {
  assert.equal(twoFingerStep({ y: 300, distance: 120 }, { y: 304, distance: 125 }).mode, null);
  assert.equal(twoFingerStep({ y: 300, distance: 120 }, { y: 320, distance: 143 }).mode, null);
});

test('eine gewählte Geste bleibt bis zum Loslassen bestehen', () => {
  const s = twoFingerStep({ y: 300, distance: 120 }, { y: 298, distance: 150 }, 'explode');
  assert.equal(s.mode, 'explode');
  assert.equal(s.movement, 2);
  assert.equal(s.zoomRatio, 1);
});
