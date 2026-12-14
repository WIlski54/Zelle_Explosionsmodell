import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHICHTEN, schicht, TEILE, quelleLang } from '../src/teile.js';

test('zehn Schichten in der Reihenfolge des Entwurfs', () => {
  assert.deepEqual(SCHICHTEN.map((s) => s.id), [
    'membran_oben', 'zytoskelett', 'kern', 'rer', 'ser',
    'golgi', 'mitochondrien', 'blaeschen', 'zentrosom', 'membran_unten',
  ]);
  SCHICHTEN.forEach((s, i) => assert.equal(s.ordnung, i + 1));
});

test('IDs sind eindeutig und als Knotennamen geeignet', () => {
  assert.equal(new Set(SCHICHTEN.map((s) => s.id)).size, SCHICHTEN.length);
  for (const s of SCHICHTEN) assert.match(s.id, /^[a-z_]+$/);
  for (const s of SCHICHTEN) assert.ok(s.name.length > 2);
});

test('schicht() findet Einträge und liefert sonst null', () => {
  assert.equal(schicht('kern').name, 'Zellkern');
  assert.equal(schicht('gibtsnicht'), null);
});

test('die Liste ist unveränderlich', () => {
  assert.ok(Object.isFrozen(SCHICHTEN));
  assert.ok(Object.isFrozen(SCHICHTEN[0]));
});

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
