import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './styles.css';
import { ProgressSpring, smoothstep } from './motion.js';
import { SCHICHTEN, TEILE, schicht } from './teile.js';
import { versatzBei } from './stapel.js';
import { passendeEntfernung, mische } from './kamera.js';
import { baueZelle } from './platzhalter.js';
import { ladeZelle } from './laden.js';
import { Schilder, schildDeckkraft } from './schilder.js';
import { bindeEingabe } from './eingabe.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ergaenzeKleinteile } from './kleinteile.js';
import { massstab, bildpunkteProMikrometer } from './massstab.js';
import { Bildzeitmesser } from './leistung.js';
import { waehleTreffer, waehlbareTeile, hervorhebbareTeile } from './antippen.js';
import { Hervorhebung } from './hervorheben.js';
import { Tafel } from './tafel.js';
import { ABLAEUFE, Bewegung } from './bewegung.js';
import { teileMitochondrienAuf } from './ablaeufe/mitochondrien.js';

const $ = (s) => document.querySelector(s);
const viewport = $('#viewport');
const regler = $('#oeffnung');
const ausgabe = $('#oeffnung-wert');
const knoepfe = [...document.querySelectorAll('.voreinstellungen button')];
const feder = new ProgressSpring(14);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const BLICK = new THREE.Vector3(0.35, 0.55, 1).normalize();

// ---------------------------------------------------------------- Szene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060a);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
viewport.append(renderer.domElement);

// Leuchteffekt (Bloom) wie in der Stilvorlage; schwache Geräte schalten ihn nach dem Start selbst ab.
// Das Bild selbst wird wie ohne Leuchten direkt gezeichnet: Ein Composer mischt durchscheinende Teile
// (Membran, Kortex, Glykokalyx) im linearen Farbraum, das ließ die Zelle milchig und rosa wirken.
// Der Composer liefert deshalb nur den Schein (bei halber Auflösung), der additiv darübergelegt wird.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
composer.renderToScreen = false;
composer.addPass(new RenderPass(scene, camera));
// Stärke, Radius, Schwelle. Beim Heranzoomen füllen helle Filamente das Bild, deshalb wird der
// Schein mit der Nähe schwächer (zeichneSchein).
const LEUCHT = Object.freeze({ staerke: 0.75, radius: 0.45, schwelle: 0.5 });
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), LEUCHT.staerke, LEUCHT.radius, LEUCHT.schwelle);
composer.addPass(bloom);
const schein = new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms: { tSchein: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tSchein; varying vec2 vUv;
    void main() {
      gl_FragColor = vec4(texture2D(tSchein, vUv).rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
}));
function zeichneSchein() {
  const naehe = camera.position.distanceTo(controls.target) / letzterRahmen.entfernung;
  bloom.strength = LEUCHT.staerke * THREE.MathUtils.clamp(naehe, 0.25, 1);
  composer.render();
  // UnrealBloomPass legt den fertigen Schein (ohne Szene) in renderTargetsHorizontal[0] ab (three 0.180).
  schein.material.uniforms.tSchein.value = bloom.renderTargetsHorizontal[0].texture;
  renderer.setRenderTarget(null);
  renderer.autoClear = false;
  schein.render(renderer);
  renderer.autoClear = true;
}
let leuchten = true;
const messer = new Bildzeitmesser();

scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x120a1c, 1.1));
const licht = new THREE.DirectionalLight(0xffffff, 2.2);
licht.position.set(8, 20, 12);
const gegenlicht = new THREE.DirectionalLight(0x7a5cff, 1.2);
gegenlicht.position.set(-12, -6, -10);
scene.add(licht, gegenlicht);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableZoom = false;
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

// ---------------------------------------------------------------- Zelle und Stapel
let zelle = null;
let schichten = [];
// Hüllkugeln bei 21 Öffnungsgraden (0, 0,05 … 1): Die Schichten fahren gestaffelt, deshalb reicht
// ein Überblenden zwischen „zu“ und „offen“ nicht; dazwischen wird linear gemischt.
const RAHMEN_SCHRITTE = 20;
let kugeln = [];

function wendeAn(p) {
  for (const s of schichten) {
    const [x, y, z] = versatzBei(s.ruhe, s.ordnung, p);
    s.gruppe.position.set(s.basis.x + x, s.basis.y + y, s.basis.z + z);
    s.gruppe.userData.versatz = [x, y, z];
  }
}

function kugelBei(p) {
  wendeAn(p);
  zelle.updateMatrixWorld(true);
  // Radius = größte halbe Ausdehnung, nicht die halbe Raumdiagonale: Die runde, flache Zelle erscheint
  // aus jeder Richtung höchstens so breit wie ihr Durchmesser; die Diagonale ließe sie zu klein wirken.
  const box = new THREE.Box3().setFromObject(zelle);
  const masse = box.getSize(new THREE.Vector3());
  return new THREE.Sphere(box.getCenter(new THREE.Vector3()), Math.max(masse.x, masse.y, masse.z) / 2);
}

// Setzt ein Modell in die Szene und misst Ruhepunkte sowie die Rahmen für Zelle und Stapel.
function setzeZelle(neu) {
  if (zelle) scene.remove(zelle);
  zelle = neu;
  scene.add(zelle);
  zelle.updateMatrixWorld(true);
  schichten = SCHICHTEN.map((s) => {
    const gruppe = zelle.getObjectByName(s.id);
    const ruhe = new THREE.Box3().setFromObject(gruppe).getCenter(new THREE.Vector3()).toArray();
    return { ...s, gruppe, ruhe, basis: gruppe.position.clone() };
  });
  kugeln = Array.from({ length: RAHMEN_SCHRITTE + 1 }, (_, i) => kugelBei(i / RAHMEN_SCHRITTE));
  wendeAn(feder.value);
}

// ---------------------------------------------------------------- Kamera folgt dem Öffnungsgrad
// Anteil der Bildhöhe zwischen Kopf und Bedienleiste; dort soll das Modell Platz finden (siehe groesse()).
let freiAnteil = 1;
const ansicht = { x: 0, zielX: 0, y: 0 }; // Bildversatz in Pixeln (setViewOffset)

function rahmen(p) {
  const x = Math.min(Math.max(p, 0), 1) * RAHMEN_SCHRITTE;
  const i = Math.min(Math.floor(x), RAHMEN_SCHRITTE - 1);
  const t = x - i;
  const a = kugeln[i];
  const b = kugeln[i + 1];
  const fovFrei = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * freiAnteil));
  return {
    ziel: a.center.clone().lerp(b.center, t),
    entfernung: passendeEntfernung(mische(a.radius, b.radius, t), fovFrei, camera.aspect / freiAnteil),
  };
}
let letzterRahmen = null;

function startAnsicht() {
  letzterRahmen = rahmen(feder.value);
  controls.target.copy(letzterRahmen.ziel);
  camera.position.copy(letzterRahmen.ziel).addScaledVector(BLICK, letzterRahmen.entfernung);
  controls.update();
}

// Überträgt die Änderung des Rahmens seit dem letzten Bild; eigene Drehung, Verschiebung und Zoom bleiben.
function folgeRahmen(p) {
  const r = rahmen(p);
  const blick = camera.position.clone().sub(controls.target).multiplyScalar(r.entfernung / letzterRahmen.entfernung);
  controls.target.add(r.ziel.clone().sub(letzterRahmen.ziel));
  camera.position.copy(controls.target).add(blick);
  letzterRahmen = r;
}

function zoome(faktor, punkt = null) {
  const blick = camera.position.clone().sub(controls.target);
  const jetzt = blick.length();
  const neu = THREE.MathUtils.clamp(jetzt * faktor, letzterRahmen.entfernung * 0.1, letzterRahmen.entfernung * 2.5);
  if (punkt) {
    // Zoom um den Punkt unter Maus oder Fingermitte.
    const rect = viewport.getBoundingClientRect();
    const ndc = new THREE.Vector2(((punkt.x - rect.left) / rect.width) * 2 - 1, 1 - ((punkt.y - rect.top) / rect.height) * 2);
    const strahl = new THREE.Raycaster();
    strahl.setFromCamera(ndc, camera);
    const ebene = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), controls.target);
    const anker = strahl.ray.intersectPlane(ebene, new THREE.Vector3());
    if (anker) controls.target.add(anker.sub(controls.target).multiplyScalar(1 - neu / jetzt));
  }
  blick.setLength(neu);
  camera.position.copy(controls.target).add(blick);
  controls.update();
}

// ---------------------------------------------------------------- Bedienung
let auto = false;
let autoRichtung = 1;
let reglerZiehen = false;

function setzeOeffnung(wert) { feder.setTarget(wert); }
function stoppeAuto() { auto = false; $('#abspielen').textContent = 'Abspielen'; }
function starteAuto() {
  autoRichtung = feder.target >= 0.5 ? -1 : 1;
  auto = true;
  $('#abspielen').textContent = 'Anhalten';
}

const verarbeiteTouch = bindeEingabe(viewport, controls, {
  oeffne: (delta) => setzeOeffnung(feder.target + delta),
  zoome,
  beimStart: stoppeAuto,
});

regler.addEventListener('pointerdown', () => { reglerZiehen = true; });
window.addEventListener('pointerup', () => { reglerZiehen = false; });
regler.addEventListener('input', () => { stoppeAuto(); setzeOeffnung(regler.value / 1000); });
for (const k of knoepfe) k.addEventListener('click', () => { stoppeAuto(); setzeOeffnung(Number(k.dataset.wert)); });
$('#abspielen').addEventListener('click', () => (auto ? stoppeAuto() : starteAuto()));
$('#zoom-rein').addEventListener('click', () => zoome(0.8));
$('#zoom-raus').addEventListener('click', () => zoome(1.25));
$('#zuruecksetzen').addEventListener('click', () => { if (!zelle) return; stoppeAuto(); waehleAb(); feder.reset(0); wendeAn(0); startAnsicht(); });

let namenAn = false;
const schilder = new Schilder($('#schilder'));
// Zusätzliche Schilder an einzelnen Objekten (Nukleolus: eigenes Schild, sichtbar wie die inneren Schichten).
let extraSchilder = []; // [{ id, objekt, mitte, ordnung }]
function setzeSchilder() {
  schilder.setze([
    ...SCHICHTEN.map((s) => ({ id: s.id, text: s.name, zusatz: TEILE[s.id].zusatz })),
    ...extraSchilder.map((e) => ({ id: e.id, text: TEILE[e.id].name })),
  ]);
}
setzeSchilder();
$('#namen').addEventListener('click', (e) => {
  namenAn = !namenAn;
  e.currentTarget.setAttribute('aria-pressed', String(namenAn));
});

function setzeLeuchten(an, grund = '') {
  leuchten = an;
  $('#leuchten').setAttribute('aria-pressed', String(an));
  $('#leuchten').title = grund;
}
$('#leuchten').addEventListener('click', () => setzeLeuchten(!leuchten));

// ---------------------------------------------------------------- Antippen und Erklärtafel
let hervor = null;
let waehlbar = [];
const tafel = new Tafel($('#tafel'), { schliessen: () => waehleAb() });

function waehle(teil) {
  hervor?.setze(TEILE[teil]?.ablauf ? null : teil);
  tafel.zeige(teil);
  groesse();
}
function waehleAb() {
  hervor?.setze(null);
  tafel.verstecke();
  groesse();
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

// ---------------------------------------------------------------- Bewegungsabläufe
let bewegung = null;
let bewegungAn = !ruhig.matches; // bei „Bewegung reduzieren“ zunächst aus
const bewegungKnopf = $('#bewegung');
const menueKnopf = $('#bewegung-menue');
const liste = $('#bewegung-liste');
const anzeigeEl = $('#ablaeufe');
let letzteAnzeige = '';

function setzeBewegung(an) {
  bewegungAn = an;
  bewegungKnopf.setAttribute('aria-pressed', String(an));
  bewegung?.setzeAn(an);
}
bewegungKnopf.setAttribute('aria-pressed', String(bewegungAn));
bewegungKnopf.addEventListener('click', () => setzeBewegung(!bewegungAn));

for (const a of ABLAEUFE) {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = true;
  box.dataset.ablauf = a.id;
  const name = document.createElement('span');
  name.textContent = a.name;
  const tempo = document.createElement('span');
  tempo.className = `tempo tempo-${a.tempo}`;
  tempo.textContent = a.tempo;
  label.append(box, name, tempo);
  liste.append(label);
  box.addEventListener('change', () => {
    bewegung?.setzeGewaehlt(a.id, box.checked);
    if (box.checked && !bewegungAn) setzeBewegung(true);
  });
}
function zeigeMenue(offen) {
  liste.hidden = !offen;
  menueKnopf.setAttribute('aria-expanded', String(offen));
  if (offen) liste.style.top = `${menueKnopf.getBoundingClientRect().bottom + 6}px`;
}
menueKnopf.addEventListener('click', () => zeigeMenue(liste.hidden));
document.addEventListener('pointerdown', (e) => {
  if (!liste.hidden && !liste.contains(e.target) && e.target !== menueKnopf) zeigeMenue(false);
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') zeigeMenue(false); });

// Anzeige der laufenden Abläufe; nur neu aufbauen, wenn sich etwas geändert hat.
function zeigeAblaeufe() {
  const daten = bewegung ? bewegung.anzeige() : [];
  const schluessel = JSON.stringify(daten);
  if (schluessel === letzteAnzeige) return;
  letzteAnzeige = schluessel;
  anzeigeEl.replaceChildren(...daten.map((a) => {
    const li = document.createElement('li');
    const knopf = document.createElement('button');
    knopf.title = 'Erklärung zum Ablauf';
    const name = document.createElement('strong');
    name.textContent = a.name;
    const tempo = document.createElement('span');
    tempo.className = `tempo tempo-${a.tempo}`;
    tempo.textContent = a.tempo;
    knopf.append(name, tempo);
    if (a.schritt) {
      const schritt = document.createElement('small');
      schritt.textContent = a.schritt;
      knopf.append(schritt);
    }
    knopf.addEventListener('click', () => waehle(a.tafel));
    li.append(knopf);
    return li;
  }));
  legeAus();
}

const massstabEl = $('#massstab');
let letzterMassstab = '';
function zeigeMassstab() {
  const m = massstab(bildpunkteProMikrometer(viewport.clientHeight, camera.fov, camera.position.distanceTo(controls.target)));
  const px = Math.round(m.px);
  if (`${m.text}|${px}` === letzterMassstab) return;
  letzterMassstab = `${m.text}|${px}`;
  massstabEl.querySelector('.massstab-balken').style.width = `${px}px`;
  massstabEl.querySelector('.massstab-text').textContent = m.text;
}

// Schmale Bildschirme: Maßstab über der Bedienleiste; die Schilder bleiben darüber.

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
  // Die Schilderspalte endet über der Bedienleiste und (auf schmalen Bildschirmen) über dem Maßstab.
  const unten = h - Math.min($('.leiste').getBoundingClientRect().top, massstabEl.getBoundingClientRect().top);
  schilder.zeichne(anker, deckkraft, w, h, { oben, unten });
}

function zeigeStand(p) {
  if (!reglerZiehen) regler.value = String(Math.round(feder.target * 1000));
  ausgabe.textContent = `${Math.round(p * 100)} %`;
  for (const k of knoepfe) k.setAttribute('aria-pressed', String(Math.abs(Number(k.dataset.wert) - feder.target) < 0.02));
  $('#hinweis-explosion').style.opacity = String(smoothstep(0.15, 0.4, p));
  viewport.dataset.oeffnung = p.toFixed(3);
}

// Bedienelemente am Rand: links unten auf schmalen Bildschirmen der Maßstab über der Leiste; rechts unten der Hinweis
// (über der Leiste, wenn sie bis unter ihn reicht); rechts oben die Zoomknöpfe unter dem Kopf, darunter die
// Ablaufanzeige (bei offener Erklärtafel ausgeblendet). Die Erklärtafel endet über dem Hinweis.
// Wird bei Größenänderung, Auswahl und jeder Änderung der Ablaufanzeige aufgerufen.
function legeAus() {
  const vp = viewport.getBoundingClientRect();
  const w = viewport.clientWidth;
  const kopfUnten = $('.kopf').getBoundingClientRect().bottom - vp.top;
  const leiste = $('.leiste').getBoundingClientRect();
  massstabEl.style.bottom = w < 1000 ? `${vp.bottom - leiste.top + 8}px` : '';
  const hinweis = $('#hinweis');
  hinweis.style.bottom = leiste.right - vp.left > w - 16 - hinweis.offsetWidth - 8 ? `${vp.bottom - leiste.top + 8}px` : '';
  const zoomEl = $('.zoom');
  zoomEl.style.top = `${kopfUnten + 12}px`;
  anzeigeEl.style.top = `${zoomEl.getBoundingClientRect().bottom - vp.top + 12}px`;
  anzeigeEl.hidden = Boolean(tafel.teil);
  const tafelEl = $('#tafel');
  const tafelOben = zoomEl.getBoundingClientRect().bottom - vp.top + 10; // unter den Zoomknöpfen
  tafelEl.style.top = `${tafelOben}px`;
  tafelEl.style.maxHeight = `${Math.max(160, hinweis.getBoundingClientRect().top - vp.top - tafelOben - 12)}px`;
}

function groesse() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio() / 2);
  composer.setSize(w, h);
  camera.aspect = w / h;
  // Bildmitte in die Mitte des freien Bereichs zwischen Kopf und Bedienleiste schieben.
  const oben = $('.kopf').getBoundingClientRect().bottom;
  const unten = h - $('.leiste').getBoundingClientRect().top;
  legeAus();
  const tafelEl = $('#tafel');
  freiAnteil = Math.max(0.3, (h - oben - unten) / h);
  ansicht.y = (unten - oben) / 2;
  // Bei offener Erklärtafel rückt das Bild in die Mitte der freien linken Fläche, wenn diese breit genug ist
  // (Querformat). Im Hochformat bliebe links zu wenig Platz: Dort bleibt das Bild stehen.
  const tafelLinks = tafelEl.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
  ansicht.zielX = tafel.teil && tafelLinks >= w * 0.5 ? (w - tafelLinks) / 2 : 0;
  setzeAnsicht();
}

function setzeAnsicht() {
  camera.setViewOffset(viewport.clientWidth, viewport.clientHeight, ansicht.x, ansicht.y, viewport.clientWidth, viewport.clientHeight);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', groesse);

// ---------------------------------------------------------------- Schleife
let letzteZeit = 0;
function bild(zeit) {
  requestAnimationFrame(bild);
  // Die Feder ist exakt integriert: Die Zeit wird nicht gekappt, sonst bremst ein ruckelnder Browser das Abspielen.
  const dt = letzteZeit ? Math.max(0, (zeit - letzteZeit) / 1000) : 1 / 60;
  letzteZeit = zeit;
  if (document.hidden) return;
  if (auto) {
    feder.setTarget(feder.target + (autoRichtung * dt) / 10);
    if ((autoRichtung > 0 && feder.target === 1) || (autoRichtung < 0 && feder.target === 0)) stoppeAuto();
  }
  verarbeiteTouch();
  hervor?.aktualisiere(dt, ruhig.matches);
  bewegung?.aktualisiere(dt);
  const p = feder.step(ruhig.matches ? dt * 2 : dt);
  wendeAn(p);
  folgeRahmen(p);
  if (Math.abs(ansicht.zielX - ansicht.x) > 0.5) {
    ansicht.x += (ansicht.zielX - ansicht.x) * Math.min(1, dt * (ruhig.matches ? 30 : 8));
    setzeAnsicht();
  }
  controls.update();
  renderer.render(scene, camera);
  if (leuchten) zeichneSchein();
  if (leuchten && messer.melde(dt * 1000) === 'schwach') setzeLeuchten(false, 'Zur Schonung des Geräts ausgeschaltet');
  zeigeMassstab();
  zeichneSchilder(p);
  zeigeStand(p);
  zeigeAblaeufe();
}

// Modell laden; schlägt das fehl, zeigt der Viewer die Platzhalter-Zelle.
ladeZelle(`${import.meta.env.BASE_URL}models/zelle.glb`)
  .then(({ zelle: geladen, ersetzt }) => {
    // Das Zytoskelett entsteht immer im Viewer (zytoskelett.js); alles andere kommt aus der Datei.
    const unerwartet = ersetzt.filter((id) => id !== 'zytoskelett');
    if (unerwartet.length) console.info('Aus dem Platzhalter ergänzt:', unerwartet.join(', '));
    return geladen;
  })
  .catch((fehler) => {
    console.warn('Modell nicht geladen, zeige Platzhalter:', fehler);
    return baueZelle();
  })
  .then((neu) => {
    ergaenzeKleinteile(neu);
    teileMitochondrienAuf(neu); // vor Hervorhebung und Antippen: jedes Mitochondrium ein eigenes Mesh
    setzeZelle(neu);
    hervor = new Hervorhebung(hervorhebbareTeile(neu));
    waehlbar = waehlbareTeile(neu);
    bewegung = new Bewegung(neu);
    bewegung.setzeAn(bewegungAn);
    const nukleolus = neu.getObjectByName('nukleolus');
    if (nukleolus) {
      nukleolus.geometry.computeBoundingBox();
      extraSchilder = [{ id: 'nukleolus', objekt: nukleolus, mitte: nukleolus.geometry.boundingBox.getCenter(new THREE.Vector3()), ordnung: schicht('kern').ordnung }];
      setzeSchilder();
    }
    groesse();
    startAnsicht();
    $('#laden').hidden = true;
    requestAnimationFrame(bild);
  });

// Für Browsertests: Öffnung setzen und lesen.
window.__zelle = { setzeOeffnung, get oeffnung() { return feder.value; }, waehle, waehleAb, get auswahl() { return tafel.teil; }, get bewegung() { return bewegung; },
  // Bildschirmpunkt (CSS-Pixel) eines Punktes im Raum der Zelle, für Browsertests.
  bildpunkt(v) { const p = new THREE.Vector3(...v).project(camera); return [((p.x + 1) / 2) * viewport.clientWidth, ((1 - p.y) / 2) * viewport.clientHeight]; } };
