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
