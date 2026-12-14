import * as THREE from 'three';
import { MEMBRAN, kernWert } from '../lage.js';
import { bestandteile, gesamtdauer, inZelle, membranNormale, schichtVon, weich, zeitplan } from './werkzeug.js';

// Mittelpunkte aller Bläschen eines Meshes (im Raum der Schicht blaeschen).
function mitten(mesh) {
  mesh.updateMatrix();
  const pos = mesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  return bestandteile(mesh.geometry).filter((e) => e.length >= 6).map((ecken) => {
    const p = new THREE.Vector3();
    for (const i of ecken) p.add(v.fromBufferAttribute(pos, i));
    return p.divideScalar(ecken.length).applyMatrix4(mesh.matrix);
  });
}

// Höhe der oberen Membran (ungewellt, 'rand' nach innen) über dem Punkt (x, z).
function obereMembran(x, z, rand) {
  const r = MEMBRAN.radius - rand;
  const h = MEMBRAN.halbhoehe - rand;
  return new THREE.Vector3(x, h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (r * r))), z);
}

// Clathrin-vermittelte Endozytose (Zeitraffer, 4 Schritte).
export class Endozytose {
  constructor({ zelle }) {
    this.zelle = zelle;
    // Frühes Endosom: das Endosom, über dem die obere Membran am nächsten liegt.
    const endosomen = mitten(zelle.getObjectByName('endosomen'));
    const abstandNachOben = (p) => obereMembran(p.x, p.z, 0.05).y - p.y;
    const endosom = endosomen.reduce((b, p) => (abstandNachOben(p) < abstandNachOben(b) ? p : b));
    const membran = obereMembran(endosom.x, endosom.z, 0.05);
    // Lysosom: näher am Kern als das Endosom (späte Endosomen liegen kernnah), davon das nächste.
    const lysosomen = mitten(zelle.getObjectByName('lysosomen'));
    const kernnaeher = lysosomen.filter((p) => kernWert(p) < kernWert(endosom));
    const auswahl = kernnaeher.length ? kernnaeher : lysosomen;
    const lysosom = auswahl.reduce((b, p) => (p.distanceTo(endosom) < b.distanceTo(endosom) ? p : b));
    this.normale = membranNormale(membran);
    const blaeschen = schichtVon(zelle, 'blaeschen');
    this.anker = {
      membran: { gruppe: schichtVon(zelle, 'membran_oben'), p: membran },
      grube: { gruppe: schichtVon(zelle, 'membran_oben'), p: membran.clone().addScaledVector(this.normale, -0.14) },
      innen: { gruppe: schichtVon(zelle, 'membran_oben'), p: membran.clone().addScaledVector(this.normale, -0.5) },
      endosom: { gruppe: blaeschen, p: endosom },
      lysosom: { gruppe: blaeschen, p: lysosom },
    };
    this.schritte = [
      { dauer: 2.5, text: '1 · Clathrin-Grube bildet sich' },
      { dauer: 1.2, text: '2 · Abschnürung (Dynamin)' },
      { dauer: 1, text: '2 · Vesikel wirft die Clathrin-Hülle ab' },
      { dauer: 3, text: '3 · Verschmelzung mit dem frühen Endosom' },
      { dauer: 2.5, text: '3 · Rezeptoren kehren zur Membran zurück' },
      { dauer: 4, text: '4 · Spätes Endosom verschmilzt mit Lysosom' },
      { dauer: 1.5, text: '4 · Fracht wird abgebaut' },
    ];
    this.gesamt = gesamtdauer(this.schritte);
    this.t = 0;

    this.gruppe = new THREE.Group();
    this.gruppe.name = 'ablauf_endozytose';
    this.formen = [];
    const form = (g) => { this.formen.push(g); return g; };
    this.gitterStoff = new THREE.LineBasicMaterial({ color: 0xbfe6ff, transparent: true, depthWrite: false });
    this.gitter = new THREE.LineSegments(form(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.14, 1))), this.gitterStoff);
    this.vesikelStoff = new THREE.MeshStandardMaterial({ color: 0xcfe9ff, emissive: 0x6f9fd0, emissiveIntensity: 0.6, roughness: 0.4 });
    this.vesikel = new THREE.Mesh(form(new THREE.SphereGeometry(0.11, 14, 10)), this.vesikelStoff);
    const endoVorlage = zelle.getObjectByName('endosomen')?.material;
    this.spaetStoff = endoVorlage ? endoVorlage.clone() : new THREE.MeshStandardMaterial({ color: 0x3fb6a8 });
    this.spaet = new THREE.Mesh(form(new THREE.SphereGeometry(0.2, 16, 12)), this.spaetStoff);
    this.punktForm = form(new THREE.SphereGeometry(0.04, 8, 6));
    this.frachtStoff = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true });
    this.rezeptorStoff = new THREE.MeshBasicMaterial({ color: 0x8dffb0 });
    this.fracht = new THREE.Mesh(this.punktForm, this.frachtStoff);
    this.rezeptor = new THREE.Mesh(this.punktForm, this.rezeptorStoff);
    this.gruppe.add(this.gitter, this.vesikel, this.spaet, this.fracht, this.rezeptor);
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
    for (const o of this.gruppe.children) { o.visible = false; o.scale.setScalar(1); }
    this.gitterStoff.opacity = 1;
    this.frachtStoff.opacity = 1;
    const { gitter, vesikel, spaet, fracht, rezeptor } = this;
    const zeige = (...o) => o.forEach((x) => { x.visible = true; });
    switch (z.index) {
      case 0: // Gitter wächst an der Membraninnenseite, Fracht am Rezeptor darin
        zeige(gitter, fracht);
        this.#ort('grube', gitter.position);
        gitter.scale.setScalar(Math.max(0.01, u));
        fracht.position.copy(gitter.position);
        break;
      case 1: // Abschnürung nach innen
        zeige(gitter, vesikel, fracht);
        gitter.position.lerpVectors(this.#ort('grube', this.a), this.#ort('innen', this.b), u);
        vesikel.position.copy(gitter.position);
        fracht.position.copy(gitter.position);
        break;
      case 2: // Hülle fällt ab
        zeige(gitter, vesikel, fracht);
        this.#ort('innen', gitter.position);
        gitter.scale.setScalar(1 + 0.6 * u);
        this.gitterStoff.opacity = 1 - u;
        vesikel.position.copy(gitter.position);
        fracht.position.copy(gitter.position);
        break;
      case 3: // zum frühen Endosom, dort verschmelzen
        zeige(vesikel, fracht);
        vesikel.position.lerpVectors(this.#ort('innen', this.a), this.#ort('endosom', this.b), weich(Math.min(1, z.anteil / 0.8)));
        vesikel.scale.setScalar(Math.max(0.01, 1 - weich(Math.max(0, (z.anteil - 0.8) / 0.2))));
        fracht.position.copy(vesikel.position);
        break;
      case 4: // Rezeptor zurück zur Membran, Fracht bleibt im Endosom
        zeige(rezeptor, fracht);
        rezeptor.position.lerpVectors(this.#ort('endosom', this.a), this.#ort('grube', this.b), u);
        this.#ort('endosom', fracht.position);
        break;
      case 5: // spätes Endosom fährt zum Lysosom und verschmilzt
        zeige(spaet, fracht);
        spaet.position.lerpVectors(this.#ort('endosom', this.a), this.#ort('lysosom', this.b), weich(Math.min(1, z.anteil / 0.8)));
        spaet.scale.setScalar(Math.max(0.01, 1 - weich(Math.max(0, (z.anteil - 0.8) / 0.2))));
        fracht.position.copy(spaet.position);
        break;
      default: // Fracht wird im Lysosom abgebaut
        zeige(fracht);
        this.#ort('lysosom', fracht.position);
        this.frachtStoff.opacity = 1 - u;
    }
  }

  entferne() {
    this.gruppe.removeFromParent();
    for (const f of this.formen) f.dispose();
    for (const s of [this.gitterStoff, this.vesikelStoff, this.spaetStoff, this.frachtStoff, this.rezeptorStoff]) s.dispose();
  }
}
