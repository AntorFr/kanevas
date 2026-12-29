// The elements of preparation the core owns (session model § 7.3) and the effects of an action (§ 7.4).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

import {
  EFFETS_SOCLE, GENRES_SOCLE, genresElementSocle, schemaAction, schemaActionAvec, schemaApproche, schemaEffet, schemaObstacle,
  schemasEffetsSocle, type GenreSocle,
} from './elements.js';

const approche = { cle: 'forcer', libelle: 'Forcer la grille', jet: { cle: 'forcer-une-porte', seuil: 9 } };

/** For each genre of the core: one example accepted, and the same with one fault. */
const EXEMPLES: Record<GenreSocle, { bon: object; mauvais: object }> = {
  moment: {
    bon: { titre: 'Arrivée au port', presentation: 'texte', lire: 'Le quai sent la saumure.', image: 'vue-du-port', sons: ['port-de-nuit'] },
    mauvais: { titre: 'Arrivée au port', presentation: 'tableau' },
  },
  hote: {
    bon: { fiche: 'la-capitaine-du-port', fonction: 'Capitaine du port', approches: [approche],
      savoir: [{ titre: 'Les horaires', texte: 'La marée ferme le chenal à minuit.' }],
      revele: [{ quoi: 'Le nom du navire', comment: 'Si on lui parle de sa fille', jet: { cle: 'convaincre', seuil: 8 } }],
      interpreter: { voix: 'grave', phrases: ['Pas avant la marée.'] }, suspect: { sur: 'mefiance', delta: 1 } },
    mauvais: { fonction: 'Capitaine du port' },
  },
  obstacle: {
    bon: { titre: 'La grille du chenal', approches: [approche, { cle: 'ruser', libelle: 'Passer par la vase', ouverte_par: ['plan-des-egouts'],
      reussi: { lire: 'La grille cède.', trouvaille: 'cle-rouillee' }, rate: { effets: [{ sur: 'mefiance', delta: 2 }], alerte: true } }],
    remplir: { sur: 'eau', max: 6 } },
    mauvais: { titre: 'La grille du chenal' },
  },
  suivi: { bon: { titre: 'La traversée', jauge: 'eau', scenes: ['chenal'] }, mauvais: { titre: '' } },
  jalon: {
    bon: { suivi: 'traversee', nom: 'Mi-chemin', lire: 'La lanterne faiblit.', par_participant: { sur: 'fatigue', delta: 1 } },
    mauvais: { nom: 'Mi-chemin' },
  },
  trouvaille: { bon: { nom: 'Clé rouillée', nom_cache: 'Un objet de métal', sert: 'Ouvre la grille du chenal.' }, mauvais: { nom: 'Clé rouillée' } },
  compteur: {
    bon: { nom: 'Méfiance', presentation: 'jauge', max: 6, etendue: 'scene', pour: 'tous', aux_joueurs: false,
      seuils: [{ a: 4, texte: 'Les gardes ferment les portes.' }], jet: { faces: 6, dit: 'Un garde se retourne.' } },
    mauvais: { nom: 'Méfiance', presentation: 'jauge', etendue: 'semaine', pour: 'tous', aux_joueurs: false },
  },
  issue: { bon: { titre: 'Par la mer', texte: 'Ils embarquent avant la marée.', vers_scene: 'large' }, mauvais: { titre: 'Par la mer', texte: 'x' } },
  image: { bon: { fichier: 'vue-du-port', titre: 'Le port de nuit', surprise: false }, mauvais: { fichier: 'vue-du-port', titre: 'Le port de nuit' } },
  son: { bon: { son: 'port-de-nuit', favori: true }, mauvais: { son: 'port-de-nuit', favori: 'oui' } },
  rappel: { bon: { participant: 'j.antor', titre: 'Sa dette', texte: 'Il doit dix pièces à la capitaine.' }, mauvais: { titre: 'Sa dette', texte: 'x' } },
  action: {
    bon: { libelle: 'Alerte', effets: [{ effet: 'son', lecture: 'bruitage', son: 'sirene' }] },
    mauvais: { libelle: 'Alerte', effets: [] },
  },
};

test('chaque genre du socle a un schéma strict, une forme 1 et une migration identité', () => {
  assert.deepEqual(genresElementSocle.map((g) => g.genre), [...GENRES_SOCLE]);
  assert.equal(GENRES_SOCLE.length, 12);
  for (const g of genresElementSocle) {
    assert.equal(g.forme, 1, g.genre);
    assert.ok(g.schema instanceof z.ZodObject && g.schema._zod.def.catchall instanceof z.ZodNever, `${g.genre} : schéma strict`);
    assert.ok(g.libelle.length > 0, g.genre);
    const donnees = { a: 1 };
    assert.equal(g.migrer(donnees, 1), donnees, g.genre);
  }
});

for (const g of genresElementSocle) {
  test(`genre « ${g.genre} » : un exemple accepté, un refusé, un champ inconnu refusé`, () => {
    const { bon, mauvais } = EXEMPLES[g.genre];
    const lu = g.schema.safeParse(bon);
    assert.equal(lu.success, true, lu.success ? '' : JSON.stringify(lu.error.issues));
    assert.equal(g.schema.safeParse(mauvais).success, false);
    assert.equal(g.schema.safeParse({ ...bon, invente: 1 }).success, false);
  });
}

test('une approche : jet, variantes, ce qui l\'ouvre, réussite et échec', () => {
  const pleine = { ...approche, precision: 'À deux, c\'est plus facile.',
    jet: { cle: 'forcer-une-porte', seuil: 9, libelle: 'Forcer', sys: { aide: true },
      variantes: [{ si: { trouvailles: 1, parmi: ['levier'] }, seuil: 7 }] },
    a_jalon: ['mi-chemin'], reussi: { lire: 'La grille cède.' }, rate: { note: 'Le bruit porte loin.' } };
  assert.equal(schemaApproche.safeParse(pleine).success, true);
  assert.equal(schemaApproche.safeParse({ cle: 'parler', libelle: 'Parler' }).success, true, 'une approche sans jet');
  assert.equal(schemaApproche.safeParse({ ...approche, jet: { cle: 'forcer-une-porte' } }).success, false, 'un jet sans seuil');
  assert.equal(schemaApproche.safeParse({ ...approche, jet: { cle: 'x', seuil: 9, variantes: [{ si: { trouvailles: 0, parmi: ['levier'] }, seuil: 7 }] } }).success, false);
  assert.equal(schemaApproche.safeParse({ ...approche, rate: { effets: [{ sur: 'mefiance' }] } }).success, false);
});

test('les sept effets du socle : un exemple accepté chacun, un effet inconnu refusé', () => {
  const bons: object[] = [
    { effet: 'montrer', vue: { genre: 'image', image: 'vue-du-port' } },
    { effet: 'montrer', vue: { genre: 'rien' } },
    { effet: 'calque', calque: 'alerte', pose: { genre: 'alerte', teinte: 'rouge', clignote: true } },
    { effet: 'calque', calque: 'alerte', pose: null },
    { effet: 'son', lecture: 'musique', son: 'port-de-nuit', gain_db: -6 },
    { effet: 'son', lecture: 'fond', son: 'foule-des-quais', actif: false },
    { effet: 'sons_couper' },
    { effet: 'sons_couper', lectures: ['fond'] },
    { effet: 'compteur', sur: 'mefiance', delta: 1 },
    { effet: 'compteur', sur: 'fatigue', valeur: 0, participant: 'j.antor' },
    { effet: 'jalon', suivi: 'traversee', jalon: 'mi-chemin' },
  ];
  for (const e of bons) assert.equal(schemaEffet.safeParse(e).success, true, JSON.stringify(e));
  const mauvais: object[] = [
    { effet: 'lumiere', teinte: 'rouge' },
    { effet: 'montrer' },
    { effet: 'montrer', vue: { genre: 'outil', module: 'essai/plan', reglages: {} } },
    { effet: 'son', lecture: 'radio', son: 'sirene' },
    { effet: 'son', lecture: 'musique', son: 'port-de-nuit', gain_db: 40 },
    { effet: 'sons_couper', lectures: ['bruitage'] },
    { effet: 'compteur', sur: 'mefiance' },
    { effet: 'compteur', sur: 'mefiance', delta: 1, valeur: 2 },
    { effet: 'jalon', suivi: 'traversee' },
    { effet: 'jalon', suivi: 'traversee', jalon: 'mi-chemin', force: true },
  ];
  for (const e of mauvais) assert.equal(schemaEffet.safeParse(e).success, false, JSON.stringify(e));
  assert.deepEqual(schemasEffetsSocle.map((s) => [...s.shape.effet.values][0]), [...EFFETS_SOCLE]);
});

test('l\'effet artefact porte un état partiel et des branches, qu\'on pose ou qu\'on ôte', () => {
  const effet = { effet: 'artefact', artefact: 'tableau-des-scores',
    etat: { manche: 2, titre: 'Demi-finale' },
    branches: { classement: { episode: 'regate', donnee: 'classement' }, chrono: { compteur: 'temps' }, bandeau: null } };
  assert.equal(schemaEffet.safeParse(effet).success, true);
  assert.equal(schemaEffet.safeParse({ effet: 'artefact', artefact: 'tableau-des-scores' }).success, true);
  assert.equal(schemaEffet.safeParse({ ...effet, branches: { classement: { episode: 'regate' } } }).success, false);
  assert.equal(schemaEffet.safeParse({ ...effet, branches: { classement: { chemin: '/etat/rang' } } }).success, false, 'jamais un chemin d\'état');
  assert.equal(schemaEffet.safeParse({ ...effet, reglages: {} }).success, false);
});

test('une action : ses effets dans l\'ordre, et la mise en place d\'une scène', () => {
  const arrivee = { libelle: 'Arrivée au port', mise_en_place: true, effets: [
    { effet: 'montrer', vue: { genre: 'image', image: 'vue-du-port' } },
    { effet: 'son', lecture: 'musique', son: 'port-de-nuit', gain_db: -6 },
    { effet: 'son', lecture: 'fond', son: 'foule-des-quais', gain_db: -12 },
  ] };
  assert.deepEqual(schemaAction.parse(arrivee), arrivee);
  assert.equal(schemaAction.safeParse({ ...arrivee, mise_en_place: 'tout' }).success, false);
  assert.equal(schemaAction.safeParse({ ...arrivee, scene: 'port' }).success, false);
});

test('schemaActionAvec ajoute les effets apportés par un outil, sans ouvrir le reste', () => {
  const lumiere = z.strictObject({ effet: z.literal('essai/lumiere'), teinte: z.enum(['ambre', 'bleu']) });
  const avec = schemaActionAvec([lumiere]);
  const action = { libelle: 'Nuit', effets: [{ effet: 'essai/lumiere', teinte: 'bleu' }, { effet: 'sons_couper' }] };
  assert.equal(avec.safeParse(action).success, true);
  assert.equal(schemaAction.safeParse(action).success, false, 'sans l\'outil, l\'effet est inconnu');
  assert.equal(avec.safeParse({ libelle: 'Nuit', effets: [{ effet: 'essai/lumiere', teinte: 'vert' }] }).success, false);
  assert.equal(avec.safeParse({ libelle: 'Nuit', effets: [{ effet: 'essai/brume' }] }).success, false);
  assert.equal(schemaActionAvec([]), schemaAction);
});

test('un obstacle peut n\'avoir aucune approche : seulement un compteur à remplir', () => {
  assert.equal(schemaObstacle.safeParse({ titre: 'La cale qui prend l\'eau', approches: [], remplir: { sur: 'eau', max: 6 } }).success, true);
  assert.equal(schemaObstacle.safeParse({ titre: 'La cale qui prend l\'eau', remplir: { sur: 'eau', max: 6 } }).success, false, 'le champ reste requis');
});
