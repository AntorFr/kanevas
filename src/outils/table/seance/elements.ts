import { z } from 'zod';

import { schemaCleParticipant } from './entree.js';
import { LECTURES_SON, PRESENTATIONS_COMPTEUR, schemaBranche, schemaCalque, schemaGainDb, schemaJetDemande, schemaVuePreparee } from './types-fil.js';

/**
 * The elements of preparation of the core and the effects of an action (session model § 7.3, § 7.4).
 *
 * An element is JSON checked by a strict zod, one schema per `genre`; an unknown field is refused with its path. The
 * shape version of an element is in the column `forme`, never inside `donnees`. Everything is named by key, never by
 * rank. Consequences are SHOWN, never applied: a failed roll does not add the point, the GM does.
 */

export { schemaJetDemande, type JetDemande } from './types-fil.js';

/** A key of the preparation (element, counter, sound, file, scene…). */
const cle = z.string().min(1).max(200);
/** A short label: a title, a name, a button. */
const titre = z.string().min(1).max(200);
/** A text the GM reads or follows. */
const texte = z.string().min(1).max(8000);
/** The key of a participant of the session (§ 2.3, § 4.1). */
const participant = schemaCleParticipant;

/**
 * One way through an obstacle, or of dealing with a host (§ 7.3 `Approche`).
 *
 * - `jet`: the roll asked; `variantes` change its threshold when enough finds among `parmi` are held.
 * - `ouverte_par`: with every one of these finds, no roll is needed.
 * - `a_jalon`: valid at these stages only, by key.
 * - `reussi`, `rate`: what the GM reads and sees; `rate.effets` are shown on counters, never applied alone.
 */
export const schemaApproche = z.strictObject({
  cle,
  libelle: titre,
  precision: texte.optional(),
  jet: schemaJetDemande.extend({
    variantes: z.array(z.strictObject({
      si: z.strictObject({ trouvailles: z.int().min(1), parmi: z.array(cle).min(1).max(32) }),
      seuil: z.int(),
    })).max(8).optional(),
  }).optional(),
  ouverte_par: z.array(cle).min(1).max(16).optional(),
  a_jalon: z.array(cle).min(1).max(32).optional(),
  reussi: z.strictObject({ lire: texte.optional(), trouvaille: cle.optional() }).optional(),
  rate: z.strictObject({
    lire: texte.optional(),
    effets: z.array(z.strictObject({ sur: cle, delta: z.int() })).max(8).optional(),
    note: texte.optional(),
    alerte: z.boolean().optional(),
  }).optional(),
});
/** One way through (§ 7.3). */
export type Approche = z.infer<typeof schemaApproche>;

const savoir = z.array(z.strictObject({ titre, texte })).max(32);
const sons = z.array(cle).max(32);

/** `moment`: cuts a scene into places or times (§ 7.3). */
export const schemaMoment = z.strictObject({
  titre,
  presentation: z.enum(['texte', 'obstacles', 'hotes', 'issues']),
  lire: texte.optional(),
  image: cle.optional(),
  sons: sons.optional(),
  affichages: z.array(cle).max(32).optional(),
});

/**
 * `hote`: someone the players meet (§ 7.3). `fiche` is the key of the lore sheet; `fonction` the part played here;
 * `suspect` moves a counter (`sur`) when the host grows wary.
 */
export const schemaHote = z.strictObject({
  fiche: cle,
  moment: cle.optional(),
  fonction: titre.optional(),
  approches: z.array(schemaApproche).max(32).optional(),
  savoir: savoir.optional(),
  revele: z.array(z.strictObject({ quoi: texte, comment: texte, jet: schemaJetDemande.optional() })).max(32).optional(),
  jouer: z.array(texte).max(32).optional(),
  mene: z.array(z.strictObject({ quoi: texte, vers: cle })).max(16).optional(),
  interpreter: z.strictObject({
    voix: texte.optional(),
    maniere: texte.optional(),
    phrases: z.array(texte).max(32).optional(),
    pousse: texte.optional(),
    tait: texte.optional(),
  }).optional(),
  demandes: z.array(z.strictObject({ question: texte, reponse: texte })).max(32).optional(),
  suspect: z.strictObject({ sur: cle, delta: z.int() }).optional(),
});

/**
 * `obstacle`: a passage to get through, with its ways (§ 7.3). `remplir` fills a counter, roll after roll. `approches` is
 * required and has NO minimum: an obstacle that is only a counter to fill has none.
 */
export const schemaObstacle = z.strictObject({
  titre,
  moment: cle.optional(),
  lire: texte.optional(),
  image: cle.optional(),
  sons: sons.optional(),
  approches: z.array(schemaApproche).max(32),
  ensuite: z.array(schemaApproche).max(32).optional(),
  savoir: savoir.optional(),
  remplir: z.strictObject({ sur: cle, max: z.int().min(1), jet: schemaJetDemande.optional() }).optional(),
});

/** `suivi`: the generic tracker (a menu, a watch, a tide); `scenes` says where it serves when it serves in several (§ 7.3). */
export const schemaSuivi = z.strictObject({
  titre,
  jauge: cle.optional(),
  alerte: titre.optional(),
  scenes: z.array(z.string().min(1).max(64)).min(1).max(64).optional(),
});

/** `jalon`: one stage of a tracker (§ 7.3). `par_participant` moves a counter kept per participant. */
export const schemaJalon = z.strictObject({
  suivi: cle,
  nom: titre,
  image: cle.optional(),
  titre: titre.optional(),
  faire: texte.optional(),
  lire: texte.optional(),
  sons: sons.optional(),
  par_participant: z.strictObject({ sur: cle, delta: z.int() }).optional(),
});

/** `trouvaille`: a find; `nom_cache` is its name before the players know what it is (§ 7.3). */
export const schemaTrouvaille = z.strictObject({ nom: titre, nom_cache: titre.optional(), sert: texte });

/**
 * `compteur`: a counter (§ 7.3). The core knows its presentation, its extent and the thresholds it shows, not what it
 * measures. `pour: 'participant'` keeps one value per participant; `sauf` replaces the value by a word for some.
 */
export const schemaCompteur = z.strictObject({
  nom: titre,
  presentation: z.enum(PRESENTATIONS_COMPTEUR),
  max: z.int().min(1).optional(),
  etendue: z.enum(['seance', 'scene', 'jalon', 'jour']),
  pour: z.enum(['tous', 'participant']),
  aux_joueurs: z.boolean(),
  seuils: z.array(z.strictObject({ a: z.int(), texte })).max(16).optional(),
  jet: z.strictObject({ faces: z.int().min(2).max(100), dit: texte }).optional(),
  sauf: z.array(z.strictObject({ participant, mot: titre })).max(32).optional(),
});

/** `issue`: a way out of the scene; what follows is not always the next scene (§ 7.3). */
export const schemaIssue = z.strictObject({ titre, texte, vers_scene: z.string().min(1).max(64) });

/**
 * `image`: a file of the scene; `surprise` is a mark of the image IN THIS SCENE (§ 7.3). `attente`: the picture of the waiting screen
 * of the whole session, whatever the scene; the first one marked is taken, never a surprise.
 */
export const schemaImage = z.strictObject({ fichier: cle, titre, surprise: z.boolean(), attente: z.boolean().optional() });

/** `son`: what stays at hand during the scene (§ 7.3). */
export const schemaSon = z.strictObject({ son: cle, favori: z.boolean() });

/** `rappel`: something of a participant that is useful here (§ 7.3). */
export const schemaRappel = z.strictObject({ participant, titre, texte, moment: cle.optional() });

/** The effects of the core, one strict object each, told apart by `effet` (§ 7.4). */
export const schemasEffetsSocle = [
  z.strictObject({ effet: z.literal('montrer'), vue: schemaVuePreparee }),
  z.strictObject({ effet: z.literal('calque'), calque: cle, pose: schemaCalque.nullable() }),
  z.strictObject({
    effet: z.literal('son'), lecture: z.enum(LECTURES_SON), son: cle,
    actif: z.boolean().optional(), gain_db: schemaGainDb.optional(),
  }),
  z.strictObject({ effet: z.literal('sons_couper'), lectures: z.array(z.enum(['musique', 'fond'])).min(1).optional() }),
  z.strictObject({
    effet: z.literal('artefact'), artefact: z.string().min(1).max(64),
    etat: z.record(z.string(), z.unknown()).optional(),
    branches: z.record(z.string(), schemaBranche.nullable()).optional(),
  }),
  z.strictObject({
    effet: z.literal('compteur'), sur: cle,
    delta: z.int().optional(), valeur: z.int().optional(), participant: participant.optional(),
  }).refine((e) => (e.delta === undefined) !== (e.valeur === undefined), { message: 'exactly one of delta, valeur' }),
  z.strictObject({ effet: z.literal('jalon'), suivi: cle, jalon: cle }),
] as const;

/**
 * One typed effect of an action (§ 7.4 `Effet`). An effect WRITES STATE (the screen, the sound asked, a counter): that is
 * what makes it undoable and found again on another device. A one-shot sound leaves no state: it goes to `ordres`.
 *
 * - `montrer`: what the players' screen shows.
 * - `calque`: lays or removes (`null`) a layer.
 * - `son`: music, background, or one-shot; `actif: false` stops it.
 * - `sons_couper`: stops the music, the backgrounds, or both.
 * - `artefact`: a partial change of a display's state (`etat`), and its plugs (`branches`, `null` unplugs).
 * - `compteur`: adds or sets, exactly one of the two.
 * - `jalon`: moves a tracker to a stage.
 */
export const schemaEffet = z.discriminatedUnion('effet', schemasEffetsSocle);
/** One effect of the core (§ 7.4). A tool brings others through its contribution (`genresEffet`). */
export type Effet = z.infer<typeof schemaEffet>;

/** The names of the effects of the core (§ 7.4): a tool may not bring an effect under one of these. */
export const EFFETS_SOCLE = ['montrer', 'calque', 'son', 'sons_couper', 'artefact', 'compteur', 'jalon'] as const;

/**
 * `action` (§ 7.3, § 7.4): a list of effects the GM triggers with one gesture. `mise_en_place: true`, in the section of a
 * scene, makes it the starting setting of that scene (one at most per scene, guarded by the service); otherwise it is a
 * button. This schema takes the effects of the core alone.
 */
export const schemaAction = z.strictObject({
  libelle: titre,
  effets: z.array(schemaEffet).min(1).max(64),
  mise_en_place: z.boolean().optional(),
});

/**
 * The schema of an `action` element once the active tools have brought their effects (§ 7.4, § 9.2 `genresEffet`): the same
 * object, its union of effects widened. Each schema brought is strict and carries a literal `effet` of its own.
 */
export function schemaActionAvec(apportes: readonly z.ZodObject[]): z.ZodObject {
  if (apportes.length === 0) return schemaAction;
  return z.strictObject({
    libelle: titre,
    effets: z.array(z.discriminatedUnion('effet', [...schemasEffetsSocle, ...apportes])).min(1).max(64),
    mise_en_place: z.boolean().optional(),
  });
}

/** The genres of element the core brings (§ 7.3), in the order of the model. */
export const GENRES_SOCLE = [
  'moment', 'hote', 'obstacle', 'suivi', 'jalon', 'trouvaille', 'compteur', 'issue', 'image', 'son', 'rappel', 'action',
] as const;
/** One genre of element of the core (§ 7.3). */
export type GenreSocle = (typeof GENRES_SOCLE)[number];

/** The data of each genre of the core, by genre (§ 7.3). */
export interface DonneesSocle {
  moment: z.infer<typeof schemaMoment>;
  hote: z.infer<typeof schemaHote>;
  obstacle: z.infer<typeof schemaObstacle>;
  suivi: z.infer<typeof schemaSuivi>;
  jalon: z.infer<typeof schemaJalon>;
  trouvaille: z.infer<typeof schemaTrouvaille>;
  compteur: z.infer<typeof schemaCompteur>;
  issue: z.infer<typeof schemaIssue>;
  image: z.infer<typeof schemaImage>;
  son: z.infer<typeof schemaSon>;
  rappel: z.infer<typeof schemaRappel>;
  action: z.infer<typeof schemaAction>;
}

/**
 * A genre of element as the core registers it (§ 7.2, § 9.2 `genresElement`): its label, its shape version, its strict
 * schema, and the function that brings older data to that shape (reading migrates in memory; the next write files the new shape).
 */
export interface GenreElementSocle {
  genre: GenreSocle;
  libelle: string;
  forme: number;
  schema: z.ZodObject;
  migrer(donnees: unknown, deForme: number): unknown;
}

const genre = (g: GenreSocle, libelle: string, schema: z.ZodObject): GenreElementSocle =>
  ({ genre: g, libelle, forme: 1, schema, migrer: (donnees) => donnees });

/** The twelve genres of the core, shape 1 (§ 7.3). `action` here takes the effects of the core alone: see `schemaActionAvec`. */
export const genresElementSocle: readonly GenreElementSocle[] = [
  genre('moment', 'Moment', schemaMoment),
  genre('hote', 'Hôte', schemaHote),
  genre('obstacle', 'Obstacle', schemaObstacle),
  genre('suivi', 'Suivi', schemaSuivi),
  genre('jalon', 'Jalon', schemaJalon),
  genre('trouvaille', 'Trouvaille', schemaTrouvaille),
  genre('compteur', 'Compteur', schemaCompteur),
  genre('issue', 'Issue', schemaIssue),
  genre('image', 'Image', schemaImage),
  genre('son', 'Son', schemaSon),
  genre('rappel', 'Rappel', schemaRappel),
  genre('action', 'Action', schemaAction),
];
