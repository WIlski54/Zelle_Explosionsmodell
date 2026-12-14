import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { baueZelle, zufall, ZELLE } from '../src/platzhalter.js';
import { SCHICHTEN } from '../src/teile.js';

test('die Zelle hat genau die zehn Schichten als benannte Gruppen', () => {
  const zelle = baueZelle();
  assert.deepEqual(zelle.children.map((c) => c.name), SCHICHTEN.map((s) => s.id));
  for (const c of zelle.children) {
    let meshes = 0;
    c.traverse((o) => { if (o.isMesh) meshes++; });
    assert.ok(meshes > 0, `${c.name} hat keine Form`);
    assert.equal(c.userData.schicht, c.name);
  }
});

test('alle Schichten liegen innerhalb der Zellgrenzen', () => {
  const zelle = baueZelle();
  zelle.updateMatrixWorld(true);
  for (const c of zelle.children) {
    // precise = true: aus den Eckpunkten, nicht aus gedrehten Hüllquadern (die wären zu groß).
    const box = new THREE.Box3().setFromObject(c, true);
    assert.ok(box.min.x >= -ZELLE.radius - 1e-6 && box.max.x <= ZELLE.radius + 1e-6, `${c.name} x`);
    assert.ok(box.min.z >= -ZELLE.radius - 1e-6 && box.max.z <= ZELLE.radius + 1e-6, `${c.name} z`);
    assert.ok(box.min.y >= -ZELLE.halbhoehe - 1e-6 && box.max.y <= ZELLE.halbhoehe + 1e-6, `${c.name} y`);
  }
});

test('obere Membran liegt oben, untere unten', () => {
  const zelle = baueZelle();
  zelle.updateMatrixWorld(true);
  const mitte = (id) => new THREE.Box3().setFromObject(zelle.getObjectByName(id)).getCenter(new THREE.Vector3());
  assert.ok(mitte('membran_oben').y > 0);
  assert.ok(mitte('membran_unten').y < 0);
});

test('zufall ist wiederholbar', () => {
  const a = zufall(7), b = zufall(7);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  const z = zufall(1)();
  assert.ok(z >= 0 && z < 1);
});

test('zwei Aufrufe bauen dieselbe Zelle', () => {
  const lage = (z) => { z.updateMatrixWorld(true); return z.children.map((c) => new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3()).toArray()); };
  assert.deepEqual(lage(baueZelle()), lage(baueZelle()));
});

test('baueSchicht liefert eine einzelne benannte Schicht', async () => {
  const { baueSchicht } = await import('../src/platzhalter.js');
  const g = baueSchicht('zytoskelett');
  assert.equal(g.name, 'zytoskelett');
  assert.equal(g.userData.schicht, 'zytoskelett');
  assert.ok(g.children.length > 0);
});
