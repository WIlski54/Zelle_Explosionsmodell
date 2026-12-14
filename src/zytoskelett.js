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
