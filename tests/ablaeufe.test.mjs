import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ladeZelleInNode } from './glb-laden.mjs';
import { ergaenzeKleinteile } from '../src/kleinteile.js';
import { Zytosol } from '../src/ablaeufe/zytosol.js';
import { Mitochondrien, teileMitochondrienAuf } from '../src/ablaeufe/mitochondrien.js';
import { teilVon } from '../src/antippen.js';
import { Kernporen, porenLagen, POREN } from '../src/ablaeufe/kernporen.js';
import { kernWert } from '../src/lage.js';
import { KERNMITTE } from '../src/ablaeufe/werkzeug.js';

const zelle = ergaenzeKleinteile(await ladeZelleInNode());
const boxVorher = new THREE.Box3().setFromObject(zelle.getObjectByName('mitochondrien'));
const mitos = teileMitochondrienAuf(zelle);
zelle.updateMatrixWorld(true);

// Lässt einen Ablauf 'sekunden' lang laufen und prüft, dass keine Lage NaN wird.
export function laufe(ablauf, sekunden, dt = 1 / 30) {
  const texte = new Set();
  for (let t = 0; t < sekunden; t += dt) {
    ablauf.aktualisiere(dt);
    if (ablauf.schritt) texte.add(ablauf.schritt);
  }
  zelle.traverse((o) => assert.ok(Number.isFinite(o.position.x + o.position.y + o.position.z), o.name));
  return texte;
}

test('Mitochondrien werden in einzelne Körper zerlegt, ohne sich zu verschieben', () => {
  assert.ok(mitos.length >= 25 && mitos.length <= 90, String(mitos.length));
  assert.equal(zelle.getObjectByName('mitochondrien_aussen'), undefined);
  const boxNachher = new THREE.Box3().setFromObject(zelle.getObjectByName('mitochondrien'));
  assert.ok(boxVorher.min.distanceTo(boxNachher.min) < 0.01 && boxVorher.max.distanceTo(boxNachher.max) < 0.01);
  for (const m of mitos) assert.equal(teilVon(m), 'mitochondrien');
  assert.equal(teileMitochondrienAuf(zelle).length, mitos.length, 'zweiter Aufruf zerlegt nicht erneut');
});

test('Mitochondrien gleiten langsam und kehren beim Beenden in die Ruhelage zurück', () => {
  const ablauf = new Mitochondrien({ zelle });
  laufe(ablauf, 40);
  const versetzt = mitos.map((m) => m.position.distanceTo(m.userData.ruhe));
  assert.ok(Math.max(...versetzt) <= 0.6 + 1e-9);
  const bewegt = versetzt.filter((d) => d > 0.01).length;
  assert.ok(bewegt >= 5 && bewegt < mitos.length, `${bewegt} von ${mitos.length}`);
  ablauf.entferne();
  for (const m of mitos) assert.ok(m.position.equals(m.userData.ruhe));
});

test('Zytosol: freie Ribosomen zittern dezent und werden zurückgesetzt', () => {
  const rib = zelle.getObjectByName('ribosomen_frei');
  const vorher = rib.instanceMatrix.array.slice();
  const ablauf = new Zytosol({ zelle });
  laufe(ablauf, 10);
  let max = 0;
  for (let i = 0; i < vorher.length; i++) max = Math.max(max, Math.abs(rib.instanceMatrix.array[i] - vorher[i]));
  assert.ok(max > 0.01 && max < 0.25, String(max));
  ablauf.entferne();
  assert.deepEqual([...rib.instanceMatrix.array], [...vorher]);
});

test('Kernporen liegen auf der Kernhülle, Normalen zeigen nach außen', () => {
  const lagen = porenLagen(zelle.getObjectByName('kernporen'));
  assert.ok(lagen.length >= 40, String(lagen.length));
  for (const { p, n } of lagen) {
    assert.ok(Math.abs(kernWert(p) - 1) < 0.12, `kernWert ${kernWert(p)}`);
    assert.ok(n.dot(p.clone().sub(KERNMITTE)) > 0);
  }
});

test('Kernporen: Teilchen treten hinaus und hinein, beim Beenden ist alles weg', () => {
  const kern = zelle.getObjectByName('kern');
  const vorher = kern.children.length;
  const ablauf = new Kernporen({ zelle });
  assert.equal(ablauf.poren.length, POREN.aktiv);
  const arten = new Set();
  for (let t = 0; t < 30; t += 1 / 30) {
    ablauf.aktualisiere(1 / 30);
    for (const tl of ablauf.teilchen) arten.add(`${tl.art.name}:${tl.art.raus}`);
  }
  assert.ok(arten.has('mRNA:true') && arten.has('Protein:false'), [...arten].join());
  ablauf.entferne();
  assert.equal(kern.children.length, vorher);
});

export { zelle };
