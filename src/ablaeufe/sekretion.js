import * as THREE from 'three';
import {
  Bahn, KERNMITTE, aufMembran, gesamtdauer, inZelle, membranNormale, ruckDauer, ruckStrecke, schichtEcken, schichtVon, weich, zeitplan,
} from './werkzeug.js';
import { mikrotubuliPfade } from '../zytoskelett.js';

const naechster = (liste, p) => liste.reduce((b, q) => (q.distanceToSquared(p) < b.distanceToSquared(p) ? q : b));

// Sekretion (Zeitraffer): rauer ER → cis-Golgi → trans-Golgi → Mikrotubulus (Kinesin, Echtzeit) → Membran.
export class Sekretion {
  constructor({ zelle }) {
    this.zelle = zelle;
    const golgi = schichtEcken(zelle.getObjectByName('golgi_zisternen'));
    // cis-Seite: die kernzugewandte Hälfte des Golgi-Apparats; dort der Punkt, dem das raue ER am nächsten kommt.
    const abstaende = golgi.map((q) => q.distanceTo(KERNMITTE)).sort((x, y) => x - y);
    const cisSeite = golgi.filter((q) => q.distanceTo(KERNMITTE) <= abstaende[Math.floor(abstaende.length / 2)]);
    const erEcken = schichtEcken(zelle.getObjectByName('raues_er')).filter((_, i) => i % 3 === 0);
    let cis = cisSeite[0];
    let er = erEcken[0];
    for (const q of cisSeite) {
      const e = naechster(erEcken, q);
      if (e.distanceToSquared(q) < er.distanceToSquared(cis)) { cis = q; er = e; }
    }
    const trans = golgi.reduce((b, q) => (q.distanceToSquared(KERNMITTE) > b.distanceToSquared(KERNMITTE) ? q : b));
    // Mikrotubulus, der nahe an trans vorbeiläuft und vom Kern weg nach außen führt.
    const abstand = (pfad) => Math.min(...pfad.map((p) => p.distanceTo(trans)));
    const pfad = mikrotubuliPfade()
      .filter((p) => p.length >= 4 && p.at(-1).distanceTo(KERNMITTE) > trans.distanceTo(KERNMITTE) + 2)
      .reduce((b, p) => (abstand(p) < abstand(b) ? p : b));
    const start = pfad.indexOf(naechster(pfad, trans));
    this.bahn = new Bahn(pfad.slice(Math.min(start, pfad.length - 2)));
    const ende = this.bahn.punkte.at(-1);
    const membran = aufMembran(ende, 0.05);
    this.normale = membranNormale(membran);
    this.anker = {
      er: { gruppe: schichtVon(zelle, 'rer'), p: er },
      cis: { gruppe: schichtVon(zelle, 'golgi'), p: cis },
      trans: { gruppe: schichtVon(zelle, 'golgi'), p: trans },
      membran: { gruppe: schichtVon(zelle, membran.y >= 0 ? 'membran_oben' : 'membran_unten'), p: membran },
    };
    this.mt = schichtVon(zelle, 'zytoskelett');
    this.schritte = [
      { dauer: 1.5, text: 'Vesikel schnürt sich vom rauen ER ab (COPII)' },
      { dauer: 2.5, text: 'Fahrt zur cis-Seite des Golgi-Apparats' },
      { dauer: 3, text: 'Durch den Golgi-Apparat: cis → trans' },
      { dauer: 1, text: 'Übergabe an einen Mikrotubulus' },
      { dauer: ruckDauer(this.bahn.laenge), text: 'Fahrt am Mikrotubulus nach außen (Kinesin, Echtzeit)' },
      { dauer: 1.5, text: 'Durch den Aktinkortex, Andocken' },
      { dauer: 3.5, text: 'Membranverschmelzung: Inhalt tritt aus' },
    ];
    this.gesamt = gesamtdauer(this.schritte);
    this.t = 0;

    this.gruppe = new THREE.Group();
    this.gruppe.name = 'ablauf_sekretion';
    const vorlage = zelle.getObjectByName('golgi_vesikel')?.material;
    this.stoff = vorlage ? vorlage.clone() : new THREE.MeshStandardMaterial({ color: 0xe0457b });
    if (this.stoff.emissive) this.stoff.emissiveIntensity = 1.8; // leuchtet, damit das wandernde Vesikel auffällt
    this.vesikel = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), this.stoff);
    this.inhaltForm = new THREE.SphereGeometry(0.035, 8, 6);
    this.inhaltStoff = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, depthWrite: false });
    this.inhalt = Array.from({ length: 6 }, (_, i) => {
      const m = new THREE.Mesh(this.inhaltForm, this.inhaltStoff);
      const w = (i / 6) * Math.PI * 2;
      m.userData.streuung = new THREE.Vector3(Math.cos(w), Math.sin(w * 2) * 0.5, Math.sin(w));
      return m;
    });
    this.gruppe.add(this.vesikel, ...this.inhalt);
    zelle.add(this.gruppe);
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.zeitplan = zeitplan(this.schritte, 0);
  }

  get schritt() { return this.zeitplan.text; }

  #ort(name, ziel) { return inZelle(this.anker[name].gruppe, this.zelle, this.anker[name].p, ziel); }

  aktualisiere(dt) {
    this.t = (this.t + dt) % this.gesamt;
    const z = zeitplan(this.schritte, this.t);
    this.zeitplan = z;
    const u = weich(z.anteil);
    const v = this.vesikel;
    v.visible = true;
    v.scale.setScalar(1);
    for (const m of this.inhalt) m.visible = false;
    switch (z.index) {
      case 0: this.#ort('er', v.position); v.scale.setScalar(Math.max(0.01, u)); break;
      case 1: v.position.lerpVectors(this.#ort('er', this.a), this.#ort('cis', this.b), u); break;
      case 2: v.position.lerpVectors(this.#ort('cis', this.a), this.#ort('trans', this.b), u); break;
      case 3: v.position.lerpVectors(this.#ort('trans', this.a), inZelle(this.mt, this.zelle, this.bahn.punkte[0], this.b), u); break;
      case 4: inZelle(this.mt, this.zelle, this.bahn.punkt(ruckStrecke(z.anteil * this.schritte[4].dauer), this.a), v.position); break;
      case 5: v.position.lerpVectors(inZelle(this.mt, this.zelle, this.bahn.punkte.at(-1), this.a), this.#ort('membran', this.b), u); break;
      default: {
        // Verschmelzung: Das Vesikel geht in der Membran auf, der Inhalt verteilt sich außen.
        this.#ort('membran', v.position);
        v.scale.setScalar(Math.max(0.01, 1 - weich(Math.min(1, z.anteil / 0.4))));
        this.inhaltStoff.opacity = 1 - z.anteil;
        for (const m of this.inhalt) {
          m.visible = true;
          m.position.copy(v.position)
            .addScaledVector(this.normale, 0.08 + 0.7 * z.anteil)
            .addScaledVector(m.userData.streuung, 0.35 * z.anteil);
        }
      }
    }
  }

  entferne() {
    this.gruppe.removeFromParent();
    this.vesikel.geometry.dispose();
    this.stoff.dispose();
    this.inhaltForm.dispose();
    this.inhaltStoff.dispose();
  }
}
