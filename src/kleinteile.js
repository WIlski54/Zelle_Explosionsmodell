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
