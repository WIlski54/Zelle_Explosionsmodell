import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ergaenzeKleinteile, KLEINTEILE } from '../src/kleinteile.js';
import { ZYTO_HOEHE, imZellinneren, kernWert } from '../src/lage.js';
import { STAPEL } from '../src/stapel.js';
import { SCHICHTEN } from '../src/teile.js';
import { ladeZelleInNode } from './glb-laden.mjs';

const zelle = ergaenzeKleinteile(await ladeZelleInNode());
zelle.updateMatrixWorld(true);
const ORGANELLEN = ['kern', 'rer', 'ser', 'golgi', 'mitochondrien', 'blaeschen', 'zentrosom'];

// Die Zelle steht im Ursprung: Weltkoordinaten = Zellkoordinaten.
function instanzOrte(objekt) {
  const e = new THREE.Matrix4();
  return Array.from({ length: objekt.count }, (_, i) => {
    objekt.getMatrixAt(i, e);
    return new THREE.Vector3().setFromMatrixPosition(e).applyMatrix4(objekt.matrixWorld);
  });
}
function eckpunkte(objekt) {
  const pos = objekt.geometry.attributes.position;
  return Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(objekt.matrixWorld));
}
function formenIn(ids) {
  const punkte = [];
  for (const id of ids) zelle.getObjectByName(id).traverse((o) => { if (o.isMesh && !o.isInstancedMesh) punkte.push(...eckpunkte(o)); });
  return punkte;
}
function naechsterAbstand(p, punkte) {
  let best = Infinity;
  for (const q of punkte) best = Math.min(best, p.distanceToSquared(q));
  return Math.sqrt(best);
}
const jedes = (liste, n) => liste.filter((_, i) => i % n === 0);
const teil = (schicht, name) => zelle.getObjectByName(schicht).getObjectByName(name);

test('Ribosomen sitzen auf dem rauen ER', () => {
  const ribo = teil('rer', 'ribosomen_rer');
  assert.equal(ribo.count, KLEINTEILE.ribosomenRer);
  const er = eckpunkte(zelle.getObjectByName('raues_er'));
  for (const p of jedes(instanzOrte(ribo), 10)) assert.ok(naechsterAbstand(p, er) < 0.35);
});

test('Kernhülle: Ribosomen nur auf der Außenseite', () => {
  const ribo = teil('kern', 'ribosomen_kernhuelle');
  assert.equal(ribo.count, KLEINTEILE.ribosomenKern);
  for (const p of instanzOrte(ribo)) assert.ok(kernWert(p) > 1.003, `kernWert ${kernWert(p)}`);
});

test('freie Ribosomen liegen im Zytosol, nicht in Organellen', () => {
  const ribo = teil('zytoskelett', 'ribosomen_frei');
  assert.equal(ribo.count, KLEINTEILE.ribosomenFrei);
  const organellen = formenIn(ORGANELLEN);
  const orte = instanzOrte(ribo);
  for (const p of orte) {
    assert.ok(imZellinneren(p, 0.39) && kernWert(p) >= 1.1 && Math.abs(p.y) <= ZYTO_HOEHE + 0.2 + 1e-6);
  }
  for (const p of jedes(orte, 5)) assert.ok(naechsterAbstand(p, organellen) >= KLEINTEILE.freiAbstand - 1e-6);
});

test('Aktinkortex liegt innen unter der Membran, Glykokalyx nur außen', () => {
  const strahl = new THREE.Raycaster();
  for (const id of ['membran_oben', 'membran_unten']) {
    const huelle = zelle.getObjectByName(`${id}_huelle`);
    // Strahl aus der Zellmitte zum Punkt: Vor dem Kortexpunkt darf keine Membran liegen,
    // vor der Spitze einer Zuckerkette muss die ganze Membran (beide Flächen) liegen.
    // Am Schnittrand der Halbschale (|y| < 0,3) streifen die Strahlen die Kante; dort wird nicht geprüft.
    const nichtAmRand = (p) => Math.abs(p.y) > 0.3;
    const treffer = (p) => {
      strahl.set(new THREE.Vector3(), p.clone().normalize());
      return strahl.intersectObject(huelle).map((t) => t.distance);
    };
    for (const p of jedes(eckpunkte(teil(id, 'aktinkortex')).filter(nichtAmRand), 40)) {
      const t = treffer(p);
      assert.ok(t.length && t[0] > p.length(), `${id}: Kortexpunkt außerhalb`);
    }
    const spitzen = eckpunkte(teil(id, 'glykokalyx')).filter((_, i) => i % 6 === 1);
    for (const p of jedes(spitzen.filter(nichtAmRand), 15)) {
      const t = treffer(p);
      assert.ok(t.length && t.at(-1) < p.length(), `${id}: Zuckerkette innen`);
    }
  }
});

test('jede Schicht bleibt flacher als der Stapelabstand', () => {
  for (const s of SCHICHTEN) {
    const box = new THREE.Box3().setFromObject(zelle.getObjectByName(s.id), true);
    assert.ok(box.max.y - box.min.y <= STAPEL.abstand - 0.8, `${s.id}: ${(box.max.y - box.min.y).toFixed(2)}`);
  }
});

test('Zytoskelett-Schicht: Filamente und freie Ribosomen', () => {
  for (const name of ['mikrotubuli', 'intermediaerfilamente', 'ribosomen_frei']) assert.ok(teil('zytoskelett', name), name);
});
