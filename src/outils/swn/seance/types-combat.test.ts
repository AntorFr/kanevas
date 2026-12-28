// The combat sheet of a ship (session model § 6.6) and what an encounter or a race names (§ 5.5).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CLASSES_VAISSEAU, DEFAUT_BONUS_COURSE, bonusParDefaut, classeDeRang, rangDeClasse, schemaAjustementsCombat, schemaArmeResolue,
  schemaArmeSaisie, schemaBonusCourse, schemaCombatResolu, schemaCoque, schemaEquipage, schemaFicheCombat, schemaSourceCombat,
} from './types-combat.js';

const saisie = { source: 'saisie', classe: 'fregate', pv: 40, ca: 15, armure: 5, vitesse: 2,
  armes: [{ cle: 'canon-de-proue', nom: 'Canon de proue', degats: '2d6', perforant: 10, traits: ['lourd'] }], systemes: ['Brouilleur'] };
const fiche = (plus: object = {}) => ({
  v: 1, fiche: 'le-heron-gris', appartient: ['guilde-des-quais'], portrait: 'heron',
  coque: { source: 'conception', conception: 'heron-gris' },
  variantes: [{ nom: 'Voiles rentrées', ca: 16, vitesse: 1 }],
  equipage: { genre: 'pnj', pc: 4, competence: 2, initiative: 1, bonus: { canonnier: 5 }, niveau: 'aguerri' },
  ...plus,
});

test('une fiche de combat : coque tirée d\'une conception ou saisie, jamais les deux', () => {
  assert.deepEqual(schemaFicheCombat.parse(fiche()), fiche());
  assert.equal(schemaFicheCombat.safeParse(fiche({ coque: saisie })).success, true);
  assert.equal(schemaCoque.safeParse({ source: 'conception', conception: 'heron-gris', pv: 40 }).success, false);
  assert.equal(schemaCoque.safeParse({ ...saisie, conception: 'heron-gris' }).success, false);
  const { armes: _armes, ...sansArmes } = saisie;
  assert.equal(schemaCoque.safeParse(sansArmes).success, false);
  assert.equal(schemaCoque.safeParse({ ...saisie, pv: 0 }).success, false);
  assert.equal(schemaCoque.safeParse({ source: 'livre', classe: 'fregate' }).success, false);
  assert.equal(schemaFicheCombat.safeParse(fiche({ cle: 'heron' })).success, false, 'la clé est celle de l\'élément du catalogue');
  assert.equal(schemaFicheCombat.safeParse(fiche({ appartient: ['a', 'a'] })).success, false);
});

test('l\'équipage se règle dans son ensemble : les joueurs, ou des PNJ avec leurs points et leur niveau', () => {
  assert.equal(schemaEquipage.safeParse({ genre: 'joueurs' }).success, true);
  assert.equal(schemaEquipage.safeParse({ genre: 'joueurs', pc: 4 }).success, false, 'les joueurs apportent les leurs');
  assert.equal(schemaEquipage.safeParse({ genre: 'pnj', pc: 4, competence: 2 }).success, true);
  assert.equal(schemaEquipage.safeParse({ genre: 'pnj', competence: 2 }).success, false);
  assert.equal(schemaEquipage.safeParse({ genre: 'pnj', pc: 4, competence: 2, postes: { canonnier: 'un-profil' } }).success, false, 'pas de profil par poste');
  assert.equal(schemaEquipage.safeParse({ genre: 'mixte' }).success, false);
  assert.equal(bonusParDefaut(2), 4);
  assert.equal(bonusParDefaut(-1), 1);
});

test('la fiche résolue porte ses nombres, d\'où qu\'ils viennent', () => {
  const resolu = { v: 1, origine: 'conception', conception: 'heron-gris', classe: 'fregate', pv: 40, ca: 15, armure: 5, vitesse: 2,
    rang_moteur: 1, armes: [{ id: 'a1', cle: 'canon-de-proue', nom: 'Canon de proue', degats: '2d6', perforant: 10, traits: [] }],
    systemes: [{ id: 's1', nom: 'Brouilleur' }], variantes: [], equipage: { genre: 'joueurs' }, fiche: 'le-heron-gris' };
  assert.equal(schemaCombatResolu.safeParse(resolu).success, true);
  assert.equal(schemaCombatResolu.safeParse({ ...resolu, origine: 'saisie', conception: null, rang_moteur: null }).success, true);
  assert.equal(schemaCombatResolu.safeParse({ ...resolu, coque: saisie }).success, false);
  const { armes: _armes, ...sansArmes } = resolu;
  assert.equal(schemaCombatResolu.safeParse(sansArmes).success, false);
});

test('une rencontre ou une course nomme un vaisseau par sa fiche de combat, un participant, ou une saisie libre', () => {
  assert.equal(schemaSourceCombat.safeParse({ combat: 'le-heron-gris' }).success, true);
  assert.equal(schemaSourceCombat.safeParse({ participant: 'v.heron' }).success, true);
  assert.equal(schemaSourceCombat.safeParse({ libre: fiche({ coque: saisie }) }).success, true);
  assert.equal(schemaSourceCombat.safeParse({ libre: fiche() }).success, false, 'une saisie libre ne tire pas une conception');
  assert.equal(schemaSourceCombat.safeParse({ combat: 'le-heron-gris', participant: 'v.heron' }).success, false);
  assert.equal(schemaSourceCombat.safeParse({ conception: 'heron-gris' }).success, false);
  assert.equal(schemaSourceCombat.safeParse({}).success, false);
});

test('les ajustements d\'un vaisseau dans une rencontre, et le bonus de course', () => {
  assert.equal(schemaAjustementsCombat.safeParse({ pc: 6, competence: 3, bonus: { pilote: 6 }, initiative: 2,
    variantes: [{ nom: 'Avarié', vitesse: 0 }],
    equipiers: [{ participant: 'j.antor', postes: ['pilote', 'canonnier'], capitaine_stellaire: true }] }).success, true);
  assert.equal(schemaAjustementsCombat.safeParse({}).success, true);
  assert.equal(schemaAjustementsCombat.safeParse({ pv: 10 }).success, false);
  assert.equal(schemaAjustementsCombat.safeParse({ equipiers: [{ participant: 'j.antor', postes: [] }] }).success, false);
  assert.equal(schemaBonusCourse.safeParse(-2).success, true);
  assert.equal(schemaBonusCourse.safeParse(1.5).success, false);
  assert.equal(DEFAUT_BONUS_COURSE, 0);
});

test('la classe d\'un vaisseau est une liste fermée de codes, qui suit le rang 1 à 4 d\'une conception', () => {
  assert.deepEqual([...CLASSES_VAISSEAU], ['chasseur', 'fregate', 'croiseur', 'capital']);
  assert.deepEqual([1, 2, 3, 4].map(classeDeRang), ['chasseur', 'fregate', 'croiseur', 'capital']);
  assert.deepEqual([0, 5, 1.5].map(classeDeRang), [null, null, null]);
  assert.deepEqual(CLASSES_VAISSEAU.map(rangDeClasse), [1, 2, 3, 4]);
  for (const classe of CLASSES_VAISSEAU) assert.equal(schemaCoque.safeParse({ ...saisie, classe }).success, true, classe);
  for (const classe of ['Frégate', 'frégate', '2', 2, 'corvette', '']) assert.equal(schemaCoque.safeParse({ ...saisie, classe }).success, false, String(classe));
  const resolu = { v: 1, origine: 'saisie', conception: null, classe: 'croiseur', pv: 60, ca: 14, armure: 10, vitesse: null,
    rang_moteur: null, armes: [], systemes: [], variantes: [], equipage: { genre: 'joueurs' } };
  assert.equal(schemaCombatResolu.safeParse(resolu).success, true);
  assert.equal(schemaCombatResolu.safeParse({ ...resolu, classe: '3' }).success, false);
});

test('coque.conception porte la clé de la fiche de lore qui porte la conception', () => {
  assert.equal(schemaCoque.safeParse({ source: 'conception', conception: 'le-heron-gris' }).success, true);
  assert.equal(schemaCoque.safeParse({ source: 'conception', conception: '' }).success, false);
  assert.equal(schemaCoque.safeParse({ source: 'conception', conception: 'x'.repeat(201) }).success, false, 'une clé de fiche : 200 au plus');
  assert.equal(schemaCoque.safeParse({ source: 'conception', conception: 41 }).success, false, 'jamais l\'identifiant de la conception');
});

test('une arme à esquiver porte sa difficulté, saisie comme résolue ; une arme ordinaire ne porte rien', () => {
  const arme = { cle: 'torpille', nom: 'Torpille', degats: '3d8' };
  assert.equal(schemaArmeSaisie.safeParse(arme).success, true);
  assert.equal(schemaArmeSaisie.safeParse({ ...arme, esquive: 9 }).success, true);
  assert.equal(schemaArmeSaisie.safeParse({ ...arme, esquive: true }).success, false);
  const resolue = { ...arme, id: 'torpille', perforant: 0, traits: [] };
  assert.equal(schemaArmeResolue.safeParse(resolue).success, true);
  assert.equal(schemaArmeResolue.safeParse({ ...resolue, esquive: 9 }).success, true);
  assert.equal(schemaArmeResolue.safeParse({ ...resolue, esquive: '9' }).success, false);
});

test('un vaisseau déjà en séance et un équipier sont nommés par une clé de participant', () => {
  assert.equal(schemaSourceCombat.safeParse({ participant: 'heron' }).success, false);
  assert.equal(schemaAjustementsCombat.safeParse({ equipiers: [{ participant: 'j/antor', postes: ['pilote'] }] }).success, false);
});
