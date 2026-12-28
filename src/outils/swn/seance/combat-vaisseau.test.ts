import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ProfilCombat } from '../regles/profil-combat.js';
import { ajusterCombat, bonusArme, migrerFicheCombat, resoudreFicheCombat, verifierFicheCombat } from './combat-vaisseau.js';
import { COMBATS_RESOLUS_EXEMPLE, FICHES_COMBAT_EXEMPLE } from './exemples/seance-exemple.js';
import type { FicheCombat } from './types-combat.js';

const fiche = (cle: string): FicheCombat => structuredClone(FICHES_COMBAT_EXEMPLE[cle]!.donnees);
const PNJ = { genre: 'pnj', pc: 4, competence: 2 } as const;
const COLIBRI: ProfilCombat = {
  classe: 2, pv: 20, ca: 16, armure: 5, vitesse: 4, rangMoteur: 1,
  armes: [{ cle: 'canon-jumele', nom: 'Canon jumelé', degats: '2d6', perforant: 5, traits: [] }],
  systemes: [{ cle: 'baie-de-soin', nom: 'Baie de soin' }, { cle: 'soute-blindee', nom: 'Soute blindée' }], alertes: [],
};

for (const cle of ['la-mante', 'le-butor']) {
  test(`coque saisie : « ${FICHES_COMBAT_EXEMPLE[cle]!.nom} » se résout comme dans la séance d’exemple`, () => {
    assert.deepEqual(resoudreFicheCombat(fiche(cle)), { combat: COMBATS_RESOLUS_EXEMPLE[cle], manques: [] });
  });
}

test('coque « conception » : tous les chiffres viennent de la conception', () => {
  const r = resoudreFicheCombat(fiche('le-colibri'), { cle: 'le-colibri', profil: COLIBRI });
  assert.deepEqual(r, { combat: COMBATS_RESOLUS_EXEMPLE['le-colibri'], manques: [] });
});

test('coque « conception » sans conception, ou inutilisable : pas de fiche résolue, et on le dit', () => {
  assert.deepEqual(resoudreFicheCombat(fiche('le-colibri')), { combat: null, manques: [{ quoi: 'conception_introuvable', cle: 'le-colibri' }] });
  for (const faux of [{ pv: 0 }, { classe: 7 }, { ca: 12.5 }]) {
    const r = resoudreFicheCombat(fiche('le-colibri'), { cle: 'le-colibri', profil: { ...COLIBRI, ...faux } });
    assert.deepEqual(r, { combat: null, manques: [{ quoi: 'conception_inutilisable', cle: 'le-colibri' }] }, JSON.stringify(faux));
  }
});

test('un chiffre de coque en plus d’une conception est refusé', () => {
  const f = fiche('le-colibri');
  assert.ok(migrerFicheCombat(f));
  assert.equal(migrerFicheCombat({ ...f, coque: { ...f.coque, pv: 30 } }), null);
});

test('un équipage de joueurs ne porte aucun chiffre', () => {
  assert.equal(migrerFicheCombat({ ...fiche('le-colibri'), equipage: { genre: 'joueurs', pc: 3 } }), null);
});

test('une forme inconnue ne se lit pas', () => {
  assert.equal(migrerFicheCombat({ ...fiche('la-mante'), v: 2 }), null);
});

test('deux armes de même clé ont chacune leur identifiant, sans prendre celui d’une autre', () => {
  const arme = (cle: string) => ({ cle, nom: cle, degats: '1d6' });
  const f: FicheCombat = { v: 1, equipage: PNJ, coque: { source: 'saisie', classe: 'croiseur', pv: 40, ca: 12, armure: 8, vitesse: 1,
    armes: ['laser', 'laser', 'laser-2', 'moteurs'].map(arme), systemes: ['Laser', 'Écran de proue'] } };
  const { combat } = resoudreFicheCombat(f);
  assert.deepEqual(combat!.armes.map((a) => a.id), ['laser', 'laser-3', 'laser-2', 'moteurs-2']);
  assert.deepEqual(combat!.systemes, [{ id: 'laser-4', nom: 'Laser' }, { id: 'ecran-de-proue', nom: 'Écran de proue' }]);
});

test('bonus d’un équipage de PNJ : celui de l’arme, sinon la compétence plus 2', () => {
  const equipage = { ...PNJ, bonus: { laser: 0 } };
  assert.equal(bonusArme(equipage, 'laser'), 0);
  assert.equal(bonusArme(equipage, 'missile'), 4);
  assert.equal(bonusArme(equipage, 'constructor'), 4);
  assert.equal(bonusArme({ genre: 'joueurs' }, 'laser'), null);
});

test('un bonus pour une arme que la conception ne porte plus est signalé', () => {
  const f: FicheCombat = { ...fiche('le-colibri'), equipage: { ...PNJ, bonus: { 'canon-perdu': 6 } } };
  assert.deepEqual(resoudreFicheCombat(f, { cle: 'le-colibri', profil: COLIBRI }).manques, [{ quoi: 'bonus_sans_arme', cle: 'canon-perdu' }]);
});

test('les ajustements d’une rencontre ne touchent pas la fiche', () => {
  const avant = structuredClone(COMBATS_RESOLUS_EXEMPLE['la-mante']!);
  const { combat, ignores } = ajusterCombat(avant, { pc: 6, bonus: { 'lance-a-ions': 7, inconnue: 9 }, variantes: [] });
  assert.deepEqual(combat.equipage, { ...avant.equipage, pc: 6, bonus: { 'lance-a-ions': 7 } });
  assert.deepEqual([combat.variantes, ignores], [[], ['bonus.inconnue']]);
  assert.deepEqual(avant, COMBATS_RESOLUS_EXEMPLE['la-mante']);
});

test('un vaisseau de joueurs ne reçoit aucun chiffre d’équipage par ajustement', () => {
  const { combat, ignores } = ajusterCombat(COMBATS_RESOLUS_EXEMPLE['le-colibri']!, { pc: 9, competence: 3 });
  assert.deepEqual([combat.equipage, ignores], [{ genre: 'joueurs' }, ['pc', 'competence']]);
});

test('ce que le schéma ne dit pas : niveau, clés, bonus, variantes', () => {
  const champ = (f: FicheCombat, niveau?: 'systeme' | 'univers') => verifierFicheCombat(f, niveau)?.champ ?? null;
  for (const cle of Object.keys(FICHES_COMBAT_EXEMPLE)) assert.equal(champ(fiche(cle), 'univers'), null, cle);
  assert.equal(champ(fiche('le-colibri'), 'systeme'), 'coque.source');
  assert.equal(champ(fiche('la-mante'), 'systeme'), null);
  assert.equal(champ({ ...fiche('le-colibri'), coque: { source: 'conception', conception: '42' } }), 'coque.conception');
  assert.equal(champ({ ...fiche('la-mante'), fiche: '42' }), 'fiche');
  assert.equal(champ({ ...fiche('la-mante'), appartient: ['relais-kestrel', '7'] }), 'appartient.1');
  assert.equal(champ({ ...fiche('la-mante'), equipage: { ...PNJ, bonus: { laser: 3 } } }), 'equipage.bonus.laser');
  assert.equal(champ({ ...fiche('la-mante'), variantes: [{ nom: 'A' }, { nom: 'A' }] }), 'variantes.1.nom');
  const mante = fiche('la-mante');
  assert.ok(mante.coque.source === 'saisie');
  mante.coque.armes[0]!.cle = 'Lance à ions';
  assert.equal(champ(mante), 'coque.armes.0.cle');
});
