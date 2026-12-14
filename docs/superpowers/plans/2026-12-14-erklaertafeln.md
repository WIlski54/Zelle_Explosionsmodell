# Tierische Zelle – Plan 4: Erklärtafeln, Antippen, einklappbarer Bedienkasten – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein angetipptes Organell wird hervorgehoben (der Rest abgeblendet) und rechts erscheint seine Erklärtafel mit den freigegebenen Steckbrief-Texten. Der Bedienkasten lässt sich einklappen, und die Hinweistexte des Steckbriefs sind auch auf dem Tablet sichtbar.

**Architecture:** `teile.js` wird die einzige Stelle für Fachtexte (`TEILE`: Schild, Erklärtext, Lehrplanbezug, Quelle; Unterteile wie Nukleolus und Lysosom mit Verweis auf ihre Schicht). `antippen.js` ordnet getroffene Objekte einem Teil zu; durchscheinende Hüllen sind „weich“ und werden durchtippt. `hervorheben.js` tauscht Materialien gegen Klone (Original bleibt unberührt) und blendet weich. `tafel.js` füllt die Erklärtafel. `main.js` verbindet alles.

**Tech Stack:** three 0.180 (Raycaster, auch auf InstancedMesh), DOM, `node:test`.

**Grundlagen:** Entwurf Abschnitt 2 („Antippen eines Organells: Hervorhebung, Rest abgeblendet, Erklärtafel rechts“; „Bedienkasten einklappbar“); Texte: `docs/steckbrief-tierzelle.md` Abschnitt 1 (Hinweistexte) und 2 (Schichten), **wörtlich**.

**Nicht in diesem Plan:** „Hineinzoomen“ (Plan 6), Bewegungen (Plan 5), `protokoll.js` (Plan 7).

## Festlegungen

| Thema | Festlegung |
|---|---|
| Was antippbar ist | alle Flächen-Objekte (Mesh, InstancedMesh); Linien (Kortex, Glykokalyx) nicht, sie gehören zur Membran |
| Teil eines Objekts | eigener Eintrag nach Objektname (`nukleolus`, `ribosomen_frei` → `ribosomen`, `lysosomen` → `lysosom`, `peroxisomen` → `peroxisom`, `endosomen` → `endosom`), sonst die Schicht |
| Weiche Objekte | Membranhüllen und perizentrioläres Material: Der Tipp geht hindurch auf das erste feste Teil dahinter, aber nur, wenn dieses nicht schon im Stapel davon getrennt ist (Versatz der Schichten < 3, halber Stapelabstand). Sonst gilt die Hülle: Im Stapel ist die Membran so antippbar |
| Hervorhebung | gewählte Teile pulsieren bernsteinfarben; eine Schicht umfasst ihre Unterteile (Kern → Nukleolus), nicht umgekehrt; übrige Teile 12 % Deckkraft (Durchsichtiges 40 % seiner Deckkraft) |
| Erklärtafel | rechts; Titel, Text mit fetten Fachbegriffen, „Lehrplan:“, „Quelle:“ mit ausgeschriebenen Kürzeln; schließen mit ×, Esc, Tipp ins Leere oder „Ansicht zurücksetzen“ |
| Zusatzschild raues ER | „In der Zelle mit der äußeren Kernmembran verbunden“ als zweite Zeile des Schildes |
| Nukleolus | eigenes Schild (bei „Namen“, wie die inneren Schichten) |
| Hinweise | Farbhinweis immer sichtbar (Steckbrief); Explosionshinweis blendet beim Öffnen ein; auf schmalen Bildschirmen über der Bedienleiste rechts |
| Unterteile ohne Lehrplanbezug im Steckbrief | Nukleolus, freie Ribosomen: Zeile „Lehrplan“ entfällt (nichts erfinden) |

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/teile.js` | `TEILE`, `quelleLang` (neu), `SCHICHTEN` bleibt |
| `src/antippen.js` | `teilVon`, `waehleTreffer`, `waehlbareTeile`, `hervorhebbareTeile` |
| `src/hervorheben.js` | `Hervorhebung`, `gehoertZu` |
| `src/tafel.js` | `abschnitte` (Fettdruck-Zerlegung), `Tafel` |
| `src/schilder.js` | Zusatzzeile |
| `src/main.js`, `index.html`, `src/styles.css` | Einbau, Tafel, Klappknopf, Hinweise |

---

### Task 1: Fachtexte in `teile.js`

**Files:** Modify `src/teile.js`, `tests/teile.test.mjs`

- [ ] **Step 1: Tests anhängen (`tests/teile.test.mjs`)** – Import oben ersetzen durch

```js
import { SCHICHTEN, schicht, TEILE, quelleLang } from '../src/teile.js';
```

und anhängen:

```js
test('jede Schicht hat eine Erklärtafel mit gleichem Schild', () => {
  for (const s of SCHICHTEN) {
    assert.ok(TEILE[s.id], s.id);
    assert.equal(TEILE[s.id].name, s.name);
  }
});

test('jeder Eintrag hat Name, Erklärtext und Quelle; Unterteile verweisen auf eine Schicht', () => {
  for (const [key, t] of Object.entries(TEILE)) {
    assert.ok(t.name && t.text.length >= 80 && t.quelle, key);
    if (t.schicht) assert.ok(schicht(t.schicht), `${key}: Schicht ${t.schicht}`);
    assert.equal((t.text.match(/\*\*/g) ?? []).length % 2, 0, `${key}: ** nicht paarig`);
  }
  for (const key of ['nukleolus', 'ribosomen', 'lysosom', 'peroxisom', 'endosom']) assert.ok(TEILE[key]?.schicht, key);
});

test('Darstellungsregeln des Steckbriefs', () => {
  const alles = JSON.stringify(TEILE);
  for (const verboten of ['semipermeabel', '70S', 'Selbstmord', 'Dictyosom', 'erzeugt Energie', 'Ribosomen hergestellt']) {
    assert.ok(!alles.includes(verboten), verboten);
  }
  assert.ok(TEILE.mitochondrien.text.includes('bakterienähnliche Ribosomen'));
  assert.ok(TEILE.membran_oben.text.includes('selektiv permeabel'));
});

test('Quellenkürzel werden ausgeschrieben', () => {
  assert.equal(quelleLang('OS 5.1; BN 110373'), 'OpenStax Biology 2e 5.1; BioNumbers 110373');
  assert.equal(quelleLang('Alberts Kap. 10'), 'Alberts (Molecular Biology of the Cell) Kap. 10');
  assert.equal(quelleLang('Cooper NBK9939'), 'Cooper (The Cell) NBK9939');
});

test('Fachtexte sind unveränderlich', () => {
  assert.ok(Object.isFrozen(TEILE) && Object.isFrozen(TEILE.kern));
});
```

- [ ] **Step 2: Tests laufen lassen, sie müssen scheitern** – `node --test tests/teile.test.mjs` → FAIL (`TEILE` undefined)

- [ ] **Step 3: In `src/teile.js` den Kommentar „Plan 4 ergänzt …“ löschen und am Dateiende anhängen**

```js
// Erklärtafeln: Texte wörtlich aus dem freigegebenen Steckbrief (docs/steckbrief-tierzelle.md, Abschnitt 2).
// **…** = Fachbegriff, fett in der Tafel. schicht: Schicht, zu der ein Unterteil gehört.
// lehrplan null: Der Steckbrief nennt für dieses Unterteil keinen eigenen Lehrplanbezug.
const BLAESCHEN_LEHRPLAN = 'Kompartimentierung, Endozytose, Enzyme (pH-Abhängigkeit)';
const BLAESCHEN_QUELLE = 'OS 4.4, 5.4; Alberts NBK26858; Cooper NBK9930';
const LYSOSOM = 'Eine Membran, innen etwa 50 Verdauungsenzyme (saure Hydrolasen). Eine **Protonenpumpe** hält den pH bei **4,5–5**; im neutralen Zytosol (pH ca. 7,2) wären die Enzyme kaum aktiv. Lysosomen bauen aufgenommenes Material und verbrauchte Zellbestandteile ab (Autophagie). Sie entstehen aus **Endosomen**, die Enzyme aus dem Golgi-Apparat erhalten.';
const PEROXISOM = 'Eine Membran. Oxidasen bilden dabei **Wasserstoffperoxid**, das Enzym **Katalase** baut es zu Wasser und Sauerstoff ab. Peroxisomen bauen sehr langkettige Fettsäuren ab und entgiften (z. B. Ethanol in der Leber). Sie stammen **nicht** aus dem Golgi-Apparat, sondern teilen sich oder entstehen aus ER-Vesikeln.';
const ENDOSOM = 'Sortierstation nach der Endozytose. Frühe Endosomen (pH ca. 6) schicken Rezeptoren zurück zur Membran, die Fracht geht über späte Endosomen zu den Lysosomen.';

export const TEILE = Object.freeze(Object.fromEntries(Object.entries({
  membran_oben: {
    name: 'Plasmamembran',
    text: 'Lipiddoppelschicht aus Phospholipiden mit eingelagertem **Cholesterin**. **Integrale Proteine** durchspannen die Membran (Kanäle, Carrier, Pumpen, Rezeptoren), **periphere Proteine** sind angelagert. Zuckerketten bilden außen die **Glykokalyx** (Zellerkennung). Die Membran ist **selektiv permeabel**: Kleine unpolare Stoffe diffundieren hindurch, Ionen und große polare Stoffe nur über Transportproteine. Die beiden Schichten sind unterschiedlich zusammengesetzt (asymmetrisch).',
    lehrplan: 'Fluid-Mosaik-Modell, Transport (Diffusion, Osmose, aktiver Transport, Endo-/Exozytose)',
    quelle: 'OS 5.1; Alberts Kap. 10',
  },
  zytoskelett: {
    name: 'Zytoskelett',
    text: 'Drei Arten von Proteinfäden, die ständig auf- und abgebaut werden. **Aktinfilamente** (ca. 7 nm) bilden unter der Membran den Zellkortex und geben der Zelle ihre Form. **Intermediärfilamente** (ca. 10 nm) sind zugfeste Seile, ohne Richtung und ohne Motorproteine. **Mikrotubuli** (ca. 25 nm, hohle Röhren) strahlen vom Zentrosom aus und sind die Schienen, auf denen Motorproteine (Kinesin nach außen, Dynein nach innen) Vesikel und Organellen ziehen.',
    lehrplan: 'Zytoskelett, Kompartimentierung, Transport, Mitose (Spindel)',
    quelle: 'OS 4.5; Alberts; Cooper',
  },
  ribosomen: {
    name: 'Freie Ribosomen',
    schicht: 'zytoskelett',
    text: 'Ribosomen (ca. 25–30 nm) übersetzen mRNA in Proteine. Freie und ER-gebundene Ribosomen sind gleich gebaut; ob ein Ribosom ans ER bindet, entscheidet die Signalsequenz des entstehenden Proteins.',
    lehrplan: null,
    quelle: 'OS 4.5; Alberts; Cooper',
  },
  kern: {
    name: 'Zellkern',
    text: 'Die **Kernhülle** besteht aus **zwei Membranen**; die äußere trägt Ribosomen und geht direkt in das raue ER über. Tausende **Kernporenkomplexe** (je ca. 120 nm, aus etwa 30 verschiedenen Proteinen) kontrollieren den Austausch: Kleine Moleküle passieren frei, große nur mit Transportproteinen. Innen stützt die **Kernlamina** die Hülle. Das **Chromatin** liegt locker (Euchromatin, aktiv) oder dicht gepackt (Heterochromatin). Hier wird die DNA verdoppelt und abgelesen (Transkription).',
    lehrplan: 'Kompartimentierung, Proteinbiosynthese (Transkription), Mitose',
    quelle: 'Cooper NBK9927; OS 4.3; BN 101390, 111130',
  },
  nukleolus: {
    name: 'Nukleolus',
    schicht: 'kern',
    text: 'Das Kernkörperchen hat **keine Membran**. Hier wird die rRNA gebildet und mit importierten Proteinen zu den **Untereinheiten der Ribosomen** vorgebaut. Die Untereinheiten verlassen den Kern getrennt durch die Kernporen und reifen erst im Zytoplasma fertig.',
    lehrplan: null,
    quelle: 'Cooper NBK9939',
  },
  rer: {
    name: 'Raues ER',
    text: 'Flache, gestapelte Membransäcke (**Zisternen**), außen mit Ribosomen besetzt. Proteine für Membranen, Lysosomen und den Export werden schon während ihrer Bildung ins Innere geschleust, dort gefaltet, mit Zuckerresten versehen und kontrolliert. Über Transportvesikel gehen sie weiter zum Golgi-Apparat. Das raue ER ist das größte Membransystem der Zelle.',
    zusatz: 'In der Zelle mit der äußeren Kernmembran verbunden',
    lehrplan: 'Kompartimentierung, Endomembransystem, Proteinbiosynthese',
    quelle: 'OS 4.4; Alberts Kap. 12',
  },
  ser: {
    name: 'Glattes ER',
    text: 'Ein **verzweigtes Röhrennetz ohne Ribosomen** und Teil desselben ER wie das raue ER. Hier werden Lipide und Steroidhormone gebildet, Giftstoffe abgebaut (v. a. in Leberzellen) und **Calcium-Ionen gespeichert**.',
    lehrplan: 'Kompartimentierung, Endomembransystem',
    quelle: 'OS 4.4; Alberts Kap. 12',
  },
  golgi: {
    name: 'Golgi-Apparat',
    text: 'Stapel aus 4–8 flachen Zisternen; in tierischen Zellen sind viele Stapel zu einem **Golgi-Band** verbunden, das nahe am Kern um das Zentrosom liegt. Die **cis-Seite** zeigt zum ER und nimmt Vesikel auf, an der **trans-Seite** werden Proteine sortiert und in Vesikel verpackt: für die Plasmamembran, für den Export (Sekretion) oder für Lysosomen. Unterwegs werden Zuckerketten umgebaut.',
    lehrplan: 'Endomembransystem, Exozytose',
    quelle: 'OS 4.4; NCBI NBK6268',
  },
  mitochondrien: {
    name: 'Mitochondrien',
    text: 'Von **zwei Membranen** umgeben. Die **innere Membran** ist zu **Cristae** eingefaltet; dort sitzen Atmungskette und **ATP-Synthase**. In der **Matrix** laufen Citratzyklus und Fettsäureabbau ab, dort liegen eigene **ringförmige DNA** und **bakterienähnliche Ribosomen**. Mitochondrien wandeln die chemische Energie der Nährstoffe in ATP um. Sie bilden oft ein **bewegliches Netzwerk**, das ständig verschmilzt und sich teilt.',
    lehrplan: '**Endosymbiontentheorie** (Belege: Doppelmembran, ringförmige DNA ohne Histone, bakterienähnliche Ribosomen, Vermehrung durch Teilung, Cardiolipin und Porine wie bei Bakterien, Gensequenzen nahe den α-Proteobakterien), Zellatmung',
    quelle: 'OS 4.3; Alberts Kap. 14; BN 110373',
  },
  blaeschen: {
    name: 'Lysosomen, Peroxisomen, Endosomen',
    text: `**Lysosom:** ${LYSOSOM}\n\n**Peroxisom:** ${PEROXISOM}\n\n**Endosom:** ${ENDOSOM}`,
    lehrplan: BLAESCHEN_LEHRPLAN,
    quelle: BLAESCHEN_QUELLE,
  },
  lysosom: { name: 'Lysosom', schicht: 'blaeschen', text: LYSOSOM, lehrplan: BLAESCHEN_LEHRPLAN, quelle: BLAESCHEN_QUELLE },
  peroxisom: { name: 'Peroxisom', schicht: 'blaeschen', text: PEROXISOM, lehrplan: BLAESCHEN_LEHRPLAN, quelle: BLAESCHEN_QUELLE },
  endosom: { name: 'Endosom', schicht: 'blaeschen', text: ENDOSOM, lehrplan: BLAESCHEN_LEHRPLAN, quelle: BLAESCHEN_QUELLE },
  zentrosom: {
    name: 'Zentrosom',
    text: 'Zwei **rechtwinklig** zueinander stehende **Zentriolen** (je ein Zylinder aus 9 × 3 Mikrotubuli, ca. 250 × 500 nm), eingebettet in **perizentrioläres Material**. Von diesem Material aus wachsen die Mikrotubuli; es ist das wichtigste Organisationszentrum der Mikrotubuli. Das Zentrosom verdoppelt sich in der **S-Phase**; in der Mitose bilden die beiden Zentrosomen die Spindelpole.',
    lehrplan: 'Zytoskelett, Mitose',
    quelle: 'OS 4.3; JCB 217:823',
  },
  membran_unten: {
    name: 'Plasmamembran mit Zytosol',
    text: '**Zytosol** ist die wässrige, dicht mit Proteinen gefüllte Grundsubstanz (ca. 54 % des Zellvolumens); hier laufen Glykolyse und die Proteinsynthese an freien Ribosomen ab. **Zytoplasma** ist mehr: Zytosol + Organellen + Zytoskelett, also alles innerhalb der Plasmamembran außer dem Kern.',
    lehrplan: 'Kompartimentierung',
    quelle: 'OS 4.3; BN 110373',
  },
}).map(([k, v]) => [k, Object.freeze(v)])));

// Quellenkürzel des Steckbriefs ausgeschrieben, für die Zeile „Quelle“ der Erklärtafel.
const KUERZEL = [
  [/\bOS\b/g, 'OpenStax Biology 2e'],
  [/\bBN\b/g, 'BioNumbers'],
  [/\bAlberts\b/g, 'Alberts (Molecular Biology of the Cell)'],
  [/\bCooper\b/g, 'Cooper (The Cell)'],
];
export function quelleLang(quelle) {
  return KUERZEL.reduce((s, [muster, lang]) => s.replace(muster, lang), quelle);
}
```

- [ ] **Step 4: Tests laufen lassen, sie müssen bestehen** – `node --test tests/teile.test.mjs` → `pass 9`

- [ ] **Step 5: Commit** – „Erklärtexte aus dem Steckbrief in teile.js“

---

### Task 2: Antippen – Zuordnung und Auswahl

**Files:** Create `src/antippen.js`, `tests/antippen.test.mjs`

- [ ] **Step 1: Test schreiben (`tests/antippen.test.mjs`)**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { teilVon, waehleTreffer, waehlbareTeile, hervorhebbareTeile } from '../src/antippen.js';
import { TEILE } from '../src/teile.js';
import { ergaenzeKleinteile } from '../src/kleinteile.js';
import { ladeZelleInNode } from './glb-laden.mjs';

function objekt(name, schicht) {
  const gruppe = new THREE.Group();
  gruppe.userData.schicht = schicht;
  const m = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshStandardMaterial());
  m.name = name;
  gruppe.add(m);
  return m;
}

test('teilVon: eigener Eintrag nach Name, sonst die Schicht', () => {
  assert.equal(teilVon(objekt('nukleolus', 'kern')), 'nukleolus');
  assert.equal(teilVon(objekt('kernporen', 'kern')), 'kern');
  assert.equal(teilVon(objekt('ribosomen_frei', 'zytoskelett')), 'ribosomen');
  assert.equal(teilVon(objekt('ribosomen_rer', 'rer')), 'rer');
  assert.equal(teilVon(objekt('lysosomen', 'blaeschen')), 'lysosom');
  assert.equal(teilVon(new THREE.Mesh()), null);
});

test('waehleTreffer: weiche Hüllen werden durchtippt', () => {
  const huelle = objekt('membran_oben_huelle', 'membran_oben');
  const mito = objekt('mitochondrien_aussen', 'mitochondrien');
  const kern = objekt('kernporen', 'kern');
  assert.equal(waehleTreffer([{ object: kern, distance: 9 }, { object: huelle, distance: 2 }, { object: mito, distance: 5 }]), 'mitochondrien');
  assert.equal(waehleTreffer([{ object: huelle, distance: 2 }]), 'membran_oben');
  assert.equal(waehleTreffer([{ object: new THREE.Mesh(), distance: 1 }, { object: kern, distance: 3 }]), 'kern');
  assert.equal(waehleTreffer([]), null);
});

test('waehleTreffer: im Stapel getrennte Schichten werden nicht durchtippt', () => {
  const huelle = objekt('membran_oben_huelle', 'membran_oben');
  const zyto = objekt('mikrotubuli', 'zytoskelett');
  huelle.parent.userData.versatz = [0, 12, 0];
  zyto.parent.userData.versatz = [0, 6, 0];
  assert.equal(waehleTreffer([{ object: huelle, distance: 2 }, { object: zyto, distance: 8 }]), 'membran_oben');
  huelle.parent.userData.versatz = [0, 1, 0];
  zyto.parent.userData.versatz = [0, 0.5, 0];
  assert.equal(waehleTreffer([{ object: huelle, distance: 2 }, { object: zyto, distance: 4 }]), 'zytoskelett');
});

const zelle = ergaenzeKleinteile(await ladeZelleInNode());
zelle.updateMatrixWorld(true);

test('jedes antippbare und jedes hervorhebbare Objekt im Modell hat eine Erklärtafel', () => {
  const w = waehlbareTeile(zelle);
  assert.ok(w.length > 20);
  for (const o of w) assert.ok(TEILE[teilVon(o)], `${o.name} → ${teilVon(o)}`);
  for (const { objekt: o, teil } of hervorhebbareTeile(zelle)) assert.ok(TEILE[teil], o.name);
  assert.ok(!w.some((o) => o.isLine), 'Linien sind nicht antippbar');
});

test('Tipp von oben durch Membran und Kernausschnitt trifft den Kern, nicht die Membran', () => {
  const strahl = new THREE.Raycaster(new THREE.Vector3(-1.1, 10, 0.7), new THREE.Vector3(0, -1, 0));
  const teil = waehleTreffer(strahl.intersectObjects(waehlbareTeile(zelle), false));
  assert.ok(['nukleolus', 'kern'].includes(teil), teil);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/antippen.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/antippen.js` schreiben**

```js
// Antippen: Welches Teil gehört zu einem getroffenen Objekt, und welcher Treffer zählt?

// Objekte mit eigener Erklärtafel (Objektname → Schlüssel in TEILE); alle anderen gehören zu ihrer Schicht.
const EIGENE = Object.freeze({
  nukleolus: 'nukleolus',
  ribosomen_frei: 'ribosomen',
  lysosomen: 'lysosom',
  peroxisomen: 'peroxisom',
  endosomen: 'endosom',
});

// Durchscheinende Hüllen: Ein Tipp geht hindurch auf das erste feste Teil dahinter.
const WEICH = new Set(['membran_oben_huelle', 'membran_unten_huelle', 'pcm']);
// Ab diesem Abstand der Schichtversätze (halber Stapelabstand) gilt ein Teil dahinter als getrennt.
const GETRENNT = 3;

function schichtGruppe(objekt) {
  for (let o = objekt; o; o = o.parent) if (o.userData?.schicht) return o;
  return null;
}

export function teilVon(objekt) {
  if (EIGENE[objekt.name]) return EIGENE[objekt.name];
  return schichtGruppe(objekt)?.userData.schicht ?? null;
}

// main.js legt den aktuellen Versatz jeder Schicht in userData.versatz ab ([x, y, z]).
function nahBeieinander(a, b) {
  const va = schichtGruppe(a)?.userData.versatz ?? [0, 0, 0];
  const vb = schichtGruppe(b)?.userData.versatz ?? [0, 0, 0];
  return Math.hypot(va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]) < GETRENNT;
}

// treffer: Raycaster-Ergebnis [{ object, distance }]. Rückgabe: Schlüssel des gewählten Teils oder null.
export function waehleTreffer(treffer) {
  const mitTeil = [...treffer].sort((a, b) => a.distance - b.distance).filter((t) => teilVon(t.object));
  const erster = mitTeil[0];
  if (!erster) return null;
  if (!WEICH.has(erster.object.name)) return teilVon(erster.object);
  const fest = mitTeil.find((t) => !WEICH.has(t.object.name) && nahBeieinander(t.object, erster.object));
  return teilVon((fest ?? erster).object);
}

// Flächen-Objekte (auch Instanzen) mit Teil: Ziele für den Tipp-Strahl.
export function waehlbareTeile(zelle) {
  const liste = [];
  zelle.traverse((o) => { if (o.isMesh && teilVon(o)) liste.push(o); });
  return liste;
}

// Alles, was beim Hervorheben ab- oder aufgeblendet wird (auch Linien wie Kortex und Glykokalyx).
export function hervorhebbareTeile(zelle) {
  const liste = [];
  zelle.traverse((o) => {
    if ((o.isMesh || o.isLine) && o.material && teilVon(o)) liste.push({ objekt: o, teil: teilVon(o) });
  });
  return liste;
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen** – `node --test tests/antippen.test.mjs` → `pass 5`

- [ ] **Step 5: Commit** – „Antippen: Zuordnung von Treffern zu Erklärtafeln“

---

### Task 3: Hervorhebung

**Files:** Create `src/hervorheben.js`, `tests/hervorheben.test.mjs`

- [ ] **Step 1: Test schreiben (`tests/hervorheben.test.mjs`)**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Hervorhebung, gehoertZu } from '../src/hervorheben.js';

function aufbau() {
  const fest = (farbe) => new THREE.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: 0.3 });
  const o = {
    huelle: new THREE.Mesh(new THREE.SphereGeometry(1), fest(0x9b5cff)),
    nukleolus: new THREE.Mesh(new THREE.SphereGeometry(1), fest(0x5b2d8f)),
    mito: new THREE.Mesh(new THREE.SphereGeometry(1), fest(0xff6a2b)),
    membran: new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.22 })),
    kortex: new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 })),
  };
  const original = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.material]));
  const h = new Hervorhebung([
    { objekt: o.huelle, teil: 'kern' }, { objekt: o.nukleolus, teil: 'nukleolus' }, { objekt: o.mito, teil: 'mitochondrien' },
    { objekt: o.membran, teil: 'membran_oben' }, { objekt: o.kortex, teil: 'membran_oben' },
  ]);
  return { o, original, h };
}

test('gehoertZu: Schicht umfasst Unterteile, nicht umgekehrt', () => {
  assert.ok(gehoertZu('nukleolus', 'kern'));
  assert.ok(gehoertZu('kern', 'kern'));
  assert.ok(!gehoertZu('kern', 'nukleolus'));
  assert.ok(!gehoertZu('mitochondrien', 'kern'));
});

test('Kern gewählt: Kern und Nukleolus leuchten, der Rest wird blass', () => {
  const { o, original, h } = aufbau();
  h.setze('kern');
  h.aktualisiere(1);
  for (const k of ['huelle', 'nukleolus']) {
    assert.notEqual(o[k].material, original[k]);
    assert.ok(o[k].material.emissiveIntensity > 0);
    assert.equal(o[k].material.emissive.getHex(), 0xffa63a);
  }
  assert.ok(Math.abs(o.mito.material.opacity - 0.12) < 1e-6);
  assert.equal(o.mito.material.depthWrite, false);
  assert.ok(Math.abs(o.membran.material.opacity - 0.22 * 0.4) < 1e-6);
  assert.ok(Math.abs(o.kortex.material.opacity - 0.55 * 0.4) < 1e-6);
  assert.equal(original.mito.opacity, 1, 'Original unverändert');
});

test('Nukleolus gewählt: die Kernhülle wird blass', () => {
  const { o, original, h } = aufbau();
  h.setze('nukleolus');
  h.aktualisiere(1);
  assert.ok(Math.abs(o.huelle.material.opacity - 0.12) < 1e-6);
  assert.notEqual(o.nukleolus.material, original.nukleolus);
});

test('Abwählen blendet aus und gibt genau die Originalmaterialien zurück', () => {
  const { o, original, h } = aufbau();
  h.setze('kern');
  h.aktualisiere(1);
  h.setze(null);
  h.aktualisiere(0.1);
  assert.notEqual(o.mito.material, original.mito, 'blendet noch aus');
  h.aktualisiere(1);
  for (const k of Object.keys(o)) assert.equal(o[k].material, original[k], k);
  assert.equal(h.auswahl, null);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/hervorheben.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/hervorheben.js` schreiben**

```js
import * as THREE from 'three';
import { TEILE } from './teile.js';

// Hervorhebung über Material-Klone (Vorbild: Honigbiene). Originalmaterialien werden nie verändert;
// nach dem Ausblenden bekommt jedes Objekt genau sein ursprüngliches Material zurück.
const GEIST = 0.12; // Deckkraft nicht gewählter, undurchsichtiger Teile
const DURCHSICHTIG = 0.4; // schon durchsichtige Teile: Anteil ihrer eigenen Deckkraft
const DAUER = 0.35; // Sekunden zum Ein- und Ausblenden
const BERNSTEIN = new THREE.Color(0xffa63a);

// Eine Schicht umfasst ihre Unterteile (Kern → Nukleolus), ein Unterteil nicht seine Schicht.
export function gehoertZu(teil, auswahl) {
  return teil === auswahl || TEILE[teil]?.schicht === auswahl;
}

export class Hervorhebung {
  // eintraege: [{ objekt, teil }] (Mesh, InstancedMesh, LineSegments)
  constructor(eintraege) {
    this.eintraege = eintraege.map((e) => ({ ...e, original: e.objekt.material }));
    this.auswahl = null;
    this.letzte = null; // für das Ausblenden nach dem Abwählen
    this.faktor = 0;
    this.zeit = 0;
    this.klone = new Map(); // Originalmaterial → { geist, fett }
  }

  setze(teil) {
    this.auswahl = teil ?? null;
    if (this.auswahl) this.letzte = this.auswahl;
    this.#zuweisen();
  }

  #klon(m) {
    let k = this.klone.get(m);
    if (k) return k;
    const geist = m.clone();
    geist.transparent = true;
    geist.depthWrite = false;
    geist.userData = { basis: m.opacity, ziel: m.transparent ? m.opacity * DURCHSICHTIG : GEIST };
    const fett = m.clone();
    if (fett.emissive) {
      fett.emissive = BERNSTEIN.clone();
      fett.emissiveIntensity = 0;
    }
    if (m.transparent) fett.opacity = Math.min(0.6, m.opacity * 2.5);
    k = { geist, fett };
    this.klone.set(m, k);
    return k;
  }

  #zuweisen() {
    const auswahl = this.auswahl ?? (this.faktor > 0 ? this.letzte : null);
    for (const e of this.eintraege) {
      const ziel = auswahl ? this.#klon(e.original)[gehoertZu(e.teil, auswahl) ? 'fett' : 'geist'] : e.original;
      if (e.objekt.material !== ziel) e.objekt.material = ziel;
    }
  }

  // Einmal pro Bild: Ein-/Ausblenden und Pulsieren.
  aktualisiere(dt, ruhig = false) {
    this.zeit += dt;
    const soll = this.auswahl ? 1 : 0;
    if (this.faktor !== soll) {
      this.faktor = soll > this.faktor ? Math.min(1, this.faktor + dt / DAUER) : Math.max(0, this.faktor - dt / DAUER);
      if (this.faktor === 0) this.#zuweisen();
    }
    const f = this.faktor * this.faktor * (3 - 2 * this.faktor);
    const puls = ruhig ? 0.25 : 0.2 + 0.12 * Math.sin(this.zeit * 3.4);
    for (const { geist, fett } of this.klone.values()) {
      geist.opacity = geist.userData.basis + (geist.userData.ziel - geist.userData.basis) * f;
      if (fett.emissive) fett.emissiveIntensity = puls * f;
    }
  }
}
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen** – `node --test tests/hervorheben.test.mjs` → `pass 4`

- [ ] **Step 5: Commit** – „Hervorhebung angetippter Teile“

---

### Task 4: Erklärtafel und Zusatzschild

**Files:** Create `src/tafel.js`, `tests/tafel.test.mjs`; Modify `src/schilder.js`

- [ ] **Step 1: Test schreiben (`tests/tafel.test.mjs`)**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { abschnitte } from '../src/tafel.js';

test('Absätze und Fettdruck werden zerlegt', () => {
  assert.deepEqual(abschnitte('Die **Kernhülle** hat zwei.\n\n**Lysosom:** sauer'), [
    [{ text: 'Die ', fett: false }, { text: 'Kernhülle', fett: true }, { text: ' hat zwei.', fett: false }],
    [{ text: 'Lysosom:', fett: true }, { text: ' sauer', fett: false }],
  ]);
});

test('Text ohne Markierung bleibt ein Stück', () => {
  assert.deepEqual(abschnitte('Nur Text.'), [[{ text: 'Nur Text.', fett: false }]]);
});
```

- [ ] **Step 2: Test laufen lassen, er muss scheitern** – `node --test tests/tafel.test.mjs` → FAIL, `Cannot find module`

- [ ] **Step 3: `src/tafel.js` schreiben**

```js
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
```

- [ ] **Step 4: Test laufen lassen, er muss bestehen** – `node --test tests/tafel.test.mjs` → `pass 2`

- [ ] **Step 5: Zusatzzeile in `src/schilder.js`** – in `setze` die Zeilen

```js
    this.eintraege = liste.map(({ id, text }) => {
      const el = document.createElement('div');
      el.className = 'schild';
      el.textContent = text;
```

ersetzen durch

```js
    this.eintraege = liste.map(({ id, text, zusatz }) => {
      const el = document.createElement('div');
      el.className = 'schild';
      el.textContent = text;
      if (zusatz) {
        const z = document.createElement('small');
        z.textContent = zusatz;
        el.append(z);
      }
```

und den Kommentar `// liste: [{ id, text }]` zu `// liste: [{ id, text, zusatz? }]` ändern.

- [ ] **Step 6: Tests** – `npm test` → alle bestehen
- [ ] **Step 7: Commit** – „Erklärtafel und Zusatzschild“

---

### Task 5: Einbau in den Viewer

**Files:** Modify `index.html`, `src/styles.css`, `src/main.js`

- [ ] **Step 1: `index.html`**

Untertitel `<p>Explosionsmodell · Modellstudie</p>` ersetzen durch:
```html
          <p>Explosionsmodell · Teile antippen für Erklärungen</p>
```

Die Zeile `<div class="leiste-oben">…</div>` ersetzen durch:
```html
        <div class="leiste-oben">
          <span class="zeile">ÖFFNUNG</span>
          <span class="leiste-rechts">
            <output id="oeffnung-wert" for="oeffnung">0 %</output>
            <button id="leiste-klappen" class="klappen" aria-expanded="true" aria-controls="leiste-inhalt" aria-label="Bedienung einklappen">▾</button>
          </span>
        </div>
        <div id="leiste-inhalt">
```
und direkt nach dem schließenden `</div>` von `leiste-unten` (vor `</section>`) ein `</div>` ergänzen.

Die Zeile `<p class="hinweis">…</p>` ersetzen durch:
```html
      <div id="hinweis" class="hinweis">
        <p>Die Farben sind künstlich. Echte Zellen sind fast farblos und durchsichtig. Die Farben helfen nur, die Bestandteile zu unterscheiden.</p>
        <p id="hinweis-explosion" class="hinweis-explosion">In der lebenden Zelle liegen die Organellen dicht gepackt: Fast die Hälfte des Volumens sind Organellen.</p>
      </div>
      <aside id="tafel" class="tafel" hidden aria-live="polite" aria-labelledby="tafel-titel">
        <button class="tafel-zu" aria-label="Erklärung schließen">×</button>
        <h2 id="tafel-titel" class="tafel-titel"></h2>
        <div class="tafel-text"></div>
        <p class="tafel-lehrplan"></p>
        <p class="tafel-quelle"></p>
      </aside>
```

- [ ] **Step 2: `src/styles.css`** – den Block `.hinweis { … }` und die Zeile `@media (max-width: 900px) { .hinweis { display: none; } }` ersetzen durch:

```css
.hinweis {
  position: absolute; right: 16px; bottom: max(14px, env(safe-area-inset-bottom)); margin: 0;
  max-width: 240px; font-size: 12px; color: var(--leise); text-align: right; pointer-events: none;
}
.hinweis p { margin: 0 0 6px; }
.hinweis-explosion { color: var(--text); opacity: 0; transition: opacity 0.2s; }
```

und anhängen:

```css
.leiste-rechts { display: flex; align-items: center; gap: 6px; }
.klappen {
  min-width: 44px; min-height: 36px; border-radius: 8px; border: 1px solid rgba(140, 165, 230, 0.35);
  background: transparent; cursor: pointer; font-size: 18px; line-height: 1;
}
.leiste.eingeklappt { width: auto; min-width: 220px; padding: 6px 10px; }
.leiste.eingeklappt #leiste-inhalt { display: none; }

.schild small { display: block; font-size: 11px; color: var(--leise); }

.tafel {
  position: absolute; right: 72px; top: 110px; width: min(380px, calc(100% - 32px));
  max-height: calc(100% - 110px - 200px); overflow: auto; padding: 14px 16px 12px;
  border-radius: 14px; background: rgba(12, 16, 30, 0.92); border: 1px solid rgba(140, 165, 230, 0.35);
  backdrop-filter: blur(8px); font-size: 15px; line-height: 1.45;
}
.tafel[hidden] { display: none; }
.tafel-titel { margin: 0 36px 8px 0; font-size: 20px; }
.tafel-text p { margin: 0 0 10px; }
.tafel-text strong, .tafel-lehrplan strong { color: #ffd08a; }
.tafel-lehrplan, .tafel-quelle { margin: 8px 0 0; font-size: 13px; color: var(--leise); }
.tafel-zu {
  position: absolute; top: 6px; right: 6px; width: 44px; height: 44px; border: none; border-radius: 10px;
  background: transparent; cursor: pointer; font-size: 26px; line-height: 1;
}
@media (max-width: 1000px) { .tafel { right: 12px; width: min(340px, calc(100% - 24px)); } }
```

- [ ] **Step 3: `src/main.js` – Importe**: `import { ProgressSpring } from './motion.js';` ersetzen durch `import { ProgressSpring, smoothstep } from './motion.js';`, `import { SCHICHTEN } from './teile.js';` ersetzen durch `import { SCHICHTEN, TEILE, schicht } from './teile.js';` und nach `import { Bildzeitmesser } from './leistung.js';` ergänzen:

```js
import { waehleTreffer, waehlbareTeile, hervorhebbareTeile } from './antippen.js';
import { Hervorhebung } from './hervorheben.js';
import { Tafel } from './tafel.js';
```

- [ ] **Step 4: Schilder mit Zusatz und Nukleolus** – die Zeile `schilder.setze(SCHICHTEN.map((s) => ({ id: s.id, text: s.name })));` ersetzen durch:

```js
// Zusätzliche Schilder an einzelnen Objekten (Nukleolus: eigenes Schild, sichtbar wie die inneren Schichten).
let extraSchilder = []; // [{ id, objekt, mitte, ordnung }]
function setzeSchilder() {
  schilder.setze([
    ...SCHICHTEN.map((s) => ({ id: s.id, text: s.name, zusatz: TEILE[s.id].zusatz })),
    ...extraSchilder.map((e) => ({ id: e.id, text: TEILE[e.id].name })),
  ]);
}
setzeSchilder();
```

- [ ] **Step 5: `zeichneSchilder`** – die Funktion ganz ersetzen durch:

```js
function zeichneSchilder(p) {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const anker = new Map();
  const deckkraft = new Map();
  // Punkte hinter der Kamera oder außerhalb des Bildes bekommen kein Schild.
  const setze = (id, punkt, ordnung) => {
    const v = punkt.project(camera);
    const imBild = v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1;
    anker.set(id, imBild ? { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h } : null);
    deckkraft.set(id, namenAn ? schildDeckkraft(ordnung, p) : 0);
  };
  for (const s of schichten) {
    const [x, y, z] = versatzBei(s.ruhe, s.ordnung, p);
    setze(s.id, new THREE.Vector3(s.ruhe[0] + x, s.ruhe[1] + y, s.ruhe[2] + z), s.ordnung);
  }
  for (const e of extraSchilder) setze(e.id, e.mitte.clone().applyMatrix4(e.objekt.matrixWorld), e.ordnung);
  const oben = $('.kopf').getBoundingClientRect().bottom;
  const unten = h - $('.leiste').getBoundingClientRect().top + massstabUnten;
  schilder.zeichne(anker, deckkraft, w, h, { oben, unten });
}
```

- [ ] **Step 6: Antippen, Hervorhebung, Tafel, Klappen** – nach dem Block `$('#leuchten').addEventListener(…);` einfügen:

```js
// ---------------------------------------------------------------- Antippen und Erklärtafel
let hervor = null;
let waehlbar = [];
const tafel = new Tafel($('#tafel'), { schliessen: () => waehleAb() });

function waehle(teil) {
  hervor?.setze(teil);
  tafel.zeige(teil);
}
function waehleAb() {
  hervor?.setze(null);
  tafel.verstecke();
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') waehleAb(); });

const strahl = new THREE.Raycaster();
function trefferBei(x, y) {
  const r = viewport.getBoundingClientRect();
  strahl.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
  return strahl.intersectObjects(waehlbar, false);
}
// Strahl durch die Tippstelle; verfehlt er das Modell, Ringe von 9 und 18 px (Fingerspitze, wie bei der Biene).
function waehleBei(x, y) {
  let teil = waehleTreffer(trefferBei(x, y));
  for (const radius of [9, 18]) {
    for (let i = 0; i < 8 && !teil; i++) {
      const w = (i * Math.PI) / 4;
      teil = waehleTreffer(trefferBei(x + Math.cos(w) * radius, y + Math.sin(w) * radius));
    }
  }
  if (teil) waehle(teil);
  else waehleAb();
}

// Tipp = kurzer Druck ohne Bewegung mit einem Finger bzw. der linken Maustaste (Ziehen dreht weiter).
let tipp = null;
viewport.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) { tipp = null; return; }
  tipp = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), grenze: e.pointerType === 'mouse' ? 6 : 10 };
});
viewport.addEventListener('pointermove', (e) => {
  if (tipp && e.pointerId === tipp.id && Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) > tipp.grenze) tipp = null;
});
viewport.addEventListener('pointerup', (e) => {
  const t = tipp;
  tipp = null;
  if (t && e.pointerId === t.id && performance.now() - t.t < 600 && zelle) waehleBei(e.clientX, e.clientY);
});

$('#leiste-klappen').addEventListener('click', (e) => {
  const zu = $('.leiste').classList.toggle('eingeklappt');
  e.currentTarget.setAttribute('aria-expanded', String(!zu));
  e.currentTarget.setAttribute('aria-label', zu ? 'Bedienung ausklappen' : 'Bedienung einklappen');
  e.currentTarget.textContent = zu ? '▴' : '▾';
  groesse();
});
```

Hinweis: Der Zweifinger-Code in `eingabe.js` setzt beim zweiten Finger eigene Listener; ein zweiter Finger ist nicht `isPrimary` und hebt den Tipp hier auf.

- [ ] **Step 6b: Versatz für das Antippen** – in `wendeAn(p)` nach `s.gruppe.position.set(…);` einfügen:

```js
    s.gruppe.userData.versatz = [x, y, z];
```

- [ ] **Step 7: „Ansicht zurücksetzen“ wählt ab** – in der Zeile `$('#zuruecksetzen').addEventListener('click', () => { if (!zelle) return; stoppeAuto();` nach `stoppeAuto();` ein ` waehleAb();` einfügen.

- [ ] **Step 8: Explosionshinweis** – in `zeigeStand(p)` vor `viewport.dataset.oeffnung = …` einfügen:

```js
  $('#hinweis-explosion').style.opacity = String(smoothstep(0.15, 0.4, p));
```

- [ ] **Step 9: Hinweis auf schmalen Bildschirmen über der Leiste** – in `groesse()` nach `massstabUnten = …;` einfügen:

```js
  $('#hinweis').style.bottom = eng ? `${unten + 8}px` : '';
```

- [ ] **Step 10: Nach dem Laden** – im letzten `.then((neu) => {` nach `setzeZelle(neu);` einfügen:

```js
    hervor = new Hervorhebung(hervorhebbareTeile(neu));
    waehlbar = waehlbareTeile(neu);
    const nukleolus = neu.getObjectByName('nukleolus');
    if (nukleolus) {
      nukleolus.geometry.computeBoundingBox();
      extraSchilder = [{ id: 'nukleolus', objekt: nukleolus, mitte: nukleolus.geometry.boundingBox.getCenter(new THREE.Vector3()), ordnung: schicht('kern').ordnung }];
      setzeSchilder();
    }
```

- [ ] **Step 11: Schleife** – in `bild` nach `verarbeiteTouch();` einfügen:

```js
  hervor?.aktualisiere(dt, ruhig.matches);
```

- [ ] **Step 12: Browsertest-Zugang** – `window.__zelle = { … }` ersetzen durch:

```js
window.__zelle = { setzeOeffnung, get oeffnung() { return feder.value; }, waehle, waehleAb, get auswahl() { return tafel.teil; } };
```

- [ ] **Step 13: Tests und Build** – `npm test` → alle bestehen; `npm run build` → `✓ built`
- [ ] **Step 14: Commit** – „Viewer: Antippen, Erklärtafel, Hinweise, einklappbare Bedienung“

---

### Task 6: Prüfung im Browser und Abschluss

- [ ] **Step 1:** Konsole ohne Fehler.
- [ ] **Step 2:** Geschlossene Zelle: auf ein Mitochondrium klicken → Mitochondrien leuchten, Rest blass, Tafel „Mitochondrien“ mit Lehrplan (Endosymbiontentheorie) und Quelle. In den Kernausschnitt klicken → Zellkern oder Nukleolus. Daneben ins Leere klicken → Tafel zu, alles wieder normal.
- [ ] **Step 3:** Stapel + Namen: Schild „Raues ER“ mit Zusatzzeile, Schild „Nukleolus“; ein Lysosom antippen → Tafel „Lysosom“ (nur die Lysosomen leuchten).
- [ ] **Step 4:** Ziehen dreht weiterhin, ohne etwas auszuwählen; Esc schließt die Tafel.
- [ ] **Step 5:** Bedienung einklappen/ausklappen: Kamera passt den Rahmen an, Rad/Pinch öffnet weiter.
- [ ] **Step 6:** Tablet 768 × 1024: Farb- und Explosionshinweis rechts über der Leiste, Tafel lesbar, Schließen-Knopf ≥ 44 px; danach `preset: "desktop"`.
- [ ] **Step 7:** Abweichungen unten notieren; Commit und Push – „Plan 4 im Browser geprüft“

---

## Abweichungen bei der Umsetzung

- **Durchtippen nur innerhalb des Stapelabstands** (schon vor der Umsetzung ergänzt): Ohne diese Regel wäre die Membran im Stapel nie antippbar gewesen, weil der Strahl immer auf die Schicht darunter durchging. `main.js` legt dafür in `wendeAn` den Versatz jeder Schicht in `userData.versatz` ab.
- **Hinweis über der Leiste nach Überlappung statt nach Breite:** Der längere Farbhinweis aus dem Steckbrief ragte schon bei 1024 px Breite unter die Bedienleiste. `groesse()` rückt ihn jetzt über die Leiste, sobald diese bis unter den Hinweis reicht.
- **Tafel zwischen Kopf und Hinweis:** `groesse()` setzt `top` und `max-height` der Tafel aus Kopfunterkante und Hinweisoberkante; die Tafel hält immer 72 px Abstand nach rechts, damit die Zoomknöpfe frei bleiben (die Regel für schmale Bildschirme entfällt).
- **Bild rückt bei offener Tafel nach links (neu):** Im Querformat (freie Fläche links der Tafel ≥ 45 % der Breite) verschiebt sich das Bild weich in die Mitte der freien Fläche (`ansicht.x`, `setzeAnsicht()`). Im Hochformat bleibt es stehen, sonst würde die Zelle links abgeschnitten.
- Geprüft im Browser: Mitochondrien, Zentrosom, Zellkern, Lysosom und (im Stapel) die obere Membran antippbar; Klick ins Leere, Esc und Ziehen verhalten sich wie geplant; Schilder „Nukleolus“ und „Raues ER“ mit Zusatzzeile; Explosionshinweis blendet ein; Bedienung ein-/ausklappbar; Tablet 768 × 1024 mit Schließen-Knopf 44 × 44 px. Keine Konsolenfehler außer der Vite-Neuladeverbindung.
