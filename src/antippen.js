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
