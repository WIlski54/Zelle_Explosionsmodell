import { twoFingerStep } from './gestures.js';

// Mausrad öffnet/schließt; Strg/⌘ + Mausrad (auch Trackpad-Pinch) zoomt.
// Touch: ein Finger dreht (OrbitControls), zwei Finger parallel öffnen/schließen, Pinch zoomt.
// Die Zwei-Finger-Geste bleibt bis zum Loslassen festgelegt; solange sind die OrbitControls gesperrt.
// rueckrufe: { oeffne(delta), zoome(faktor, punkt), beimStart() }
// Rückgabe: verarbeite(), einmal pro Bild aufrufen.
export function bindeEingabe(flaeche, steuerung, { oeffne, zoome, beimStart }) {
  const finger = new Map();
  let geste = null;
  let modus = null;
  const werte = () => {
    const [a, b] = [...finger.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  flaeche.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) { zoome(Math.exp(e.deltaY * 0.004), { x: e.clientX, y: e.clientY }); return; }
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? flaeche.clientHeight : 1);
    beimStart();
    oeffne(Math.max(-0.14, Math.min(0.14, delta * 0.00055)));
  }, { passive: false });

  flaeche.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.size === 2) { steuerung.enabled = false; modus = null; geste = werte(); beimStart(); }
  }, true);

  flaeche.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !finger.has(e.pointerId)) return;
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.size === 2) e.preventDefault();
  }, { capture: true, passive: false });

  const los = (e) => {
    finger.delete(e.pointerId);
    // Erst freigeben, wenn alle Finger weg sind: sonst springt die Kamera beim Wechsel auf einen Finger.
    if (finger.size === 0) { steuerung.enabled = true; geste = null; modus = null; }
  };
  flaeche.addEventListener('pointerup', los, true);
  flaeche.addEventListener('pointercancel', los, true);

  return function verarbeite() {
    if (finger.size !== 2 || !geste) return;
    const neu = werte();
    const schritt = twoFingerStep(geste, neu, modus);
    if (!schritt.mode) return;
    modus = schritt.mode;
    if (modus === 'pinch') zoome(schritt.zoomRatio, neu);
    if (modus === 'explode') oeffne(schritt.movement / Math.max(250, flaeche.clientHeight * 0.55));
    geste = neu;
  };
}
