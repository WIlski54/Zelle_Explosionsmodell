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
