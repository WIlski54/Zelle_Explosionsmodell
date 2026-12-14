import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  bestandteile, teileAuf, Bahn, ruckStrecke, ruckDauer, zeitplan, gesamtdauer, zittere, hauptachse, aufMembran,
} from '../src/ablaeufe/werkzeug.js';
import { zufall } from '../src/zufall.js';

test('bestandteile: getrennte Körper, Nahtkanten zählen als verbunden', () => {
  // BoxGeometry hat an jeder Kante getrennte Ecken (24 statt 8): trotzdem ein Körper.
  const zwei = mergeGeometries([new THREE.BoxGeometry(1, 1, 1), new THREE.BoxGeometry(1, 1, 1).translate(5, 0, 0)]);
  const teile = bestandteile(zwei);
  assert.equal(teile.length, 2);
  assert.deepEqual(teile.map((t) => t.length), [24, 24]);
});

test('teileAuf: eigene Meshes, Lage und Form bleiben gleich', () => {
  const eltern = new THREE.Group();
  const geo = mergeGeometries([new THREE.SphereGeometry(1, 8, 6), new THREE.SphereGeometry(0.5, 8, 6).translate(0, 0, 4)]);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial());
  mesh.position.set(1, 2, 3);
  mesh.scale.setScalar(2);
  eltern.add(mesh);
  const vorher = new THREE.Box3().setFromObject(eltern);
  const teile = teileAuf(mesh, 'kugel');
  assert.equal(teile.length, 2);
  assert.deepEqual(eltern.children.map((c) => c.name), ['kugel_01', 'kugel_02']);
  const nachher = new THREE.Box3().setFromObject(eltern);
  assert.ok(vorher.min.distanceTo(nachher.min) < 1e-5 && vorher.max.distanceTo(nachher.max) < 1e-5);
  // Mittelpunkt = Mittel der Ecken; die Form des zweiten Körpers sitzt weiter bei (1, 2, 11).
  assert.ok(new THREE.Box3().setFromObject(teile[1]).getCenter(new THREE.Vector3()).distanceTo(new THREE.Vector3(1, 2, 11)) < 1e-5);
  assert.ok(teile[1].userData.ruhe.equals(teile[1].position));
});

test('Bahn: Punkt nach Weglänge', () => {
  const b = new Bahn([new THREE.Vector3(0, 0, 0), new THREE.Vector3(3, 0, 0), new THREE.Vector3(3, 4, 0)]);
  assert.equal(b.laenge, 7);
  assert.deepEqual(b.punkt(5).toArray(), [3, 2, 0]);
  assert.deepEqual(b.punkt(-1).toArray(), [0, 0, 0]);
  assert.deepEqual(b.punkt(99).toArray(), [3, 4, 0]);
});

test('ruckartige Fahrt: fährt, hält, und ruckDauer ist die Umkehrung', () => {
  assert.equal(ruckStrecke(1.2), 1.2);
  assert.equal(ruckStrecke(1.5), 1.2, 'Pause');
  assert.ok(Math.abs(ruckStrecke(2.0) - 1.4) < 1e-9);
  for (const s of [0.5, 1.2, 2, 6.3]) assert.ok(Math.abs(ruckStrecke(ruckDauer(s)) - s) < 1e-9, String(s));
});

test('zeitplan: Schritt und Anteil', () => {
  const s = [{ dauer: 2, text: 'a' }, { dauer: 1, text: 'b' }];
  assert.equal(gesamtdauer(s), 3);
  assert.deepEqual(zeitplan(s, 1), { index: 0, anteil: 0.5, text: 'a' });
  assert.deepEqual(zeitplan(s, 2.5), { index: 1, anteil: 0.5, text: 'b' });
  assert.equal(zeitplan(s, 5).fertig, true);
});

test('zittere: bleibt klein und um null', () => {
  const r = zufall(3);
  let x = 0;
  let summe = 0;
  let quadrate = 0;
  const n = 20000;
  for (let i = 0; i < n; i++) {
    x = zittere(x, 1 / 60, r);
    summe += x;
    quadrate += x * x;
  }
  const streuung = Math.sqrt(quadrate / n);
  assert.ok(Math.abs(summe / n) < 0.02);
  assert.ok(streuung > 0.015 && streuung < 0.06, String(streuung));
});

test('hauptachse einer gestreckten Punktwolke', () => {
  const geo = new THREE.CapsuleGeometry(0.3, 3, 4, 8).rotateZ(Math.PI / 2);
  const a = hauptachse(geo.attributes.position);
  assert.ok(Math.abs(Math.abs(a.x) - 1) < 1e-3, a.toArray().join());
});

test('aufMembran: Punkt auf der (verkleinerten) Membranfläche', () => {
  const p = aufMembran(new THREE.Vector3(3, 0.5, 1), 0.05);
  const wert = (p.x / 9.45) ** 2 + (p.y / 3.55) ** 2 + (p.z / 9.45) ** 2;
  assert.ok(Math.abs(wert - 1) < 1e-9);
  assert.ok(p.x > 3 && p.y > 0.5);
});
