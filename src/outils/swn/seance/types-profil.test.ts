// The combat profile of an NPC (session model § 6.2, § 6.4, § 6.5): the strict zod and the published schema.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

import {
  DEFAUTS_ACTION, ID_SCHEMA_PROFIL, MOTIF_DES_PROFIL, REQUIS_SANS_BASE, schemaActionProfil, schemaAjustementsProfil,
  schemaEffetProfil, schemaJsonProfil, schemaProfil,
} from './types-profil.js';

/** A squad of guards: an invented profile, complete without a base. */
const vigiles = (plus: object = {}) => ({
  v: 1, espece: 'humain', dv: 1, ca: 13, attaque: 1, bonus_degats: 0, deplacement_m: 10, moral: 8, competence: 1, sauvegarde: 15,
  fiche: 'les-vigiles-du-port', appartient: ['capitainerie'], portrait: 'vigile',
  escouade: { defaut: 3, max: 5 },
  actions: [
    { cle: 'matraque', nom: 'Matraque', t: 'arme', arme: 'matraque-de-quai', par: 'membre' },
    { cle: 'filet', nom: 'Filet lesté', t: 'zone', zone: { forme: 'cone', taille_m: 4 },
      effets: [{ t: 'etat', cle: 'empetre', nom: 'Empêtré', duree: { rounds: 2 }, modificateurs: [{ sur: 'deplacement', valeur: -5 }] }],
      sauvegarde: { type: 'evasion', reussie: 'rien' }, limite: { usages: 1, par: 'combat' } },
  ],
  declencheurs: [{ cle: 'renfort', nom: 'Sifflet', quand: { t: 'effectif_sous', fraction: 0.5 },
    tactique: 'Le dernier debout siffle et recule vers la capitainerie.' }],
  traits: [{ cle: 'chez-eux', nom: 'Chez eux', texte: 'Ils connaissent chaque ruelle du port.' }],
  butin: [{ nom: 'Sifflet de quart' }, { nom: 'Solde', credits: 20 }],
  tactique: 'Encerclent, puis arrêtent plutôt que de tuer.',
  ...plus,
});

/** A lone machine built on a base: only what differs from the base is written. */
const sentinelle = (plus: object = {}) => ({
  v: 1, espece: 'robot', base: 'automate-de-garde', sans: ['matraque'], pv_fixe: 40, moral: null,
  sauvegardes: { mentale: 9 },
  ressources: [{ cle: 'charge', nom: 'Charge', genre: 'reserve', max: 3, recharge: 'combat' }],
  actions: [
    { cle: 'pince', nom: 'Pince', t: 'naturelle', degats: '1d8+2', fois: 2 },
    { cle: 'arc', nom: 'Arc électrique', t: 'pouvoir', cible: 'plusieurs', portee_m: 10,
      effets: [{ t: 'degats', formule: { des: '1d6', par: 'point_depense' } }],
      couts: [{ ressource: 'charge', montant: 1 }], recharge: { faces: 6, seuil: 5 } },
    { cle: 'assaut', nom: 'Assaut', t: 'serie', serie: ['pince', 'arc'] },
  ],
  declencheurs: [{ cle: 'surchauffe', nom: 'Surchauffe', quand: { t: 'pv_sous', fraction: 0.25 }, une_fois: true,
    active: ['arc'], change: { ca: 11 }, effets: [{ t: 'texte', dit: 'De la fumée sort des jointures.' }] },
    { cle: 'veille', nom: 'Réveil', quand: { t: 'round', n: 2 }, effets: [{ t: 'ressource', ressource: 'charge', delta: 1 }] }],
  ...plus,
});

test('deux profils inventés, l\'un complet, l\'autre bâti sur une base, passent le zod', () => {
  assert.deepEqual(schemaProfil.parse(vigiles()), vigiles());
  assert.deepEqual(schemaProfil.parse(sentinelle()), sentinelle());
  assert.equal(schemaProfil.safeParse({ v: 1, espece: 'creature' }).success, true, 'ce qui manque sans base est l\'affaire de la vérification');
  assert.deepEqual([...REQUIS_SANS_BASE], ['dv', 'ca', 'attaque', 'sauvegarde']);
});

test('un profil ne porte ni sa clé, ni un champ inconnu ; fiche et appartenances sont des clés, sans doublon', () => {
  assert.equal(schemaProfil.safeParse(vigiles({ cle: 'vigiles' })).success, false, 'la clé est celle de l\'élément du catalogue');
  assert.equal(schemaProfil.safeParse(vigiles({ pv: 4 })).success, false);
  assert.equal(schemaProfil.safeParse(vigiles({ v: 2 })).success, false);
  assert.equal(schemaProfil.safeParse(vigiles({ espece: 'dragon' })).success, false);
  assert.equal(schemaProfil.safeParse(vigiles({ appartient: ['capitainerie', 'guilde-des-quais'] })).success, true);
  assert.equal(schemaProfil.safeParse(vigiles({ appartient: ['capitainerie', 'capitainerie'] })).success, false);
  assert.equal(schemaProfil.safeParse(vigiles({ appartient: 'capitainerie' })).success, false);
  assert.equal(schemaProfil.safeParse(vigiles({ fiche: 12 })).success, false);
  assert.equal(schemaProfil.safeParse(vigiles({ moral: 13 })).success, false);
  assert.equal(schemaProfil.safeParse(vigiles({ escouade: { defaut: 0 } })).success, false);
});

test('un effet de dégâts ou de soin sans formule est refusé', () => {
  assert.equal(schemaEffetProfil.safeParse({ t: 'degats' }).success, false);
  assert.equal(schemaEffetProfil.safeParse({ t: 'soin', qui: 'soi' }).success, false);
  assert.equal(schemaEffetProfil.safeParse({ t: 'degats', formule: '2d6' }).success, true);
  assert.equal(schemaEffetProfil.safeParse({ t: 'degats', formule: { des: '1d4', par: 'membre_debout' } }).success, true);
  assert.equal(schemaEffetProfil.safeParse({ t: 'degats', formule: 'beaucoup' }).success, false);
  assert.equal(schemaEffetProfil.safeParse({ t: 'degats', formule: { des: '1d4', par: 'tour' } }).success, false);
  assert.equal(schemaProfil.safeParse(sentinelle({ actions: [{ cle: 'arc', nom: 'Arc', t: 'pouvoir', cible: 'une', effets: [{ t: 'degats' }] }] })).success, false);
  for (const f of ['1d6', '2d8+2', '10d10-1', '1d20']) assert.equal(MOTIF_DES_PROFIL.test(f), true, f);
  for (const f of ['d6', '1d7', '1d100', '1d6+100', '0d6']) assert.equal(MOTIF_DES_PROFIL.test(f), false, f);
});

test('les six effets : état, invocation, ressource et texte ont leur forme', () => {
  const bons = [
    { t: 'etat', cle: 'sonne', nom: 'Sonné', dit: 'Il titube.', duree: { fin: 'fin_tour_cible' } },
    { t: 'invocation', profil: 'vigiles', nombre: 2 }, { t: 'invocation', profil: 'vigiles', nombre: '1d4' },
    { t: 'ressource', ressource: 'charge', delta: -1 }, { t: 'texte', dit: 'La lumière baisse.' },
  ];
  for (const e of bons) assert.equal(schemaEffetProfil.safeParse(e).success, true, JSON.stringify(e));
  const mauvais = [
    { t: 'etat', cle: 'sonne' }, { t: 'etat', cle: 'sonne', nom: 'Sonné', modificateurs: [{ sur: 'chance', valeur: 1 }] },
    { t: 'invocation', profil: 'vigiles', nombre: 0 }, { t: 'ressource', ressource: 'charge' }, { t: 'texte' }, { t: 'fuite' },
  ];
  for (const e of mauvais) assert.equal(schemaEffetProfil.safeParse(e).success, false, JSON.stringify(e));
});

test('chaque genre d\'action a ses champs propres, et refuse ceux d\'un autre', () => {
  const c = { cle: 'a', nom: 'A' };
  const bons = [
    { ...c, t: 'arme', arme: 'matraque-de-quai', toucher: 2, moment: 'reaction' },
    { ...c, t: 'naturelle', degats: '1d6' },
    { ...c, t: 'zone', zone: { forme: 'rayon', taille_m: 3 }, degats: '2d6' },
    { ...c, t: 'serie', serie: ['a', 'b'] },
    { ...c, t: 'pouvoir', cible: 'soi', effets: [{ t: 'soin', formule: '1d6' }] },
  ];
  for (const a of bons) assert.equal(schemaActionProfil.safeParse(a).success, true, JSON.stringify(a));
  const mauvais = [
    { ...c, t: 'arme' }, { ...c, t: 'arme', arme: 'matraque-de-quai', degats: '1d6' },
    { ...c, t: 'naturelle' }, { ...c, t: 'naturelle', degats: '1d6', arme: 'x' },
    { ...c, t: 'zone', zone: { forme: 'rayon', taille_m: 3 } }, { ...c, t: 'zone', degats: '2d6' },
    { ...c, t: 'serie', serie: ['a'] }, { ...c, t: 'serie', serie: ['a', 'b'], toucher: 1 },
    { ...c, t: 'pouvoir', effets: [] }, { ...c, t: 'pouvoir', cible: 'soi' },
    { ...c, t: 'arme', arme: 'x', recharge: { faces: 7, seuil: 5 } }, { ...c, t: 'danse' },
  ];
  for (const a of mauvais) assert.equal(schemaActionProfil.safeParse(a).success, false, JSON.stringify(a));
  assert.deepEqual(DEFAUTS_ACTION, { moment: 'action', actif: true, avec_bonus: true, fois: 1, par: 'membre' });
  assert.equal('moment' in schemaActionProfil.parse(bons[1]), false, 'un défaut du modèle n\'est pas écrit par le zod');
});

test('le schéma publié kanevas:swn/seance/profil/1 est celui du zod', () => {
  assert.equal(schemaJsonProfil.$id, ID_SCHEMA_PROFIL);
  assert.equal(ID_SCHEMA_PROFIL, 'kanevas:swn/seance/profil/1');
  const { $id: _id, ...corps } = schemaJsonProfil;
  assert.deepEqual(corps, z.toJSONSchema(schemaProfil));
  const s = corps as { additionalProperties: boolean; required: string[]; properties: Record<string, unknown> };
  assert.equal(s.additionalProperties, false);
  assert.deepEqual([...s.required].sort(), ['espece', 'v']);
  for (const champ of ['fiche', 'appartient', 'base', 'sans', 'escouade', 'ressources', 'actions', 'declencheurs', 'butin']) {
    assert.ok(champ in s.properties, champ);
  }
  assert.equal('cle' in s.properties, false);
});

test('les ajustements d\'un PNJ dans une rencontre sont une liste fermée de champs du profil', () => {
  assert.equal(schemaAjustementsProfil.safeParse({ pv_fixe: 12, ca: 14, moral: null, tactique: 'Tient la porte.' }).success, true);
  assert.equal(schemaAjustementsProfil.safeParse({}).success, true);
  assert.equal(schemaAjustementsProfil.safeParse({ actions: [] }).success, false);
  assert.equal(schemaAjustementsProfil.safeParse({ espece: 'robot' }).success, false);
  assert.equal(schemaAjustementsProfil.safeParse({ ca: 99 }).success, false);
});

test('le schéma publié du profil porte uniqueItems, les défauts et les descriptions, sans que le zod applique un défaut', () => {
  const texte = JSON.stringify(schemaJsonProfil);
  const s = schemaJsonProfil as { properties: Record<string, any> };
  assert.equal(s.properties.appartient.uniqueItems, true);
  assert.equal(schemaProfil.safeParse({ v: 1, espece: 'humain', appartient: ['a', 'a'] }).success, false, 'le zod le tient par un raffinement');
  for (const champ of ['base', 'sans', 'fiche', 'appartient', 'portrait', 'pv_fixe', 'attaque', 'bonus_degats', 'moral']) {
    assert.equal(typeof s.properties[champ].description, 'string', champ);
  }
  for (const defaut of ['"default":false', '"default":true', '"default":"action"', '"default":1', '"default":"membre"']) {
    assert.ok(texte.includes(defaut), defaut);
  }
  const trouve = (noeud: unknown, cle: string, out: any[] = []): any[] => {
    if (noeud && typeof noeud === 'object') {
      for (const [k, v] of Object.entries(noeud)) { if (k === cle) out.push(v); trouve(v, cle, out); }
    }
    return out;
  };
  const defauts = (champ: string) => [...new Set(trouve(schemaJsonProfil, champ).filter((v) => v && typeof v === 'object' && 'default' in v).map((v) => v.default))];
  assert.deepEqual(defauts('absorbe'), [false]);
  assert.deepEqual(defauts('moment'), ['action']);
  assert.deepEqual(defauts('actif'), [true]);
  assert.deepEqual(defauts('avec_bonus'), [true]);
  assert.deepEqual(defauts('fois'), [1]);
  assert.deepEqual(defauts('par'), ['membre']);
  assert.deepEqual(defauts('une_fois'), [true]);
  const profil = schemaProfil.parse({ v: 1, espece: 'creature', dv: 1, ca: 12, attaque: 1, sauvegarde: 15,
    ressources: [{ cle: 'carapace', nom: 'Carapace', genre: 'reserve', max: 4 }],
    actions: [{ cle: 'morsure', nom: 'Morsure', t: 'naturelle', degats: '1d4' }],
    declencheurs: [{ cle: 'fuite', nom: 'Fuite', quand: { t: 'premiere_perte' } }] });
  assert.equal('absorbe' in profil.ressources![0]!, false);
  assert.deepEqual(Object.keys(profil.actions![0]!).sort(), ['cle', 'degats', 'nom', 't']);
  assert.equal('une_fois' in profil.declencheurs![0]!, false);
});
