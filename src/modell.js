import * as THREE from 'three';
import { SCHICHTEN } from './teile.js';

// Bringt die Schichten einer geladenen Szene in die Reihenfolge von teile.js.
// Fehlende oder leere Schichten (z. B. das Zytoskelett bis Plan 3) liefert ersatz(id).
export function ordneSchichten(wurzel, ersatz) {
  const zelle = new THREE.Group();
  zelle.name = 'zelle';
  const ersetzt = [];
  for (const s of SCHICHTEN) {
    let gruppe = wurzel.getObjectByName(s.id);
    let formen = 0;
    gruppe?.traverse((o) => { if (o.isMesh) formen++; });
    if (!gruppe || formen === 0) {
      gruppe = ersatz(s.id);
      ersetzt.push(s.id);
    }
    gruppe.userData.schicht = s.id;
    zelle.add(gruppe);
  }
  return { zelle, ersetzt };
}

// Durchscheinende Teile (Membran, perizentrioläres Material): beidseitig sichtbar, ohne Tiefenschreiben,
// nach den undurchsichtigen Teilen gezeichnet, damit die Organellen dahinter sichtbar bleiben.
export function passeMaterialAn(wurzel) {
  wurzel.traverse((o) => {
    if (!o.isMesh || !o.material.transparent) return;
    o.material.side = THREE.DoubleSide;
    o.material.depthWrite = false;
    o.renderOrder = 2;
  });
}
