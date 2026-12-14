import { smoothstep } from './motion.js';

// Membranschichten (oberste und unterste) sind immer beschriftet; innere Schichten erst beim Öffnen.
export function schildDeckkraft(ordnung, p, anzahl = 10) {
  if (ordnung === 1 || ordnung === anzahl) return 1;
  return smoothstep(0.08, 0.3, p);
}

// Seitenspalte: Schilder links, nach Ankerhöhe sortiert, ohne Überlappung, innerhalb des freien Bereichs.
// items: [{ id, ax, ay, w, h }] in Pixeln. Rückgabe: [{ id, x, y, w, h, ax, ay, lx, ly }],
// (lx, ly) ist der Ansatz der Linie am rechten Rand des Schildes.
export function seitenLayout(items, { breite, hoehe, rand = 12, abstand = 6, oben = 0, unten = 0 }) {
  const sortiert = [...items].sort((a, b) => a.ay - b.ay);
  const ergebnis = [];
  let frei = oben + rand;
  for (const it of sortiert) {
    const y = Math.max(frei, it.ay - it.h / 2);
    ergebnis.push({ id: it.id, x: rand, y, w: it.w, h: it.h, ax: it.ax, ay: it.ay });
    frei = y + it.h + abstand;
  }
  // Was unten übersteht, von unten her nach oben zurückschieben.
  let grenze = hoehe - unten - rand;
  for (let i = ergebnis.length - 1; i >= 0; i--) {
    const e = ergebnis[i];
    if (e.y + e.h > grenze) e.y = grenze - e.h;
    grenze = e.y - abstand;
  }
  return ergebnis.map((e) => ({ ...e, lx: e.x + e.w, ly: e.y + e.h / 2 }));
}

const SVG = 'http://www.w3.org/2000/svg';

// Verwaltet die HTML-Schilder und die SVG-Linien über dem 3D-Bild.
export class Schilder {
  constructor(container) {
    this.container = container;
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.setAttribute('class', 'schilder-linien');
    container.append(this.svg);
    this.eintraege = [];
  }

  // liste: [{ id, text, zusatz? }]
  setze(liste) {
    for (const e of this.eintraege) { e.el.remove(); e.linie.remove(); e.punkt.remove(); }
    this.eintraege = liste.map(({ id, text, zusatz }) => {
      const el = document.createElement('div');
      el.className = 'schild';
      el.textContent = text;
      if (zusatz) {
        const z = document.createElement('small');
        z.textContent = zusatz;
        el.append(z);
      }
      el.dataset.teil = id;
      const linie = document.createElementNS(SVG, 'line');
      const punkt = document.createElementNS(SVG, 'circle');
      punkt.setAttribute('r', '3');
      this.container.append(el);
      this.svg.append(linie, punkt);
      return { id, el, linie, punkt };
    });
  }

  // anker: Map id -> { x, y } oder null; deckkraft: Map id -> 0..1; rahmen: { oben, unten } in Pixeln.
  zeichne(anker, deckkraft, breite, hoehe, rahmen = {}) {
    this.svg.setAttribute('viewBox', `0 0 ${breite} ${hoehe}`);
    const sichtbar = this.eintraege.filter((e) => anker.get(e.id) && (deckkraft.get(e.id) ?? 0) > 0.01);
    const items = sichtbar.map((e) => ({ id: e.id, w: e.el.offsetWidth, h: e.el.offsetHeight, ax: anker.get(e.id).x, ay: anker.get(e.id).y }));
    const layout = new Map(seitenLayout(items, { breite, hoehe, ...rahmen }).map((l) => [l.id, l]));
    for (const e of this.eintraege) {
      const l = layout.get(e.id);
      const d = l ? String(deckkraft.get(e.id)) : '0';
      e.el.style.opacity = e.linie.style.opacity = e.punkt.style.opacity = d;
      e.el.style.visibility = l ? 'visible' : 'hidden';
      e.linie.style.display = e.punkt.style.display = l ? '' : 'none';
      if (!l) continue;
      e.el.style.transform = `translate(${l.x}px, ${l.y}px)`;
      e.linie.setAttribute('x1', l.lx.toFixed(1)); e.linie.setAttribute('y1', l.ly.toFixed(1));
      e.linie.setAttribute('x2', l.ax.toFixed(1)); e.linie.setAttribute('y2', l.ay.toFixed(1));
      e.punkt.setAttribute('cx', l.ax.toFixed(1)); e.punkt.setAttribute('cy', l.ay.toFixed(1));
    }
  }
}
