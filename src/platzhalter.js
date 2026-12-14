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

const SAAT = 20261214;

// Eine Schicht als benannte Gruppe; r: gemeinsamer Zufallsstrom (baueZelle) oder ein neuer.
export function baueSchicht(id, r = zufall(SAAT)) {
  const gruppe = new THREE.Group();
  gruppe.name = id;
  gruppe.userData.schicht = id;
  gruppe.add(...BAU[id](r));
  return gruppe;
}

export function baueZelle() {
  const r = zufall(SAAT);
  const zelle = new THREE.Group();
  zelle.name = 'zelle';
  for (const s of SCHICHTEN) zelle.add(baueSchicht(s.id, r));
  return zelle;
}
