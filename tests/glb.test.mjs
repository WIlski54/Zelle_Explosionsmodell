import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { SCHICHTEN } from '../src/teile.js';
import { STAPEL } from '../src/stapel.js';
import { KERN, ZENTROSOM } from '../src/lage.js';

const DATEI = fileURLToPath(new URL('../public/models/zelle.glb', import.meta.url));
// Das Zytoskelett entsteht im Viewer (Plan 3); in der Datei ist es ein leerer Knoten.
const MIT_FORM = SCHICHTEN.map((s) => s.id).filter((id) => id !== 'zytoskelett');

let dok = null;
if (existsSync(DATEI)) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  dok = await io.read(DATEI);
}
const knoten = (name) => dok.getRoot().listNodes().find((n) => n.getName() === name);
const hatForm = (n) => { let ja = false; n.traverse((k) => { if (k.getMesh()) ja = true; }); return ja; };

test('Modelldatei existiert und ist kleiner als 5 MB', () => {
  assert.ok(dok, 'public/models/zelle.glb fehlt – npm run model:build');
  assert.ok(statSync(DATEI).size < 5 * 1024 * 1024);
});

test('alle zehn Schichten sind Knoten mit Kennung', () => {
  for (const s of SCHICHTEN) {
    const n = knoten(s.id);
    assert.ok(n, `Knoten ${s.id} fehlt`);
    assert.equal(n.getExtras().schicht, s.id);
  }
});

test('alle Schichten außer dem Zytoskelett haben Formen', () => {
  for (const id of MIT_FORM) assert.ok(hatForm(knoten(id)), `${id} ist leer`);
});

test('alles liegt innerhalb der Zelle (20 × 8 × 20 µm, glTF: y oben)', () => {
  for (const id of MIT_FORM) {
    const { min, max } = getBounds(knoten(id));
    assert.ok(min[0] >= -10.05 && max[0] <= 10.05, `${id} x`);
    assert.ok(min[2] >= -10.05 && max[2] <= 10.05, `${id} z`);
    assert.ok(min[1] >= -4.05 && max[1] <= 4.05, `${id} y`);
  }
});

test('jede Schicht ist flacher als der Stapelabstand', () => {
  for (const id of MIT_FORM) {
    const { min, max } = getBounds(knoten(id));
    assert.ok(max[1] - min[1] <= STAPEL.abstand - 0.8, `${id} ist ${(max[1] - min[1]).toFixed(2)} hoch`);
  }
});

test('Zellkern maßstäblich: etwa 7,5 µm breit', () => {
  const { min, max } = getBounds(knoten('kern_huelle_aussen'));
  const breite = max[0] - min[0];
  assert.ok(breite > 7.3 && breite < 7.8, `Kernbreite ${breite.toFixed(2)}`);
});

test('Plasmamembran ist durchscheinend', () => {
  const m = dok.getRoot().listMaterials().find((x) => x.getName() === 'Plasmamembran');
  assert.ok(m);
  assert.equal(m.getAlphaMode(), 'BLEND');
});

test('Lage im Viewer (lage.js) passt zum Modell', () => {
  const mitte = (name) => { const { min, max } = getBounds(knoten(name)); return min.map((v, i) => (v + max[i]) / 2); };
  const k = mitte('kern_huelle_aussen');
  KERN.mitte.forEach((v, i) => assert.ok(Math.abs(k[i] - v) < 0.1, `Kern Achse ${i}: ${k[i]}`));
  // build_zelle.py: PCM-Kugel bei ZENTROSOM + (0,2; 0; −0,15) in Blender = (0,2; −0,15; 0) in three.js
  const pcm = mitte('pcm');
  [0.2, -0.15, 0].forEach((d, i) => assert.ok(Math.abs(pcm[i] - (ZENTROSOM[i] + d)) < 0.05, `Zentrosom Achse ${i}`));
});
