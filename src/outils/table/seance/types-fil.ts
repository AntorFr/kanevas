import { z } from 'zod';

import { MOTIF_CLE_MODULE, STATUTS_EPISODE, refParticipant } from './contrat.js';
import { MOTIF_FORMULE, MOTIF_NOM_TIRE, schemaCleParticipant, schemaPid } from './entree.js';

/**
 * The state `fil` of a session (session model § 8.1), the data of the commands of `table/fil`, and the view BUILT for the
 * players' screen (§ 8.2). The state is what the GM decided to show; the view is a type apart, never the GM's state minus
 * fields.
 *
 * Nothing here knows a game system: a participant has a kind someone declared, an episode a module, a counter a
 * presentation.
 */

/** A key of the preparation or of the session (scene, element, counter, sound, image, display…): 1 to 200 characters. */
const cle = z.string().min(1).max(200);
/** The key of a scene or of an episode, bounded as its column (64 characters). */
const cleCourte = z.string().min(1).max(64);

/** The three ways a sound plays (§ 7.1, the words of `sections_sons`): looped background, music, one-shot. */
export const LECTURES_SON = ['fond', 'musique', 'bruitage'] as const;
/** The way a sound plays (§ 7.1). */
export type LectureSon = (typeof LECTURES_SON)[number];
/** The gain of a sound in decibels (§ 7.1, § 8.1): an integer from −24 to 12, the bounds of `sections_sons`. */
export const schemaGainDb = z.int().min(-24).max(12);

/**
 * A roll ASKED by the preparation or by a text (§ 7.3 `Jet`, § 7.6): `cle` is a key the tool of the game system checks, the
 * core knows its shape only; `seuil` is shown, never judged. Named `JetDemande` to tell it from the roll MADE of an
 * entry (`Jet` in `entree.ts`). It lives here because both the commands of the thread and the elements read it.
 */
export const schemaJetDemande = z.strictObject({
  cle,
  seuil: z.int(),
  libelle: z.string().min(1).max(200).optional(),
  sys: z.record(z.string(), z.unknown()).optional(),
});
/** A roll asked: a key of the game system and a threshold shown (§ 7.3). */
export type JetDemande = z.infer<typeof schemaJetDemande>;

/** The genres of what the players' screen shows right now (§ 8.1). The list is a union: it grows without a migration. */
export const GENRES_VUE = ['rien', 'image', 'portrait', 'titre', 'compteur', 'carte', 'episode', 'artefact', 'outil'] as const;
/** The genre of the view shown (§ 8.1). */
export type GenreVue = (typeof GENRES_VUE)[number];

/** What a prepared element may show; `schemaVue` says each genre. */
const vuesPreparees = [
  z.strictObject({ genre: z.literal('rien') }),
  z.strictObject({ genre: z.literal('image'), image: cle, titre: z.string().min(1).max(200).optional() }),
  z.strictObject({ genre: z.literal('portrait'), participant: refParticipant().optional(), fiche: cle.optional() })
    .refine((v) => (v.participant === undefined) !== (v.fiche === undefined), { message: 'exactly one of participant, fiche' }),
  z.strictObject({ genre: z.literal('titre'), texte: z.string().min(1).max(200), sous_titre: z.string().min(1).max(200).optional() }),
  z.strictObject({ genre: z.literal('compteur'), sur: cle }),
  z.strictObject({ genre: z.literal('carte'), carte: cle }),
  z.strictObject({ genre: z.literal('episode'), episode: cleCourte }),
  z.strictObject({ genre: z.literal('artefact'), artefact: cleCourte, reglages: z.record(z.string(), z.unknown()) }),
] as const;
/**
 * What the GM shows right now (§ 8.1 `ecran.vue`): a genre and its parameters.
 *
 * - `rien`: the waiting screen.
 * - `image`: `image` is the key of a file; `titre` optional.
 * - `portrait`: a participant OR a lore sheet (exactly one), alone on the screen.
 * - `titre`: a title card.
 * - `compteur`: one counter, large; `sur` is its key.
 * - `carte`: the key of a battle map; its players' view comes from the Battle map tool (§ 9.3).
 * - `episode`: the own view of an episode (a race).
 * - `artefact`: an animated display and its settings (§ 7.7).
 * - `outil`: a drawing a TOOL of the game system brings (its star map), named by the module that draws it. `reglages` is read by
 *   the tool alone, against the schema it declares (`VueOutil`); the core knows neither its shape nor what it shows.
 */
export const schemaVue = z.discriminatedUnion('genre', [
  ...vuesPreparees,
  z.strictObject({ genre: z.literal('outil'), module: z.string().regex(MOTIF_CLE_MODULE), reglages: z.record(z.string(), z.unknown()) }),
]);
/** The view a prepared element may ask for: any but the drawing of a tool, whose settings the GM's screen writes as he moves it. */
export const schemaVuePreparee = z.discriminatedUnion('genre', vuesPreparees);
/** The view the GM shows on the players' screen (§ 8.1). */
export type Vue = z.infer<typeof schemaVue>;

/** The genres of a layer laid over the view (§ 8.1). A union too: it grows without a migration. */
export const GENRES_CALQUE = ['suivi', 'compteur', 'alerte', 'annonce', 'episode'] as const;
/** The genre of a layer (§ 8.1). */
export type GenreCalque = (typeof GENRES_CALQUE)[number];

/**
 * A layer laid over the view, each under its key (§ 8.1 `ecran.calques`): a tracker, a counter, an alert, an announcement,
 * or what an episode shows over the picture (the order of a fight). The alert's tint is a closed list.
 */
export const schemaCalque = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('suivi'), suivi: cle }),
  z.strictObject({ genre: z.literal('compteur'), sur: cle }),
  z.strictObject({ genre: z.literal('alerte'), teinte: z.enum(['rouge']), clignote: z.boolean().optional() }),
  z.strictObject({ genre: z.literal('annonce'), texte: z.string().min(1).max(500) }),
  z.strictObject({ genre: z.literal('episode'), episode: cleCourte }),
]);
/** One layer over the view (§ 8.1). */
export type Calque = z.infer<typeof schemaCalque>;

/**
 * What a field of a display follows without a gesture of the GM (§ 7.7): a datum an episode's module PUBLISHES, by name, or
 * a counter. Never a path in the GM's state.
 */
export const schemaBranche = z.union([
  z.strictObject({ episode: cleCourte, donnee: z.string().min(1).max(64) }),
  z.strictObject({ compteur: cle }),
]);
/** The source a field of a display is plugged on (§ 7.7). */
export type Branche = z.infer<typeof schemaBranche>;

/** How far a participant lives (§ 4.1): the whole session, or one episode. */
export const PORTEES_PARTICIPANT = ['seance', 'episode'] as const;
/** The reach of a participant (§ 4.1). */
export type PorteeParticipant = (typeof PORTEES_PARTICIPANT)[number];

/**
 * The durable identity of a participant (§ 8.1 `/participants/<key>/source`, § 3.8): the tool that owns its sheet, the key
 * of that sheet, and its id when the sheet has one. Copied in `seance_participants` (`source_outil`, `source_cle`,
 * `source_id`).
 */
export const schemaSourceParticipant = z.strictObject({ outil: z.string().min(1), cle: z.string().min(1).max(200), id: z.int().nullable() });
/** The durable identity of a participant (§ 8.1). */
export type SourceParticipant = z.infer<typeof schemaSourceParticipant>;

/**
 * A participant in the thread (§ 8.1 `/participants/<key>`, § 4.1): the source of the projection `seance_participants`.
 * `pid` is its public id, ALWAYS drawn by `hasard.cle()` (8 to 16 characters: `schemaPid`). `source` is its durable
 * identity, `null` for an improvised one. `sorti` says
 * why it left play (a free word: `mort`, `parti`, `capture`…); it stays readable. Who HOLDS it is not here: it is a right
 * (§ 10.2).
 */
export const schemaParticipantFil = z.strictObject({
  nom: z.string().min(1).max(200),
  genre: z.string().min(1).max(64),
  pid: schemaPid,
  portee: z.enum(PORTEES_PARTICIPANT),
  episode: cleCourte.nullable(),
  source: schemaSourceParticipant.nullable(),
  retire: z.boolean(),
  sorti: z.strictObject({ motif: z.string().min(1).max(64) }).nullable(),
});
/** A participant as the thread holds it (§ 8.1). */
export type ParticipantFil = z.infer<typeof schemaParticipantFil>;

/**
 * An episode in the thread (§ 8.1 `/episodes/<key>`, § 5.2): there is no table of episodes, since one is created offline.
 * `element` is the key of its element of preparation, `null` when improvised. `alias` gives each participant shown as a
 * shape a random name PROPER TO THIS EPISODE.
 */
export const schemaEpisodeFil = z.strictObject({
  module: z.string().regex(MOTIF_CLE_MODULE),
  titre: z.string().min(1).max(200),
  scene: cleCourte.nullable(),
  statut: z.enum(STATUTS_EPISODE),
  element: cle.nullable(),
  alias: z.record(schemaCleParticipant, z.string().regex(MOTIF_NOM_TIRE)),
});
/** An episode as the thread lists it (§ 8.1). */
export type EpisodeFil = z.infer<typeof schemaEpisodeFil>;

/** The screen before a portrait, a display, the drawing of a tool or « hide everything » (§ 8.1 `garde`): the view and its layers. */
export const schemaEcranGarde = z.strictObject({ vue: schemaVue, calques: z.record(z.string(), schemaCalque) });

/**
 * What the GM shows (§ 8.1 `/ecran`): the view, the layers by key, `garde` (the screen before, filled only when empty,
 * emptied by showing an image or launching a scene), and `vus`, the surprise images already shown.
 */
export const schemaEcranFil = z.strictObject({
  vue: schemaVue,
  calques: z.record(z.string(), schemaCalque),
  garde: schemaEcranGarde.nullable(),
  vus: z.record(z.string(), z.literal(true)),
});
/** The players' screen as the GM set it (§ 8.1). */
export type EcranFil = z.infer<typeof schemaEcranFil>;

/**
 * The sound ASKED (§ 8.1 `/son`): which music and which backgrounds must play, with their gain. It is session state; the
 * sound that comes out (master volume, pause, output, fade) is device state, played natively by the app. A one-shot sound
 * is never here: it leaves in `ordres` of the entry.
 */
export const schemaSonDemande = z.strictObject({
  musique: z.strictObject({ son: cle, gain_db: schemaGainDb }).nullable(),
  fonds: z.record(z.string(), z.strictObject({ gain_db: schemaGainDb })),
});
/** The music and the backgrounds that must play (§ 8.1). */
export type SonDemande = z.infer<typeof schemaSonDemande>;

/** Who rolls the dice of a cited roll (§ 7.6): the app, or the player on the table. */
export const LANCEURS_JET_CITE = ['app', 'table'] as const;
/** Who rolls a cited roll (§ 7.6). */
export type LanceurJetCite = (typeof LANCEURS_JET_CITE)[number];

/**
 * A cited roll that WAITS for what completes it (§ 7.6): rolled on the table, its total not said yet. `jet` is the roll
 * asked, `sujet` the participant who rolls (its key: the state names nobody by a reference), `lance` who rolls the dice.
 * It is filed in the state under the DRAWN NAME the roll received (`cles` of its entry), the name a `jet_completer` gives
 * back, and it is removed when that command arrives. Neither a total nor an entry id: the roll made is in the journal.
 */
export const schemaJetAttente = z.strictObject({
  jet: schemaJetDemande,
  sujet: schemaCleParticipant,
  lance: z.enum(LANCEURS_JET_CITE),
});
/** A cited roll waiting for its total (§ 7.6). */
export type JetAttente = z.infer<typeof schemaJetAttente>;

/** The mark of a way through an obstacle (§ 8.1 `/marques`): shown, never applied. */
export const MARQUES_APPROCHE = ['reussi', 'rate'] as const;
/** The mark of a way through: passed or failed (§ 8.1). */
export type MarqueApproche = (typeof MARQUES_APPROCHE)[number];

/**
 * The state `fil`, shape 1 (§ 8.1, in full). Owner: the module `table/fil`; `table/socle` writes `/soirees`,
 * `/participants` and `/episodes` (§ 3.7). Never an indexed array: a collection is an object keyed by ids.
 *
 * - `sel`: drawn at the opening; a media token is the short print of (`sel`, file key).
 * - `scene`: the scene in play, `null` before the first launch; `scenes_lancees`: those already launched.
 * - `soirees`: by number. `suivis`: the stage each tracker is at. `compteurs`: the value, and the values per participant.
 * - `marques`: by element then by way. `trouvailles`: who found it, `null` for nobody in particular.
 * - `notes`: session notes, under a drawn name. `artefacts`: the state of each display, and its plugs by field.
 * - `jets_attente`: the cited rolls that wait for their total, by drawn name; empty when none waits (not in the example of
 *   § 8.1: added when the cited roll received its field `lance`).
 * - `rangement`: what the GM changed in the list of the episodes, under the element of preparation (`rangement.ts`): `titres`,
 *   the title given; `retires`, those out of the list. Absent from a session opened before it existed.
 */
export const schemaEtatFil = z.strictObject({
  sel: z.string().regex(MOTIF_NOM_TIRE),
  scene: cleCourte.nullable(),
  scenes_lancees: z.array(cleCourte),
  soirees: z.record(z.string().regex(/^[1-9][0-9]*$/), z.strictObject({
    ouverte_le: z.iso.datetime({ offset: true }),
    fermee_le: z.iso.datetime({ offset: true }).nullable(),
  })),
  participants: z.record(schemaCleParticipant, schemaParticipantFil),
  episodes: z.record(z.string(), schemaEpisodeFil),
  ecran: schemaEcranFil,
  son: schemaSonDemande,
  suivis: z.record(z.string(), z.strictObject({ jalon: cle })),
  compteurs: z.record(z.string(), z.strictObject({ valeur: z.int(), par: z.record(schemaCleParticipant, z.int()) })),
  marques: z.record(z.string(), z.record(z.string(), z.enum(MARQUES_APPROCHE))),
  trouvailles: z.record(z.string(), z.strictObject({ par: schemaCleParticipant.nullable() })),
  notes: z.record(z.string(), z.strictObject({
    texte: z.string().min(1).max(2000),
    scene: cleCourte.nullable(),
    soiree: z.int().min(1).nullable(),
  })),
  artefacts: z.record(z.string(), z.strictObject({
    etat: z.record(z.string(), z.unknown()),
    branches: z.record(z.string(), schemaBranche),
  })),
  jets_attente: z.record(z.string().regex(MOTIF_NOM_TIRE), schemaJetAttente),
  rangement: z.strictObject({ titres: z.record(z.string(), z.string().min(1).max(200)), retires: z.record(z.string(), z.literal(true)) }).optional(),
});
/** The state `fil` of a session (§ 8.1). */
export type EtatFil = z.infer<typeof schemaEtatFil>;
/** The shape version of the state `fil` this file describes. */
export const FORME_ETAT_FIL = 1;

/**
 * The order of a one-shot sound (§ 7.4, § 3.1 `$defs.ordre`): what the command `son` with `lecture: 'bruitage'` and the
 * effect `son` write in `ordres` of their entry, and what the page and the app play ONCE. `gain_db` absent: the gain of
 * the sound as prepared. Strict: the writer and the player of the order read the same shape.
 */
export const schemaOrdreSon = z.strictObject({
  genre: z.literal('son'),
  donnees: z.strictObject({ son: cle, gain_db: schemaGainDb.optional() }),
});
/** The order that plays a one-shot sound once (§ 7.4). */
export type OrdreSon = z.infer<typeof schemaOrdreSon>;

/** What launching a scene applies of its setting (§ 7.4): everything, everything but the screen, or nothing. */
export const MISES_EN_PLACE = ['tout', 'sans_ecran', 'rien'] as const;
/** How much of a scene's setting a launch applies (§ 7.4). */
export type MiseEnPlace = (typeof MISES_EN_PLACE)[number];

/**
 * The data of each command of `table/fil` (§ 8.1, the table of commands; § 7.4, § 7.6, § 7.7). All may be undone at any
 * time but `lancer` (last gesture only). A player may send `jet_libre` and `jet_completer`.
 *
 * - `lancer`: changes the scene in play and carries the deltas of every effect of its setting, in ONE entry; empties `garde`.
 * - `agir`: plays the effects of a prepared action, in one entry.
 * - `montrer`: changes the view; a portrait, a display or the drawing of a tool puts the screen before in `garde`.
 * - `masquer`: view `rien`, layers removed, the screen before goes to `garde`. `remettre_ecran`: gives `garde` back.
 * - `calque`: lays a layer under a key, or removes it (`null`).
 * - `son`: changes the sound ASKED; a one-shot sound leaves in `ordres`, as a `schemaOrdreSon`. `sons_couper`: stops what plays.
 * - `jalon`: moves a tracker to a stage. `compteur`: adds (`delta`) or sets (`valeur`), exactly one of the two.
 * - `marque`: marks a way through, or removes the mark (`null`); applies nothing.
 * - `trouvaille`: who found it, or `null`.
 * - `artefact`: a PARTIAL change of a display's state, merged field by field at the first level and checked against the
 *   manifest's schema; `branches` plugs a field (`null` unplugs it).
 * - `noter`, `note_retirer`: a session note.
 * - `jet_libre`: a free roll, by a formula or by a total said at the table (exactly one of the two).
 * - `jet_cite`: a roll cited in a text, with its threshold SHOWN and no verdict. `lance` says who rolls the dice:
 *   - `app`: the app rolls, with the dice the tool of the game system prepares (`jets.preparer`); `total` is refused.
 *     `choix` is what was chosen before the dice, in the words of that tool (its attribute): it counts in the total, which
 *     falls once. The core reads nothing of it, and the tool refuses what it does not know (`choix_impossible`);
 *   - `table`: the player rolls on the table. With `total`, the roll is done (the total said aloud, which counts everything: `choix` is refused); WITHOUT `total` it is
 *     PENDING and waits for a `jet_completer`: its entry files it in `/jets_attente`, under its drawn name.
 *   Every cited roll receives a name drawn by `hasard.cle()`, written in `cles` of its entry.
 * - `jet_completer`: what is added after the roll, daughter of that roll. `jet` is the DRAWN NAME of the roll completed,
 *   never an entry id: a player may send this command and never receives the id of an entry (§ 10.4). Its one delta
 *   removes the roll from `/jets_attente` when it waited there; completing a roll that did not wait changes no state.
 * - `episode_renommer`: another title for an episode, opened or only prepared; `cle` is the key of either.
 * - `episode_retirer`: takes it out of the list, or puts it back (`retire: false`). Nothing of it is lost: its state stays.
 */
export const schemasCommandesFil = {
  lancer: z.strictObject({ scene: cleCourte, mise_en_place: z.enum(MISES_EN_PLACE) }),
  agir: z.strictObject({ action: cle }),
  montrer: z.strictObject({ vue: schemaVue }),
  masquer: z.strictObject({}),
  remettre_ecran: z.strictObject({}),
  calque: z.strictObject({ calque: cle, pose: schemaCalque.nullable() }),
  son: z.strictObject({ lecture: z.enum(LECTURES_SON), son: cle, actif: z.boolean().optional(), gain_db: schemaGainDb.optional() }),
  sons_couper: z.strictObject({ lectures: z.array(z.enum(['musique', 'fond'])).min(1).optional() }),
  jalon: z.strictObject({ suivi: cle, jalon: cle }),
  compteur: z.strictObject({ sur: cle, delta: z.int().optional(), valeur: z.int().optional(), participant: refParticipant().optional() })
    .refine((d) => (d.delta === undefined) !== (d.valeur === undefined), { message: 'exactly one of delta, valeur' }),
  marque: z.strictObject({ element: cle, approche: cle, marque: z.enum(MARQUES_APPROCHE).nullable() }),
  trouvaille: z.strictObject({ trouvaille: cle, par: refParticipant().nullable() }),
  artefact: z.strictObject({
    artefact: cleCourte,
    etat: z.record(z.string(), z.unknown()).optional(),
    branches: z.record(z.string(), schemaBranche.nullable()).optional(),
  }),
  noter: z.strictObject({ texte: z.string().min(1).max(2000) }),
  note_retirer: z.strictObject({ note: z.string().min(1) }),
  jet_libre: z.strictObject({ formule: z.string().regex(MOTIF_FORMULE).optional(), total: z.int().optional(), sujet: refParticipant().optional() })
    .refine((d) => (d.formule === undefined) !== (d.total === undefined), { message: 'exactly one of formule, total' }),
  jet_cite: z.strictObject({ jet: schemaJetDemande, sujet: refParticipant(), lance: z.enum(LANCEURS_JET_CITE), total: z.int().optional(), choix: z.record(z.string().min(1).max(40), z.string().min(1).max(80)).optional() })
    .refine((d) => d.lance === 'table' || d.total === undefined, { message: 'a total is given only for a roll made on the table', path: ['total'] })
    .refine((d) => d.lance === 'app' || d.choix === undefined, { message: 'a total said at the table counts everything: nothing is chosen for it', path: ['choix'] }),
  jet_completer: z.strictObject({
    jet: z.string().regex(MOTIF_NOM_TIRE),
    total: z.int().optional(),
    bonus: z.int().optional(),
    sys: z.record(z.string(), z.unknown()).optional(),
  }),
  episode_renommer: z.strictObject({ cle, titre: z.string().trim().min(1).max(200) }),
  episode_retirer: z.strictObject({ cle, retire: z.boolean() }),
} as const;

/** A token that names a medium in a view (§ 8.2): the short print of (session `sel`, file key); never a key nor a content hash. */
const jetonMedia = z.string().min(1).max(64);
/**
 * How a view names a participant (§ 8.2): its `pid`, or its episode alias when shown as a shape; never its key. Both are
 * names drawn by `hasard.cle()`.
 */
const refVisible = z.string().regex(MOTIF_NOM_TIRE);

/** How a counter draws itself (§ 7.3 `compteur.presentation`). */
export const PRESENTATIONS_COMPTEUR = ['jauge', 'compteur', 'case', 'texte'] as const;
/** The presentation of a counter (§ 7.3). */
export type PresentationCompteur = (typeof PRESENTATIONS_COMPTEUR)[number];

/**
 * A counter as the table sees it (§ 8.2): its name, its presentation, its value, and the values per participant by the
 * reference the table knows. NEVER a maximum nor a threshold: no figure the table does not see.
 */
const compteurRendu = {
  nom: z.string().min(1).max(200),
  presentation: z.enum(PRESENTATIONS_COMPTEUR),
  valeur: z.int(),
  par: z.record(refVisible, z.int()).optional(),
};

/** The pictures of an episode, by the name its module gives them (`ModuleSeance.images`): absent when it has none. */
const imagesEpisode = z.record(z.string().min(1).max(80), jetonMedia).optional();

/**
 * The view as the players' screen receives it (§ 8.2 `vue`), genre by genre. Media are tokens. What an episode shows is
 * under `donnees`: made by its module against a schema it declares, drawn by the component its tool registers; the core
 * does not know the shape of a fight. The same holds of a view of genre `outil`, whose `nom` is public too. A display receives its state WITHOUT the fields the manifest reserves to the GM.
 */
export const schemaVueRendue = z.discriminatedUnion('genre', [
  z.strictObject({
    genre: z.literal('rien'),
    attente: z.strictObject({ titre: z.string().min(1).nullable(), sous_titre: z.string().nullable(), media: jetonMedia.nullable() }).optional(),
  }),
  z.strictObject({ genre: z.literal('image'), media: jetonMedia, titre: z.string().nullable() }),
  z.strictObject({ genre: z.literal('portrait'), media: jetonMedia }),
  z.strictObject({ genre: z.literal('titre'), texte: z.string(), sous_titre: z.string().nullable() }),
  z.strictObject({ genre: z.literal('compteur'), ...compteurRendu }),
  z.strictObject({ genre: z.literal('carte'), carte: cle }),
  z.strictObject({ genre: z.literal('episode'), module: z.string().regex(MOTIF_CLE_MODULE), donnees: z.unknown(), images: imagesEpisode }),
  z.strictObject({
    genre: z.literal('artefact'), artefact: cleCourte,
    reglages: z.record(z.string(), z.unknown()), etat: z.record(z.string(), z.unknown()),
  }),
  z.strictObject({ genre: z.literal('outil'), module: z.string().regex(MOTIF_CLE_MODULE), nom: z.string().min(1).max(200), donnees: z.unknown() }),
]);
/** What the players' screen shows, as it receives it (§ 8.2). */
export type VueRendue = z.infer<typeof schemaVueRendue>;

/** A layer as the players' screen receives it (§ 8.2 `calques`): a tracker shows the name and the image of its stage only. */
export const schemaCalqueRendu = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('suivi'), nom: z.string(), media: jetonMedia.nullable() }),
  z.strictObject({ genre: z.literal('compteur'), ...compteurRendu }),
  z.strictObject({ genre: z.literal('alerte'), teinte: z.enum(['rouge']), clignote: z.boolean().optional() }),
  z.strictObject({ genre: z.literal('annonce'), texte: z.string() }),
  z.strictObject({ genre: z.literal('episode'), module: z.string().regex(MOTIF_CLE_MODULE), donnees: z.unknown(), images: imagesEpisode }),
]);
/** One layer of the players' screen, as it receives it (§ 8.2). */
export type CalqueRendu = z.infer<typeof schemaCalqueRendu>;

/**
 * The view built for the players' screen, version 1 (§ 8.2): made by ONE function of the core, `vueTable`, from the thread,
 * the modules' `vue` and the displays' plugs.
 *
 * - `annuaire` carries once the name and the image of each participant shown, by `pid` or episode alias: an NPC has no
 *   name, a shape has no image; a hidden one is ABSENT.
 * - `efface`: the keys of the layers that step back for now (the reason is for the GM, never in the view).
 * - `calme`: no animation.
 * - A display is ALONE: the function removes the layers, whatever the state says. A portrait keeps the alert, and nothing else.
 */
export const schemaVueTable = z.strictObject({
  v: z.literal(1),
  vue: schemaVueRendue,
  calques: z.record(z.string(), schemaCalqueRendu),
  annuaire: z.record(refVisible, z.strictObject({ nom: z.string().nullable(), media: jetonMedia.nullable() })),
  efface: z.array(z.string()),
  calme: z.boolean(),
});
/** What the players' screen receives (§ 8.2): a type apart from the GM's state. */
export type VueTable = z.infer<typeof schemaVueTable>;
