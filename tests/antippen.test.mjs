import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { teilVon, waehleTreffer, waehlbareTeile, hervorhebbareTeile } from '../src/antippen.js';
import { TEILE } from '../src/teile.js';
import { ergaenzeKleinteile } from '../src/kleinteile.js';
import { ladeZelleInNode } from './glb-laden.mjs';

function objekt(name, schicht) {
  const gruppe = new THREE.Group();
  gruppe.userData.schicht = schicht;
  const m = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshStandardMaterial());
  m.name = name;
  gruppe.add(m);
  return m;
}

test('teilVon: eigener Eintrag nach Name, sonst die Schicht', () => {
  assert.equal(teilVon(objekt('nukleolus', 'kern')), 'nukleolus');
  assert.equal(teilVon(objekt('kernporen', 'kern')), 'kern');
  assert.equal(teilVon(objekt('ribosomen_frei', 'zytoskelett')), 'ribosomen');
  assert.equal(teilVon(objekt('ribosomen_rer', 'rer')), 'rer');
  assert.equal(teilVon(objekt('lysosomen', 'blaeschen')), 'lysosom');
  assert.equal(teilVon(new THREE.Mesh()), null);
});

test('waehleTreffer: weiche Hüllen werden durchtippt', () => {
  const huelle = objekt('membran_oben_huelle', 'membran_oben');
  const mito = objekt('mitochondrien_aussen', 'mitochondrien');
  const kern = objekt('kernporen', 'kern');
  assert.equal(waehleTreffer([{ object: kern, distance: 9 }, { object: huelle, distance: 2 }, { object: mito, distance: 5 }]), 'mitochondrien');
  assert.equal(waehleTreffer([{ object: huelle, distance: 2 }]), 'membran_oben');
  assert.equal(waehleTreffer([{ object: new THREE.Mesh(), distance: 1 }, { object: kern, distance: 3 }]), 'kern');
  assert.equal(waehleTreffer([]), null);
});

test('waehleTreffer: im Stapel getrennte Schichten werden nicht durchtippt', () => {
  const huelle = objekt('membran_oben_huelle', 'membran_oben');
  const zyto = objekt('mikrotubuli', 'zytoskelett');
  huelle.parent.userData.versatz = [0, 12, 0];
  zyto.parent.userData.versatz = [0, 6, 0];
  assert.equal(waehleTreffer([{ object: huelle, distance: 2 }, { object: zyto, distance: 8 }]), 'membran_oben');
  huelle.parent.userData.versatz = [0, 1, 0];
  zyto.parent.userData.versatz = [0, 0.5, 0];
  assert.equal(waehleTreffer([{ object: huelle, distance: 2 }, { object: zyto, distance: 4 }]), 'zytoskelett');
});

const zelle = ergaenzeKleinteile(await ladeZelleInNode());
zelle.updateMatrixWorld(true);

test('jedes antippbare und jedes hervorhebbare Objekt im Modell hat eine Erklärtafel', () => {
  const w = waehlbareTeile(zelle);
  assert.ok(w.length > 20);
  for (const o of w) assert.ok(TEILE[teilVon(o)], `${o.name} → ${teilVon(o)}`);
  for (const { objekt: o, teil } of hervorhebbareTeile(zelle)) assert.ok(TEILE[teil], o.name);
  assert.ok(!w.some((o) => o.isLine), 'Linien sind nicht antippbar');
});

test('Tipp von oben durch Membran und Kernausschnitt trifft den Kern, nicht die Membran', () => {
  const strahl = new THREE.Raycaster(new THREE.Vector3(-1.1, 10, 0.7), new THREE.Vector3(0, -1, 0));
  const teil = waehleTreffer(strahl.intersectObjects(waehlbareTeile(zelle), false));
  assert.ok(['nukleolus', 'kern'].includes(teil), teil);
});
