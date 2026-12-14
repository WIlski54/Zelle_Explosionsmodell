const LAENGEN = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1]; // µm; benachbarte Werte höchstens 2,5-fach

// Bildpunkte je µm in der Entfernung des Drehpunkts (perspektivische Kamera, Bildhöhe in CSS-Pixeln).
export function bildpunkteProMikrometer(hoehePx, fovGrad, entfernung) {
  return hoehePx / (2 * entfernung * Math.tan((fovGrad * Math.PI) / 360));
}

// Längste runde Länge, deren Balken höchstens max Bildpunkte lang ist.
export function massstab(pxProUm, max = 160) {
  const um = LAENGEN.find((l) => l * pxProUm <= max) ?? LAENGEN.at(-1);
  return { um, px: um * pxProUm, text: `${String(um).replace('.', ',')} µm` };
}
