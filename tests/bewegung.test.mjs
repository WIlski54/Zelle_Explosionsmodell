import test from 'node:test';
import assert from 'node:assert/strict';
import { ladeZelleInNode } from './glb-laden.mjs';
import { ergaenzeKleinteile } from '../src/kleinteile.js';
import { teileMitochondrienAuf } from '../src/ablaeufe/mitochondrien.js';
import { ABLAEUFE, Bewegung } from '../src/bewegung.js';
import { TEILE } from '../src/teile.js';

const zelle = ergaenzeKleinteile(await ladeZelleInNode());
teileMitochondrienAuf(zelle);
zelle.updateMatrixWorld(true);
const zaehle = () => { let n = 0; zelle.traverse(() => { n++; }); return n; };

test('fünf Abläufe mit Kennzeichnung und Erklärtafel', () => {
  assert.deepEqual(ABLAEUFE.map((a) => a.id), ['sekretion', 'endozytose', 'kernporen', 'mitochondrien', 'zytosol']);
  for (const a of ABLAEUFE) {
    assert.ok(['Echtzeit', 'Zeitraffer', 'Zeitlupe', 'schematisch'].includes(a.tempo), a.id);
    assert.ok(TEILE[a.tafel]?.ablauf, a.tafel);
    assert.match(TEILE[a.tafel].text, /Echtes Tempo|schematisch/, `${a.id}: Tafel nennt das Tempo`);
  }
});

test('Schalter startet alle gewählten Abläufe; Abwählen und Ausschalten räumt auf', () => {
  const vorher = zaehle();
  const b = new Bewegung(zelle);
  assert.equal(b.anzeige().length, 0);
  b.setzeAn(true);
  assert.equal(b.anzeige().length, 5);
  for (let i = 0; i < 90; i++) b.aktualisiere(1 / 30);
  b.setzeGewaehlt('kernporen', false);
  assert.deepEqual(b.anzeige().map((a) => a.id), ['sekretion', 'endozytose', 'mitochondrien', 'zytosol']);
  assert.ok(b.anzeige().find((a) => a.id === 'sekretion').schritt);
  b.setzeAn(false);
  assert.equal(b.anzeige().length, 0);
  assert.equal(zaehle(), vorher);
  b.setzeAn(true);
  assert.ok(!b.anzeige().some((a) => a.id === 'kernporen'), 'Abwahl bleibt erhalten');
  b.setzeAn(false);
});

test('großer Zeitschritt wird begrenzt', () => {
  const b = new Bewegung(zelle);
  b.setzeAn(true);
  b.aktualisiere(5);
  const s = b.laufend.get('sekretion');
  assert.ok(s.t <= 0.1 + 1e-9);
  b.setzeAn(false);
});
