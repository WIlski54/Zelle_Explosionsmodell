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
