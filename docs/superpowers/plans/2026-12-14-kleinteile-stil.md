# Tierische Zelle – Plan 3: Zytoskelett, Kleinteile, Leuchten, Maßstab – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Zelle bekommt das echte Zytoskelett (Mikrotubuli, Intermediärfilamente, Aktinkortex), Ribosomen (am rauen ER, an der Kernhülle, frei), die Glykokalyx, einen abschaltbaren Leuchteffekt und einen Maßstabsbalken.

**Architecture:** Filamente und Kleinteile entstehen im Viewer, nicht in Blender. Ihre Bahnen sind später die Schienen der Bewegungsabläufe (Plan 5), und Tausende Ribosomen sind als Instanzen viel kleiner als in der Datei. `zytoskelett.js` baut die Filamente aus Lagedaten (`lage.js`). `kleinteile.js` setzt nach dem Laden Ribosomen auf die Oberflächen des Blender-Modells (MeshSurfaceSampler) und hängt jedes Teil an die Schicht, zu der es gehört. Leuchten über EffectComposer + UnrealBloomPass; ein Bildzeitmesser schaltet es auf schwachen Geräten ab.

**Tech Stack:** three 0.180 (MeshSurfaceSampler, BufferGeometryUtils, EffectComposer, UnrealBloomPass, OutputPass, GLTFLoader auch in Node), `node:test`.

**Grundlagen:** Entwurf `docs/superpowers/specs/2026-12-14-tierzelle-design.md` (Bauschritt 4); Maße und Regeln: `docs/steckbrief-tierzelle.md` (Schichten 1 und 2, Abschnitt Maßstab).

**Nicht in diesem Plan:** Erklärtafeln und Antippen (Plan 4), Bewegungen (Plan 5), Cristae und Detailansichten (Plan 6).

## Fachliche Festlegungen

| Teil | Darstellung | Steckbrief |
|---|---|---|
| Mikrotubuli | 40 Röhren, Ø 0,07, wachsen aus dem perizentriolären Material, lenken um den Kern herum, enden unter der Membran; Farbe wie die Zentriolen (gleicher Baustoff) | Ø 0,05–0,08, vom Zentrosom zur Peripherie, Röhren |
| Intermediärfilamente | 26 wellige Fäden, Ø 0,032, vom Kern zur Membran | lockeres Netz vom Kern zur Membran |
| Aktinkortex | feines Liniennetz direkt unter der Membran, gehört zur Membranschicht (er ist an ihr verankert) | feines Netz direkt unter der Membran |
| Ribosomen | große + kleine Untereinheit, ca. 0,12 lang; 1500 am rauen ER, 500 außen an der Kernhülle, 500 frei; gebundene mit der großen Untereinheit an der Membran; alle gleich gestaltet | 0,08–0,12; freie und gebundene gleich gebaut; äußere Kernmembran trägt Ribosomen |
| Glykokalyx | 700 verzweigte Zuckerketten je Membranhälfte, **nur außen** | feiner Saum nur außen |

Alle Teile der Schicht Zytoskelett bleiben zwischen y = −2,2 und +2,2, damit die Schicht im Stapel flacher als 5,2 bleibt.

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/zufall.js` | `zufall(seed)` (aus `platzhalter.js` verschoben, dort weiter exportiert) |
| `src/lage.js` | Lage von Membran, Kern, Zentrosom im Viewer; Ellipsoid-Hilfen |
| `src/zytoskelett.js` | Bahnen und Röhren der Mikrotubuli und Intermediärfilamente |
| `src/kleinteile.js` | Ribosomen, Aktinkortex, Glykokalyx am geladenen Modell |
| `src/massstab.js` | Länge des Maßstabsbalkens |
| `src/leistung.js` | Bildzeitmesser für die Leuchten-Abschaltung |
| `tests/glb-laden.mjs` | Hilfe: lädt `zelle.glb` mit three.js in Node (kein Test) |
| `src/main.js`, `index.html`, `src/styles.css`, `vite.config.js` | Einbau |

---

### Task 1: Zufall und Lage

**Files:** Create `src/zufall.js`, `src/lage.js`; Modify `src/platzhalter.js`, `tests/glb.test.mjs`

- [ ] **Step 1: Test anhängen (`tests/glb.test.mjs`)** – Import oben ergänzen und Test anhängen:

```js
import { KERN, ZENTROSOM } from '../src/lage.js';
```

```js
test('Lage im Viewer (lage.js) passt zum Modell', () => {
  const mitte = (name) => { const { min, max } = getBounds(knoten(name)); return min.map((v, i) => (v + max[i]) / 2); };
  const k = mitte('kern_huelle_aussen');
  KERN.mitte.forEach((v, i) => assert.ok(Math.abs(k[i] - v) < 0.1, `Kern Achse ${i}: ${k[i]}`));
  // build_zelle.py: PCM-Kugel bei ZENTROSOM + (0,2; 0; −0,15) in Blender = (0,2; −0,15; 0) in three.js
  const pcm = mitte('pcm');
  [0.2, -0.15, 0].forEach((d, i) => assert.ok(Math.abs(pcm[i] - (ZENTROSOM[i] + d)) < 0.05, `Zentrosom Achse ${i}`));
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/glb.test.mjs` → FAIL, `Cannot find module` … `lage.js`

- [ ] **Step 3: `src/zufall.js` schreiben**

```js
// Wiederholbarer Zufall (mulberry32): jede Ladung zeigt dieselbe Zelle.
export function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

- [ ] **Step 4: `src/lage.js` schreiben**

```js
// Lage der großen Teile im Viewer (three.js: y oben, 1 = 1 µm), umgerechnet aus model/build_zelle.py:
// Blender (x, y, z) → three.js (x, z, −y). tests/glb.test.mjs prüft, dass Modell und Lage übereinstimmen.
export const MEMBRAN = Object.freeze({ radius: 9.5, halbhoehe: 3.6 });
export const KERN = Object.freeze({ mitte: Object.freeze([-2, 0, -0.5]), radien: Object.freeze([3.75, 2.4, 3.75]) });
export const ZENTROSOM = Object.freeze([2.6, 0.4, 1.4]);
// Teile der Schicht Zytoskelett bleiben zwischen −ZYTO_HOEHE und +ZYTO_HOEHE (Ribosomen 0,2 mehr),
// damit die Schicht im Stapel flacher bleibt als der Stapelabstand.
export const ZYTO_HOEHE = 2.0;

// Ellipsoid-Abstand: < 1 innen, 1 auf der Fläche, > 1 außen. p: { x, y, z }.
export function ellipsoidWert(p, mitte, radien) {
  const x = (p.x - mitte[0]) / radien[0];
  const y = (p.y - mitte[1]) / radien[1];
  const z = (p.z - mitte[2]) / radien[2];
  return Math.sqrt(x * x + y * y + z * z);
}

export function kernWert(p) {
  return ellipsoidWert(p, KERN.mitte, KERN.radien);
}

// true, wenn p mindestens etwa 'rand' innerhalb der (ungewellten) Plasmamembran liegt.
export function imZellinneren(p, rand = 0) {
  const r = MEMBRAN.radius - rand;
  return ellipsoidWert(p, [0, 0, 0], [r, MEMBRAN.halbhoehe - rand, r]) <= 1;
}
```

- [ ] **Step 5: `src/platzhalter.js`: `zufall` durch Import ersetzen** – den Block von `// Wiederholbarer Zufall (mulberry32)` bis zur schließenden `}` der Funktion `zufall` ersetzen durch:

```js
import { zufall } from './zufall.js';
export { zufall };
```

- [ ] **Step 6: Tests** – `npm test` → alle bestehen (45)

- [ ] **Step 7: Commit** – „Lage der Organellen im Viewer, Zufall als eigenes Modul“

---

### Task 2: Zytoskelett

**Files:** Create `src/zytoskelett.js`, `tests/zytoskelett.test.mjs`; Modify `src/platzhalter.js`

- [ ] **Step 1: Test schreiben (`tests/zytoskelett.test.mjs`)**

```js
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
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/zytoskelett.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/zytoskelett.js` schreiben**

```js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KERN, ZENTROSOM, ZYTO_HOEHE, imZellinneren, kernWert } from './lage.js';
import { zufall } from './zufall.js';

// Zytoskelett der Schicht 2 (ohne Aktinkortex, der gehört zur Membran: kleinteile.js).
// Steckbrief: Mikrotubuli Ø 0,05–0,08 als Röhren vom Zentrosom zur Peripherie;
// Intermediärfilamente als lockeres Netz vom Kern zur Membran. Beide stark vergrößert und ausgedünnt.
const SAAT = 20261215;
export const FILAMENTE = Object.freeze({
  // Gleiche Farbe wie die Zentriolen: Diese bestehen ebenfalls aus Mikrotubuli.
  mikrotubuli: Object.freeze({ anzahl: 40, radius: 0.035, farbe: 0xf5c542 }),
  intermediaer: Object.freeze({ anzahl: 26, radius: 0.016, farbe: 0x8fe9d6 }),
});
const KERN_ABSTAND = 1.12; // Filamente bleiben außerhalb dieses Vielfachen der Kernradien (dort liegt das raue ER)
const RAND = 0.45; // Filamente enden so weit innerhalb der Membran

// Liegt q näher am Kern als KERN_ABSTAND, wird es waagerecht auf diese Fläche geschoben (die Höhe bleibt,
// so wirkt die Höhenbegrenzung weiter). Rückgabe: waagerechte Flächennormale oder null.
function umKernHerum(q) {
  if (kernWert(q) >= KERN_ABSTAND) return null;
  const [mx, my, mz] = KERN.mitte;
  const [a, b, c] = KERN.radien;
  const x = q.x - mx;
  const z = q.z - mz;
  const y = (q.y - my) / b; // |y| ≤ ZYTO_HOEHE / b < KERN_ABSTAND
  const waagerecht = Math.sqrt((x / a) ** 2 + (z / c) ** 2);
  const s = Math.sqrt(KERN_ABSTAND ** 2 - y * y) / Math.max(waagerecht, 1e-6);
  q.x = mx + x * s;
  q.z = mz + z * s;
  return new THREE.Vector3((x * s) / (a * a), 0, (z * s) / (c * c)).normalize();
}

// Ein Filament als Punktfolge: wandert von start in richtung, wackelt, zieht leicht nach außen,
// gleitet am Kern vorbei, bleibt in der Schichthöhe und endet vor der Membran.
function wandere(start, richtung, r, { schritt, wackeln, sog, maxSchritte }) {
  const p = start.clone();
  const d = richtung.clone().normalize();
  const pfad = [p.clone()];
  const aussen = new THREE.Vector3();
  for (let i = 0; i < maxSchritte; i++) {
    d.x += (r() - 0.5) * wackeln;
    d.z += (r() - 0.5) * wackeln;
    d.y += (r() - 0.5) * wackeln * 0.4;
    aussen.set(p.x, 0, p.z);
    if (aussen.lengthSq() > 1e-6) d.addScaledVector(aussen.normalize(), sog);
    d.normalize();
    const q = p.clone().addScaledVector(d, schritt);
    if (Math.abs(q.y) > ZYTO_HOEHE) {
      q.y = Math.sign(q.y) * ZYTO_HOEHE;
      d.y *= -0.5;
      d.normalize();
    }
    const n = umKernHerum(q);
    if (n) {
      d.addScaledVector(n, -d.dot(n));
      if (d.lengthSq() < 1e-6) d.set(-n.z, 0, n.x);
      d.normalize();
    }
    if (!imZellinneren(q, RAND)) break;
    p.copy(q);
    pfad.push(p.clone());
  }
  return pfad;
}

export function mikrotubuliPfade(r = zufall(SAAT)) {
  const { anzahl } = FILAMENTE.mikrotubuli;
  const zentrum = new THREE.Vector3(...ZENTROSOM);
  return Array.from({ length: anzahl }, (_, i) => {
    const w = ((i + r()) / anzahl) * Math.PI * 2;
    const d = new THREE.Vector3(Math.cos(w), (r() - 0.5) * 0.6, Math.sin(w)).normalize();
    // Beginn im perizentriolären Material: von dort wachsen Mikrotubuli aus.
    const start = zentrum.clone().addScaledVector(d, 0.45);
    return wandere(start, d, r, { schritt: 0.35, wackeln: 0.1, sog: 0.04, maxSchritte: 90 });
  });
}

export function intermediaerPfade(r = zufall(SAAT + 1)) {
  const { anzahl } = FILAMENTE.intermediaer;
  const [mx, my, mz] = KERN.mitte;
  const [a, b, c] = KERN.radien;
  return Array.from({ length: anzahl }, (_, i) => {
    const w = ((i + r()) / anzahl) * Math.PI * 2;
    const hoehe = (r() - 0.5) * 3; // −1,5 … 1,5
    const f = Math.sqrt(KERN_ABSTAND ** 2 - (hoehe / b) ** 2);
    const start = new THREE.Vector3(mx + a * f * Math.cos(w), my + hoehe, mz + c * f * Math.sin(w));
    const d = new THREE.Vector3(Math.cos(w), (r() - 0.5) * 0.3, Math.sin(w));
    return wandere(start, d, r, { schritt: 0.4, wackeln: 0.5, sog: 0.06, maxSchritte: 60 });
  });
}

function roehren(name, pfade, { radius, farbe }) {
  const teile = pfade
    .filter((p) => p.length >= 3)
    .map((p) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), p.length * 3, radius, 6, false));
  const stoff = new THREE.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: 0.35, roughness: 0.45 });
  const mesh = new THREE.Mesh(mergeGeometries(teile), stoff);
  mesh.name = name;
  return mesh;
}

export function baueZytoskelett() {
  return [
    roehren('mikrotubuli', mikrotubuliPfade(), FILAMENTE.mikrotubuli),
    roehren('intermediaerfilamente', intermediaerPfade(), FILAMENTE.intermediaer),
  ];
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen** – `node --test tests/zytoskelett.test.mjs` → `pass 6`. Scheitert „erreichen die Membran“, `sog` erhöhen (nicht die Prüfung lockern).

- [ ] **Step 5: Platzhalter nutzt das echte Zytoskelett** – in `src/platzhalter.js` Import ergänzen

```js
import { baueZytoskelett } from './zytoskelett.js';
```

den Eintrag `zytoskelett: (r) => { … },` in `BAU` ersetzen durch

```js
  // Das Zytoskelett entsteht immer im Viewer, auch zum geladenen Blender-Modell (dort ist die Schicht leer).
  zytoskelett: () => baueZytoskelett(),
```

und die nun unbenutzte Funktion `stab` (mit ihrem Kommentar) löschen.

- [ ] **Step 6: Tests** – `npm test` → alle bestehen (51)

- [ ] **Step 7: Commit** – „Zytoskelett: Mikrotubuli und Intermediärfilamente“

---

### Task 3: Ribosomen, Aktinkortex, Glykokalyx

**Files:** Create `src/kleinteile.js`, `tests/glb-laden.mjs`, `tests/kleinteile.test.mjs`

- [ ] **Step 1: Hilfe `tests/glb-laden.mjs` schreiben** (Name endet nicht auf `.test.mjs`, wird also nicht als Test ausgeführt)

```js
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ordneSchichten } from '../src/modell.js';
import { baueSchicht } from '../src/platzhalter.js';

// Lädt public/models/zelle.glb mit three.js in Node und ordnet die Schichten wie der Viewer.
export async function ladeZelleInNode() {
  const datei = readFileSync(fileURLToPath(new URL('../public/models/zelle.glb', import.meta.url)));
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(datei.buffer.slice(datei.byteOffset, datei.byteOffset + datei.byteLength), '');
  return ordneSchichten(gltf.scene, baueSchicht).zelle;
}
```

- [ ] **Step 2: Test schreiben (`tests/kleinteile.test.mjs`)**

```js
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
    const treffer = (p) => {
      strahl.set(new THREE.Vector3(), p.clone().normalize());
      return strahl.intersectObject(huelle).map((t) => t.distance);
    };
    for (const p of jedes(eckpunkte(teil(id, 'aktinkortex')), 40)) {
      const t = treffer(p);
      assert.ok(t.length && t[0] > p.length(), `${id}: Kortexpunkt außerhalb`);
    }
    const spitzen = eckpunkte(teil(id, 'glykokalyx')).filter((_, i) => i % 6 === 1);
    for (const p of jedes(spitzen, 15)) {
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
```

- [ ] **Step 3: Test laufen lassen, er muss scheitern** – `node --test tests/kleinteile.test.mjs` → FAIL, `Cannot find module` … `kleinteile.js`

- [ ] **Step 4: `src/kleinteile.js` schreiben**

```js
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KERN, MEMBRAN, ZYTO_HOEHE, imZellinneren, kernWert } from './lage.js';
import { zufall } from './zufall.js';

// Kleinteile am geladenen Modell: Ribosomen (Instanzen), Aktinkortex und Glykokalyx (Linien).
// Jedes Teil hängt an der Schicht, zu der es fachlich gehört, und fährt beim Öffnen mit ihr.
// Steckbrief: Ribosomen 0,08–0,12 (stark vergrößert), einige Hundert statt Millionen;
// Glykokalyx nur außen; Aktin als feines Netz direkt unter der Membran.
const SAAT = 20261216;
export const KLEINTEILE = Object.freeze({
  ribosomenRer: 1500,
  ribosomenKern: 500,
  ribosomenFrei: 500,
  freiAbstand: 0.4, // freie Ribosomen halten so viel Abstand zu allen Organellen
  kortexPunkte: 1400,
  kortexNachbarn: 3,
  kortexReichweite: 0.8,
  glykokalyx: 700,
});
const FARBE = Object.freeze({ ribosom: 0xdfe8ff, aktin: 0xff6b8a, glykokalyx: 0xd6f5a3 });
const ORGANELLEN = ['kern', 'rer', 'ser', 'golgi', 'mitochondrien', 'blaeschen', 'zentrosom'];
const OBEN = new THREE.Vector3(0, 1, 0);

// Matrix, die Koordinaten von 'von' in die von 'nach' umrechnet (beide hängen im selben Baum).
function matrixZwischen(von, nach) {
  von.updateWorldMatrix(true, false);
  nach.updateWorldMatrix(true, false);
  return new THREE.Matrix4().copy(nach.matrixWorld).invert().multiply(von.matrixWorld);
}

// Zufällige Punkte (nach Fläche gewichtet) auf mesh, in Koordinaten von 'raum', mit Flächennormale.
// filter(p, n) wählt z. B. nur die Außenseite einer Membran.
export function oberflaechenPunkte(mesh, raum, anzahl, r, filter = () => true) {
  const m = matrixZwischen(mesh, raum);
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const sampler = new MeshSurfaceSampler(mesh).setRandomGenerator(r).build();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const punkte = [];
  for (let versuch = 0; punkte.length < anzahl && versuch < anzahl * 20; versuch++) {
    sampler.sample(p, n);
    const pr = p.clone().applyMatrix4(m);
    const nr = n.clone().applyMatrix3(nm).normalize();
    if (filter(pr, nr)) punkte.push({ p: pr, n: nr });
  }
  return punkte;
}

// Ribosom: große und kleine Untereinheit auf der y-Achse (kleine oben), etwa 0,12 lang.
let ribosomForm = null;
let ribosomStoff = null;
function ribosomen(name, gruppe, raum, lagen) {
  ribosomForm ??= mergeGeometries([
    new THREE.IcosahedronGeometry(0.045, 0),
    new THREE.IcosahedronGeometry(0.032, 0).translate(0, 0.05, 0),
  ]);
  ribosomStoff ??= new THREE.MeshStandardMaterial({ color: FARBE.ribosom, emissive: FARBE.ribosom, emissiveIntensity: 0.4, roughness: 0.5 });
  const m = new THREE.InstancedMesh(ribosomForm, ribosomStoff, lagen.length);
  m.name = name;
  const zuGruppe = matrixZwischen(raum, gruppe);
  const e = new THREE.Matrix4();
  const eins = new THREE.Vector3(1, 1, 1);
  lagen.forEach(({ p, q }, i) => m.setMatrixAt(i, e.compose(p, q, eins).premultiply(zuGruppe)));
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingBox();
  m.computeBoundingSphere();
  gruppe.add(m);
  return m;
}

// Gebundenes Ribosom: große Untereinheit an der Membran, kleine zeigt ins Zytosol.
const gebunden = ({ p, n }) => ({
  p: p.clone().addScaledVector(n, 0.045),
  q: new THREE.Quaternion().setFromUnitVectors(OBEN, n),
});

// Raster aller Organellen-Eckpunkte für die Abstandsprüfung der freien Ribosomen.
function organellenRaster(zelle) {
  const g = KLEINTEILE.freiAbstand;
  const zellen = new Map();
  const schluessel = (x, y, z) => `${Math.floor(x / g)},${Math.floor(y / g)},${Math.floor(z / g)}`;
  const v = new THREE.Vector3();
  for (const id of ORGANELLEN) {
    zelle.getObjectByName(id)?.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      const m = matrixZwischen(o, zelle);
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        const k = schluessel(v.x, v.y, v.z);
        if (!zellen.has(k)) zellen.set(k, []);
        zellen.get(k).push(v.x, v.y, v.z);
      }
    });
  }
  // true, wenn eine Organelle näher als 'abstand' (≤ Rastergröße) an p liegt.
  return (p, abstand) => {
    const [ix, iy, iz] = [p.x, p.y, p.z].map((w) => Math.floor(w / g));
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const liste = zellen.get(`${ix + dx},${iy + dy},${iz + dz}`);
      if (!liste) continue;
      for (let i = 0; i < liste.length; i += 3) {
        const a = liste[i] - p.x, b = liste[i + 1] - p.y, c = liste[i + 2] - p.z;
        if (a * a + b * b + c * c < abstand * abstand) return true;
      }
    }
    return false;
  };
}

function freieRibosomen(zelle, r) {
  const belegt = organellenRaster(zelle);
  const lagen = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < 200000 && lagen.length < KLEINTEILE.ribosomenFrei; i++) {
    p.set((r() * 2 - 1) * MEMBRAN.radius, (r() * 2 - 1) * (ZYTO_HOEHE + 0.2), (r() * 2 - 1) * MEMBRAN.radius);
    if (!imZellinneren(p, 0.4) || kernWert(p) < 1.1 || belegt(p, KLEINTEILE.freiAbstand)) continue;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.283, r() * 6.283, r() * 6.283));
    lagen.push({ p: p.clone(), q });
  }
  return lagen;
}

function linien(name, punkte, farbe, deckkraft, gruppe, raum) {
  const geo = new THREE.BufferGeometry().setFromPoints(punkte);
  geo.applyMatrix4(matrixZwischen(raum, gruppe));
  const obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: farbe, transparent: true, opacity: deckkraft, depthWrite: false }));
  obj.name = name;
  obj.renderOrder = 1;
  gruppe.add(obj);
  return obj;
}

// Feines Netz knapp innerhalb der Membran: jeder Punkt verbindet sich mit seinen nächsten Nachbarn.
function aktinkortex(huelle, gruppe, zelle, r) {
  const punkte = oberflaechenPunkte(huelle, zelle, KLEINTEILE.kortexPunkte, r, (p, n) => n.dot(p) < 0)
    .map(({ p, n }) => p.addScaledVector(n, 0.05));
  const reichweite2 = KLEINTEILE.kortexReichweite ** 2;
  const gesehen = new Set();
  const strecken = [];
  for (let i = 0; i < punkte.length; i++) {
    const nahe = [];
    for (let j = 0; j < punkte.length; j++) {
      const d = punkte[i].distanceToSquared(punkte[j]);
      if (j !== i && d < reichweite2) nahe.push([d, j]);
    }
    nahe.sort((a, b) => a[0] - b[0]);
    for (const [, j] of nahe.slice(0, KLEINTEILE.kortexNachbarn)) {
      const k = i < j ? `${i},${j}` : `${j},${i}`;
      if (gesehen.has(k)) continue;
      gesehen.add(k);
      strecken.push(punkte[i], punkte[j]);
    }
  }
  return linien('aktinkortex', strecken, FARBE.aktin, 0.55, gruppe, zelle);
}

// Verzweigte Zuckerketten auf der Außenseite: Stamm und zwei Äste (6 Punkte je Kette, Spitze an Stelle 2).
function glykokalyx(huelle, gruppe, zelle, r) {
  const strecken = [];
  for (const { p, n } of oberflaechenPunkte(huelle, zelle, KLEINTEILE.glykokalyx, r, (p, n) => n.dot(p) > 0)) {
    const L = 0.12 + 0.06 * r();
    const t = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize();
    const ast = p.clone().addScaledVector(n, 0.55 * L);
    strecken.push(p, p.clone().addScaledVector(n, L));
    for (const s of [1, -1]) strecken.push(ast, ast.clone().addScaledVector(n, 0.35 * L).addScaledVector(t, s * 0.3 * L));
  }
  return linien('glykokalyx', strecken, FARBE.glykokalyx, 0.75, gruppe, zelle);
}

// Ergänzt alle Kleinteile; Teile, deren Grundform fehlt (Platzhalter-Zelle), werden übersprungen.
export function ergaenzeKleinteile(zelle, r = zufall(SAAT)) {
  zelle.updateMatrixWorld(true);
  const schicht = (id) => zelle.getObjectByName(id);
  const er = zelle.getObjectByName('raues_er');
  if (er) ribosomen('ribosomen_rer', schicht('rer'), zelle, oberflaechenPunkte(er, zelle, KLEINTEILE.ribosomenRer, r).map(gebunden));
  const huelle = zelle.getObjectByName('kern_huelle_aussen');
  if (huelle) {
    const mitte = new THREE.Vector3(...KERN.mitte);
    const aussen = (p, n) => n.dot(p.clone().sub(mitte)) > 0;
    ribosomen('ribosomen_kernhuelle', schicht('kern'), zelle, oberflaechenPunkte(huelle, zelle, KLEINTEILE.ribosomenKern, r, aussen).map(gebunden));
  }
  ribosomen('ribosomen_frei', schicht('zytoskelett'), zelle, freieRibosomen(zelle, r));
  for (const id of ['membran_oben', 'membran_unten']) {
    const membran = zelle.getObjectByName(`${id}_huelle`);
    if (!membran) continue;
    aktinkortex(membran, schicht(id), zelle, r);
    glykokalyx(membran, schicht(id), zelle, r);
  }
  return zelle;
}
```

- [ ] **Step 5: Test laufen lassen, er muss bestehen** – `node --test tests/kleinteile.test.mjs` → `pass 6`

- [ ] **Step 6: Commit** – „Ribosomen, Aktinkortex und Glykokalyx am Modell“

---

### Task 4: Maßstab und Bildzeitmesser

**Files:** Create `src/massstab.js`, `src/leistung.js`, `tests/massstab.test.mjs`, `tests/leistung.test.mjs`

- [ ] **Step 1: Tests schreiben**

`tests/massstab.test.mjs`:
```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { massstab, bildpunkteProMikrometer } from '../src/massstab.js';

test('Bildpunkte je µm aus Bildhöhe, Blickwinkel und Entfernung', () => {
  assert.ok(Math.abs(bildpunkteProMikrometer(1000, 90, 5) - 100) < 1e-9);
});

test('runde Länge, höchstens 160 Bildpunkte', () => {
  assert.deepEqual(massstab(20), { um: 5, px: 100, text: '5 µm' });
  assert.equal(massstab(100).um, 1);
  assert.equal(massstab(400).text, '0,2 µm');
});

test('Balken bleibt bei jeder Vergrößerung zwischen 60 und 160 Bildpunkten', () => {
  for (let f = 3.2; f <= 800; f *= 1.07) {
    const { px } = massstab(f);
    assert.ok(px >= 60 && px <= 160, `${f}: ${px}`);
  }
});
```

`tests/leistung.test.mjs`:
```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bildzeitmesser } from '../src/leistung.js';

const melde = (m, ms, mal) => { let r = null; for (let i = 0; i < mal; i++) r = m.melde(ms) ?? r; return r; };

test('Aufwärmbilder zählen nicht, schnelles Gerät ist gut', () => {
  const m = new Bildzeitmesser({ aufwaermen: 10, proben: 20, grenze: 34 });
  assert.equal(melde(m, 200, 10), null);
  assert.equal(melde(m, 16, 20), 'gut');
  assert.equal(m.urteil, 'gut');
});

test('langsames Gerät ist schwach; das Urteil kommt genau einmal', () => {
  const m = new Bildzeitmesser({ aufwaermen: 0, proben: 20, grenze: 34 });
  assert.equal(melde(m, 50, 19), null);
  assert.equal(m.melde(50), 'schwach');
  assert.equal(m.melde(50), null);
  assert.equal(m.urteil, 'schwach');
});

test('einzelne Ruckler entscheiden nicht (Median)', () => {
  const m = new Bildzeitmesser({ aufwaermen: 0, proben: 20, grenze: 34 });
  melde(m, 16, 15);
  assert.equal(melde(m, 300, 5), 'gut');
});
```

- [ ] **Step 2: Tests laufen lassen, sie müssen scheitern** – `node --test tests/massstab.test.mjs tests/leistung.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/massstab.js` schreiben**

```js
const LAENGEN = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1]; // µm; benachbarte Werte höchstens 2,5-fach

// Bildpunkte je µm in der Entfernung des Drehpunkts (perspektivische Kamera, Bildhöhe in CSS-Pixeln).
export function bildpunkteProMikrometer(hoehePx, fovGrad, entfernung) {
  return hoehePx / (2 * entfernung * Math.tan((fovGrad * Math.PI) / 360));
}

// Längste runde Länge, deren Balken höchstens max Bildpunkte lang ist.
export function massstab(pxProUm, max = 160) {
  const um = LAENGEN.find((l) => l * pxProUm <= max) ?? LAENGEN.at(-1);
  return { um, px: um * pxProUm, text: `${String(um).replace('.', ',')} µm` };
}
```

- [ ] **Step 4: `src/leistung.js` schreiben**

```js
// Misst nach dem Start die Bildzeiten und urteilt einmal, ob das Gerät den Leuchteffekt flüssig schafft.
// melde(ms) gibt das Urteil ('gut' | 'schwach') genau in dem Aufruf zurück, in dem es fällt, sonst null.
export class Bildzeitmesser {
  constructor({ aufwaermen = 30, proben = 60, grenze = 34 } = {}) {
    Object.assign(this, { aufwaermen, proben, grenze });
    this.gesehen = 0;
    this.zeiten = [];
    this.urteil = null;
  }

  melde(ms) {
    if (this.urteil) return null;
    this.gesehen++;
    if (this.gesehen <= this.aufwaermen) return null;
    this.zeiten.push(ms);
    if (this.zeiten.length < this.proben) return null;
    const sortiert = [...this.zeiten].sort((a, b) => a - b);
    this.urteil = sortiert[Math.floor(sortiert.length / 2)] > this.grenze ? 'schwach' : 'gut';
    return this.urteil;
  }
}
```

- [ ] **Step 5: Tests laufen lassen, sie müssen bestehen** – `node --test tests/massstab.test.mjs tests/leistung.test.mjs` → `pass 6`

- [ ] **Step 6: Commit** – „Maßstab und Bildzeitmesser“

---

### Task 5: Einbau in den Viewer

**Files:** Modify `src/main.js`, `index.html`, `src/styles.css`, `vite.config.js`

- [ ] **Step 1: `src/main.js` – Importe** nach `import { bindeEingabe } from './eingabe.js';` ergänzen:

```js
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ergaenzeKleinteile } from './kleinteile.js';
import { massstab, bildpunkteProMikrometer } from './massstab.js';
import { Bildzeitmesser } from './leistung.js';
```

- [ ] **Step 2: Leuchteffekt** – nach `viewport.append(renderer.domElement);` einfügen:

```js
// Leuchteffekt (Bloom) wie in der Stilvorlage; schwache Geräte schalten ihn nach dem Start selbst ab.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.4, 0.8);
composer.addPass(bloom);
composer.addPass(new OutputPass());
let leuchten = true;
const messer = new Bildzeitmesser();
```

- [ ] **Step 3: Knopf und Maßstab** – nach dem Block `$('#namen').addEventListener(…);` einfügen:

```js
function setzeLeuchten(an, grund = '') {
  leuchten = an;
  $('#leuchten').setAttribute('aria-pressed', String(an));
  $('#leuchten').title = grund;
}
$('#leuchten').addEventListener('click', () => setzeLeuchten(!leuchten));

const massstabEl = $('#massstab');
let letzterMassstab = '';
function zeigeMassstab() {
  const m = massstab(bildpunkteProMikrometer(viewport.clientHeight, camera.fov, camera.position.distanceTo(controls.target)));
  const px = Math.round(m.px);
  if (`${m.text}|${px}` === letzterMassstab) return;
  letzterMassstab = `${m.text}|${px}`;
  massstabEl.querySelector('.massstab-balken').style.width = `${px}px`;
  massstabEl.querySelector('.massstab-text').textContent = m.text;
}

// Schmale Bildschirme: Maßstab über der Bedienleiste; die Schilder bleiben darüber.
let massstabUnten = 0;
```

- [ ] **Step 4: `zeichneSchilder`** – die Zeile `const unten = h - $('.leiste').getBoundingClientRect().top;` in `zeichneSchilder` ersetzen durch:

```js
  const unten = h - $('.leiste').getBoundingClientRect().top + massstabUnten;
```

- [ ] **Step 5: `groesse()`** – nach `renderer.setSize(w, h, false);` einfügen:

```js
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
```

und vor `freiAnteil = …` einfügen:

```js
  const eng = w < 1000;
  massstabEl.style.bottom = eng ? `${unten + 8}px` : '';
  massstabUnten = eng ? massstabEl.offsetHeight + 8 : 0;
```

- [ ] **Step 6: Schleife** – in `bild` die Zeile `renderer.render(scene, camera);` ersetzen durch:

```js
  if (leuchten) composer.render();
  else renderer.render(scene, camera);
  if (leuchten && messer.melde(dt * 1000) === 'schwach') setzeLeuchten(false, 'Zur Schonung des Geräts ausgeschaltet');
  zeigeMassstab();
```

- [ ] **Step 7: Laden** – im ersten `.then` nach `ladeZelle(…)` die Zeile `if (ersetzt.length) console.info(…);` ersetzen durch:

```js
    // Das Zytoskelett entsteht immer im Viewer (zytoskelett.js); alles andere kommt aus der Datei.
    const unerwartet = ersetzt.filter((id) => id !== 'zytoskelett');
    if (unerwartet.length) console.info('Aus dem Platzhalter ergänzt:', unerwartet.join(', '));
```

und im letzten `.then((neu) => {` als erste Zeile einfügen:

```js
    ergaenzeKleinteile(neu);
```

- [ ] **Step 8: `index.html`** – nach dem Knopf `namen` einfügen:

```html
          <button id="leuchten" class="knopf" aria-pressed="true">Leuchten</button>
```

und nach `<div id="laden" …>…</div>`:

```html
      <div id="massstab" class="massstab" title="Zelle, Kern und Mitochondrien sind maßstäblich. Membranen, Ribosomen, Vesikel, Kernporen und Filamente sind vergrößert, sonst wären sie unsichtbar. Ihre Anzahl ist stark verringert.">
        <div class="massstab-balken"></div>
        <span class="massstab-text">5 µm</span>
        <small>Kleinteile vergrößert</small>
      </div>
```

- [ ] **Step 9: `src/styles.css` anhängen**

```css
.massstab {
  position: absolute; left: 16px; bottom: max(14px, env(safe-area-inset-bottom));
  display: grid; justify-items: start; gap: 3px; font-size: 13px; pointer-events: none;
}
.massstab-balken { width: 100px; height: 7px; border: 2px solid var(--text); border-top: none; }
.massstab small { font-size: 11px; color: var(--leise); }
```

- [ ] **Step 10: `vite.config.js`** – die Liste in `manualChunks.three` ergänzen um:

```js
'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js', 'three/addons/postprocessing/OutputPass.js', 'three/addons/math/MeshSurfaceSampler.js', 'three/addons/utils/BufferGeometryUtils.js'
```

- [ ] **Step 11: Tests und Build** – `npm test` → alle bestehen (63); `npm run build` → `✓ built`

- [ ] **Step 12: Commit** – „Viewer: Kleinteile, Leuchten, Maßstab“

---

### Task 6: Prüfung im Browser und Abschluss

- [ ] **Step 1:** Vorschau laden. Konsole: keine Fehler, kein Hinweis „Aus dem Platzhalter ergänzt“.
- [ ] **Step 2:** Screenshot geschlossen, mit und ohne „Leuchten“: Leuchten stärker als ohne, Membran nicht ausgebrannt. Falls zu grell oder zu schwach: Stärke/Schwelle in `UnrealBloomPass(…, 0.5, 0.4, 0.8)` anpassen und notieren.
- [ ] **Step 3:** Stapel mit Namen: Zytoskelett-Schicht zeigt Mikrotubuli (gold), Intermediärfilamente (mint), freie Ribosomen; raues ER mit Ribosomen; Membranschichten mit Kortex innen und Saum außen; keine Überlappung der Schichten.
- [ ] **Step 4:** Nah heranzoomen (Kernhülle, raues ER): Ribosomen sitzen auf, nicht schwebend; Maßstab wechselt auf kleinere Längen.
- [ ] **Step 5:** iPad-Format (Tablet 768 × 1024): Maßstab über der Bedienleiste, Schilder überdecken ihn nicht; danach `preset: "desktop"`.
- [ ] **Step 6:** Abweichungen unten notieren; Commit und Push – „Plan 3 im Browser geprüft“

---

## Abweichungen bei der Umsetzung

- **Leuchten neu aufgebaut:** Mit EffectComposer + OutputPass wirkte die ganze Zelle milchig und rosa, auch bei ausgeschaltetem Bloom. Ursache: Im Composer werden die durchscheinenden Teile (Membran α 0,22, Aktinkortex, Glykokalyx) im linearen Farbraum gemischt und erst danach tonegemappt; direkt gezeichnet geschieht das im Anzeigefarbraum. Jetzt wird das Bild wie ohne Leuchten direkt gezeichnet. Der Composer (RenderPass + UnrealBloomPass, ohne OutputPass, `renderToScreen = false`, halbe Auflösung, ohne MSAA) liefert nur den Schein aus `bloom.renderTargetsHorizontal[0]`. Ein FullScreenQuad legt ihn additiv darüber (mit Tonemapping und sRGB im Shader). Bei Leuchten wird die Szene also zweimal gezeichnet; auf schwachen Geräten schaltet der Bildzeitmesser ab.
- **Leuchtwerte:** Stärke 0,75, Radius 0,45, Schwelle 0,5 (`LEUCHT` in `main.js`). Beim Heranzoomen füllten die hellen Mikrotubuli das Bild und überstrahlten; die Stärke sinkt deshalb mit der Nähe (Faktor Kameraabstand / Rahmenabstand, begrenzt auf 0,25–1).
- **Prüfung Kortex/Glykokalyx:** Strahlen aus der Zellmitte streifen am Schnittrand der Halbschalen die Kante und treffen nichts; Punkte mit |y| < 0,3 werden dort nicht geprüft.
- **Prüfung Ribosomen am rauen ER:** Abstand zum nächsten ER-Eckpunkt < 0,35 statt < 0,3 (die Verbindungsplatten zur Kernhülle haben ein gröberes Gitter); schon vor der Umsetzung geändert.
- **Ergebnis im Browser:** Keine Fehler, kein Platzhalter-Hinweis. Geschlossen: klares Bild mit dezentem Schein. Nah: Ribosomen sitzen sichtbar auf Kernhülle und rauem ER, Mikrotubuli strahlen vom Zentrosom aus. Stapel: Zytoskelett-Schicht mit Mikrotubuli (gold), Intermediärfilamenten (mint) und freien Ribosomen; Membranschichten mit Kortex und Glykokalyx; keine Überlappung. Maßstab wechselt 5 → 20 µm (Stapel) → 1 µm (nah). Tablet 768 × 1024: Maßstab über der Bedienleiste, Schilder darüber.
- **Nicht geprüft:** Bildrate und automatische Abschaltung auf einem echten iPad.
