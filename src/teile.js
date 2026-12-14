// Die zehn Schichten des Stapels, von oben (1) nach unten (10); Reihenfolge laut Entwurf, Abschnitt 1.
// Die IDs sind zugleich die Knotennamen im Modell (Platzhalter jetzt, Blender-GLB ab Plan 2).
// Plan 4 ergänzt je Eintrag Fachbegriff, Erklärtext und Quelle aus dem freigegebenen Steckbrief.
export const SCHICHTEN = Object.freeze([
  { id: 'membran_oben', name: 'Plasmamembran', ordnung: 1 },
  { id: 'zytoskelett', name: 'Zytoskelett', ordnung: 2 },
  { id: 'kern', name: 'Zellkern', ordnung: 3 },
  { id: 'rer', name: 'Raues ER', ordnung: 4 },
  { id: 'ser', name: 'Glattes ER', ordnung: 5 },
  { id: 'golgi', name: 'Golgi-Apparat', ordnung: 6 },
  { id: 'mitochondrien', name: 'Mitochondrien', ordnung: 7 },
  { id: 'blaeschen', name: 'Lysosomen, Peroxisomen, Endosomen', ordnung: 8 },
  { id: 'zentrosom', name: 'Zentrosom', ordnung: 9 },
  { id: 'membran_unten', name: 'Plasmamembran mit Zytosol', ordnung: 10 },
].map((s) => Object.freeze(s)));

export const schicht = (id) => SCHICHTEN.find((s) => s.id === id) ?? null;
