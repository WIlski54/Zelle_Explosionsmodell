import * as THREE from 'three';
import { TEILE } from './teile.js';

// Hervorhebung über Material-Klone (Vorbild: Honigbiene). Originalmaterialien werden nie verändert;
// nach dem Ausblenden bekommt jedes Objekt genau sein ursprüngliches Material zurück.
const GEIST = 0.12; // Deckkraft nicht gewählter, undurchsichtiger Teile
const DURCHSICHTIG = 0.4; // schon durchsichtige Teile: Anteil ihrer eigenen Deckkraft
const DAUER = 0.35; // Sekunden zum Ein- und Ausblenden
const BERNSTEIN = new THREE.Color(0xffa63a);

// Eine Schicht umfasst ihre Unterteile (Kern → Nukleolus), ein Unterteil nicht seine Schicht.
export function gehoertZu(teil, auswahl) {
  return teil === auswahl || TEILE[teil]?.schicht === auswahl;
}

export class Hervorhebung {
  // eintraege: [{ objekt, teil }] (Mesh, InstancedMesh, LineSegments)
  constructor(eintraege) {
    this.eintraege = eintraege.map((e) => ({ ...e, original: e.objekt.material }));
    this.auswahl = null;
    this.letzte = null; // für das Ausblenden nach dem Abwählen
    this.faktor = 0;
    this.zeit = 0;
    this.klone = new Map(); // Originalmaterial → { geist, fett }
  }

  setze(teil) {
    this.auswahl = teil ?? null;
    if (this.auswahl) this.letzte = this.auswahl;
    this.#zuweisen();
  }

  #klon(m) {
    let k = this.klone.get(m);
    if (k) return k;
    const geist = m.clone();
    geist.transparent = true;
    geist.depthWrite = false;
    geist.userData = { basis: m.opacity, ziel: m.transparent ? m.opacity * DURCHSICHTIG : GEIST };
    const fett = m.clone();
    if (fett.emissive) {
      fett.emissive = BERNSTEIN.clone();
      fett.emissiveIntensity = 0;
    }
    if (m.transparent) fett.opacity = Math.min(0.6, m.opacity * 2.5);
    k = { geist, fett };
    this.klone.set(m, k);
    return k;
  }

  #zuweisen() {
    const auswahl = this.auswahl ?? (this.faktor > 0 ? this.letzte : null);
    for (const e of this.eintraege) {
      const ziel = auswahl ? this.#klon(e.original)[gehoertZu(e.teil, auswahl) ? 'fett' : 'geist'] : e.original;
      if (e.objekt.material !== ziel) e.objekt.material = ziel;
    }
  }

  // Einmal pro Bild: Ein-/Ausblenden und Pulsieren.
  aktualisiere(dt, ruhig = false) {
    this.zeit += dt;
    const soll = this.auswahl ? 1 : 0;
    if (this.faktor !== soll) {
      this.faktor = soll > this.faktor ? Math.min(1, this.faktor + dt / DAUER) : Math.max(0, this.faktor - dt / DAUER);
      if (this.faktor === 0) this.#zuweisen();
    }
    const f = this.faktor * this.faktor * (3 - 2 * this.faktor);
    const puls = ruhig ? 0.25 : 0.2 + 0.12 * Math.sin(this.zeit * 3.4);
    for (const { geist, fett } of this.klone.values()) {
      geist.opacity = geist.userData.basis + (geist.userData.ziel - geist.userData.basis) * f;
      if (fett.emissive) fett.emissiveIntensity = puls * f;
    }
  }
}
