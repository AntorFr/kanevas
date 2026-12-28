// The profile of an NPC: inheritance, references, resolution (session model § 6.2 to § 6.5). The two profiles of § 6.4 are
// invented; expectations are written by hand from the model.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  armeDuCatalogue, deplier, equipementCite, fondre, migrerProfil, profilDeResolu, pvDeProfil, resoudreProfil, schemaProfilResolu,
  verifierProfil, type ArmeLue, type LectureResolution, type ProfilResolu,
} from './profil.js';
import { schemaProfil, type Profil } from './types-profil.js';

/** The psychic chief of § 6.4, whole. */
const HALVENE: Profil = {
  v: 1, espece: 'humain', fiche: 'soeur-halvene', portrait: 'portrait-soeur-halvene',
  dv: 6, pv_fixe: 30, ca: 13, attaque: 5, bonus_degats: 1, deplacement_m: 10, moral: 10, competence: 2,
  sauvegarde: 12, sauvegardes: { mentale: 9 },
  ressources: [
    { cle: 'effort', nom: 'Effort', genre: 'effort', max: 4, recharge: 'scene' },
    { cle: 'voile', nom: 'Voile de chant', genre: 'reserve', max: 8, depart: 4, absorbe: true, recharge: 'jamais' },
  ],
  actions: [
    { cle: 'stylet', nom: 'Stylet', t: 'arme', arme: 'stylet-d-essai' },
    {
      cle: 'onde-muette', nom: 'Onde muette', t: 'zone', degats: '2d6', avec_bonus: false, portee_m: 20, zone: { forme: 'rayon', taille_m: 5 },
      sauvegarde: { type: 'mentale', reussie: 'moitie' }, couts: [{ ressource: 'effort', montant: 1, engagement: 'scene' }],
      effets: [{ t: 'etat', cle: 'assourdi', nom: 'Assourdi', dit: 'N\'entend plus les ordres.', duree: { rounds: 1, fin: 'fin_tour_cible' }, modificateurs: [{ sur: 'toucher', valeur: -2 }] }],
    },
    {
      cle: 'note-tenue', nom: 'Note tenue', t: 'pouvoir', moment: 'reaction', cible: 'soi', limite: { usages: 1, par: 'round' },
      couts: [{ ressource: 'effort', montant: 1, engagement: 'maintenu' }], effets: [{ t: 'ressource', ressource: 'voile', delta: 4 }],
    },
    {
      cle: 'appel-des-rampants', nom: 'Appel des rampants', t: 'pouvoir', actif: false, cible: 'soi', limite: { usages: 1, par: 'combat' },
      effets: [{ t: 'invocation', profil: 'rampants-de-cuve', nombre: '1d4' }],
    },
  ],
  declencheurs: [{
    cle: 'a-decouvert', nom: 'À découvert', quand: { t: 'pv_sous', fraction: 0.5 }, une_fois: true, tactique: 'Recule vers les cuves et appelle ce qui y vit.',
    active: ['appel-des-rampants'], retire: ['note-tenue'], change: { ca: 11, moral: 12 },
  }],
  tactique: 'Reste à distance, ouvre par l\'Onde muette, garde un point d\'Effort pour la Note tenue.',
  butin: [{ nom: 'Diapason gravé' }, { nom: 'Crédits du silo', credits: 300 }],
};
/** What the swarm of § 6.4 inherits from. */
const VERMINE: Profil = {
  v: 1, espece: 'creature', fiche: 'la-mere-des-vermines', appartient: ['le-silo'], dv: 1, ca: 12, attaque: 1, sauvegarde: 15, competence: 1,
  actions: [{ cle: 'morsure', nom: 'Morsure', t: 'naturelle', degats: '1d4' }],
};
/** The swarm of § 6.4: only its differences. */
const RAMPANTS: Profil = {
  v: 1, espece: 'creature', base: 'vermine-d-essai', deplacement_m: 12, moral: 7, escouade: { defaut: 4, max: 9 },
  actions: [{ cle: 'submersion', nom: 'Submersion', t: 'naturelle', degats: { des: '1d4', par: 'membre_debout' }, par: 'escouade', avec_bonus: false, limite: { usages: 1, par: 'round' }, texte: 'Tous sur la même cible.' }],
  declencheurs: [{ cle: 'debandade', nom: 'Débandade', quand: { t: 'effectif_sous', fraction: 0.5 }, tactique: 'Filent vers les grilles ; ne reviennent pas.', change: { moral: 5 } }],
  traits: [{ cle: 'grouillants', nom: 'Grouillants', texte: 'Une attaque de zone les prend tous.' }],
};
const PROFILS: Record<string, Profil> = { 'soeur-halvene': HALVENE, 'vermine-d-essai': VERMINE, 'rampants-de-cuve': RAMPANTS };
const ARMES: Record<string, ArmeLue> = { 'stylet-d-essai': { nom: 'Stylet d\'essai', degats: '1d4', portee: null } };
const lecture = (plus: Record<string, Profil> = {}, armes: Record<string, ArmeLue> = ARMES): LectureResolution => ({
  profil: (cle) => ({ ...PROFILS, ...plus })[cle] ?? null, arme: (cle) => armes[cle] ?? null,
});
const resolu = (cle: string, p: Profil, l = lecture(), ajustements = {}): ProfilResolu => {
  const r = resoudreProfil(cle, p, l, ajustements);
  if ('faute' in r) assert.fail(JSON.stringify(r.faute));
  return r.resolu;
};
const nu: Profil = { v: 1, espece: 'humain', dv: 1, ca: 10, attaque: 0, sauvegarde: 15 };

test('les deux profils donnés par le modèle passent, le schéma puis les références', () => {
  for (const [cle, p] of Object.entries(PROFILS)) {
    assert.deepEqual(migrerProfil(p), p);
    assert.equal(verifierProfil(cle, p, lecture()), null);
  }
});

test('un effet de dégâts sans formule est refusé, comme une formule qui n\'est pas des dés', () => {
  const avec = (effet: unknown) => schemaProfil.safeParse({ ...nu, actions: [{ cle: 'a', nom: 'A', t: 'pouvoir', cible: 'une', effets: [effet] }] }).success;
  assert.equal(avec({ t: 'degats', formule: '1d6' }), true);
  assert.equal(avec({ t: 'degats' }), false);
  assert.equal(avec({ t: 'degats', formule: 'beaucoup' }), false);
  assert.equal(migrerProfil({ ...nu, v: 2 }), null);
});

test('la nuée hérite : ses différences gagnent, les listes se fondent par clé, le rang est gardé', () => {
  const r = resolu('rampants-de-cuve', RAMPANTS);
  assert.deepEqual([r.dv, r.ca, r.attaque, r.bonus_degats, r.moral, r.competence, r.deplacement_m], [1, 12, 1, 0, 7, 1, 12]);
  assert.deepEqual(r.sauvegardes, { physique: 15, evasion: 15, mentale: 15 });
  assert.deepEqual(Object.entries(r.actions).map(([cle, a]) => [cle, a.ordre, a.t]), [['morsure', 0, 'naturelle'], ['submersion', 1, 'naturelle']]);
  assert.deepEqual(r.escouade, { defaut: 4, max: 9 });
  assert.equal(pvDeProfil(r), 5);
  assert.deepEqual(schemaProfilResolu.parse(r), r);
});

test('la fiche ne s\'hérite pas, le rattachement oui', () => {
  const f = fondre(VERMINE, RAMPANTS);
  assert.equal(f.fiche, undefined);
  assert.deepEqual(f.appartient, ['le-silo']);
  assert.equal(f.base, undefined);
});

test('`sans` retire de l\'hérité, une même clé remplace à sa place', () => {
  const base: Profil = { ...nu, traits: [{ cle: 'a', nom: 'A', texte: 'a' }, { cle: 'b', nom: 'B', texte: 'b' }], sauvegardes: { mentale: 9 } };
  const f = fondre(base, { v: 1, espece: 'robot', base: 'x', sans: ['a'], sauvegardes: { physique: 8 }, traits: [{ cle: 'c', nom: 'C', texte: 'c' }, { cle: 'b', nom: 'B2', texte: 'b2' }] });
  assert.deepEqual(f.traits!.map((t) => [t.cle, t.nom]), [['b', 'B2'], ['c', 'C']]);
  assert.deepEqual(f.sauvegardes, { mentale: 9, physique: 8 });
  assert.equal(f.espece, 'robot');
});

test('une base inconnue, une boucle et une chaîne de cinq profils sont refusées ; quatre passent', () => {
  const h = (base: string): Profil => ({ v: 1, espece: 'humain', base });
  const l = lecture({ p1: nu, p2: h('p1'), p3: h('p2'), p4: h('p3'), b1: h('b2'), b2: h('b1') });
  assert.equal(verifierProfil('p4', h('p3'), l), null);
  assert.deepEqual(verifierProfil('p5', h('p4'), l), { champ: 'base', raison: 'héritage trop long : 4 profils au plus' });
  assert.deepEqual(verifierProfil('b1', h('b2'), l), { champ: 'base', raison: 'héritage en boucle : b1' });
  assert.deepEqual(verifierProfil('x', h('rien'), l), { champ: 'base', raison: 'profil inconnu : rien' });
  assert.ok('faute' in deplier('x', h('x'), lecture()));
});

test('sans base, les quatre chiffres sont requis', () => {
  for (const champ of ['dv', 'ca', 'attaque', 'sauvegarde'] as const) {
    const { [champ]: _, ...p } = nu;
    assert.deepEqual(verifierProfil('x', p as Profil, lecture()), { champ, raison: 'requis pour un profil sans base' });
  }
});

test('ce qu\'un profil nomme existe : ressource, action, profil invoqué, clé retirée ; les clés sont uniques et tiennent dans un chemin', () => {
  const pouvoir = (plus: object) => ({ cle: 'p', nom: 'P', t: 'pouvoir', cible: 'soi', effets: [{ t: 'texte', dit: 'x' }], ...plus });
  const cas: [object, string][] = [
    [{ actions: [pouvoir({ couts: [{ ressource: 'effort', montant: 1 }] })] }, 'actions.0.couts.0.ressource'],
    [{ actions: [pouvoir({ effets: [{ t: 'ressource', ressource: 'voile', delta: 1 }] })] }, 'actions.0.effets.0.ressource'],
    [{ actions: [pouvoir({ effets: [{ t: 'invocation', profil: 'personne', nombre: 1 }] })] }, 'actions.0.effets.0.profil'],
    [{ actions: [pouvoir({}), { cle: 's', nom: 'S', t: 'serie', serie: ['p', 'q'] }] }, 'actions.1.serie.1'],
    [{ actions: [pouvoir({}), { cle: 's', nom: 'S', t: 'serie', serie: ['p', 's'] }] }, 'actions.1.serie.1'],
    [{ declencheurs: [{ cle: 'd', nom: 'D', quand: { t: 'round', n: 1 }, active: ['q'] }] }, 'declencheurs.0.active.0'],
    [{ declencheurs: [{ cle: 'd', nom: 'D', quand: { t: 'round', n: 1 }, retire: ['q'] }] }, 'declencheurs.0.retire.0'],
    [{ actions: [pouvoir({}), pouvoir({})] }, 'actions.1.cle'],
    [{ traits: [{ cle: 'a/b', nom: 'A', texte: 'a' }] }, 'traits.0.cle'],
    [{ ressources: [{ cle: 'e', nom: 'E', genre: 'effort', max: 2, depart: 3 }] }, 'ressources.0.depart'],
    [{ sans: ['a'] }, 'sans'],
  ];
  for (const [plus, champ] of cas) {
    const p = schemaProfil.parse({ ...nu, ...plus });
    assert.equal(verifierProfil('x', p, lecture())?.champ, champ, JSON.stringify(plus));
  }
  assert.equal(verifierProfil('x', { ...RAMPANTS, sans: ['griffe'] }, lecture())?.champ, 'sans');
});

test('une ressource retirée de l\'hérité laisse sans rien l\'action héritée qui la dépense : refusé, sous la clé de l\'action', () => {
  const p: Profil = { v: 1, espece: 'humain', base: 'soeur-halvene', sans: ['effort'] };
  assert.deepEqual(verifierProfil('x', p, lecture()), { champ: 'actions.onde-muette.couts.0.ressource', raison: 'ressource inconnue : effort' });
});

test('résolu : les défauts sont écrits, l\'arme porte ses dés, ce qui manque est nommé sans rien casser', () => {
  const r = resolu('soeur-halvene', HALVENE);
  assert.deepEqual(r.actions.stylet, { nom: 'Stylet', t: 'arme', arme: 'stylet-d-essai', degats: '1d4', moment: 'action', actif: true, avec_bonus: true, fois: 1, par: 'membre', ordre: 0 });
  assert.equal(r.actions['appel-des-rampants']!.actif, false);
  assert.equal((r.actions['onde-muette'] as { avec_bonus?: boolean }).avec_bonus, false);
  assert.deepEqual([r.ressources.effort!.depart, r.ressources.effort!.absorbe, r.ressources.voile!.depart, r.ressources.voile!.absorbe], [4, false, 4, true]);
  assert.deepEqual(r.sauvegardes, { physique: 12, evasion: 12, mentale: 9 });
  assert.equal(pvDeProfil(r), 30);
  assert.deepEqual(r.manques, []);
  const seul = resolu('soeur-halvene', HALVENE, { profil: () => null, arme: () => undefined });
  assert.deepEqual(seul.manques, ['equipement:stylet-d-essai', 'profil:rampants-de-cuve']);
  assert.equal((seul.actions.stylet as { degats: string | null }).degats, null);
  assert.deepEqual(schemaProfilResolu.parse(seul), seul);
});

test('les ajustements d\'une rencontre gagnent sur le profil ; un DV de plus déplace des PV fixes comme les autres', () => {
  assert.equal(pvDeProfil(resolu('x', RAMPANTS, lecture(), { dv: 2 })), 9);
  assert.equal(pvDeProfil(resolu('x', HALVENE, lecture(), { dv: 7 })), 35);
  assert.equal(pvDeProfil(resolu('x', HALVENE, lecture(), { dv: 7, pv_fixe: 12 })), 12);
  const r = resolu('x', HALVENE, lecture(), { ca: 16, moral: null, tactique: 'Attend.' });
  assert.deepEqual([r.ca, r.moral, r.tactique], [16, null, 'Attend.']);
});

test('le profil refait depuis un résolu se résout au même', () => {
  for (const [cle, p] of Object.entries(PROFILS)) {
    const r = resolu(cle, p);
    const refait = profilDeResolu(r);
    assert.equal(verifierProfil(cle, refait, lecture()), null);
    assert.deepEqual(resolu(cle, refait), r);
  }
});

test('l\'arme du catalogue : premier mode, dés écrits comme un profil les écrit, sinon rien', () => {
  assert.deepEqual(armeDuCatalogue('Lame', { degats: '1d8+1', portee: '10/20' }), { nom: 'Lame', degats: '1d8+1', portee: '10/20' });
  assert.equal(armeDuCatalogue('Lame', { degats: '1d8', modes: [{ nom: 'Décharge', degats: 'd10' }] }).degats, '1d10');
  assert.equal(armeDuCatalogue('Filet', { degats: 'spécial' }).degats, null);
  assert.deepEqual(equipementCite({ ...HALVENE, butin: [{ nom: 'Stylet', objet: 'stylet-d-essai' }] }), [{ champ: 'actions.0.arme', cle: 'stylet-d-essai' }, { champ: 'butin.0.objet', cle: 'stylet-d-essai' }]);
});
