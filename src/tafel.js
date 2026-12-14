import { TEILE, quelleLang } from './teile.js';

// Zerlegt einen Steckbrief-Text in Absätze (Leerzeile) aus Stücken { text, fett } (**…** = fett).
export function abschnitte(text) {
  return text.split('\n\n').map((absatz) =>
    absatz.split('**').map((stueck, i) => ({ text: stueck, fett: i % 2 === 1 })).filter((s) => s.text));
}

// Baut Absätze als DOM (ohne innerHTML: Texte werden nie als HTML gelesen).
function absaetze(text) {
  return abschnitte(text).map((stuecke) => {
    const p = document.createElement('p');
    for (const s of stuecke) {
      if (!s.fett) { p.append(s.text); continue; }
      const b = document.createElement('strong');
      b.textContent = s.text;
      p.append(b);
    }
    return p;
  });
}

// Erklärtafel rechts: Titel, Text, Lehrplanbezug, Quelle.
export class Tafel {
  constructor(el, { schliessen }) {
    this.el = el;
    this.teil = null;
    el.querySelector('.tafel-zu').addEventListener('click', schliessen);
  }

  zeige(teil) {
    const t = TEILE[teil];
    if (!t) { this.verstecke(); return; }
    this.teil = teil;
    this.el.querySelector('.tafel-titel').textContent = t.name;
    this.el.querySelector('.tafel-text').replaceChildren(...absaetze(t.text));
    const lehrplan = this.el.querySelector('.tafel-lehrplan');
    lehrplan.hidden = !t.lehrplan;
    lehrplan.replaceChildren(...(t.lehrplan ? absaetze(`**Lehrplan:** ${t.lehrplan}`)[0].childNodes : []));
    this.el.querySelector('.tafel-quelle').textContent = `Quelle: ${quelleLang(t.quelle)}`;
    this.el.hidden = false;
    this.el.scrollTop = 0;
  }

  verstecke() {
    this.teil = null;
    this.el.hidden = true;
  }
}
