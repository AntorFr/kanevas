// The element of preparation `swn/engagement` (session model § 7.5): what it takes, what it refuses.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { genreEngagement, GENRE_ENGAGEMENT, lignesNeesDe, schemaElementEngagement, verifierElementEngagement } from './elements-espace.js';
import { SEANCE_EXEMPLE } from './exemples/seance-exemple.js';

const ligne = { cle: 'mante', source: { combat: 'la-mante' }, camp: 'ennemi' };
const colibri = { cle: 'colibri', source: { participant: 'vaisseau.le-colibri' }, camp: 'joueurs' };
const tourelle = { cle: 'tourelle', nom: 'Tourelle', armes: [{ cle: 'tube', nom: 'Tube', degats: '2d6' }] };
const lu = (plus: object = {}) => schemaElementEngagement.safeParse({ titre: 'Choc', lignes: [colibri, ligne], ...plus });
const faute = (plus: object): string | null => verifierElementEngagement(lu(plus).data ?? {});

test('l\'accrochage de la séance d\'exemple se lit, et rien de faux n\'y est trouvé', () => {
  const [e, ...autres] = SEANCE_EXEMPLE.paquet.elements.filter((x) => x.genre === GENRE_ENGAGEMENT);
  assert.equal(autres.length, 0);
  assert.equal(genreEngagement.forme, e!.forme);
  assert.deepEqual(genreEngagement.schema.parse(e!.donnees), { installations: [], ...e!.donnees });
  assert.equal(genreEngagement.verifier(e!.donnees), null);
});

test('une ligne ne redit aucun chiffre du vaisseau : le schéma est strict', () => {
  assert.equal(lu().success, true);
  assert.equal(lu({ lignes: [{ ...ligne, pv: 20 }] }).success, false);
  assert.equal(lu({ lignes: [{ ...ligne, ca: 14 }] }).success, false);
  assert.equal(lu({ lignes: [{ ...ligne, cle: 'La Mante' }] }).success, false);
  assert.equal(lu({ lignes: [{ ...ligne, source: { combat: 'la-mante', participant: 'x' } }] }).success, false);
  assert.equal(lu({ lignes: [{ ...ligne, pc: 6, competence: 1, bonus: { canon: 5 }, initiative: 2, duree: 3, absent_si: 'sabotage', vue: 'silhouette', nom: 'Renard' }] }).success, true);
  assert.equal(lu({ installations: [{ ...tourelle, armes: [] }] }).success, false);
});

test('ce que le schéma ne dit pas est dit en clair', () => {
  assert.equal(faute({}), null);
  assert.match(faute({ lignes: [ligne, ligne] })!, /« mante » sert deux fois/);
  assert.match(faute({ installations: [{ ...tourelle, cle: 'mante' }] })!, /« mante » sert deux fois/);
  assert.match(faute({ lignes: [colibri, { ...colibri, cle: 'autre' }] })!, /est sur deux lignes/);
  assert.match(faute({ lignes: [{ ...colibri, equipiers: [{ participant: 'pj.ilse', postes: ['passerelle'] }, { participant: 'pj.teo', postes: ['passerelle'] }] }] })!, /a deux titulaires/);
  assert.match(faute({ lignes: [{ ...colibri, equipiers: [{ participant: 'pj.ilse', postes: ['vigie'] }] }] })!, /poste inconnu/);
  const aBord = [{ participant: 'pj.ilse', postes: ['comms'] }];
  assert.match(faute({ lignes: [{ ...colibri, equipiers: [...aBord, ...aBord] }] })!, /a deux titulaires|deux fois à bord/);
  assert.match(faute({ lignes: [{ ...colibri, equipiers: aBord }, { ...ligne, equipiers: aBord }] })!, /à bord de deux vaisseaux/);
  assert.match(faute({ installations: [{ ...tourelle, armes: [{ cle: 'tube', nom: 'Tube', degats: 'beaucoup' }] }] })!, /dégâts illisibles/);
  assert.match(faute({ installations: [{ ...tourelle, armes: [tourelle.armes[0], tourelle.armes[0]] }] })!, /clé d'arme « tube »/);
});

test('les lignes dont naît un participant, pour la longueur de leurs clés', () => {
  assert.deepEqual(lignesNeesDe(lu().data!), ['mante']);
});
