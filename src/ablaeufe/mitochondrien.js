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
