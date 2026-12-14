# Tierische Zelle – Plan 5: Bewegungsabläufe – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Der Schalter „Bewegung“ startet die fünf Abläufe des Steckbriefs (Sekretion, Endozytose, Kernporen, Mitochondrien, Zytosol). Ein Menü wählt einzelne Abläufe. Eine Anzeige kennzeichnet Echtzeit, Zeitraffer und Zeitlupe und nennt den laufenden Schritt. Antippen eines Eintrags öffnet die Erklärtafel des Ablaufs mit dem echten Tempo.

**Architecture:** Je Ablauf ein Modul in `src/ablaeufe/` mit derselben Schnittstelle (`constructor({ zelle })`, `aktualisiere(dt)`, `entferne()`, `schritt`). Gemeinsame Werkzeuge stehen in `src/ablaeufe/werkzeug.js`: Zerlegen eines Meshes in zusammenhängende Teile, Bahnen, ruckartige Motorfahrt, Zeitplan und Zittern. `src/bewegung.js` startet und beendet die Abläufe. Ankerpunkte liegen im Raum ihrer Schicht; alle Schichtknoten liegen in Ruhe im Ursprung, Schichtraum = Ruhelage der Zelle. Deshalb folgen die Abläufe dem Öffnen. Ein Vesikel zwischen zwei Schichten fliegt im Stapel über den Abstand.

**Tech Stack:** three 0.180, `node:test` mit dem echten Modell (`tests/glb-laden.mjs`).

**Grundlagen:** Steckbrief Abschnitt 3 (Tabelle der Abläufe, „Die Erklärtafel jedes Ablaufs nennt das echte Tempo“); Entwurf Abschnitt 2 („Schalter Bewegung: alle Abläufe gemeinsam; Menü für einzelne Abläufe“); Recherche Abschnitt C (Tempi und Quellen).

**Nicht in diesem Plan:** Teilung und Verschmelzung der Mitochondrien (die Tafel sagt das), Formänderung der Mitochondrien, Mikrotubuli-Dynamik, `protokoll.js`.

## Festlegungen

| Ablauf | Kennzeichnung | Im Modell |
|---|---|---|
| Sekretion | Zeitraffer; Fahrt am Mikrotubulus in Echtzeit | Vesikel (Ø 0,22, Farbe der Golgi-Vesikel): Abschnürung am rauen ER → cis-Golgi (Golgi-Punkt nächst Kernmitte) → trans-Golgi (fernster Punkt) → Mikrotubulus nahe trans, ruckartig 1 µm/s (1,2 s fahren, 0,6 s Pause) → Aktinkortex, Andocken → Verschmelzung, 6 Inhaltsteilchen treten aus |
| Endozytose | Zeitraffer, 4 nummerierte Schritte | Clathrin-Gitter (Drahtkugel) wächst unter der oberen Membran über dem membrannächsten Endosom → Abschnürung → Hülle fällt ab → Verschmelzung mit frühem Endosom → Rezeptor zurück zur Membran → spätes Endosom (Ø 0,4) zum Lysosom → Fracht wird abgebaut |
| Kernporen | Zeitlupe | 12 aktive Poren (Normale nicht nach unten); alle 1,2–3,5 s ein Teilchen, 2,4 s Durchtritt: mRNA (gelbe Kapsel), große/kleine Untereinheit (hinaus), Protein (grün, hinein) |
| Mitochondrien | Echtzeit | Gemischtes Mesh wird beim Laden in einzelne Mitochondrien zerlegt (`mitochondrium_01` …). 40 % gleiten mit 0,3 µm/s bis ±0,6 µm entlang ihrer Längsachse, dazwischen 2–7 s Stillstand; der Netzwerkabschnitt bleibt liegen |
| Zytosol | schematisch | Freie Ribosomen zittern (Ornstein-Uhlenbeck, mittlerer Ausschlag ca. 0,03 µm), keine Kreisströmung |

- Start: Bewegung an, alle Abläufe gewählt; bei „Bewegung reduzieren“ (Systemeinstellung) aus.
- Zeitschritt der Abläufe höchstens 0,1 s (kein Sprung nach einem Ruckler).
- Erklärtafeln der Abläufe stehen in `teile.js` (`ablauf_*`, `ablauf: true`). Texte nach der Steckbrief-Tabelle, Quellen nach der Recherche (Abschnitt C, 10–12). Beim Öffnen einer Ablauf-Tafel wird nichts hervorgehoben.
- Anzeige unten links über dem Maßstab; die Schilderspalte endet über ihr.

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/ablaeufe/werkzeug.js` | `bestandteile`, `teileAuf`, `schichtEcken`, `inZelle`, `aufMembran`, `membranNormale`, `Bahn`, `RUCK`, `ruckStrecke`, `ruckDauer`, `zeitplan`, `gesamtdauer`, `zittere`, `hauptachse`, `schichtVon` |
| `src/ablaeufe/zytosol.js`, `mitochondrien.js`, `kernporen.js`, `sekretion.js`, `endozytose.js` | je ein Ablauf |
| `src/bewegung.js` | `ABLAEUFE`, `Bewegung` |
| `src/teile.js` | Ablauf-Tafeln |
| `src/main.js`, `index.html`, `src/styles.css` | Schalter, Menü, Anzeige |

---

### Task 1: Werkzeuge

**Files:** Create `src/ablaeufe/werkzeug.js`, `tests/werkzeug.test.mjs`

- [ ] **Step 1: Test schreiben (`tests/werkzeug.test.mjs`)**

```js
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
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/werkzeug.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/ablaeufe/werkzeug.js` schreiben**

```js
import * as THREE from 'three';
import { KERN, MEMBRAN } from '../lage.js';

// Werkzeuge der Bewegungsabläufe. Alle Schichtknoten liegen in Ruhe im Ursprung (tests/glb.test.mjs),
// daher sind Koordinaten im Raum einer Schicht zugleich die Ruhekoordinaten der Zelle (lage.js).

export const KERNMITTE = Object.freeze(new THREE.Vector3(...KERN.mitte));

// Schichtknoten (userData.schicht) direkt unter der Zelle.
export function schichtVon(zelle, id) {
  return zelle.children.find((c) => c.userData.schicht === id) ?? null;
}

// Zerlegt eine Geometrie in zusammenhängende Körper (Listen von Eckennummern).
// Ecken an derselben Stelle gelten als verbunden: Der Export trennt Ecken an Kanten und Nähten.
export function bestandteile(geometrie) {
  const pos = geometrie.attributes.position;
  const n = pos.count;
  const eltern = Int32Array.from({ length: n }, (_, i) => i);
  const wurzel = (i) => {
    while (eltern[i] !== i) { eltern[i] = eltern[eltern[i]]; i = eltern[i]; }
    return i;
  };
  const vereine = (a, b) => {
    const wa = wurzel(a);
    const wb = wurzel(b);
    if (wa !== wb) eltern[wb] = wa;
  };
  const gleich = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${pos.getX(i)},${pos.getY(i)},${pos.getZ(i)}`;
    const j = gleich.get(k);
    if (j === undefined) gleich.set(k, i);
    else vereine(i, j);
  }
  const index = geometrie.index;
  const ecken = index ? index.count : n;
  const ecke = (k) => (index ? index.getX(k) : k);
  for (let t = 0; t < ecken; t += 3) {
    vereine(ecke(t), ecke(t + 1));
    vereine(ecke(t), ecke(t + 2));
  }
  const gruppen = new Map();
  for (let i = 0; i < n; i++) {
    const w = wurzel(i);
    if (!gruppen.has(w)) gruppen.set(w, []);
    gruppen.get(w).push(i);
  }
  return [...gruppen.values()];
}

// Ersetzt mesh durch je ein eigenes Mesh pro Körper (gleiches Material, gleiche Lage).
// Jedes Teil hat seinen Mittelpunkt als Position (userData.ruhe) und kann so einzeln bewegt werden.
export function teileAuf(mesh, praefix, mindestens = 12) {
  mesh.updateMatrix();
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrix);
  const gruppen = bestandteile(g).filter((e) => e.length >= mindestens);
  const gruppeVon = new Int32Array(pos.count).fill(-1);
  gruppen.forEach((e, k) => e.forEach((i) => { gruppeVon[i] = k; }));
  const dreiecke = gruppen.map(() => []);
  const index = g.index;
  const anzahl = index ? index.count : pos.count;
  const ecke = (k) => (index ? index.getX(k) : k);
  for (let t = 0; t < anzahl; t += 3) {
    const k = gruppeVon[ecke(t)];
    if (k >= 0) dreiecke[k].push(ecke(t), ecke(t + 1), ecke(t + 2));
  }
  const v = new THREE.Vector3();
  const teile = gruppen.map((ecken, k) => {
    const neu = new Map(ecken.map((i, j) => [i, j]));
    const p = new Float32Array(ecken.length * 3);
    const mitte = new THREE.Vector3();
    ecken.forEach((i, j) => {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix).toArray(p, j * 3);
      mitte.add(v);
    });
    mitte.divideScalar(ecken.length);
    for (let j = 0; j < ecken.length; j++) {
      p[j * 3] -= mitte.x;
      p[j * 3 + 1] -= mitte.y;
      p[j * 3 + 2] -= mitte.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    if (nor) {
      const nn = new Float32Array(ecken.length * 3);
      ecken.forEach((i, j) => v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize().toArray(nn, j * 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    }
    geo.setIndex(dreiecke[k].map((i) => neu.get(i)));
    if (!nor) geo.computeVertexNormals();
    const teil = new THREE.Mesh(geo, mesh.material);
    teil.name = `${praefix}_${String(k + 1).padStart(2, '0')}`;
    teil.position.copy(mitte);
    teil.renderOrder = mesh.renderOrder;
    teil.userData.ruhe = mitte.clone();
    return teil;
  });
  const eltern = mesh.parent;
  eltern.remove(mesh);
  for (const t of teile) eltern.add(t);
  g.dispose();
  return teile;
}

// Alle Ecken eines Meshes im Raum seiner Schicht (mesh hängt direkt am Schichtknoten).
export function schichtEcken(mesh) {
  mesh.updateMatrix();
  const pos = mesh.geometry.attributes.position;
  return Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix));
}

// Punkt im Raum einer Schicht → Raum der Zelle, mit dem aktuellen Versatz der Schicht.
export function inZelle(gruppe, zelle, lokal, ziel = new THREE.Vector3()) {
  gruppe.updateWorldMatrix(true, false);
  ziel.copy(lokal).applyMatrix4(gruppe.matrixWorld);
  return zelle.worldToLocal(ziel);
}

// Punkt auf der Membranfläche (ungewelltes Ellipsoid, um 'rand' nach innen versetzt), von der Mitte aus durch p.
export function aufMembran(p, rand = 0) {
  const r = MEMBRAN.radius - rand;
  const h = MEMBRAN.halbhoehe - rand;
  const w = Math.sqrt((p.x / r) ** 2 + (p.y / h) ** 2 + (p.z / r) ** 2);
  return p.clone().divideScalar(w);
}

// Außennormale der Membranfläche in p.
export function membranNormale(p) {
  const r = MEMBRAN.radius;
  const h = MEMBRAN.halbhoehe;
  return new THREE.Vector3(p.x / (r * r), p.y / (h * h), p.z / (r * r)).normalize();
}

// Streckenzug mit Punkt nach Weglänge.
export class Bahn {
  constructor(punkte) {
    this.punkte = punkte.map((p) => p.clone());
    this.bis = [0];
    for (let i = 1; i < this.punkte.length; i++) this.bis.push(this.bis[i - 1] + this.punkte[i].distanceTo(this.punkte[i - 1]));
    this.laenge = this.bis[this.bis.length - 1];
  }

  punkt(s, ziel = new THREE.Vector3()) {
    const t = Math.max(0, Math.min(this.laenge, s));
    let i = 1;
    while (i < this.bis.length - 1 && this.bis[i] < t) i++;
    const abschnitt = this.bis[i] - this.bis[i - 1] || 1;
    return ziel.lerpVectors(this.punkte[i - 1], this.punkte[i], (t - this.bis[i - 1]) / abschnitt);
  }
}

// Ruckartige Fahrt eines Motorproteins: abwechselnd 'fahrt' Sekunden mit 'tempo' (µm/s), dann 'pause' Sekunden Halt.
// Tempo: typisch 1 µm/s (BN 104711) – in Echtzeit darstellbar.
export const RUCK = Object.freeze({ tempo: 1, fahrt: 1.2, pause: 0.6 });

export function ruckStrecke(t, { tempo, fahrt, pause } = RUCK) {
  const zyklus = fahrt + pause;
  const voll = Math.floor(t / zyklus);
  return (voll * fahrt + Math.min(t - voll * zyklus, fahrt)) * tempo;
}

export function ruckDauer(strecke, { tempo, fahrt, pause } = RUCK) {
  const stueck = tempo * fahrt;
  const voll = Math.max(0, Math.ceil(strecke / stueck - 1e-9) - 1);
  return voll * (fahrt + pause) + (strecke - voll * stueck) / tempo;
}

// schritte: [{ dauer, text }]. Rückgabe für Zeit t: { index, anteil 0…1, text } (fertig: true nach dem Ende).
export function zeitplan(schritte, t) {
  let rest = Math.max(0, t);
  for (let i = 0; i < schritte.length; i++) {
    const d = schritte[i].dauer;
    if (rest < d) return { index: i, anteil: rest / d, text: schritte[i].text };
    rest -= d;
  }
  const i = schritte.length - 1;
  return { index: i, anteil: 1, text: schritte[i].text, fertig: true };
}

export const gesamtdauer = (schritte) => schritte.reduce((s, x) => s + x.dauer, 0);

// Brown'sches Zittern als Ornstein-Uhlenbeck-Schritt: zufällige Stöße, Rückzug zur Ruhelage.
// Mittlerer Ausschlag ≈ staerke / √(2 · rueck), hier ca. 0,03 µm.
export function zittere(wert, dt, r, { rueck = 3, staerke = 0.08 } = {}) {
  const g = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return wert - rueck * wert * dt + staerke * Math.sqrt(dt) * g;
}

// Längsachse einer Punktwolke (Potenzmethode auf der Kovarianzmatrix), Einheitsvektor.
export function hauptachse(pos) {
  const v = new THREE.Vector3();
  const m = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) m.add(v.fromBufferAttribute(pos, i));
  m.divideScalar(pos.count);
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(m);
    xx += v.x * v.x; xy += v.x * v.y; xz += v.x * v.z;
    yy += v.y * v.y; yz += v.y * v.z; zz += v.z * v.z;
  }
  const a = new THREE.Vector3(1, 0.31, 0.17).normalize();
  for (let k = 0; k < 60; k++) {
    a.set(xx * a.x + xy * a.y + xz * a.z, xy * a.x + yy * a.y + yz * a.z, xz * a.x + yz * a.y + zz * a.z).normalize();
  }
  return a;
}

export const weich = (t) => t * t * (3 - 2 * t);
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen** – `node --test tests/werkzeug.test.mjs` → `pass 8`
- [ ] **Step 5: Commit** – „Werkzeuge für Bewegungsabläufe“

---

### Task 2: Zytosol und Mitochondrien

**Files:** Create `src/ablaeufe/zytosol.js`, `src/ablaeufe/mitochondrien.js`, `tests/ablaeufe.test.mjs`

- [ ] **Step 1: Test schreiben (`tests/ablaeufe.test.mjs`)**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ladeZelleInNode } from './glb-laden.mjs';
import { ergaenzeKleinteile } from '../src/kleinteile.js';
import { Zytosol } from '../src/ablaeufe/zytosol.js';
import { Mitochondrien, teileMitochondrienAuf } from '../src/ablaeufe/mitochondrien.js';
import { teilVon } from '../src/antippen.js';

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

export { zelle };
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/ablaeufe.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/ablaeufe/zytosol.js` schreiben**

```js
import { zittere } from './werkzeug.js';
import { zufall } from '../zufall.js';

// Brown'sche Bewegung: Freie Ribosomen zittern ungerichtet um ihre Ruhelage.
// Keine Kreisströmung (Steckbrief: in typischen Tierzellen gibt es keine gerichtete Strömung).
export class Zytosol {
  constructor({ zelle }) {
    this.mesh = zelle.getObjectByName('ribosomen_frei');
    this.r = zufall(7);
    this.ruhe = this.mesh ? this.mesh.instanceMatrix.array.slice() : new Float32Array(0);
    this.versatz = new Float32Array((this.mesh?.count ?? 0) * 3);
  }

  get schritt() { return null; }

  aktualisiere(dt) {
    if (!this.mesh) return;
    const m = this.mesh.instanceMatrix.array;
    for (let i = 0; i < this.versatz.length; i++) {
      this.versatz[i] = zittere(this.versatz[i], dt, this.r);
      const k = Math.floor(i / 3) * 16 + 12 + (i % 3); // Verschiebungsanteil der Instanzmatrix
      m[k] = this.ruhe[k] + this.versatz[i];
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  entferne() {
    if (!this.mesh) return;
    this.mesh.instanceMatrix.array.set(this.ruhe);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
```

- [ ] **Step 4: `src/ablaeufe/mitochondrien.js` schreiben**

```js
import { teileAuf, hauptachse, schichtVon } from './werkzeug.js';
import { zufall } from '../zufall.js';

// tempo in µm/s (Recherche: 0,1–1 µm/s, Echtzeit); weg: größter Abstand von der Ruhelage;
// anteil: Anteil der Mitochondrien, die sich bewegen (viele stehen still);
// Körper mit mehr als 'netzwerk' × der mittleren Eckenzahl gelten als Netzwerkabschnitt und bleiben liegen.
export const MITO = Object.freeze({ tempo: 0.3, weg: 0.6, ruheMin: 2, ruheMax: 7, anteil: 0.4, netzwerk: 3 });

// Zerlegt das gemeinsame Mesh beim Laden in einzelne Mitochondrien (nur einmal).
export function teileMitochondrienAuf(zelle) {
  const ganz = zelle.getObjectByName('mitochondrien_aussen');
  if (ganz) return teileAuf(ganz, 'mitochondrium');
  return schichtVon(zelle, 'mitochondrien').children.filter((o) => o.name.startsWith('mitochondrium_'));
}

// Langsames Gleiten in beide Richtungen entlang der Längsachse, mit Pausen (Echtzeit).
export class Mitochondrien {
  constructor({ zelle }) {
    const r = zufall(11);
    const alle = teileMitochondrienAuf(zelle);
    const mittel = alle.reduce((s, m) => s + m.geometry.attributes.position.count, 0) / alle.length;
    this.r = r;
    this.teile = alle
      .filter((m) => m.geometry.attributes.position.count <= mittel * MITO.netzwerk)
      .filter(() => r() < MITO.anteil)
      .map((mesh) => ({ mesh, achse: hauptachse(mesh.geometry.attributes.position), s: 0, ziel: 0, warte: r() * MITO.ruheMax }));
  }

  get schritt() { return null; }

  aktualisiere(dt) {
    for (const t of this.teile) {
      if (t.warte > 0) {
        t.warte -= dt;
      } else {
        const d = t.ziel - t.s;
        const schritt = MITO.tempo * dt;
        if (Math.abs(d) <= schritt) {
          t.s = t.ziel;
          t.ziel = (this.r() * 2 - 1) * MITO.weg;
          t.warte = MITO.ruheMin + this.r() * (MITO.ruheMax - MITO.ruheMin);
        } else {
          t.s += Math.sign(d) * schritt;
        }
      }
      t.mesh.position.copy(t.mesh.userData.ruhe).addScaledVector(t.achse, t.s);
    }
  }

  entferne() {
    for (const t of this.teile) t.mesh.position.copy(t.mesh.userData.ruhe);
  }
}
```

- [ ] **Step 5: Test laufen lassen, er muss bestehen** – `node --test tests/ablaeufe.test.mjs` → `pass 3`
- [ ] **Step 6: Commit** – „Abläufe Zytosol und Mitochondrien“

---

### Task 3: Kernporen

**Files:** Create `src/ablaeufe/kernporen.js`; Modify `tests/ablaeufe.test.mjs`

- [ ] **Step 1: Test anhängen** – Import ergänzen: `import { Kernporen, porenLagen, POREN } from '../src/ablaeufe/kernporen.js';` und vor `export { zelle };` einfügen:

```js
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
```

und oben `import { kernWert } from '../src/lage.js';` sowie `import { KERNMITTE } from '../src/ablaeufe/werkzeug.js';` ergänzen.

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/ablaeufe.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/ablaeufe/kernporen.js` schreiben**

```js
import * as THREE from 'three';
import { bestandteile, schichtVon, weich } from './werkzeug.js';
import { KERN } from '../lage.js';
import { zufall } from '../zufall.js';

// Zeitlupe: echt ca. 1000 Durchtritte pro Pore und Sekunde, je 5–10 ms (Ribbeck & Görlich 2001).
export const POREN = Object.freeze({ aktiv: 12, dauer: 2.4, abstandMin: 1.2, abstandMax: 3.5, tiefe: 0.6 });

// Größen wie die Ribosomen in kleinteile.js (große und kleine Untereinheit).
const ARTEN = Object.freeze([
  { name: 'mRNA', raus: true, anteil: 0.35, farbe: 0xffe27a, form: () => new THREE.CapsuleGeometry(0.018, 0.12, 2, 6) },
  { name: 'große Untereinheit', raus: true, anteil: 0.2, farbe: 0xdfe8ff, form: () => new THREE.IcosahedronGeometry(0.045, 0) },
  { name: 'kleine Untereinheit', raus: true, anteil: 0.15, farbe: 0xdfe8ff, form: () => new THREE.IcosahedronGeometry(0.032, 0) },
  { name: 'Protein', raus: false, anteil: 0.3, farbe: 0x8dffb0, form: () => new THREE.IcosahedronGeometry(0.03, 0) },
]);
const OBEN = new THREE.Vector3(0, 1, 0);

// Mittelpunkte und Außennormalen der Kernporen im Raum der Schicht kern.
export function porenLagen(kernporen) {
  kernporen.updateMatrix();
  const pos = kernporen.geometry.attributes.position;
  const v = new THREE.Vector3();
  const [mx, my, mz] = KERN.mitte;
  const [a, b, c] = KERN.radien;
  return bestandteile(kernporen.geometry)
    .filter((e) => e.length >= 6)
    .map((ecken) => {
      const p = new THREE.Vector3();
      for (const i of ecken) p.add(v.fromBufferAttribute(pos, i));
      p.divideScalar(ecken.length).applyMatrix4(kernporen.matrix);
      const n = new THREE.Vector3((p.x - mx) / (a * a), (p.y - my) / (b * b), (p.z - mz) / (c * c)).normalize();
      return { p, n };
    });
}

export class Kernporen {
  constructor({ zelle }) {
    const r = zufall(13);
    this.r = r;
    const kandidaten = porenLagen(zelle.getObjectByName('kernporen')).filter(({ n }) => n.y > -0.2);
    for (let i = kandidaten.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [kandidaten[i], kandidaten[j]] = [kandidaten[j], kandidaten[i]];
    }
    this.poren = kandidaten.slice(0, POREN.aktiv).map((pore) => ({ ...pore, warte: r() * POREN.abstandMax }));
    this.arten = ARTEN.map((art) => ({
      art,
      form: art.form(),
      stoff: new THREE.MeshStandardMaterial({ color: art.farbe, emissive: art.farbe, emissiveIntensity: 0.6, roughness: 0.5 }),
    }));
    this.gruppe = new THREE.Group();
    this.gruppe.name = 'ablauf_kernporen';
    schichtVon(zelle, 'kern').add(this.gruppe);
    this.teilchen = [];
  }

  get schritt() { return 'mRNA und Ribosomen-Untereinheiten hinaus, Proteine hinein'; }

  #waehleArt() {
    let x = this.r();
    for (const a of this.arten) {
      x -= a.art.anteil;
      if (x < 0) return a;
    }
    return this.arten[this.arten.length - 1];
  }

  aktualisiere(dt) {
    for (const pore of this.poren) {
      pore.warte -= dt;
      if (pore.warte > 0) continue;
      pore.warte = POREN.abstandMin + this.r() * (POREN.abstandMax - POREN.abstandMin);
      const { art, form, stoff } = this.#waehleArt();
      const mesh = new THREE.Mesh(form, stoff);
      mesh.quaternion.setFromUnitVectors(OBEN, pore.n);
      this.gruppe.add(mesh);
      this.teilchen.push({ mesh, art, pore, t: 0 });
    }
    for (const tl of this.teilchen) {
      tl.t += dt / POREN.dauer;
      const u = Math.min(1, tl.t);
      const weg = POREN.tiefe * (2 * u - 1) * (tl.art.raus ? 1 : -1);
      tl.mesh.position.copy(tl.pore.p).addScaledVector(tl.pore.n, weg);
      tl.mesh.scale.setScalar(weich(Math.min(1, u / 0.15, (1 - u) / 0.15)));
    }
    const fertig = this.teilchen.filter((tl) => tl.t >= 1);
    for (const tl of fertig) this.gruppe.remove(tl.mesh);
    if (fertig.length) this.teilchen = this.teilchen.filter((tl) => tl.t < 1);
  }

  entferne() {
    this.gruppe.removeFromParent();
    for (const a of this.arten) { a.form.dispose(); a.stoff.dispose(); }
    this.teilchen = [];
  }
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen** – `node --test tests/ablaeufe.test.mjs` → `pass 5`
- [ ] **Step 5: Commit** – „Ablauf Kernporen“

---

### Task 4: Sekretion und Endozytose

**Files:** Create `src/ablaeufe/sekretion.js`, `src/ablaeufe/endozytose.js`; Modify `tests/ablaeufe.test.mjs`

- [ ] **Step 1: Test anhängen** – Importe ergänzen: `import { Sekretion } from '../src/ablaeufe/sekretion.js';`, `import { Endozytose } from '../src/ablaeufe/endozytose.js';`, `import { imZellinneren } from '../src/lage.js';` (zu `kernWert` in dieselbe Zeile), und vor `export { zelle };` einfügen:

```js
test('Sekretion: Weg vom rauen ER über cis- und trans-Golgi zur Membran', () => {
  const ablauf = new Sekretion({ zelle });
  const { er, cis, trans, membran } = ablauf.anker;
  assert.ok(cis.p.distanceTo(KERNMITTE) < trans.p.distanceTo(KERNMITTE), 'cis zeigt zum Kern');
  assert.ok(er.p.distanceTo(cis.p) < 3.5, `ER–cis ${er.p.distanceTo(cis.p)}`);
  assert.ok(imZellinneren(ablauf.bahn.punkte.at(-1), 0.3));
  assert.ok(ablauf.bahn.laenge > 2);
  assert.ok(membran.p.distanceTo(ablauf.bahn.punkte.at(-1)) < 1.5);
  const texte = laufe(ablauf, ablauf.gesamt + 1);
  assert.equal(texte.size, ablauf.schritte.length - 1 + 1, [...texte].join(' | '));
  assert.ok([...texte].some((t) => t.includes('Mikrotubulus')));
  ablauf.entferne();
  assert.equal(zelle.getObjectByName('ablauf_sekretion'), undefined);
});

test('Endozytose: vier Schritte, frühes Endosom nahe der Membran, Lysosom näher am Kern', () => {
  const ablauf = new Endozytose({ zelle });
  const { membran, endosom, lysosom } = ablauf.anker;
  assert.ok(membran.p.y > 0, 'obere Membran');
  assert.ok(membran.p.distanceTo(endosom.p) < 3.5, `Membran–Endosom ${membran.p.distanceTo(endosom.p)}`);
  assert.ok(kernWert(lysosom.p) < kernWert(endosom.p));
  const texte = laufe(ablauf, ablauf.gesamt + 1);
  assert.deepEqual([...new Set([...texte].map((t) => t[0]))].sort(), ['1', '2', '3', '4']);
  ablauf.entferne();
  assert.equal(zelle.getObjectByName('ablauf_endozytose'), undefined);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/ablaeufe.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/ablaeufe/sekretion.js` schreiben**

```js
import * as THREE from 'three';
import {
  Bahn, KERNMITTE, aufMembran, gesamtdauer, inZelle, membranNormale, ruckDauer, ruckStrecke, schichtEcken, schichtVon, weich, zeitplan,
} from './werkzeug.js';
import { mikrotubuliPfade } from '../zytoskelett.js';

const naechster = (liste, p) => liste.reduce((b, q) => (q.distanceToSquared(p) < b.distanceToSquared(p) ? q : b));

// Sekretion (Zeitraffer): rauer ER → cis-Golgi → trans-Golgi → Mikrotubulus (Kinesin, Echtzeit) → Membran.
export class Sekretion {
  constructor({ zelle }) {
    this.zelle = zelle;
    const golgi = schichtEcken(zelle.getObjectByName('golgi_zisternen'));
    // cis-Seite: die kernzugewandte Hälfte des Golgi-Apparats; dort der Punkt, dem das raue ER am nächsten kommt.
    const abstaende = golgi.map((q) => q.distanceTo(KERNMITTE)).sort((x, y) => x - y);
    const cisSeite = golgi.filter((q) => q.distanceTo(KERNMITTE) <= abstaende[Math.floor(abstaende.length / 2)]);
    const erEcken = schichtEcken(zelle.getObjectByName('raues_er')).filter((_, i) => i % 3 === 0);
    let cis = cisSeite[0];
    let er = erEcken[0];
    for (const q of cisSeite) {
      const e = naechster(erEcken, q);
      if (e.distanceToSquared(q) < er.distanceToSquared(cis)) { cis = q; er = e; }
    }
    const trans = golgi.reduce((b, q) => (q.distanceToSquared(KERNMITTE) > b.distanceToSquared(KERNMITTE) ? q : b));
    // Mikrotubulus, der nahe an trans vorbeiläuft und vom Kern weg nach außen führt.
    const abstand = (pfad) => Math.min(...pfad.map((p) => p.distanceTo(trans)));
    const pfad = mikrotubuliPfade()
      .filter((p) => p.length >= 4 && p.at(-1).distanceTo(KERNMITTE) > trans.distanceTo(KERNMITTE) + 2)
      .reduce((b, p) => (abstand(p) < abstand(b) ? p : b));
    const start = pfad.indexOf(naechster(pfad, trans));
    this.bahn = new Bahn(pfad.slice(Math.min(start, pfad.length - 2)));
    const ende = this.bahn.punkte.at(-1);
    const membran = aufMembran(ende, 0.05);
    this.normale = membranNormale(membran);
    this.anker = {
      er: { gruppe: schichtVon(zelle, 'rer'), p: er },
      cis: { gruppe: schichtVon(zelle, 'golgi'), p: cis },
      trans: { gruppe: schichtVon(zelle, 'golgi'), p: trans },
      membran: { gruppe: schichtVon(zelle, membran.y >= 0 ? 'membran_oben' : 'membran_unten'), p: membran },
    };
    this.mt = schichtVon(zelle, 'zytoskelett');
    this.schritte = [
      { dauer: 1.5, text: 'Vesikel schnürt sich vom rauen ER ab (COPII)' },
      { dauer: 2.5, text: 'Fahrt zur cis-Seite des Golgi-Apparats' },
      { dauer: 3, text: 'Durch den Golgi-Apparat: cis → trans' },
      { dauer: 1, text: 'Übergabe an einen Mikrotubulus' },
      { dauer: ruckDauer(this.bahn.laenge), text: 'Fahrt am Mikrotubulus nach außen (Kinesin, Echtzeit)' },
      { dauer: 1.5, text: 'Durch den Aktinkortex, Andocken' },
      { dauer: 3.5, text: 'Membranverschmelzung: Inhalt tritt aus' },
    ];
    this.gesamt = gesamtdauer(this.schritte);
    this.t = 0;

    this.gruppe = new THREE.Group();
    this.gruppe.name = 'ablauf_sekretion';
    const vorlage = zelle.getObjectByName('golgi_vesikel')?.material;
    this.stoff = vorlage ? vorlage.clone() : new THREE.MeshStandardMaterial({ color: 0xe0457b });
    if (this.stoff.emissive) this.stoff.emissiveIntensity = 1.8; // leuchtet, damit das wandernde Vesikel auffällt
    this.vesikel = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), this.stoff);
    this.inhaltForm = new THREE.SphereGeometry(0.035, 8, 6);
    this.inhaltStoff = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, depthWrite: false });
    this.inhalt = Array.from({ length: 6 }, (_, i) => {
      const m = new THREE.Mesh(this.inhaltForm, this.inhaltStoff);
      const w = (i / 6) * Math.PI * 2;
      m.userData.streuung = new THREE.Vector3(Math.cos(w), Math.sin(w * 2) * 0.5, Math.sin(w));
      return m;
    });
    this.gruppe.add(this.vesikel, ...this.inhalt);
    zelle.add(this.gruppe);
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.zeitplan = zeitplan(this.schritte, 0);
  }

  get schritt() { return this.zeitplan.text; }

  #ort(name, ziel) { return inZelle(this.anker[name].gruppe, this.zelle, this.anker[name].p, ziel); }

  aktualisiere(dt) {
    this.t = (this.t + dt) % this.gesamt;
    const z = zeitplan(this.schritte, this.t);
    this.zeitplan = z;
    const u = weich(z.anteil);
    const v = this.vesikel;
    v.visible = true;
    v.scale.setScalar(1);
    for (const m of this.inhalt) m.visible = false;
    switch (z.index) {
      case 0: this.#ort('er', v.position); v.scale.setScalar(Math.max(0.01, u)); break;
      case 1: v.position.lerpVectors(this.#ort('er', this.a), this.#ort('cis', this.b), u); break;
      case 2: v.position.lerpVectors(this.#ort('cis', this.a), this.#ort('trans', this.b), u); break;
      case 3: v.position.lerpVectors(this.#ort('trans', this.a), inZelle(this.mt, this.zelle, this.bahn.punkte[0], this.b), u); break;
      case 4: inZelle(this.mt, this.zelle, this.bahn.punkt(ruckStrecke(z.anteil * this.schritte[4].dauer), this.a), v.position); break;
      case 5: v.position.lerpVectors(inZelle(this.mt, this.zelle, this.bahn.punkte.at(-1), this.a), this.#ort('membran', this.b), u); break;
      default: {
        // Verschmelzung: Das Vesikel geht in der Membran auf, der Inhalt verteilt sich außen.
        this.#ort('membran', v.position);
        v.scale.setScalar(Math.max(0.01, 1 - weich(Math.min(1, z.anteil / 0.4))));
        this.inhaltStoff.opacity = 1 - z.anteil;
        for (const m of this.inhalt) {
          m.visible = true;
          m.position.copy(v.position)
            .addScaledVector(this.normale, 0.08 + 0.7 * z.anteil)
            .addScaledVector(m.userData.streuung, 0.35 * z.anteil);
        }
      }
    }
  }

  entferne() {
    this.gruppe.removeFromParent();
    this.vesikel.geometry.dispose();
    this.stoff.dispose();
    this.inhaltForm.dispose();
    this.inhaltStoff.dispose();
  }
}
```

- [ ] **Step 4: `src/ablaeufe/endozytose.js` schreiben**

```js
import * as THREE from 'three';
import { MEMBRAN, kernWert } from '../lage.js';
import { bestandteile, gesamtdauer, inZelle, membranNormale, schichtVon, weich, zeitplan } from './werkzeug.js';

// Mittelpunkte aller Bläschen eines Meshes (im Raum der Schicht blaeschen).
function mitten(mesh) {
  mesh.updateMatrix();
  const pos = mesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  return bestandteile(mesh.geometry).filter((e) => e.length >= 6).map((ecken) => {
    const p = new THREE.Vector3();
    for (const i of ecken) p.add(v.fromBufferAttribute(pos, i));
    return p.divideScalar(ecken.length).applyMatrix4(mesh.matrix);
  });
}

// Höhe der oberen Membran (ungewellt, 'rand' nach innen) über dem Punkt (x, z).
function obereMembran(x, z, rand) {
  const r = MEMBRAN.radius - rand;
  const h = MEMBRAN.halbhoehe - rand;
  return new THREE.Vector3(x, h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (r * r))), z);
}

// Clathrin-vermittelte Endozytose (Zeitraffer, 4 Schritte).
export class Endozytose {
  constructor({ zelle }) {
    this.zelle = zelle;
    // Frühes Endosom: das Endosom, über dem die obere Membran am nächsten liegt.
    const endosomen = mitten(zelle.getObjectByName('endosomen'));
    const abstandNachOben = (p) => obereMembran(p.x, p.z, 0.05).y - p.y;
    const endosom = endosomen.reduce((b, p) => (abstandNachOben(p) < abstandNachOben(b) ? p : b));
    const membran = obereMembran(endosom.x, endosom.z, 0.05);
    // Lysosom: näher am Kern als das Endosom (späte Endosomen liegen kernnah), davon das nächste.
    const lysosomen = mitten(zelle.getObjectByName('lysosomen'));
    const kernnaeher = lysosomen.filter((p) => kernWert(p) < kernWert(endosom));
    const auswahl = kernnaeher.length ? kernnaeher : lysosomen;
    const lysosom = auswahl.reduce((b, p) => (p.distanceTo(endosom) < b.distanceTo(endosom) ? p : b));
    this.normale = membranNormale(membran);
    const blaeschen = schichtVon(zelle, 'blaeschen');
    this.anker = {
      membran: { gruppe: schichtVon(zelle, 'membran_oben'), p: membran },
      grube: { gruppe: schichtVon(zelle, 'membran_oben'), p: membran.clone().addScaledVector(this.normale, -0.14) },
      innen: { gruppe: schichtVon(zelle, 'membran_oben'), p: membran.clone().addScaledVector(this.normale, -0.5) },
      endosom: { gruppe: blaeschen, p: endosom },
      lysosom: { gruppe: blaeschen, p: lysosom },
    };
    this.schritte = [
      { dauer: 2.5, text: '1 · Clathrin-Grube bildet sich' },
      { dauer: 1.2, text: '2 · Abschnürung (Dynamin)' },
      { dauer: 1, text: '2 · Vesikel wirft die Clathrin-Hülle ab' },
      { dauer: 3, text: '3 · Verschmelzung mit dem frühen Endosom' },
      { dauer: 2.5, text: '3 · Rezeptoren kehren zur Membran zurück' },
      { dauer: 4, text: '4 · Spätes Endosom verschmilzt mit Lysosom' },
      { dauer: 1.5, text: '4 · Fracht wird abgebaut' },
    ];
    this.gesamt = gesamtdauer(this.schritte);
    this.t = 0;

    this.gruppe = new THREE.Group();
    this.gruppe.name = 'ablauf_endozytose';
    this.formen = [];
    const form = (g) => { this.formen.push(g); return g; };
    this.gitterStoff = new THREE.LineBasicMaterial({ color: 0xbfe6ff, transparent: true, depthWrite: false });
    this.gitter = new THREE.LineSegments(form(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.14, 1))), this.gitterStoff);
    this.vesikelStoff = new THREE.MeshStandardMaterial({ color: 0xcfe9ff, emissive: 0x8fc4ff, emissiveIntensity: 1.6, roughness: 0.4 });
    this.vesikel = new THREE.Mesh(form(new THREE.SphereGeometry(0.11, 14, 10)), this.vesikelStoff);
    const endoVorlage = zelle.getObjectByName('endosomen')?.material;
    this.spaetStoff = endoVorlage ? endoVorlage.clone() : new THREE.MeshStandardMaterial({ color: 0x3fb6a8 });
    this.spaet = new THREE.Mesh(form(new THREE.SphereGeometry(0.2, 16, 12)), this.spaetStoff);
    this.punktForm = form(new THREE.SphereGeometry(0.04, 8, 6));
    this.frachtStoff = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true });
    this.rezeptorStoff = new THREE.MeshBasicMaterial({ color: 0x8dffb0 });
    this.fracht = new THREE.Mesh(this.punktForm, this.frachtStoff);
    this.rezeptor = new THREE.Mesh(this.punktForm, this.rezeptorStoff);
    this.gruppe.add(this.gitter, this.vesikel, this.spaet, this.fracht, this.rezeptor);
    zelle.add(this.gruppe);
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.zeitplan = zeitplan(this.schritte, 0);
  }

  get schritt() { return this.zeitplan.text; }

  #ort(name, ziel) { return inZelle(this.anker[name].gruppe, this.zelle, this.anker[name].p, ziel); }

  aktualisiere(dt) {
    this.t = (this.t + dt) % this.gesamt;
    const z = zeitplan(this.schritte, this.t);
    this.zeitplan = z;
    const u = weich(z.anteil);
    for (const o of this.gruppe.children) { o.visible = false; o.scale.setScalar(1); }
    this.gitterStoff.opacity = 1;
    this.frachtStoff.opacity = 1;
    const { gitter, vesikel, spaet, fracht, rezeptor } = this;
    const zeige = (...o) => o.forEach((x) => { x.visible = true; });
    switch (z.index) {
      case 0: // Gitter wächst an der Membraninnenseite, Fracht am Rezeptor darin
        zeige(gitter, fracht);
        this.#ort('grube', gitter.position);
        gitter.scale.setScalar(Math.max(0.01, u));
        fracht.position.copy(gitter.position);
        break;
      case 1: // Abschnürung nach innen
        zeige(gitter, vesikel, fracht);
        gitter.position.lerpVectors(this.#ort('grube', this.a), this.#ort('innen', this.b), u);
        vesikel.position.copy(gitter.position);
        fracht.position.copy(gitter.position);
        break;
      case 2: // Hülle fällt ab
        zeige(gitter, vesikel, fracht);
        this.#ort('innen', gitter.position);
        gitter.scale.setScalar(1 + 0.6 * u);
        this.gitterStoff.opacity = 1 - u;
        vesikel.position.copy(gitter.position);
        fracht.position.copy(gitter.position);
        break;
      case 3: // zum frühen Endosom, dort verschmelzen
        zeige(vesikel, fracht);
        vesikel.position.lerpVectors(this.#ort('innen', this.a), this.#ort('endosom', this.b), weich(Math.min(1, z.anteil / 0.8)));
        vesikel.scale.setScalar(Math.max(0.01, 1 - weich(Math.max(0, (z.anteil - 0.8) / 0.2))));
        fracht.position.copy(vesikel.position);
        break;
      case 4: // Rezeptor zurück zur Membran, Fracht bleibt im Endosom
        zeige(rezeptor, fracht);
        rezeptor.position.lerpVectors(this.#ort('endosom', this.a), this.#ort('grube', this.b), u);
        this.#ort('endosom', fracht.position);
        break;
      case 5: // spätes Endosom fährt zum Lysosom und verschmilzt
        zeige(spaet, fracht);
        spaet.position.lerpVectors(this.#ort('endosom', this.a), this.#ort('lysosom', this.b), weich(Math.min(1, z.anteil / 0.8)));
        spaet.scale.setScalar(Math.max(0.01, 1 - weich(Math.max(0, (z.anteil - 0.8) / 0.2))));
        fracht.position.copy(spaet.position);
        break;
      default: // Fracht wird im Lysosom abgebaut
        zeige(fracht);
        this.#ort('lysosom', fracht.position);
        this.frachtStoff.opacity = 1 - u;
    }
  }

  entferne() {
    this.gruppe.removeFromParent();
    for (const f of this.formen) f.dispose();
    for (const s of [this.gitterStoff, this.vesikelStoff, this.spaetStoff, this.frachtStoff, this.rezeptorStoff]) s.dispose();
  }
}
```

- [ ] **Step 5: Test laufen lassen, er muss bestehen** – `node --test tests/ablaeufe.test.mjs` → `pass 7`
- [ ] **Step 6: Commit** – „Abläufe Sekretion und Endozytose“

---

### Task 5: Steuerung und Erklärtafeln der Abläufe

**Files:** Create `src/bewegung.js`, `tests/bewegung.test.mjs`; Modify `src/teile.js`

- [ ] **Step 1: Test schreiben (`tests/bewegung.test.mjs`)**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { ladeZelleInNode } from './glb-laden.mjs';
import { ergaenzeKleinteile } from '../src/kleinteile.js';
import { teileMitochondrienAuf } from '../src/ablaeufe/mitochondrien.js';
import { ABLAEUFE, Bewegung } from '../src/bewegung.js';
import { TEILE } from '../src/teile.js';

const zelle = ergaenzeKleinteile(await ladeZelleInNode());
teileMitochondrienAuf(zelle);
zelle.updateMatrixWorld(true);
const zaehle = () => { let n = 0; zelle.traverse(() => { n++; }); return n; };

test('fünf Abläufe mit Kennzeichnung und Erklärtafel', () => {
  assert.deepEqual(ABLAEUFE.map((a) => a.id), ['sekretion', 'endozytose', 'kernporen', 'mitochondrien', 'zytosol']);
  for (const a of ABLAEUFE) {
    assert.ok(['Echtzeit', 'Zeitraffer', 'Zeitlupe', 'schematisch'].includes(a.tempo), a.id);
    assert.ok(TEILE[a.tafel]?.ablauf, a.tafel);
    assert.match(TEILE[a.tafel].text, /Echtes Tempo|schematisch/, `${a.id}: Tafel nennt das Tempo`);
  }
});

test('Schalter startet alle gewählten Abläufe; Abwählen und Ausschalten räumt auf', () => {
  const vorher = zaehle();
  const b = new Bewegung(zelle);
  assert.equal(b.anzeige().length, 0);
  b.setzeAn(true);
  assert.equal(b.anzeige().length, 5);
  for (let i = 0; i < 90; i++) b.aktualisiere(1 / 30);
  b.setzeGewaehlt('kernporen', false);
  assert.deepEqual(b.anzeige().map((a) => a.id), ['sekretion', 'endozytose', 'mitochondrien', 'zytosol']);
  assert.ok(b.anzeige().find((a) => a.id === 'sekretion').schritt);
  b.setzeAn(false);
  assert.equal(b.anzeige().length, 0);
  assert.equal(zaehle(), vorher);
  b.setzeAn(true);
  assert.ok(!b.anzeige().some((a) => a.id === 'kernporen'), 'Abwahl bleibt erhalten');
  b.setzeAn(false);
});

test('großer Zeitschritt wird begrenzt', () => {
  const b = new Bewegung(zelle);
  b.setzeAn(true);
  b.aktualisiere(5);
  const s = b.laufend.get('sekretion');
  assert.ok(s.t <= 0.1 + 1e-9);
  b.setzeAn(false);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/bewegung.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/bewegung.js` schreiben**

```js
import { Sekretion } from './ablaeufe/sekretion.js';
import { Endozytose } from './ablaeufe/endozytose.js';
import { Kernporen } from './ablaeufe/kernporen.js';
import { Mitochondrien } from './ablaeufe/mitochondrien.js';
import { Zytosol } from './ablaeufe/zytosol.js';

// Die Abläufe des Steckbriefs (Abschnitt 3) mit Kennzeichnung des Tempos und Erklärtafel (teile.js).
export const ABLAEUFE = Object.freeze([
  { id: 'sekretion', name: 'Sekretion', tempo: 'Zeitraffer', klasse: Sekretion, tafel: 'ablauf_sekretion' },
  { id: 'endozytose', name: 'Endozytose', tempo: 'Zeitraffer', klasse: Endozytose, tafel: 'ablauf_endozytose' },
  { id: 'kernporen', name: 'Kernporen', tempo: 'Zeitlupe', klasse: Kernporen, tafel: 'ablauf_kernporen' },
  { id: 'mitochondrien', name: 'Mitochondrien', tempo: 'Echtzeit', klasse: Mitochondrien, tafel: 'ablauf_mitochondrien' },
  { id: 'zytosol', name: 'Zytosol', tempo: 'schematisch', klasse: Zytosol, tafel: 'ablauf_zytosol' },
].map((a) => Object.freeze(a)));

const MAX_SCHRITT = 0.1; // Sekunden: nach einem Ruckler springt kein Ablauf

export class Bewegung {
  constructor(zelle) {
    this.zelle = zelle;
    this.an = false;
    this.gewaehlt = new Set(ABLAEUFE.map((a) => a.id));
    this.laufend = new Map();
  }

  setzeAn(an) {
    this.an = an;
    this.#abgleichen();
  }

  setzeGewaehlt(id, an) {
    if (an) this.gewaehlt.add(id);
    else this.gewaehlt.delete(id);
    this.#abgleichen();
  }

  #abgleichen() {
    for (const a of ABLAEUFE) {
      const soll = this.an && this.gewaehlt.has(a.id);
      const ablauf = this.laufend.get(a.id);
      if (soll && !ablauf) this.laufend.set(a.id, new a.klasse({ zelle: this.zelle }));
      if (!soll && ablauf) {
        ablauf.entferne();
        this.laufend.delete(a.id);
      }
    }
  }

  aktualisiere(dt) {
    const d = Math.min(Math.max(0, dt), MAX_SCHRITT);
    for (const ablauf of this.laufend.values()) ablauf.aktualisiere(d);
  }

  // Für die Anzeige: laufende Abläufe in fester Reihenfolge.
  anzeige() {
    return ABLAEUFE.filter((a) => this.laufend.has(a.id)).map((a) => ({
      id: a.id, name: a.name, tempo: a.tempo, tafel: a.tafel, schritt: this.laufend.get(a.id).schritt,
    }));
  }
}
```

- [ ] **Step 4: Ablauf-Tafeln in `src/teile.js`** – im Objekt `TEILE` nach dem Eintrag `membran_unten: { … },` einfügen:

```js
  // Bewegungsabläufe (Steckbrief Abschnitt 3; Tempi und Quellen: Recherche Abschnitt C und 10–12).
  ablauf_sekretion: {
    name: 'Sekretion',
    ablauf: true,
    text: 'Ein Vesikel schnürt sich vom rauen ER ab (Hülle **COPII**) und bringt Proteine zur **cis-Seite** des Golgi-Apparats. Von der **trans-Seite** fährt ein Vesikel an einem **Mikrotubulus** nach außen (Motorprotein **Kinesin**), durchquert den Aktinkortex, dockt an und **verschmilzt mit der Plasmamembran**: Der Inhalt tritt aus, die Vesikelmembran wird Teil der Plasmamembran.\n\n**Echtes Tempo:** Vesikel ca. 1 µm/s; der ganze Weg dauert 30–60 min. **Im Modell:** Die Fahrt am Mikrotubulus läuft in Echtzeit, ruckartig mit Pausen; der Gesamtweg ist ein Zeitraffer.',
    lehrplan: 'Endomembransystem, Exozytose',
    quelle: 'OS 4.4, 5.4; Alberts Kap. 13; BN 104711',
  },
  ablauf_endozytose: {
    name: 'Endozytose',
    ablauf: true,
    text: 'Eine **Clathrin**-Grube bildet sich an der Plasmamembran und schnürt sich als Vesikel ab (**Dynamin**). Das Vesikel wirft seine Hülle ab und verschmilzt mit einem **frühen Endosom**. Von dort kehren die Rezeptoren zur Membran zurück; die Fracht gelangt über **späte Endosomen** zu den **Lysosomen** und wird dort abgebaut.\n\n**Echtes Tempo:** Die Grube bildet sich in ca. 30–90 s. **Im Modell:** Zeitraffer in vier Schritten.',
    lehrplan: 'Endozytose, Kompartimentierung',
    quelle: 'OS 5.4; Alberts Kap. 13',
  },
  ablauf_kernporen: {
    name: 'Transport durch die Kernporen',
    ablauf: true,
    text: 'Durch die **Kernporenkomplexe** verlassen **mRNA** und **Untereinheiten der Ribosomen** den Kern; **Proteine** wie Histone gelangen hinein. Große Moleküle passieren nur mit Transportproteinen.\n\n**Echtes Tempo:** ca. 1000 Durchtritte pro Pore und Sekunde, ein einzelner Durchtritt dauert ca. 5–10 ms. **Im Modell:** stark verlangsamte Zeitlupe; nur wenige Poren sind aktiv.',
    lehrplan: 'Kompartimentierung, Proteinbiosynthese',
    quelle: 'Ribbeck & Görlich 2001 (EMBO J 20:1320); Cooper NBK9927',
  },
  ablauf_mitochondrien: {
    name: 'Bewegung der Mitochondrien',
    ablauf: true,
    text: 'Mitochondrien gleiten langsam entlang der Mikrotubuli, in beide Richtungen; viele stehen zeitweise still. Außerdem teilen sie sich und verschmelzen miteinander (im Modell noch nicht gezeigt).\n\n**Echtes Tempo:** ca. 0,1–1 µm/s; Teilung und Verschmelzung im Minutenbereich. **Im Modell:** Gleiten in Echtzeit, vereinfacht entlang der eigenen Längsachse.',
    lehrplan: null,
    quelle: 'OS 4.3; Alberts Kap. 14',
  },
  ablauf_zytosol: {
    name: 'Zittern im Zytosol',
    ablauf: true,
    text: 'Kleine Teilchen und freie Ribosomen zittern ständig ungerichtet hin und her (**Brown\'sche Bewegung**): Sie werden von den Molekülen ihrer Umgebung angestoßen. Eine gerichtete Kreisströmung wie in Pflanzenzellen gibt es in typischen Tierzellen nicht.\n\n**Im Modell:** dauerhaft und dezent; die Größe des Ausschlags ist schematisch.',
    lehrplan: 'Kompartimentierung',
    quelle: 'OS 4.3; Alberts',
  },
```

- [ ] **Step 5: Tests laufen lassen, sie müssen bestehen** – `npm test` → alle bestehen
- [ ] **Step 6: Commit** – „Steuerung der Bewegungen und Erklärtafeln der Abläufe“

---

### Task 6: Einbau in den Viewer

**Files:** Modify `index.html`, `src/styles.css`, `src/main.js`

- [ ] **Step 1: `index.html`** – im `<nav>` nach dem Namen-Knopf einfügen:

```html
          <span class="knopfpaar">
            <button id="bewegung" class="knopf" aria-pressed="false">Bewegung</button>
            <button id="bewegung-menue" class="knopf schmal" aria-expanded="false" aria-controls="bewegung-liste" aria-label="Abläufe auswählen">▾</button>
          </span>
```

und vor `<aside id="tafel" …>` einfügen:

```html
      <div id="bewegung-liste" class="bewegung-liste" hidden role="group" aria-label="Abläufe"></div>
      <ul id="ablaeufe" class="ablaeufe" aria-label="Laufende Bewegungen"></ul>
```

- [ ] **Step 2: `src/styles.css` anhängen**

```css
.knopfpaar { display: inline-flex; }
.knopfpaar .knopf:first-child { border-top-right-radius: 0; border-bottom-right-radius: 0; }
.knopfpaar .knopf.schmal { border-top-left-radius: 0; border-bottom-left-radius: 0; border-left: none; padding: 0; }

.bewegung-liste {
  position: absolute; right: 20px; top: 110px; z-index: 5; padding: 8px; border-radius: 12px;
  background: rgba(12, 16, 30, 0.95); border: 1px solid rgba(140, 165, 230, 0.35);
}
.bewegung-liste[hidden] { display: none; }
.bewegung-liste label { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 8px; cursor: pointer; }
.bewegung-liste input { width: 20px; height: 20px; accent-color: var(--akzent); }
.bewegung-liste .tempo { margin-left: auto; padding-left: 12px; }

.ablaeufe {
  position: absolute; left: 12px; bottom: 70px; margin: 0; padding: 0; list-style: none;
  display: flex; flex-direction: column; gap: 4px; max-width: min(300px, calc(100% - 24px));
}
.ablaeufe button {
  display: block; width: 100%; min-height: 36px; padding: 4px 10px; text-align: left; cursor: pointer;
  border-radius: 10px; border: 1px solid rgba(140, 165, 230, 0.25); background: var(--flaeche); font-size: 13px;
}
.ablaeufe small { display: block; color: var(--leise); font-size: 12px; }
.tempo {
  display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 6px; font-size: 11px;
  letter-spacing: 0.04em; background: rgba(127, 178, 255, 0.18); color: var(--akzent);
}
.tempo-Zeitraffer { background: rgba(255, 166, 58, 0.18); color: #ffc27a; }
.tempo-Zeitlupe { background: rgba(141, 255, 176, 0.16); color: #9dffbe; }
```

- [ ] **Step 3: `src/main.js` – Importe** nach `import { Tafel } from './tafel.js';` ergänzen:

```js
import { ABLAEUFE, Bewegung } from './bewegung.js';
import { teileMitochondrienAuf } from './ablaeufe/mitochondrien.js';
```

- [ ] **Step 4: Ablauf-Tafel ohne Hervorhebung** – in `waehle(teil)` die Zeile `hervor?.setze(teil);` ersetzen durch:

```js
  hervor?.setze(TEILE[teil]?.ablauf ? null : teil);
```

- [ ] **Step 5: Schalter, Menü, Anzeige** – nach dem Block `$('#leiste-klappen').addEventListener(…);` einfügen:

```js
// ---------------------------------------------------------------- Bewegungsabläufe
let bewegung = null;
let bewegungAn = !ruhig.matches; // bei „Bewegung reduzieren“ zunächst aus
const bewegungKnopf = $('#bewegung');
const menueKnopf = $('#bewegung-menue');
const liste = $('#bewegung-liste');
const anzeigeEl = $('#ablaeufe');
let letzteAnzeige = '';

function setzeBewegung(an) {
  bewegungAn = an;
  bewegungKnopf.setAttribute('aria-pressed', String(an));
  bewegung?.setzeAn(an);
}
bewegungKnopf.setAttribute('aria-pressed', String(bewegungAn));
bewegungKnopf.addEventListener('click', () => setzeBewegung(!bewegungAn));

for (const a of ABLAEUFE) {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = true;
  box.dataset.ablauf = a.id;
  const name = document.createElement('span');
  name.textContent = a.name;
  const tempo = document.createElement('span');
  tempo.className = `tempo tempo-${a.tempo}`;
  tempo.textContent = a.tempo;
  label.append(box, name, tempo);
  liste.append(label);
  box.addEventListener('change', () => {
    bewegung?.setzeGewaehlt(a.id, box.checked);
    if (box.checked && !bewegungAn) setzeBewegung(true);
  });
}
function zeigeMenue(offen) {
  liste.hidden = !offen;
  menueKnopf.setAttribute('aria-expanded', String(offen));
  if (offen) liste.style.top = `${menueKnopf.getBoundingClientRect().bottom + 6}px`;
}
menueKnopf.addEventListener('click', () => zeigeMenue(liste.hidden));
document.addEventListener('pointerdown', (e) => {
  if (!liste.hidden && !liste.contains(e.target) && e.target !== menueKnopf) zeigeMenue(false);
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') zeigeMenue(false); });

// Anzeige der laufenden Abläufe; nur neu aufbauen, wenn sich etwas geändert hat.
function zeigeAblaeufe() {
  const daten = bewegung ? bewegung.anzeige() : [];
  const schluessel = JSON.stringify(daten);
  if (schluessel === letzteAnzeige) return;
  letzteAnzeige = schluessel;
  anzeigeEl.replaceChildren(...daten.map((a) => {
    const li = document.createElement('li');
    const knopf = document.createElement('button');
    knopf.title = 'Erklärung zum Ablauf';
    const name = document.createElement('strong');
    name.textContent = a.name;
    const tempo = document.createElement('span');
    tempo.className = `tempo tempo-${a.tempo}`;
    tempo.textContent = a.tempo;
    knopf.append(name, tempo);
    if (a.schritt) {
      const schritt = document.createElement('small');
      schritt.textContent = a.schritt;
      knopf.append(schritt);
    }
    knopf.addEventListener('click', () => waehle(a.tafel));
    li.append(knopf);
    return li;
  }));
}
```

- [ ] **Step 6: Nach dem Laden** – im `.then((neu) => {` die Zeile `ergaenzeKleinteile(neu);` ersetzen durch:

```js
    ergaenzeKleinteile(neu);
    teileMitochondrienAuf(neu); // vor Hervorhebung und Antippen: jedes Mitochondrium ein eigenes Mesh
```

und nach `waehlbar = waehlbareTeile(neu);` einfügen:

```js
    bewegung = new Bewegung(neu);
    bewegung.setzeAn(bewegungAn);
```

- [ ] **Step 7: Schleife** – in `bild` nach `hervor?.aktualisiere(dt, ruhig.matches);` einfügen:

```js
  bewegung?.aktualisiere(dt);
```

und nach `zeigeStand(p);` einfügen:

```js
  zeigeAblaeufe();
```

- [ ] **Step 8: Anzeige über dem Maßstab, Schilder darüber** – in `groesse()` nach `massstabUnten = eng ? massstabEl.offsetHeight + 8 : 0;` einfügen:

```js
  const vp = viewport.getBoundingClientRect();
  anzeigeEl.style.bottom = `${vp.bottom - massstabEl.getBoundingClientRect().top + 8}px`;
```

und in `zeichneSchilder` die Zeile `const unten = h - $('.leiste').getBoundingClientRect().top + massstabUnten;` ersetzen durch:

```js
  const anzeigeOben = anzeigeEl.childElementCount ? anzeigeEl.getBoundingClientRect().top : Infinity;
  const unten = h - Math.min($('.leiste').getBoundingClientRect().top - massstabUnten, anzeigeOben - 8);
```

- [ ] **Step 9: Browsertest-Zugang** – in `window.__zelle = { … }` vor der schließenden Klammer ergänzen: `, get bewegung() { return bewegung; }`

- [ ] **Step 10: Tests und Build** – `npm test` → alle bestehen; `npm run build` → `✓ built`
- [ ] **Step 11: Commit** – „Viewer: Schalter Bewegung, Ablaufmenü und Anzeige“

---

### Task 7: Prüfung im Browser und Abschluss

- [ ] **Step 1:** Konsole ohne Fehler; Bewegung ist beim Start an.
- [ ] **Step 2:** Geschlossene Zelle: Ribosomen zittern dezent, einzelne Mitochondrien gleiten langsam, an den Kernporen treten Teilchen aus und ein. Das Sekretionsvesikel fährt vom ER über den Golgi-Apparat ruckartig zur Membran und verschmilzt; die Endozytose läuft unter der oberen Membran.
- [ ] **Step 3:** Anzeige unten links: fünf Einträge mit Kennzeichnung; Schritttexte wechseln. Ein Eintrag öffnet die Tafel mit „Echtes Tempo“, ohne Hervorhebung.
- [ ] **Step 4:** Menü: Kernporen abwählen → Teilchen verschwinden, Eintrag fehlt. Bewegung aus → alles steht in Ruhelage, Anzeige leer.
- [ ] **Step 5:** Stapel: Abläufe laufen weiter, Vesikel zwischen den Schichten sichtbar; Namen an: Schilder enden über der Anzeige.
- [ ] **Step 6:** Mitochondrium antippen funktioniert weiter (einzelne Meshes); Tablet 768 × 1024: Anzeige, Menü, Knöpfe ≥ 44 px; danach `preset: "desktop"`.
- [ ] **Step 7:** Abweichungen notieren; Commit und Push – „Plan 5 im Browser geprüft“

---

## Abweichungen bei der Umsetzung

- **teileAuf-Test:** Der Mittelpunkt eines Teils ist das Mittel seiner Ecken, bei einer UV-Kugel also nicht genau ihr Formmittelpunkt. Der Test prüft deshalb den Mittelpunkt der Hülle (Box), nicht die Position.
- **cis-Punkt der Sekretion:** Gewählt wird auf der kernzugewandten Hälfte des Golgi-Apparats der Punkt, dem das raue ER am nächsten kommt. Im Modell sind das 2,9 µm (statt erwartet < 2,5). Das Vesikel überbrückt diesen Abstand; die Testschwelle ist 3,5.
- **Vesikel leuchten stärker** (Sekretion: Ø 0,24 statt 0,22, Leuchtstärke 1,8; Endozytose: Leuchtstärke 1,6): Bei ganzer Zelle waren sie sonst nicht von den ruhenden Bläschen zu unterscheiden.
- **Kernporen ohne Schritttext** in der Anzeige: Der feste Satz stand dauerhaft da und kostete Platz; er steht in der Tafel.
- **Anzeige rechts statt unten links:** Unten links (und als Reihe über der Leiste) nahm sie im Stapel der Schilderspalte und dem Modell zu viel Höhe; die Schilder rutschten in den Kopf. Jetzt: Zoomknöpfe nebeneinander rechts unter dem Kopf, darunter die Anzeige (Zeilen ≥ 44 px), bei offener Erklärtafel ausgeblendet. Die Tafel beginnt unter den Zoomknöpfen und reicht bis 16 px an den rechten Rand. `legeAus()` bündelt die Lage von Maßstab, Hinweis, Zoomknöpfen, Anzeige und Tafel.
- **Bildverschiebung bei offener Tafel** erst ab 50 % freier Breite links (vorher 45 %), weil die Tafel jetzt weiter rechts sitzt; im Hochformat bleibt das Bild stehen.
- **Browsertest-Hilfe** `window.__zelle.bildpunkt(v)` (Bildschirmpunkt eines Punktes im Zellraum).
- Geprüft im Browser (Desktop 1024 × 768 und Tablet 768 × 1024): Abläufe laufen, Schritttexte wechseln; Menü wählt einzelne Abläufe ab; „Bewegung“ aus räumt alles weg; Eintrag öffnet die Ablauf-Tafel ohne Hervorhebung; Stapel mit Namen ohne Überschneidung; Mitochondrien weiter antippbar; Knöpfe 44 px; keine Konsolenfehler außer der Vite-Neuladeverbindung. Der eingebaute Browser zeichnet bei verdecktem Fenster keine Bilder; die Bewegung wurde deshalb über `__zelle.bewegung` gezielt vorgespult und in Standbildern geprüft, nicht als flüssige Animation. Auf einem echten Gerät noch nicht angesehen.
