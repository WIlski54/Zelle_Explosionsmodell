// Die zehn Schichten des Stapels, von oben (1) nach unten (10); Reihenfolge laut Entwurf, Abschnitt 1.
// Die IDs sind zugleich die Knotennamen im Modell (Platzhalter jetzt, Blender-GLB ab Plan 2).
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
  },  // Bewegungsabläufe (Steckbrief Abschnitt 3; Tempi und Quellen: Recherche Abschnitt C und 10–12).
  ablauf_sekretion: {
    name: 'Sekretion',
    ablauf: true,
    text: 'Ein Vesikel schnürt sich vom rauen ER ab (Hülle **COPII**) und bringt Proteine zur **cis-Seite** des Golgi-Apparats. Von der **trans-Seite** fährt ein Vesikel an einem **Mikrotubulus** nach außen (Motorprotein **Kinesin**), durchquert den Aktinkortex, dockt an und **verschmilzt mit der Plasmamembran**: Der Inhalt tritt aus, die Vesikelmembran wird Teil der Plasmamembran.\n\n**Echtes Tempo:** Vesikel ca. 1 µm/s; der ganze Weg dauert 30–60 min. **Im Modell:** Die Fahrt am Mikrotubulus läuft in Echtzeit, ruckartig mit Pausen; der Gesamtweg ist ein Zeitraffer.',
    lehrplan: 'Endomembransystem, Exozytose',
    quelle: 'OS 4.4, 5.4; Alberts Kap. 13; BN 104711',
  },
  ablauf_endozytose: {
    name: 'Endozytose',
    ablauf: true,
    text: 'Eine **Clathrin**-Grube bildet sich an der Plasmamembran und schnürt sich als Vesikel ab (**Dynamin**). Das Vesikel wirft seine Hülle ab und verschmilzt mit einem **frühen Endosom**. Von dort kehren die Rezeptoren zur Membran zurück; die Fracht gelangt über **späte Endosomen** zu den **Lysosomen** und wird dort abgebaut.\n\n**Echtes Tempo:** Die Grube bildet sich in ca. 30–90 s. **Im Modell:** Zeitraffer in vier Schritten.',
    lehrplan: 'Endozytose, Kompartimentierung',
    quelle: 'OS 5.4; Alberts Kap. 13',
  },
  ablauf_kernporen: {
    name: 'Transport durch die Kernporen',
    ablauf: true,
    text: 'Durch die **Kernporenkomplexe** verlassen **mRNA** und **Untereinheiten der Ribosomen** den Kern; **Proteine** wie Histone gelangen hinein. Große Moleküle passieren nur mit Transportproteinen.\n\n**Echtes Tempo:** ca. 1000 Durchtritte pro Pore und Sekunde, ein einzelner Durchtritt dauert ca. 5–10 ms. **Im Modell:** stark verlangsamte Zeitlupe; nur wenige Poren sind aktiv.',
    lehrplan: 'Kompartimentierung, Proteinbiosynthese',
    quelle: 'Ribbeck & Görlich 2001 (EMBO J 20:1320); Cooper NBK9927',
  },
  ablauf_mitochondrien: {
    name: 'Bewegung der Mitochondrien',
    ablauf: true,
    text: 'Mitochondrien gleiten langsam entlang der Mikrotubuli, in beide Richtungen; viele stehen zeitweise still. Außerdem teilen sie sich und verschmelzen miteinander (im Modell noch nicht gezeigt).\n\n**Echtes Tempo:** ca. 0,1–1 µm/s; Teilung und Verschmelzung im Minutenbereich. **Im Modell:** Gleiten in Echtzeit, vereinfacht entlang der eigenen Längsachse.',
    lehrplan: null,
    quelle: 'OS 4.3; Alberts Kap. 14',
  },
  ablauf_zytosol: {
    name: 'Zittern im Zytosol',
    ablauf: true,
    text: 'Kleine Teilchen und freie Ribosomen zittern ständig ungerichtet hin und her (**Brown\'sche Bewegung**): Sie werden von den Molekülen ihrer Umgebung angestoßen. Eine gerichtete Kreisströmung wie in Pflanzenzellen gibt es in typischen Tierzellen nicht.\n\n**Im Modell:** dauerhaft und dezent; die Größe des Ausschlags ist schematisch.',
    lehrplan: 'Kompartimentierung',
    quelle: 'OS 4.3; Alberts',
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
