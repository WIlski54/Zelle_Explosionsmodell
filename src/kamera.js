// Abstand, bei dem eine Kugel mit diesem Radius ganz ins Bild passt (senkrecht und waagerecht).
// fovGrad: senkrechter Öffnungswinkel der Kamera; aspekt: Breite / Höhe; rand: Luft um die Kugel.
export function passendeEntfernung(radius, fovGrad, aspekt, rand = 1.12) {
  const senkrecht = (fovGrad * Math.PI) / 180 / 2;
  const waagerecht = Math.atan(Math.tan(senkrecht) * aspekt);
  return (radius * rand) / Math.sin(Math.min(senkrecht, waagerecht));
}

export const mische = (a, b, t) => a + (b - a) * t;
