import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Hervorhebung, gehoertZu } from '../src/hervorheben.js';

function aufbau() {
  const fest = (farbe) => new THREE.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: 0.3 });
  const o = {
    huelle: new THREE.Mesh(new THREE.SphereGeometry(1), fest(0x9b5cff)),
    nukleolus: new THREE.Mesh(new THREE.SphereGeometry(1), fest(0x5b2d8f)),
    mito: new THREE.Mesh(new THREE.SphereGeometry(1), fest(0xff6a2b)),
    membran: new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.22 })),
    kortex: new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 })),
  };
  const original = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.material]));
  const h = new Hervorhebung([
    { objekt: o.huelle, teil: 'kern' }, { objekt: o.nukleolus, teil: 'nukleolus' }, { objekt: o.mito, teil: 'mitochondrien' },
    { objekt: o.membran, teil: 'membran_oben' }, { objekt: o.kortex, teil: 'membran_oben' },
  ]);
  return { o, original, h };
}

test('gehoertZu: Schicht umfasst Unterteile, nicht umgekehrt', () => {
  assert.ok(gehoertZu('nukleolus', 'kern'));
  assert.ok(gehoertZu('kern', 'kern'));
  assert.ok(!gehoertZu('kern', 'nukleolus'));
  assert.ok(!gehoertZu('mitochondrien', 'kern'));
});

test('Kern gewählt: Kern und Nukleolus leuchten, der Rest wird blass', () => {
  const { o, original, h } = aufbau();
  h.setze('kern');
  h.aktualisiere(1);
  for (const k of ['huelle', 'nukleolus']) {
    assert.notEqual(o[k].material, original[k]);
    assert.ok(o[k].material.emissiveIntensity > 0);
    assert.equal(o[k].material.emissive.getHex(), 0xffa63a);
  }
  assert.ok(Math.abs(o.mito.material.opacity - 0.12) < 1e-6);
  assert.equal(o.mito.material.depthWrite, false);
  assert.ok(Math.abs(o.membran.material.opacity - 0.22 * 0.4) < 1e-6);
  assert.ok(Math.abs(o.kortex.material.opacity - 0.55 * 0.4) < 1e-6);
  assert.equal(original.mito.opacity, 1, 'Original unverändert');
});

test('Nukleolus gewählt: die Kernhülle wird blass', () => {
  const { o, original, h } = aufbau();
  h.setze('nukleolus');
  h.aktualisiere(1);
  assert.ok(Math.abs(o.huelle.material.opacity - 0.12) < 1e-6);
  assert.notEqual(o.nukleolus.material, original.nukleolus);
});

test('Abwählen blendet aus und gibt genau die Originalmaterialien zurück', () => {
  const { o, original, h } = aufbau();
  h.setze('kern');
  h.aktualisiere(1);
  h.setze(null);
  h.aktualisiere(0.1);
  assert.notEqual(o.mito.material, original.mito, 'blendet noch aus');
  h.aktualisiere(1);
  for (const k of Object.keys(o)) assert.equal(o[k].material, original[k], k);
  assert.equal(h.auswahl, null);
});
