// The line under the pointer of the galaxy, as the reference map writes it (carte-allure, index.html `#status`): literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lectureCase } from './ligne-etat-carte.tsx';

describe('lectureCase', () => {
  it('l’hexagone puis ce qu’il contient', () => {
    assert.equal(lectureCase(3, -2, { nom: 'Vael' }), 'hexagone 3, -2 · Vael');
    assert.equal(lectureCase(3, -2, { genere: true }), 'hexagone 3, -2 · système non défini');
    assert.equal(lectureCase(3, -2), 'hexagone 3, -2 · vide');
  });
  it('la distance au système choisi, puis les territoires', () => {
    assert.equal(lectureCase(0, 0, { nom: 'Vael', depuis: { nom: 'Port-Sel', cases: 4 } }), 'hexagone 0, 0 · Vael · 4 cases depuis Port-Sel');
    assert.equal(lectureCase(1, 1, { territoires: ['Marche', 'Confins'] }), 'hexagone 1, 1 · vide · Marche + Confins');
    assert.equal(lectureCase(1, 1, { genere: true, depuis: { nom: 'Vael', cases: 1 }, territoires: ['Marche'] }), 'hexagone 1, 1 · système non défini · 1 cases depuis Vael · Marche');
  });
});
