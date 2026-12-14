import test from 'node:test';
import assert from 'node:assert/strict';
import { ProgressSpring, smoothstep, clamp01 } from '../src/motion.js';

test('clamp01 und smoothstep begrenzen auf 0 bis 1', () => {
  assert.equal(clamp01(-2), 0);
  assert.equal(clamp01(3), 1);
  assert.equal(smoothstep(0.2, 0.6, 0.1), 0);
  assert.ok(Math.abs(smoothstep(0.2, 0.6, 0.4) - 0.5) < 1e-12);
  assert.equal(smoothstep(0.2, 0.6, 0.9), 1);
});

test('gleiche Zeit ergibt gleiche Bewegung bei 30, 60 und 120 Hz', () => {
  const werte = [30, 60, 120].map((fps) => {
    const f = new ProgressSpring(); f.setTarget(1);
    for (let i = 0; i < fps / 2; i++) f.step(1 / fps);
    return f.value;
  });
  assert.ok(Math.max(...werte) - Math.min(...werte) < 1e-10);
});

test('ein verzögertes Bild bremst die Feder nicht', () => {
  const normal = new ProgressSpring(); normal.setTarget(1);
  const spaet = new ProgressSpring(); spaet.setTarget(1);
  for (let i = 0; i < 60; i++) normal.step(1 / 60);
  spaet.step(1);
  assert.ok(Math.abs(spaet.value - normal.value) < 1e-12);
  assert.ok(spaet.value > 0.9999);
});

test('Umkehr behält Lage und Tempo und kehrt genau auf 0 zurück', () => {
  const f = new ProgressSpring(); f.setTarget(1);
  for (let i = 0; i < 20; i++) f.step(1 / 60);
  const vorher = [f.value, f.velocity];
  f.setTarget(0);
  assert.deepEqual([f.value, f.velocity], vorher);
  for (let i = 0; i < 180; i++) f.step(1 / 60);
  assert.equal(f.value, 0);
});
