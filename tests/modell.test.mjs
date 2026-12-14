import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ordneSchichten, passeMaterialAn } from '../src/modell.js';
import { baueSchicht } from '../src/platzhalter.js';
import { SCHICHTEN } from '../src/teile.js';

// Nachbau einer geladenen GLB-Szene: Wurzel > zelle > Schicht-Knoten mit je einer Form.
function geladen(ids) {
  const wurzel = new THREE.Group();
  const zelle = new THREE.Group();
  zelle.name = 'zelle';
  wurzel.add(zelle);
  for (const id of ids) {
    const g = new THREE.Group();
    g.name = id;
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshStandardMaterial()));
    zelle.add(g);
  }
  return wurzel;
}
const alle = SCHICHTEN.map((s) => s.id);

test('Schichten kommen in die Reihenfolge der Schichtliste', () => {
  const { zelle, ersetzt } = ordneSchichten(geladen([...alle].reverse()), baueSchicht);
  assert.deepEqual(zelle.children.map((c) => c.name), alle);
  assert.deepEqual(ersetzt, []);
});

test('fehlende und leere Schichten kommen aus dem Platzhalter', () => {
  const w = geladen(alle.filter((id) => id !== 'kern'));
  w.getObjectByName('zytoskelett').clear();
  const { zelle, ersetzt } = ordneSchichten(w, baueSchicht);
  assert.deepEqual(ersetzt, ['zytoskelett', 'kern']);
  for (const c of zelle.children) {
    let formen = 0;
    c.traverse((o) => { if (o.isMesh) formen++; });
    assert.ok(formen > 0, c.name);
    assert.equal(c.userData.schicht, c.name);
  }
});

test('durchscheinende Materialien: beidseitig, ohne Tiefe, zuletzt gezeichnet', () => {
  const g = new THREE.Group();
  const glas = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.2 }));
  const fest = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshStandardMaterial());
  g.add(glas, fest);
  passeMaterialAn(g);
  assert.equal(glas.material.side, THREE.DoubleSide);
  assert.equal(glas.material.depthWrite, false);
  assert.ok(glas.renderOrder > fest.renderOrder);
  assert.equal(fest.material.depthWrite, true);
});
