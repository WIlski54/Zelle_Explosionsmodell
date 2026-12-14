# Tierische Zelle – Plan 1: Grundgerüst – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein lauffähiger Viewer, in dem eine Platzhalter-Zelle aus zehn Schichten per Mausrad, Zwei-Finger-Geste, Regler und Voreinstellungen stufenlos zu einem senkrechten Stapel aufgeht, mit Zoom, Drehen und zuschaltbaren Namensschildern in einer Seitenspalte.

**Architecture:** Vite + Three.js wie im Projekt Honigbiene, aber in kleine Module zerlegt (die Biene hat ein `main.js` mit 954 Zeilen). Reine Logik (Feder, Gesten, Schichtliste, Stapelversatz, Kameraabstand, Schilder-Layout, Platzhalter-Geometrie) liegt in eigenen Modulen und wird mit `node --test` geprüft. `main.js` verbindet nur. Die Platzhalter-Zelle hat dieselben Knotennamen wie das spätere Blender-Modell, damit Plan 2 sie 1:1 austauscht.

**Tech Stack:** Node 25, npm 11, Vite 6, three 0.180, `node:test`.

**Entwurf:** `docs/superpowers/specs/2026-12-14-tierzelle-design.md` (Bauschritt 2).

**Folgepläne** (je eigener Plan, nach diesem): 2 Blender-Modell · 3 Zytoskelett, Kleinteile, Stil · 4 Erklärtafeln und Antippen · 5 Bewegungsabläufe · 6 Detailansichten · 7 Protokoll, Prüfung, Veröffentlichung. Fachtexte kommen aus dem freigegebenen Steckbrief `docs/steckbrief-tierzelle.md`.

**Projektordner:** `D:\KI Projekte\Modellwelten\Tierzelle` (Git, Remote `origin` = `https://github.com/WIlski54/Zelle_Explosionsmodell.git`, Branch `main`). Alle Pfade unten relativ dazu. Alle Befehle in diesem Ordner ausführen.

## Dateien

| Datei | Aufgabe |
|---|---|
| `package.json`, `vite.config.js`, `.gitignore` | Projekt, Dev-Server Port 5174 (5173 gehört der Biene) |
| `index.html`, `src/styles.css` | Oberfläche: Kopf, Bedienleiste, Zoom, Schilder-Ebene, Farbhinweis |
| `src/motion.js` | `clamp01`, `smoothstep`, `ProgressSpring` (aus der Biene) |
| `src/gestures.js` | `twoFingerStep` (aus der Biene) |
| `src/teile.js` | `SCHICHTEN` (10 Schichten, Reihenfolge laut Entwurf), `schicht(id)` |
| `src/stapel.js` | `STAPEL`, `schichtT`, `stapelZiel`, `versatzBei` |
| `src/kamera.js` | `passendeEntfernung`, `mische` |
| `src/platzhalter.js` | `ZELLE`, `FARBEN`, `zufall`, `baueZelle()` |
| `src/schilder.js` | `schildDeckkraft`, `seitenLayout`, Klasse `Schilder` |
| `src/eingabe.js` | `bindeEingabe` (Mausrad, Trackpad, Touch) |
| `src/main.js` | Szene, Kamera, Schleife, Bedienung |
| `tests/*.test.mjs` | je Modul ein Test |
| `../.claude/launch.json` | Vorschau-Server für den eingebauten Browser |

---

### Task 1: Projekt anlegen

**Files:**
- Create: `package.json`, `vite.config.js`, `.gitignore`

- [ ] **Step 1: `package.json` schreiben**

```json
{
  "name": "zelle-explosionsmodell",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "dev:tablet": "vite --host 0.0.0.0",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1",
    "test": "node --test tests/*.test.mjs"
  },
  "dependencies": {
    "three": "^0.180.0"
  },
  "devDependencies": {
    "vite": "^6.1.0"
  }
}
```

Hinweis: `npm` startet Skripte unter Windows über `cmd.exe`, das Sternchen wird nicht von der Shell, sondern von Node 25 selbst aufgelöst.

- [ ] **Step 2: `vite.config.js` schreiben**

```js
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative Pfade: läuft auch unter einem Unterpfad (GitHub Pages, Einbettung in ein Arbeitsblatt).
  base: './',
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three', 'three/addons/controls/OrbitControls.js'] } },
    },
  },
});
```

- [ ] **Step 3: `.gitignore` schreiben**

```
node_modules/
dist/
```

- [ ] **Step 4: Abhängigkeiten installieren**

Run: `npm install`
Expected: endet ohne `ERR!`; `node_modules/three` und `node_modules/vite` existieren.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json vite.config.js .gitignore
git commit -m "Projekt anlegen: Vite und three"
```

---

### Task 2: Feder und Glättung (`motion.js`)

**Files:**
- Create: `src/motion.js`
- Test: `tests/motion.test.mjs`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { ProgressSpring, smoothstep, clamp01 } from '../src/motion.js';

test('clamp01 und smoothstep begrenzen auf 0 bis 1', () => {
  assert.equal(clamp01(-2), 0);
  assert.equal(clamp01(3), 1);
  assert.equal(smoothstep(0.2, 0.6, 0.1), 0);
  assert.ok(Math.abs(smoothstep(0.2, 0.6, 0.4) - 0.5) < 1e-12);
  assert.equal(smoothstep(0.2, 0.6, 0.9), 1);
});

test('gleiche Zeit ergibt gleiche Bewegung bei 30, 60 und 120 Hz', () => {
  const werte = [30, 60, 120].map((fps) => {
    const f = new ProgressSpring(); f.setTarget(1);
    for (let i = 0; i < fps / 2; i++) f.step(1 / fps);
    return f.value;
  });
  assert.ok(Math.max(...werte) - Math.min(...werte) < 1e-10);
});

test('ein verzögertes Bild bremst die Feder nicht', () => {
  const normal = new ProgressSpring(); normal.setTarget(1);
  const spaet = new ProgressSpring(); spaet.setTarget(1);
  for (let i = 0; i < 60; i++) normal.step(1 / 60);
  spaet.step(1);
  assert.ok(Math.abs(spaet.value - normal.value) < 1e-12);
  assert.ok(spaet.value > 0.9999);
});

test('Umkehr behält Lage und Tempo und kehrt genau auf 0 zurück', () => {
  const f = new ProgressSpring(); f.setTarget(1);
  for (let i = 0; i < 20; i++) f.step(1 / 60);
  const vorher = [f.value, f.velocity];
  f.setTarget(0);
  assert.deepEqual([f.value, f.velocity], vorher);
  for (let i = 0; i < 180; i++) f.step(1 / 60);
  assert.equal(f.value, 0);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern**

Run: `node --test tests/motion.test.mjs`
Expected: FAIL, `Cannot find module` … `src/motion.js`

- [ ] **Step 3: `src/motion.js` schreiben**

```js
export const clamp01 = (value) => Math.max(0, Math.min(1, value));

export function smoothstep(start, end, value) {
  const t = clamp01((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

// Exakt integrierte, kritisch gedämpfte Feder (aus dem Projekt Honigbiene).
// Unabhängig von der Bildrate; behält das Tempo, wenn die Richtung umkehrt.
export class ProgressSpring {
  constructor(frequency = 13) {
    this.value = 0;
    this.velocity = 0;
    this.target = 0;
    this.frequency = frequency;
  }
  setTarget(value) { this.target = clamp01(value); }
  step(dt) {
    const delta = this.value - this.target;
    const c = this.velocity + this.frequency * delta;
    const decay = Math.exp(-this.frequency * Math.max(0, dt));
    this.value = this.target + (delta + c * dt) * decay;
    this.velocity = (this.velocity - this.frequency * c * dt) * decay;
    if (this.value < 0 || this.value > 1) {
      this.value = clamp01(this.value);
      this.velocity = 0;
    }
    if (Math.abs(this.value - this.target) < 0.00002 && Math.abs(this.velocity) < 0.0002) {
      this.value = this.target;
      this.velocity = 0;
    }
    return this.value;
  }
  reset(value = 0) { this.value = this.target = clamp01(value); this.velocity = 0; }
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen**

Run: `node --test tests/motion.test.mjs`
Expected: `pass 4`, `fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/motion.js tests/motion.test.mjs
git commit -m "Feder und Glättung aus der Biene übernehmen"
```

---

### Task 3: Zwei-Finger-Gesten (`gestures.js`)

**Files:**
- Create: `src/gestures.js`
- Test: `tests/gestures.test.mjs`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { twoFingerStep } from '../src/gestures.js';

test('parallel bewegte Finger öffnen, ohne zu zoomen', () => {
  const s = twoFingerStep({ y: 300, distance: 120 }, { y: 260, distance: 120 });
  assert.equal(s.mode, 'explode');
  assert.equal(s.movement, 40);
  assert.equal(s.zoomRatio, 1);
});

test('Pinch zoomt, ohne zu öffnen', () => {
  const s = twoFingerStep({ y: 300, distance: 120 }, { y: 302, distance: 160 });
  assert.equal(s.mode, 'pinch');
  assert.equal(s.zoomRatio, 0.75);
  assert.equal(s.movement, 0);
});

test('kleine oder uneindeutige Bewegungen wählen keine Geste', () => {
  assert.equal(twoFingerStep({ y: 300, distance: 120 }, { y: 304, distance: 125 }).mode, null);
  assert.equal(twoFingerStep({ y: 300, distance: 120 }, { y: 320, distance: 143 }).mode, null);
});

test('eine gewählte Geste bleibt bis zum Loslassen bestehen', () => {
  const s = twoFingerStep({ y: 300, distance: 120 }, { y: 298, distance: 150 }, 'explode');
  assert.equal(s.mode, 'explode');
  assert.equal(s.movement, 2);
  assert.equal(s.zoomRatio, 1);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern**

Run: `node --test tests/gestures.test.mjs`
Expected: FAIL, `Cannot find module` … `src/gestures.js`

- [ ] **Step 3: `src/gestures.js` schreiben**

```js
// Wertet je Bild eine vollständige Zwei-Finger-Probe aus (aus dem Projekt Honigbiene).
// Erst wenn eine Bewegung eindeutig ist, wird die Geste gewählt und bis zum Loslassen gehalten.
export function twoFingerStep(previous, next, lockedMode = null) {
  const dy = next.y - previous.y;
  const distanceDelta = next.distance - previous.distance;
  let mode = lockedMode;
  if (!mode) {
    if (Math.abs(distanceDelta) > 7 && Math.abs(distanceDelta) > Math.abs(dy) * 1.4) mode = 'pinch';
    else if (Math.abs(dy) > 7 && Math.abs(dy) > Math.abs(distanceDelta) * 1.4) mode = 'explode';
  }
  return {
    mode,
    zoomRatio: mode === 'pinch' && next.distance > 0 && previous.distance > 0 ? previous.distance / next.distance : 1,
    movement: mode === 'explode' ? -dy : 0,
  };
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen**

Run: `node --test tests/gestures.test.mjs`
Expected: `pass 4`, `fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/gestures.js tests/gestures.test.mjs
git commit -m "Zwei-Finger-Gesten aus der Biene übernehmen"
```

---

### Task 4: Schichtliste (`teile.js`)

**Files:**
- Create: `src/teile.js`
- Test: `tests/teile.test.mjs`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHICHTEN, schicht } from '../src/teile.js';

test('zehn Schichten in der Reihenfolge des Entwurfs', () => {
  assert.deepEqual(SCHICHTEN.map((s) => s.id), [
    'membran_oben', 'zytoskelett', 'kern', 'rer', 'ser',
    'golgi', 'mitochondrien', 'blaeschen', 'zentrosom', 'membran_unten',
  ]);
  SCHICHTEN.forEach((s, i) => assert.equal(s.ordnung, i + 1));
});

test('IDs sind eindeutig und als Knotennamen geeignet', () => {
  assert.equal(new Set(SCHICHTEN.map((s) => s.id)).size, SCHICHTEN.length);
  for (const s of SCHICHTEN) assert.match(s.id, /^[a-z_]+$/);
  for (const s of SCHICHTEN) assert.ok(s.name.length > 2);
});

test('schicht() findet Einträge und liefert sonst null', () => {
  assert.equal(schicht('kern').name, 'Zellkern');
  assert.equal(schicht('gibtsnicht'), null);
});

test('die Liste ist unveränderlich', () => {
  assert.ok(Object.isFrozen(SCHICHTEN));
  assert.ok(Object.isFrozen(SCHICHTEN[0]));
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern**

Run: `node --test tests/teile.test.mjs`
Expected: FAIL, `Cannot find module` … `src/teile.js`

- [ ] **Step 3: `src/teile.js` schreiben**

```js
// Die zehn Schichten des Stapels, von oben (1) nach unten (10); Reihenfolge laut Entwurf, Abschnitt 1.
// Die IDs sind zugleich die Knotennamen im Modell (Platzhalter jetzt, Blender-GLB ab Plan 2).
// Plan 4 ergänzt je Eintrag Fachbegriff, Erklärtext und Quelle aus dem freigegebenen Steckbrief.
export const SCHICHTEN = Object.freeze([
  { id: 'membran_oben', name: 'Plasmamembran', ordnung: 1 },
  { id: 'zytoskelett', name: 'Zytoskelett', ordnung: 2 },
  { id: 'kern', name: 'Zellkern', ordnung: 3 },
  { id: 'rer', name: 'Raues ER', ordnung: 4 },
  { id: 'ser', name: 'Glattes ER', ordnung: 5 },
  { id: 'golgi', name: 'Golgi-Apparat', ordnung: 6 },
  { id: 'mitochondrien', name: 'Mitochondrien', ordnung: 7 },
  { id: 'blaeschen', name: 'Lysosomen, Peroxisomen, Endosomen', ordnung: 8 },
  { id: 'zentrosom', name: 'Zentrosom', ordnung: 9 },
  { id: 'membran_unten', name: 'Plasmamembran mit Zytosol', ordnung: 10 },
].map((s) => Object.freeze(s)));

export const schicht = (id) => SCHICHTEN.find((s) => s.id === id) ?? null;
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen**

Run: `node --test tests/teile.test.mjs`
Expected: `pass 4`, `fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/teile.js tests/teile.test.mjs
git commit -m "Schichtliste der Zelle anlegen"
```

---

### Task 5: Stapelversatz (`stapel.js`)

Jede Schicht wandert vom Ruhepunkt (zusammengesetzte Zelle) zu ihrem Platz im senkrechten Stapel. Die oberen Schichten starten zuerst, wie ein Deckel, der abhebt. Im Stapel stehen alle Schichten zentriert übereinander (x = z = 0). Einheit: 1 = 1 µm.

**Files:**
- Create: `src/stapel.js`
- Test: `tests/stapel.test.mjs`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAPEL, schichtT, stapelZiel, versatzBei } from '../src/stapel.js';

const ohneMinusNull = (v) => v.map((x) => x || 0);

test('jede Schicht ist bei 0 geschlossen und bei 1 ganz geöffnet', () => {
  for (let o = 1; o <= 10; o++) {
    assert.equal(schichtT(0, o), 0);
    assert.equal(schichtT(1, o), 1);
  }
});

test('obere Schichten heben zuerst ab', () => {
  assert.ok(schichtT(0.2, 1) > 0);
  assert.equal(schichtT(0.2, 10), 0);
  for (let o = 1; o < 10; o++) assert.ok(schichtT(0.5, o) >= schichtT(0.5, o + 1));
});

test('die letzte Schicht kommt genau bei 1 an', () => {
  assert.ok(STAPEL.staffelung * 9 + STAPEL.dauer <= 1 + 1e-12);
  assert.ok(schichtT(0.99, 10) < 1);
});

test('Stapelplätze sind symmetrisch und fallen von oben nach unten', () => {
  assert.equal(stapelZiel(1), 4.5 * STAPEL.abstand);
  assert.equal(stapelZiel(10), -4.5 * STAPEL.abstand);
  for (let o = 1; o < 10; o++) assert.ok(stapelZiel(o) > stapelZiel(o + 1));
});

test('Versatz: 0 in Ruhe, im Stapel genau zentriert auf dem Platz', () => {
  const ruhe = [-2, 0.3, -0.5];
  assert.deepEqual(ohneMinusNull(versatzBei(ruhe, 3, 0)), [0, 0, 0]);
  const v = versatzBei(ruhe, 3, 1);
  const ende = ruhe.map((r, i) => r + v[i]);
  [0, stapelZiel(3), 0].forEach((soll, i) => assert.ok(Math.abs(ende[i] - soll) < 1e-12));
});

test('beliebiges Hin- und Herschieben erzeugt keine Abweichung', () => {
  const ruhe = [1.5, -2, 4];
  const ende = versatzBei(ruhe, 7, 1);
  for (let i = 0; i < 500; i++) versatzBei(ruhe, 7, (Math.sin(i) + 1) / 2);
  assert.deepEqual(versatzBei(ruhe, 7, 1), ende);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern**

Run: `node --test tests/stapel.test.mjs`
Expected: FAIL, `Cannot find module` … `src/stapel.js`

- [ ] **Step 3: `src/stapel.js` schreiben**

```js
import { smoothstep } from './motion.js';

// abstand: senkrechter Abstand der Schichtmitten im Stapel (µm).
// staffelung: Verzögerung je Schicht; dauer: Anteil des Gesamtwegs, den eine Schicht für ihre Fahrt braucht.
// Bedingung: staffelung * (anzahl - 1) + dauer <= 1, damit die unterste Schicht bei 1 ankommt.
export const STAPEL = Object.freeze({ abstand: 6, staffelung: 0.05, dauer: 0.55 });

export function schichtT(p, ordnung, { staffelung, dauer } = STAPEL) {
  const start = (ordnung - 1) * staffelung;
  // Ende auf 1 begrenzen, damit Rundungsfehler die unterste Schicht nicht knapp vor dem Ziel stehen lassen.
  return smoothstep(start, Math.min(1, start + dauer), p);
}

// Höhe der Schichtmitte im fertigen Stapel; der Stapel ist um y = 0 zentriert.
export function stapelZiel(ordnung, anzahl = 10, abstand = STAPEL.abstand) {
  return ((anzahl + 1) / 2 - ordnung) * abstand;
}

// ruhe: Mittelpunkt der Schicht in der zusammengesetzten Zelle [x, y, z].
// Rückgabe: Verschiebung [dx, dy, dz] beim Öffnungsgrad p (0 = Zelle, 1 = Stapel).
export function versatzBei(ruhe, ordnung, p, anzahl = 10) {
  const t = schichtT(p, ordnung);
  return [-ruhe[0] * t, (stapelZiel(ordnung, anzahl) - ruhe[1]) * t, -ruhe[2] * t];
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen**

Run: `node --test tests/stapel.test.mjs`
Expected: `pass 6`, `fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/stapel.js tests/stapel.test.mjs
git commit -m "Stapelversatz der Schichten berechnen"
```

---

### Task 6: Kameraabstand (`kamera.js`)

**Files:**
- Create: `src/kamera.js`
- Test: `tests/kamera.test.mjs`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { passendeEntfernung, mische } from '../src/kamera.js';

const nah = (a, b) => Math.abs(a - b) < 1e-9;

test('Kugel mit Radius 1 bei 90° und quadratischem Bild', () => {
  assert.ok(nah(passendeEntfernung(1, 90, 1, 1), Math.SQRT2));
});

test('Hochformat braucht mehr Abstand als Querformat', () => {
  assert.ok(passendeEntfernung(10, 35, 0.5) > passendeEntfernung(10, 35, 1.6));
});

test('doppelter Radius ergibt doppelten Abstand', () => {
  assert.ok(nah(passendeEntfernung(2, 35, 1.2), 2 * passendeEntfernung(1, 35, 1.2)));
});

test('mische blendet linear', () => {
  assert.equal(mische(2, 6, 0.25), 3);
  assert.equal(mische(2, 6, 0), 2);
  assert.equal(mische(2, 6, 1), 6);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern**

Run: `node --test tests/kamera.test.mjs`
Expected: FAIL, `Cannot find module` … `src/kamera.js`

- [ ] **Step 3: `src/kamera.js` schreiben**

```js
// Abstand, bei dem eine Kugel mit diesem Radius ganz ins Bild passt (senkrecht und waagerecht).
// fovGrad: senkrechter Öffnungswinkel der Kamera; aspekt: Breite / Höhe; rand: Luft um die Kugel.
export function passendeEntfernung(radius, fovGrad, aspekt, rand = 1.12) {
  const senkrecht = (fovGrad * Math.PI) / 180 / 2;
  const waagerecht = Math.atan(Math.tan(senkrecht) * aspekt);
  return (radius * rand) / Math.sin(Math.min(senkrecht, waagerecht));
}

export const mische = (a, b, t) => a + (b - a) * t;
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen**

Run: `node --test tests/kamera.test.mjs`
Expected: `pass 4`, `fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/kamera.js tests/kamera.test.mjs
git commit -m "Kameraabstand für Zelle und Stapel berechnen"
```

---

### Task 7: Platzhalter-Zelle (`platzhalter.js`)

Einfache Formen mit realistischen Grundmaßen: Zelle 20 µm breit und 8 µm hoch (abgeflacht wie eine Zelle in Kultur). Jede Schicht ist eine `THREE.Group` mit dem Namen aus `teile.js`. Diese Formen ersetzt Plan 2 durch das Blender-Modell.

**Files:**
- Create: `src/platzhalter.js`
- Test: `tests/platzhalter.test.mjs`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { baueZelle, zufall, ZELLE } from '../src/platzhalter.js';
import { SCHICHTEN } from '../src/teile.js';

test('die Zelle hat genau die zehn Schichten als benannte Gruppen', () => {
  const zelle = baueZelle();
  assert.deepEqual(zelle.children.map((c) => c.name), SCHICHTEN.map((s) => s.id));
  for (const c of zelle.children) {
    let meshes = 0;
    c.traverse((o) => { if (o.isMesh) meshes++; });
    assert.ok(meshes > 0, `${c.name} hat keine Form`);
    assert.equal(c.userData.schicht, c.name);
  }
});

test('alle Schichten liegen innerhalb der Zellgrenzen', () => {
  const zelle = baueZelle();
  zelle.updateMatrixWorld(true);
  for (const c of zelle.children) {
    // precise = true: aus den Eckpunkten, nicht aus gedrehten Hüllquadern (die wären zu groß).
    const box = new THREE.Box3().setFromObject(c, true);
    assert.ok(box.min.x >= -ZELLE.radius - 1e-6 && box.max.x <= ZELLE.radius + 1e-6, `${c.name} x`);
    assert.ok(box.min.z >= -ZELLE.radius - 1e-6 && box.max.z <= ZELLE.radius + 1e-6, `${c.name} z`);
    assert.ok(box.min.y >= -ZELLE.halbhoehe - 1e-6 && box.max.y <= ZELLE.halbhoehe + 1e-6, `${c.name} y`);
  }
});

test('obere Membran liegt oben, untere unten', () => {
  const zelle = baueZelle();
  zelle.updateMatrixWorld(true);
  const mitte = (id) => new THREE.Box3().setFromObject(zelle.getObjectByName(id)).getCenter(new THREE.Vector3());
  assert.ok(mitte('membran_oben').y > 0);
  assert.ok(mitte('membran_unten').y < 0);
});

test('zufall ist wiederholbar', () => {
  const a = zufall(7), b = zufall(7);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  const z = zufall(1)();
  assert.ok(z >= 0 && z < 1);
});

test('zwei Aufrufe bauen dieselbe Zelle', () => {
  const lage = (z) => { z.updateMatrixWorld(true); return z.children.map((c) => new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3()).toArray()); };
  assert.deepEqual(lage(baueZelle()), lage(baueZelle()));
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern**

Run: `node --test tests/platzhalter.test.mjs`
Expected: FAIL, `Cannot find module` … `src/platzhalter.js`

- [ ] **Step 3: `src/platzhalter.js` schreiben**

```js
import * as THREE from 'three';
import { SCHICHTEN } from './teile.js';

// Platzhalter-Zelle aus Grundformen. 1 Einheit = 1 µm. Abgeflachte Zelle: 20 µm breit, 8 µm hoch.
// Gruppennamen = Schicht-IDs aus teile.js; Plan 2 ersetzt die Formen durch das Blender-Modell.
export const ZELLE = Object.freeze({ radius: 10, halbhoehe: 4 });

// Leuchtende Kunstfarben wie in der Stilvorlage (lebende Zellen sind fast farblos).
export const FARBEN = Object.freeze({
  membran_oben: 0x4a8cff, zytoskelett: 0xf2b84b, kern: 0x9b5cff, nukleolus: 0x5b2d8f,
  rer: 0x3f7fe0, ser: 0x4fb3e8, golgi: 0xe0457b, mitochondrien: 0xff6a2b,
  lysosom: 0xb04fe0, peroxisom: 0x7cc242, endosom: 0x3fb6a8,
  zentrosom: 0xf5c542, membran_unten: 0x3a6fd8,
});

const KERN = [-2, 0, -0.5];
const ZENTROSOM = [2.6, 0.4, 1.4];
const GOLGI = [4.2, 0, -1.8];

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

function stoff(farbe, deckkraft = 1) {
  const durchsichtig = deckkraft < 1;
  return new THREE.MeshStandardMaterial({
    color: farbe, emissive: farbe, emissiveIntensity: 0.22, roughness: 0.45, metalness: 0,
    transparent: durchsichtig, opacity: deckkraft, depthWrite: !durchsichtig,
    side: durchsichtig ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function mesh(geometrie, material, lage = [0, 0, 0]) {
  const m = new THREE.Mesh(geometrie, material);
  m.position.set(...lage);
  return m;
}

// Zylinder von Punkt a nach Punkt b (für Filamente).
function stab(von, nach, radius, material) {
  const a = new THREE.Vector3(...von), b = new THREE.Vector3(...nach);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 6), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

// Halbe abgeflachte Kugel als Membranschale.
function schale(oben, material) {
  const geo = new THREE.SphereGeometry(ZELLE.radius, 64, 24, 0, Math.PI * 2, oben ? 0 : Math.PI / 2, Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.scale.set(1, ZELLE.halbhoehe / ZELLE.radius, 1);
  return m;
}

const BAU = {
  membran_oben: () => [schale(true, stoff(FARBEN.membran_oben, 0.28))],

  zytoskelett: (r) => {
    // Mikrotubuli strahlen vom Zentrosom zur Zellperipherie.
    const m = stoff(FARBEN.zytoskelett);
    return Array.from({ length: 18 }, (_, i) => {
      const w = (i / 18) * Math.PI * 2;
      return stab(ZENTROSOM, [Math.cos(w) * 8.6, (r() - 0.5) * 3, Math.sin(w) * 8.6], 0.06, m);
    });
  },

  kern: () => {
    const huelle = mesh(new THREE.SphereGeometry(3.5, 48, 32), stoff(FARBEN.kern), KERN);
    huelle.scale.set(1, 0.62, 1);
    const nukleolus = mesh(new THREE.SphereGeometry(0.9, 24, 16), stoff(FARBEN.nukleolus), [KERN[0] + 0.6, KERN[1] + 0.3, KERN[2]]);
    return [huelle, nukleolus];
  },

  rer: () => {
    // Flache Bögen um den Kern (Platzhalter für die Zisternen des rauen ER).
    const m = stoff(FARBEN.rer);
    return [-1.2, -0.4, 0.4, 1.2].map((dy, i) => {
      const halter = new THREE.Group();
      halter.position.set(KERN[0], KERN[1] + dy, KERN[2]);
      halter.rotation.y = i * 0.9;
      const bogen = new THREE.Mesh(new THREE.TorusGeometry(4.3 + i * 0.45, 0.18, 8, 48, Math.PI * 1.3), m);
      bogen.rotation.x = Math.PI / 2;
      halter.add(bogen);
      return halter;
    });
  },

  ser: (r) => {
    // Gewundene Röhren als Platzhalter für das tubuläre Netz.
    const m = stoff(FARBEN.ser);
    return Array.from({ length: 3 }, () => {
      const punkte = Array.from({ length: 6 }, () => new THREE.Vector3(-3 + r() * 5, -1.5 + r() * 1.5, 4.5 + r() * 2));
      return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte), 48, 0.2, 8), m);
    });
  },

  golgi: (r) => {
    // Fünf gewölbte Zisternen übereinander, dazu kleine Vesikel.
    const m = stoff(FARBEN.golgi);
    const zisternen = Array.from({ length: 5 }, (_, i) => {
      const kappe = new THREE.Mesh(new THREE.SphereGeometry(3, 32, 8, 0, Math.PI * 2, 0, 0.55), m);
      kappe.position.set(GOLGI[0], GOLGI[1] - 0.6 + i * 0.32 - 3, GOLGI[2]);
      return kappe;
    });
    const vesikel = Array.from({ length: 6 }, () => {
      const w = r() * Math.PI * 2;
      return mesh(new THREE.SphereGeometry(0.18, 12, 8), m, [GOLGI[0] + Math.cos(w) * 2, GOLGI[1] + (r() - 0.5), GOLGI[2] + Math.sin(w) * 2]);
    });
    return [...zisternen, ...vesikel];
  },

  mitochondrien: (r) => {
    const m = stoff(FARBEN.mitochondrien);
    return Array.from({ length: 7 }, (_, i) => {
      const w = (i / 7) * Math.PI * 2 + r() * 0.4;
      const abstand = 6.5 + r();
      const kapsel = mesh(new THREE.CapsuleGeometry(0.4, 1.6, 6, 12), m, [Math.cos(w) * abstand, (r() - 0.5) * 2, Math.sin(w) * abstand]);
      kapsel.rotation.set(r() * Math.PI, r() * Math.PI, Math.PI / 2);
      return kapsel;
    });
  },

  blaeschen: (r) => {
    const arten = [['lysosom', 0.35], ['peroxisom', 0.3], ['endosom', 0.4]];
    return Array.from({ length: 14 }, (_, i) => {
      const [art, radius] = arten[i % 3];
      const w = r() * Math.PI * 2;
      const abstand = 3.5 + r() * 4;
      const kugel = mesh(new THREE.SphereGeometry(radius, 16, 12), stoff(FARBEN[art]), [Math.cos(w) * abstand, (r() - 0.5) * 2.4, Math.sin(w) * abstand]);
      kugel.name = `${art}_${i + 1}`;
      return kugel;
    });
  },

  zentrosom: () => {
    // Zwei rechtwinklige Zentriolen (je etwa 0,2 µm × 0,45 µm) im perizentriolären Material.
    const m = stoff(FARBEN.zentrosom);
    const a = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 9), m, ZENTROSOM);
    const b = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 9), m, [ZENTROSOM[0] + 0.3, ZENTROSOM[1], ZENTROSOM[2]]);
    b.rotation.z = Math.PI / 2;
    const huelle = mesh(new THREE.SphereGeometry(0.6, 20, 14), stoff(FARBEN.zentrosom, 0.25), [ZENTROSOM[0] + 0.15, ZENTROSOM[1], ZENTROSOM[2]]);
    return [a, b, huelle];
  },

  membran_unten: () => [schale(false, stoff(FARBEN.membran_unten, 0.28))],
};

export function baueZelle() {
  const r = zufall(20261214);
  const zelle = new THREE.Group();
  zelle.name = 'zelle';
  for (const s of SCHICHTEN) {
    const gruppe = new THREE.Group();
    gruppe.name = s.id;
    gruppe.userData.schicht = s.id;
    gruppe.add(...BAU[s.id](r));
    zelle.add(gruppe);
  }
  return zelle;
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen**

Run: `node --test tests/platzhalter.test.mjs`
Expected: `pass 5`, `fail 0`. Scheitert „alle Schichten liegen innerhalb der Zellgrenzen“, die Lage oder Größe der genannten Schicht in `BAU` verkleinern, nicht die Prüfung lockern.

- [ ] **Step 5: Commit**

```bash
git add src/platzhalter.js tests/platzhalter.test.mjs
git commit -m "Platzhalter-Zelle mit zehn benannten Schichten"
```

---

### Task 8: Namensschilder (`schilder.js`)

Schilder stehen links in einer Spalte, wie in einer Lehrbuchtafel. Sie sind nach der Höhe ihres Ankers sortiert und überlappen nie. Eine Linie führt zur Schicht. Die Membranschilder sind immer zu sehen, die inneren erst beim Öffnen.

**Files:**
- Create: `src/schilder.js`
- Test: `tests/schilder.test.mjs`

- [ ] **Step 1: Test schreiben**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { seitenLayout, schildDeckkraft } from '../src/schilder.js';

const feld = { breite: 800, hoehe: 600 };
const it = (id, ay, h = 20, w = 120) => ({ id, ax: 400, ay, w, h });
const keineUeberlappung = (l, abstand = 6) => {
  const s = [...l].sort((a, b) => a.y - b.y);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].y >= s[i - 1].y + s[i - 1].h + abstand - 1e-9);
};

test('freie Schilder stehen mittig auf Höhe ihres Ankers, links am Rand', () => {
  const l = seitenLayout([it('a', 100), it('b', 300), it('c', 500)], feld);
  assert.deepEqual(l.map((e) => e.y), [90, 290, 490]);
  for (const e of l) { assert.equal(e.x, 12); assert.equal(e.lx, 12 + 120); assert.equal(e.ly, e.y + 10); }
});

test('gleiche Anker werden untereinander geschoben', () => {
  const l = seitenLayout([it('a', 200), it('b', 200), it('c', 200)], feld);
  assert.deepEqual(l.map((e) => e.y), [190, 216, 242]);
});

test('Ausgabe folgt der Ankerhöhe, nicht der Eingabe', () => {
  const l = seitenLayout([it('unten', 500), it('oben', 50), it('mitte', 300)], feld);
  assert.deepEqual(l.map((e) => e.id), ['oben', 'mitte', 'unten']);
});

test('am unteren Rand wird nach oben ausgewichen', () => {
  const l = seitenLayout([it('a', 290), it('b', 290), it('c', 290)], { breite: 800, hoehe: 300 });
  assert.deepEqual(l.map((e) => e.y), [216, 242, 268]);
  keineUeberlappung(l);
});

test('Kopf- und Leistenbereich bleiben frei', () => {
  const l = seitenLayout([it('a', 0), it('b', 590)], { breite: 800, hoehe: 600, oben: 80, unten: 120 });
  assert.ok(l[0].y >= 80 + 12);
  assert.ok(l[1].y + l[1].h <= 600 - 120 - 12);
});

test('Membranschilder immer, innere Schilder erst beim Öffnen', () => {
  assert.equal(schildDeckkraft(1, 0), 1);
  assert.equal(schildDeckkraft(10, 0), 1);
  assert.equal(schildDeckkraft(5, 0), 0);
  assert.equal(schildDeckkraft(5, 0.5), 1);
  const mitte = schildDeckkraft(5, 0.19);
  assert.ok(mitte > 0 && mitte < 1);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern**

Run: `node --test tests/schilder.test.mjs`
Expected: FAIL, `Cannot find module` … `src/schilder.js`

- [ ] **Step 3: `src/schilder.js` schreiben**

```js
import { smoothstep } from './motion.js';

// Membranschichten (oberste und unterste) sind immer beschriftet; innere Schichten erst beim Öffnen.
export function schildDeckkraft(ordnung, p, anzahl = 10) {
  if (ordnung === 1 || ordnung === anzahl) return 1;
  return smoothstep(0.08, 0.3, p);
}

// Seitenspalte: Schilder links, nach Ankerhöhe sortiert, ohne Überlappung, innerhalb des freien Bereichs.
// items: [{ id, ax, ay, w, h }] in Pixeln. Rückgabe: [{ id, x, y, w, h, ax, ay, lx, ly }],
// (lx, ly) ist der Ansatz der Linie am rechten Rand des Schildes.
export function seitenLayout(items, { breite, hoehe, rand = 12, abstand = 6, oben = 0, unten = 0 }) {
  const sortiert = [...items].sort((a, b) => a.ay - b.ay);
  const ergebnis = [];
  let frei = oben + rand;
  for (const it of sortiert) {
    const y = Math.max(frei, it.ay - it.h / 2);
    ergebnis.push({ id: it.id, x: rand, y, w: it.w, h: it.h, ax: it.ax, ay: it.ay });
    frei = y + it.h + abstand;
  }
  // Was unten übersteht, von unten her nach oben zurückschieben.
  let grenze = hoehe - unten - rand;
  for (let i = ergebnis.length - 1; i >= 0; i--) {
    const e = ergebnis[i];
    if (e.y + e.h > grenze) e.y = grenze - e.h;
    grenze = e.y - abstand;
  }
  return ergebnis.map((e) => ({ ...e, lx: e.x + e.w, ly: e.y + e.h / 2 }));
}

const SVG = 'http://www.w3.org/2000/svg';

// Verwaltet die HTML-Schilder und die SVG-Linien über dem 3D-Bild.
export class Schilder {
  constructor(container) {
    this.container = container;
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.setAttribute('class', 'schilder-linien');
    container.append(this.svg);
    this.eintraege = [];
  }

  // liste: [{ id, text }]
  setze(liste) {
    for (const e of this.eintraege) { e.el.remove(); e.linie.remove(); e.punkt.remove(); }
    this.eintraege = liste.map(({ id, text }) => {
      const el = document.createElement('div');
      el.className = 'schild';
      el.textContent = text;
      el.dataset.teil = id;
      const linie = document.createElementNS(SVG, 'line');
      const punkt = document.createElementNS(SVG, 'circle');
      punkt.setAttribute('r', '3');
      this.container.append(el);
      this.svg.append(linie, punkt);
      return { id, el, linie, punkt };
    });
  }

  // anker: Map id -> { x, y } oder null; deckkraft: Map id -> 0..1; rahmen: { oben, unten } in Pixeln.
  zeichne(anker, deckkraft, breite, hoehe, rahmen = {}) {
    this.svg.setAttribute('viewBox', `0 0 ${breite} ${hoehe}`);
    const sichtbar = this.eintraege.filter((e) => anker.get(e.id) && (deckkraft.get(e.id) ?? 0) > 0.01);
    const items = sichtbar.map((e) => ({ id: e.id, w: e.el.offsetWidth, h: e.el.offsetHeight, ax: anker.get(e.id).x, ay: anker.get(e.id).y }));
    const layout = new Map(seitenLayout(items, { breite, hoehe, ...rahmen }).map((l) => [l.id, l]));
    for (const e of this.eintraege) {
      const l = layout.get(e.id);
      const d = l ? String(deckkraft.get(e.id)) : '0';
      e.el.style.opacity = e.linie.style.opacity = e.punkt.style.opacity = d;
      e.el.style.visibility = l ? 'visible' : 'hidden';
      e.linie.style.display = e.punkt.style.display = l ? '' : 'none';
      if (!l) continue;
      e.el.style.transform = `translate(${l.x}px, ${l.y}px)`;
      e.linie.setAttribute('x1', l.lx.toFixed(1)); e.linie.setAttribute('y1', l.ly.toFixed(1));
      e.linie.setAttribute('x2', l.ax.toFixed(1)); e.linie.setAttribute('y2', l.ay.toFixed(1));
      e.punkt.setAttribute('cx', l.ax.toFixed(1)); e.punkt.setAttribute('cy', l.ay.toFixed(1));
    }
  }
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen**

Run: `node --test tests/schilder.test.mjs`
Expected: `pass 6`, `fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/schilder.js tests/schilder.test.mjs
git commit -m "Namensschilder in einer Seitenspalte"
```

---

### Task 9: Eingabe (`eingabe.js`)

Dieses Modul wird nicht einzeln getestet, weil es nur DOM-Ereignisse verbindet. Die Logik dahinter (`twoFingerStep`) ist in Task 3 geprüft, das Zusammenspiel prüft Task 11 im Browser.

**Files:**
- Create: `src/eingabe.js`

- [ ] **Step 1: `src/eingabe.js` schreiben**

```js
import { twoFingerStep } from './gestures.js';

// Mausrad öffnet/schließt; Strg/⌘ + Mausrad (auch Trackpad-Pinch) zoomt.
// Touch: ein Finger dreht (OrbitControls), zwei Finger parallel öffnen/schließen, Pinch zoomt.
// Die Zwei-Finger-Geste bleibt bis zum Loslassen festgelegt; solange sind die OrbitControls gesperrt.
// rueckrufe: { oeffne(delta), zoome(faktor, punkt), beimStart() }
// Rückgabe: verarbeite(), einmal pro Bild aufrufen.
export function bindeEingabe(flaeche, steuerung, { oeffne, zoome, beimStart }) {
  const finger = new Map();
  let geste = null;
  let modus = null;
  const werte = () => {
    const [a, b] = [...finger.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  flaeche.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) { zoome(Math.exp(e.deltaY * 0.004), { x: e.clientX, y: e.clientY }); return; }
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? flaeche.clientHeight : 1);
    beimStart();
    oeffne(Math.max(-0.14, Math.min(0.14, delta * 0.00055)));
  }, { passive: false });

  flaeche.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.size === 2) { steuerung.enabled = false; modus = null; geste = werte(); beimStart(); }
  }, true);

  flaeche.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !finger.has(e.pointerId)) return;
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.size === 2) e.preventDefault();
  }, { capture: true, passive: false });

  const los = (e) => {
    finger.delete(e.pointerId);
    // Erst freigeben, wenn alle Finger weg sind: sonst springt die Kamera beim Wechsel auf einen Finger.
    if (finger.size === 0) { steuerung.enabled = true; geste = null; modus = null; }
  };
  flaeche.addEventListener('pointerup', los, true);
  flaeche.addEventListener('pointercancel', los, true);

  return function verarbeite() {
    if (finger.size !== 2 || !geste) return;
    const neu = werte();
    const schritt = twoFingerStep(geste, neu, modus);
    if (!schritt.mode) return;
    modus = schritt.mode;
    if (modus === 'pinch') zoome(schritt.zoomRatio, neu);
    if (modus === 'explode') oeffne(schritt.movement / Math.max(250, flaeche.clientHeight * 0.55));
    geste = neu;
  };
}
```

- [ ] **Step 2: Syntax prüfen**

Run: `node --check src/eingabe.js`
Expected: keine Ausgabe, Exit-Code 0

- [ ] **Step 3: Commit**

```bash
git add src/eingabe.js
git commit -m "Mausrad, Trackpad und Touch an die Zelle binden"
```

---

### Task 10: Oberfläche und Hauptprogramm

**Files:**
- Create: `index.html`, `src/styles.css`, `src/main.js`

- [ ] **Step 1: `index.html` schreiben**

```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#05060a" />
    <meta name="description" content="Interaktives 3D-Explosionsmodell einer tierischen Zelle für die Oberstufe." />
    <title>Tierische Zelle – Explosionsmodell</title>
    <link rel="icon" href="data:," />
  </head>
  <body>
    <main id="app">
      <div id="viewport" aria-label="Drehbares 3D-Modell einer tierischen Zelle"></div>
      <div id="schilder" class="schilder" aria-hidden="true"></div>
      <header class="kopf">
        <div>
          <span class="zeile">ZELLBIOLOGIE · EF/Q1</span>
          <h1>Tierische Zelle</h1>
          <p>Explosionsmodell · Platzhalterformen</p>
        </div>
        <nav aria-label="Ansicht">
          <button id="namen" class="knopf" aria-pressed="false">Namen</button>
          <button id="zuruecksetzen" class="knopf">Ansicht zurücksetzen</button>
        </nav>
      </header>
      <section class="leiste" aria-label="Öffnung der Zelle steuern">
        <div class="leiste-oben"><span class="zeile">ÖFFNUNG</span><output id="oeffnung-wert" for="oeffnung">0 %</output></div>
        <label class="sr-only" for="oeffnung">Öffnung der Zelle</label>
        <input id="oeffnung" type="range" min="0" max="1000" value="0" step="1" />
        <div class="leiste-unten">
          <div class="voreinstellungen">
            <button data-wert="0" aria-pressed="true">Zelle</button>
            <button data-wert="0.5" aria-pressed="false">Halb offen</button>
            <button data-wert="1" aria-pressed="false">Stapel</button>
          </div>
          <button id="abspielen" class="knopf">Abspielen</button>
        </div>
      </section>
      <div class="zoom" aria-label="Vergrößerung">
        <button id="zoom-rein" aria-label="Vergrößern">+</button>
        <button id="zoom-raus" aria-label="Verkleinern">−</button>
      </div>
      <p class="hinweis">Farben sind künstlich – lebende Zellen sind fast farblos.</p>
    </main>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

- [ ] **Step 2: `src/styles.css` schreiben**

```css
:root {
  --grund: #05060a;
  --text: #e8ecf6;
  --leise: #8d97b0;
  --linie: rgba(160, 185, 255, 0.55);
  --flaeche: rgba(16, 20, 34, 0.82);
  --akzent: #7fb2ff;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--text);
  background: var(--grund);
}
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; overflow: hidden; overscroll-behavior: none; }
#app { position: fixed; inset: 0; }
#viewport { position: absolute; inset: 0; touch-action: none; }
#viewport canvas { display: block; width: 100%; height: 100%; }

.kopf {
  position: absolute; top: 0; left: 0; right: 0;
  display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;
  padding: max(16px, env(safe-area-inset-top)) 20px 12px; pointer-events: none;
}
.kopf > * { pointer-events: auto; }
.kopf h1 { margin: 2px 0; font-size: clamp(24px, 4vw, 40px); letter-spacing: 0.02em; }
.kopf p { margin: 0; color: var(--leise); }
.zeile { font-size: 12px; letter-spacing: 0.14em; color: var(--akzent); }
nav { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }

button { font: inherit; color: inherit; }
.knopf, .voreinstellungen button, .zoom button {
  min-height: 44px; min-width: 44px; padding: 0 14px; border-radius: 10px;
  border: 1px solid rgba(140, 165, 230, 0.35); background: var(--flaeche); cursor: pointer;
}
.knopf[aria-pressed="true"], .voreinstellungen button[aria-pressed="true"] {
  background: #23406f; border-color: var(--akzent);
}

.leiste {
  position: absolute; left: 50%; bottom: max(14px, env(safe-area-inset-bottom)); transform: translateX(-50%);
  width: min(560px, calc(100% - 24px)); padding: 12px 14px; border-radius: 14px;
  background: var(--flaeche); border: 1px solid rgba(140, 165, 230, 0.25); backdrop-filter: blur(8px);
}
.leiste-oben, .leiste-unten { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.leiste input[type="range"] { width: 100%; min-height: 44px; accent-color: var(--akzent); }
.voreinstellungen { display: flex; gap: 6px; flex-wrap: wrap; }

.zoom { position: absolute; right: 16px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 8px; }
.zoom button { font-size: 22px; padding: 0; }

.hinweis {
  position: absolute; right: 16px; bottom: max(14px, env(safe-area-inset-bottom)); margin: 0;
  max-width: 220px; font-size: 12px; color: var(--leise); text-align: right;
}
@media (max-width: 900px) { .hinweis { display: none; } }

.schilder { position: absolute; inset: 0; pointer-events: none; }
.schilder-linien { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.schilder-linien line { stroke: var(--linie); stroke-width: 1; transition: opacity 0.25s; }
.schilder-linien circle { fill: var(--text); transition: opacity 0.25s; }
.schild {
  position: absolute; left: 0; top: 0; max-width: 15em; padding: 4px 9px; border-radius: 7px;
  font-size: 14px; line-height: 1.25; background: rgba(10, 13, 24, 0.78);
  border: 1px solid rgba(140, 165, 230, 0.35); transition: opacity 0.25s;
}

.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
```

- [ ] **Step 3: `src/main.js` schreiben**

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './styles.css';
import { ProgressSpring, smoothstep } from './motion.js';
import { SCHICHTEN } from './teile.js';
import { versatzBei } from './stapel.js';
import { passendeEntfernung, mische } from './kamera.js';
import { baueZelle } from './platzhalter.js';
import { Schilder, schildDeckkraft } from './schilder.js';
import { bindeEingabe } from './eingabe.js';

const $ = (s) => document.querySelector(s);
const viewport = $('#viewport');
const regler = $('#oeffnung');
const ausgabe = $('#oeffnung-wert');
const knoepfe = [...document.querySelectorAll('.voreinstellungen button')];
const feder = new ProgressSpring(14);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const BLICK = new THREE.Vector3(0.35, 0.55, 1).normalize();

// ---------------------------------------------------------------- Szene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060a);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
viewport.append(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x120a1c, 1.1));
const licht = new THREE.DirectionalLight(0xffffff, 2.2);
licht.position.set(8, 20, 12);
const gegenlicht = new THREE.DirectionalLight(0x7a5cff, 1.2);
gegenlicht.position.set(-12, -6, -10);
scene.add(licht, gegenlicht);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableZoom = false;
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

// ---------------------------------------------------------------- Zelle und Stapel
const zelle = baueZelle();
scene.add(zelle);
zelle.updateMatrixWorld(true);
const schichten = SCHICHTEN.map((s) => {
  const gruppe = zelle.getObjectByName(s.id);
  const ruhe = new THREE.Box3().setFromObject(gruppe).getCenter(new THREE.Vector3()).toArray();
  return { ...s, gruppe, ruhe, basis: gruppe.position.clone() };
});

function wendeAn(p) {
  for (const s of schichten) {
    const [x, y, z] = versatzBei(s.ruhe, s.ordnung, p);
    s.gruppe.position.set(s.basis.x + x, s.basis.y + y, s.basis.z + z);
  }
}

function kugelBei(p) {
  wendeAn(p);
  zelle.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(zelle).getBoundingSphere(new THREE.Sphere());
}
const kugelZu = kugelBei(0);
const kugelAuf = kugelBei(1);
wendeAn(0);

// ---------------------------------------------------------------- Kamera folgt dem Öffnungsgrad
function rahmen(p) {
  const t = smoothstep(0, 1, p);
  return {
    ziel: kugelZu.center.clone().lerp(kugelAuf.center, t),
    entfernung: passendeEntfernung(mische(kugelZu.radius, kugelAuf.radius, t), camera.fov, camera.aspect),
  };
}
let letzterRahmen = null;

function startAnsicht() {
  letzterRahmen = rahmen(feder.value);
  controls.target.copy(letzterRahmen.ziel);
  camera.position.copy(letzterRahmen.ziel).addScaledVector(BLICK, letzterRahmen.entfernung);
  controls.update();
}

// Überträgt die Änderung des Rahmens seit dem letzten Bild; eigene Drehung, Verschiebung und Zoom bleiben.
function folgeRahmen(p) {
  const r = rahmen(p);
  const blick = camera.position.clone().sub(controls.target).multiplyScalar(r.entfernung / letzterRahmen.entfernung);
  controls.target.add(r.ziel.clone().sub(letzterRahmen.ziel));
  camera.position.copy(controls.target).add(blick);
  letzterRahmen = r;
}

function zoome(faktor, punkt = null) {
  const blick = camera.position.clone().sub(controls.target);
  const jetzt = blick.length();
  const neu = THREE.MathUtils.clamp(jetzt * faktor, letzterRahmen.entfernung * 0.1, letzterRahmen.entfernung * 2.5);
  if (punkt) {
    // Zoom um den Punkt unter Maus oder Fingermitte.
    const rect = viewport.getBoundingClientRect();
    const ndc = new THREE.Vector2(((punkt.x - rect.left) / rect.width) * 2 - 1, 1 - ((punkt.y - rect.top) / rect.height) * 2);
    const strahl = new THREE.Raycaster();
    strahl.setFromCamera(ndc, camera);
    const ebene = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), controls.target);
    const anker = strahl.ray.intersectPlane(ebene, new THREE.Vector3());
    if (anker) controls.target.add(anker.sub(controls.target).multiplyScalar(1 - neu / jetzt));
  }
  blick.setLength(neu);
  camera.position.copy(controls.target).add(blick);
  controls.update();
}

// ---------------------------------------------------------------- Bedienung
let auto = false;
let autoRichtung = 1;
let reglerZiehen = false;

function setzeOeffnung(wert) { feder.setTarget(wert); }
function stoppeAuto() { auto = false; $('#abspielen').textContent = 'Abspielen'; }
function starteAuto() {
  autoRichtung = feder.target >= 0.5 ? -1 : 1;
  auto = true;
  $('#abspielen').textContent = 'Anhalten';
}

const verarbeiteTouch = bindeEingabe(viewport, controls, {
  oeffne: (delta) => setzeOeffnung(feder.target + delta),
  zoome,
  beimStart: stoppeAuto,
});

regler.addEventListener('pointerdown', () => { reglerZiehen = true; });
window.addEventListener('pointerup', () => { reglerZiehen = false; });
regler.addEventListener('input', () => { stoppeAuto(); setzeOeffnung(regler.value / 1000); });
for (const k of knoepfe) k.addEventListener('click', () => { stoppeAuto(); setzeOeffnung(Number(k.dataset.wert)); });
$('#abspielen').addEventListener('click', () => (auto ? stoppeAuto() : starteAuto()));
$('#zoom-rein').addEventListener('click', () => zoome(0.8));
$('#zoom-raus').addEventListener('click', () => zoome(1.25));
$('#zuruecksetzen').addEventListener('click', () => { stoppeAuto(); feder.reset(0); wendeAn(0); startAnsicht(); });

let namenAn = false;
const schilder = new Schilder($('#schilder'));
schilder.setze(SCHICHTEN.map((s) => ({ id: s.id, text: s.name })));
$('#namen').addEventListener('click', (e) => {
  namenAn = !namenAn;
  e.currentTarget.setAttribute('aria-pressed', String(namenAn));
});

function zeichneSchilder(p) {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const anker = new Map();
  const deckkraft = new Map();
  for (const s of schichten) {
    const [x, y, z] = versatzBei(s.ruhe, s.ordnung, p);
    const v = new THREE.Vector3(s.ruhe[0] + x, s.ruhe[1] + y, s.ruhe[2] + z).project(camera);
    anker.set(s.id, v.z < 1 ? { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h } : null);
    deckkraft.set(s.id, namenAn ? schildDeckkraft(s.ordnung, p) : 0);
  }
  const oben = $('.kopf').getBoundingClientRect().bottom;
  const unten = h - $('.leiste').getBoundingClientRect().top;
  schilder.zeichne(anker, deckkraft, w, h, { oben, unten });
}

function zeigeStand(p) {
  if (!reglerZiehen) regler.value = String(Math.round(feder.target * 1000));
  ausgabe.textContent = `${Math.round(p * 100)} %`;
  for (const k of knoepfe) k.setAttribute('aria-pressed', String(Math.abs(Number(k.dataset.wert) - feder.target) < 0.02));
  viewport.dataset.oeffnung = p.toFixed(3);
}

function groesse() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', groesse);

// ---------------------------------------------------------------- Schleife
let letzteZeit = 0;
function bild(zeit) {
  requestAnimationFrame(bild);
  // Die Feder ist exakt integriert: Die Zeit wird nicht gekappt, sonst bremst ein ruckelnder Browser das Abspielen.
  const dt = letzteZeit ? Math.max(0, (zeit - letzteZeit) / 1000) : 1 / 60;
  letzteZeit = zeit;
  if (document.hidden) return;
  if (auto) {
    feder.setTarget(feder.target + (autoRichtung * dt) / 10);
    if ((autoRichtung > 0 && feder.target === 1) || (autoRichtung < 0 && feder.target === 0)) stoppeAuto();
  }
  verarbeiteTouch();
  const p = feder.step(ruhig.matches ? dt * 2 : dt);
  wendeAn(p);
  folgeRahmen(p);
  controls.update();
  renderer.render(scene, camera);
  zeichneSchilder(p);
  zeigeStand(p);
}

groesse();
startAnsicht();
requestAnimationFrame(bild);

// Für Browsertests: Öffnung setzen und lesen.
window.__zelle = { setzeOeffnung, get oeffnung() { return feder.value; } };
```

- [ ] **Step 4: Alle Tests und den Build laufen lassen**

Run: `npm test`
Expected: `pass 33`, `fail 0` (4 + 4 + 4 + 6 + 4 + 5 + 6 aus den Tasks 2 bis 8)

Run: `npm run build`
Expected: `✓ built in …`, ohne Fehler; Warnung zur Chunk-Größe von three ist in Ordnung.

- [ ] **Step 5: Commit**

```bash
git add index.html src/styles.css src/main.js
git commit -m "Viewer: Zelle öffnet sich zum Stapel, mit Zoom und Namen"
```

---

### Task 11: Prüfung im eingebauten Browser

**Files:**
- Create: `D:\KI Projekte\Modellwelten\.claude\launch.json` (eine Ebene über dem Projekt, im Arbeitsordner der Sitzung)

- [ ] **Step 1: Vorschau-Konfiguration schreiben**

```json
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "tierzelle",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["--prefix", "Tierzelle", "run", "dev"],
      "port": 5174
    }
  ]
}
```

- [ ] **Step 2: Vorschau starten**

Mit `preview_start` und `name: "tierzelle"`. Erwartung: Die Seite zeigt den dunklen Hintergrund, Kopf „Tierische Zelle“, die geschlossene, halbdurchsichtige Platzhalter-Zelle und die Bedienleiste. `read_console_messages` mit `onlyErrors: true` liefert keine Fehler.

- [ ] **Step 3: Öffnen prüfen**

Mit `javascript_tool`:
```js
window.__zelle.setzeOeffnung(1);
await new Promise((r) => setTimeout(r, 2500));
[document.querySelector('#viewport').dataset.oeffnung, document.querySelector('#oeffnung-wert').textContent]
```
Expected: `["1.000", "100 %"]`. Screenshot: zehn Schichten senkrecht übereinander, alle vollständig im Bild, die obere Membran ganz oben, die untere Schale ganz unten.

- [ ] **Step 4: Mausrad prüfen**

Mit `javascript_tool`:
```js
window.__zelle.setzeOeffnung(0);
await new Promise((r) => setTimeout(r, 2000));
const v = document.querySelector('#viewport');
for (let i = 0; i < 4; i++) v.dispatchEvent(new WheelEvent('wheel', { deltaY: 200, bubbles: true, cancelable: true }));
await new Promise((r) => setTimeout(r, 1500));
Number(v.dataset.oeffnung)
```
Expected: ein Wert zwischen `0.35` und `0.5` (4 × 0,11). Danach `ctrlKey: true` mit `deltaY: -200` senden: Die Öffnung bleibt gleich, das Bild ist größer (Screenshot).

- [ ] **Step 5: Namen prüfen**

Knopf „Namen“ klicken, dann „Stapel“ klicken, 2,5 s warten. Screenshot: Zehn Schilder stehen links untereinander, keines überlappt ein anderes oder den Kopf oder die Leiste, und jede Linie endet an ihrer Schicht. Danach „Zelle“ klicken: Nur die beiden Membranschilder bleiben.

- [ ] **Step 6: iPad-Format prüfen**

`resize_window` mit `preset: "tablet"`, Seite neu laden, „Stapel“ klicken, Screenshot: Der ganze Stapel ist zwischen Kopf und Leiste zu sehen, die Knöpfe sind nicht abgeschnitten. Danach `resize_window` mit `preset: "desktop"`.

- [ ] **Step 7: Fehlerfälle beheben**

Wenn ein Schritt scheitert: zuerst mit superpowers:systematic-debugging die Ursache suchen, dann beheben, `npm test` erneut ausführen und den Schritt wiederholen.

- [ ] **Step 8: Commit und Push**

```bash
git add -A
git commit -m "Grundgerüst im Browser geprüft"
git push
```
Die Konfiguration `launch.json` liegt außerhalb des Repositorys und wird nicht eingecheckt.

---

## Abdeckung des Entwurfs durch diesen Plan

| Entwurf | Hier umgesetzt | Später |
|---|---|---|
| Stapelreihenfolge, 10 Schichten (Abschn. 1) | Task 4, 5, 7 | echte Formen: Plan 2 |
| Mausrad/zwei Finger öffnen, Pinch, Drehen, Verschieben (Abschn. 2) | Task 3, 9, 10 | – |
| Voreinstellungen, Regler, Abspielen, Touchziele ≥ 44 px | Task 10 | einklappbarer Bedienkasten: Plan 4 |
| Schalter Namen, Schilder seitlich mit Linien | Task 8, 10 | – |
| Hinweis „Farben sind künstlich“ | Task 10 | Maßstabsbalken: Plan 3 |
| Bewegung, Antippen, Erklärtafeln, Detailansichten, Protokoll | – | Pläne 4 bis 7 |

---

## Abweichungen bei der Umsetzung (14.12.2026)

- **Kamerarahmen:** Der Stapel verschwand unten hinter der Bedienleiste, weil der Kameraabstand mit der ganzen Fensterhöhe rechnete. `main.js` berechnet jetzt in `groesse()` den freien Anteil zwischen Kopf und Leiste (`freiAnteil`) und verschiebt die Bildmitte dorthin (`camera.setViewOffset`); `rahmen()` passt die Kugel in diesen freien Bereich ein.
- **Schilder außerhalb des Bildes:** Schichten, deren Mitte außerhalb des Bildes liegt, bekommen kein Schild mehr (sonst wurden Schilder an den Rand gedrückt, mit Linien ins Leere).
- **Test smoothstep:** Vergleich mit Toleranz statt exakt (Gleitkomma 0,5000000000000001).
- **Vorschau-Konfiguration** liegt in `Tierzelle/.claude/launch.json` (Arbeitsordner der Sitzung), `.claude/` steht in `.gitignore`.

**Für Plan 2/3 beobachtet:** Im Stapel überlappen Mitochondrien und Bläschen senkrecht, weil sie in der Zelle über die ganze Höhe verteilt sind. Die Schichten brauchen im echten Modell eine flachere Verteilung oder mehr Stapelabstand.
