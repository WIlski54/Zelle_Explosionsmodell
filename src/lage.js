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
