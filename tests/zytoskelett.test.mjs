import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mikrotubuliPfade, intermediaerPfade, baueZytoskelett, FILAMENTE } from '../src/zytoskelett.js';
import { ZENTROSOM, MEMBRAN, ZYTO_HOEHE, ellipsoidWert, imZellinneren, kernWert } from '../src/lage.js';

const mt = mikrotubuliPfade();
const ifs = intermediaerPfade();
// Rand-Ellipsoid, an dem die Filamente enden (siehe RAND in zytoskelett.js)
const randWert = (p) => ellipsoidWert(p, [0, 0, 0], [MEMBRAN.radius - 0.45, MEMBRAN.halbhoehe - 0.45, MEMBRAN.radius - 0.45]);

test('Anzahl der Filamente, jedes mit mindestens drei Punkten', () => {
  assert.equal(mt.length, FILAMENTE.mikrotubuli.anzahl);
  assert.equal(ifs.length, FILAMENTE.intermediaer.anzahl);
  for (const p of [...mt, ...ifs]) assert.ok(p.length >= 3, `nur ${p.length} Punkte`);
});

test('Mikrotubuli wachsen vom Zentrosom zur Peripherie', () => {
  const z = new THREE.Vector3(...ZENTROSOM);
  for (const p of mt) assert.ok(p[0].distanceTo(z) <= 0.5 + 1e-9);
  const amRand = mt.filter((p) => randWert(p.at(-1)) > 0.85).length;
  assert.ok(amRand >= 0.8 * mt.length, `nur ${amRand} von ${mt.length} erreichen die Membran`);
});

test('Intermediärfilamente beginnen am Kern und reichen meist bis zur Membran', () => {
  for (const p of ifs) { const w = kernWert(p[0]); assert.ok(w >= 1.1 && w <= 1.14, `Start ${w}`); }
  const amRand = ifs.filter((p) => randWert(p.at(-1)) > 0.85).length;
  assert.ok(amRand >= 0.7 * ifs.length, `nur ${amRand} von ${ifs.length}`);
});

test('Filamente meiden den Kern, bleiben in der Zelle und in der Schichthöhe', () => {
  for (const pfad of [...mt, ...ifs]) {
    for (const p of pfad) {
      assert.ok(kernWert(p) >= 1.1, `im Kern: ${kernWert(p)}`);
      assert.ok(imZellinneren(p, 0.44), 'außerhalb der Zelle');
      assert.ok(Math.abs(p.y) <= ZYTO_HOEHE + 1e-9, `y = ${p.y}`);
    }
  }
});

test('gleiche Bahnen bei jedem Aufruf', () => {
  assert.deepEqual(mikrotubuliPfade()[7].map((p) => p.toArray()), mt[7].map((p) => p.toArray()));
});

test('baueZytoskelett liefert Mikrotubuli und Intermediärfilamente als Röhren', () => {
  const teile = baueZytoskelett();
  assert.deepEqual(teile.map((t) => t.name), ['mikrotubuli', 'intermediaerfilamente']);
  const g = new THREE.Group();
  g.add(...teile);
  const box = new THREE.Box3().setFromObject(g, true);
  assert.ok(box.max.y - box.min.y <= 2 * ZYTO_HOEHE + 0.3);
});
