import { Sekretion } from './ablaeufe/sekretion.js';
import { Endozytose } from './ablaeufe/endozytose.js';
import { Kernporen } from './ablaeufe/kernporen.js';
import { Mitochondrien } from './ablaeufe/mitochondrien.js';
import { Zytosol } from './ablaeufe/zytosol.js';

// Die Abläufe des Steckbriefs (Abschnitt 3) mit Kennzeichnung des Tempos und Erklärtafel (teile.js).
export const ABLAEUFE = Object.freeze([
  { id: 'sekretion', name: 'Sekretion', tempo: 'Zeitraffer', klasse: Sekretion, tafel: 'ablauf_sekretion' },
  { id: 'endozytose', name: 'Endozytose', tempo: 'Zeitraffer', klasse: Endozytose, tafel: 'ablauf_endozytose' },
  { id: 'kernporen', name: 'Kernporen', tempo: 'Zeitlupe', klasse: Kernporen, tafel: 'ablauf_kernporen' },
  { id: 'mitochondrien', name: 'Mitochondrien', tempo: 'Echtzeit', klasse: Mitochondrien, tafel: 'ablauf_mitochondrien' },
  { id: 'zytosol', name: 'Zytosol', tempo: 'schematisch', klasse: Zytosol, tafel: 'ablauf_zytosol' },
].map((a) => Object.freeze(a)));

const MAX_SCHRITT = 0.1; // Sekunden: nach einem Ruckler springt kein Ablauf

export class Bewegung {
  constructor(zelle) {
    this.zelle = zelle;
    this.an = false;
    this.gewaehlt = new Set(ABLAEUFE.map((a) => a.id));
    this.laufend = new Map();
  }

  setzeAn(an) {
    this.an = an;
    this.#abgleichen();
  }

  setzeGewaehlt(id, an) {
    if (an) this.gewaehlt.add(id);
    else this.gewaehlt.delete(id);
    this.#abgleichen();
  }

  #abgleichen() {
    for (const a of ABLAEUFE) {
      const soll = this.an && this.gewaehlt.has(a.id);
      const ablauf = this.laufend.get(a.id);
      if (soll && !ablauf) this.laufend.set(a.id, new a.klasse({ zelle: this.zelle }));
      if (!soll && ablauf) {
        ablauf.entferne();
        this.laufend.delete(a.id);
      }
    }
  }

  aktualisiere(dt) {
    const d = Math.min(Math.max(0, dt), MAX_SCHRITT);
    for (const ablauf of this.laufend.values()) ablauf.aktualisiere(d);
  }

  // Für die Anzeige: laufende Abläufe in fester Reihenfolge.
  anzeige() {
    return ABLAEUFE.filter((a) => this.laufend.has(a.id)).map((a) => ({
      id: a.id, name: a.name, tempo: a.tempo, tafel: a.tafel, schritt: this.laufend.get(a.id).schritt,
    }));
  }
}
