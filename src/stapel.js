import { smoothstep } from './motion.js';

// abstand: senkrechter Abstand der Schichtmitten im Stapel (µm).
// staffelung: Verzögerung je Schicht; dauer: Anteil des Gesamtwegs, den eine Schicht für ihre Fahrt braucht.
// Bedingung: staffelung * (anzahl - 1) + dauer <= 1, damit die unterste Schicht bei 1 ankommt.
export const STAPEL = Object.freeze({ abstand: 6, staffelung: 0.05, dauer: 0.55 });

export function schichtT(p, ordnung, { staffelung, dauer } = STAPEL) {
  const start = (ordnung - 1) * staffelung;
  // Ende auf 1 begrenzen, damit Rundungsfehler die unterste Schicht nicht knapp vor dem Ziel stehen lassen.
  return smoothstep(start, Math.min(1, start + dauer), p);
}

// Höhe der Schichtmitte im fertigen Stapel; der Stapel ist um y = 0 zentriert.
export function stapelZiel(ordnung, anzahl = 10, abstand = STAPEL.abstand) {
  return ((anzahl + 1) / 2 - ordnung) * abstand;
}

// ruhe: Mittelpunkt der Schicht in der zusammengesetzten Zelle [x, y, z].
// Rückgabe: Verschiebung [dx, dy, dz] beim Öffnungsgrad p (0 = Zelle, 1 = Stapel).
export function versatzBei(ruhe, ordnung, p, anzahl = 10) {
  const t = schichtT(p, ordnung);
  return [-ruhe[0] * t, (stapelZiel(ordnung, anzahl) - ruhe[1]) * t, -ruhe[2] * t];
}
