import { z } from 'zod';

import { schemaEcart } from './ecarts.js';

/**
 * The entry of the session journal (session model § 3.1), its public part (§ 3.2) and the JSON schema published with the
 * contract. One zod: the published schema is derived from it and never written by hand.
 *
 * An entry does not carry its rank: the rank is a column, given by whoever files the entry. It carries no « zone » either:
 * who may read it follows from its public part.
 */

/** The id of the published schema of an entry, envelope version 1 (§ 3.1). */
export const ID_SCHEMA_ENTREE = 'kanevas:table/seance/entree/1';

/** The id of an entry (§ 3.1): `<pen>.<n>`, `n` contiguous per pen. The pen is 2 to 12 characters, as the column `plume`. */
export const MOTIF_ID_ENTREE = /^[a-z][a-z0-9]{1,11}\.[1-9][0-9]{0,8}$/;
/** The kind of an entry (§ 3.1): `<module>:<command>`, the module being `<tool module>/<name>`. */
export const MOTIF_SORTE = /^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*:[a-z][a-z0-9_]*$/;
/** A name drawn at random for something born in play (§ 3.1): a shot, a pending roll, a picked line, a `pid`. */
export const MOTIF_NOM_TIRE = /^[a-z0-9]{8,16}$/;
/** The name of a sentence template (`dit.modele`) and of a measure (§ 3.1): dotted lower case. */
export const MOTIF_NOM_POINTE = /^[a-z][a-z0-9_.]*$/;
/** A dice formula of an entry (§ 3.1 `$defs.formule`): the only text with a pattern, `2d6+1`. */
export const MOTIF_FORMULE = /^[1-9][0-9]?d(2|3|4|6|8|10|12|20|100)([+-][0-9]{1,3})?$/;

/** Who acts, for the journal (§ 3.1): a game master, a player, or the system itself. */
export const ROLES_ACTEUR = ['mj', 'joueur', 'systeme'] as const;
/** The role of the one who acts in an entry (§ 3.1). */
export type RoleActeur = (typeof ROLES_ACTEUR)[number];
/** The door an entry came through (§ 3.1). Neither MCP nor the assistant: an agent never plays. */
export const PORTES_ACTEUR = ['ecran', 'app', 'jeton', 'serveur'] as const;
/** The door an entry came through (§ 3.1). */
export type PorteActeur = (typeof PORTES_ACTEUR)[number];
/** Where a roll was made (§ 3.1): by the app, by the server, or on the table by a person. */
export const SOURCES_JET = ['app', 'serveur', 'table'] as const;
/** Where a roll was made (§ 3.1). */
export type SourceJet = (typeof SOURCES_JET)[number];
/** How the table sees a participant at the moment of an entry (§ 3.1 `vues`, § 3.2). */
export const VUES_PARTICIPANT = ['portrait', 'silhouette', 'cache'] as const;
/** How the table sees a participant: shown, shown as a shape with no name, or hidden (§ 3.2). */
export type VueParticipant = (typeof VUES_PARTICIPANT)[number];
/** When an entry may be undone (§ 3.4): always, only as the last gesture that counts, until the next marker, never. */
export const ANNULABLES = ['toujours', 'dernier', 'repere', 'jamais'] as const;
/** When an entry may be undone (§ 3.4). */
export type Annulable = (typeof ANNULABLES)[number];

/** One die of a roll (§ 3.1 `$defs.de`): `garde` false means rolled then set aside (the best are kept). */
export const schemaDe = z.strictObject({
  faces: z.int().min(2),
  valeur: z.int().min(1),
  garde: z.boolean(),
});
/** One die of a roll, set-aside dice included (§ 3.1). */
export type De = z.infer<typeof schemaDe>;

/**
 * A roll written in an entry (§ 3.1 `$defs.jet`). `des` lists EVERY die rolled, in order, the set-aside ones included;
 * `null` when it was rolled on the table. `total` is `null` when it was made on the table and never told to the app.
 * `seuil` is shown, never judged by the core. `sys` is what the game system wants to say again: the core never reads it.
 */
export const schemaJet = z.strictObject({
  cle: z.string(),
  formule: z.string().regex(MOTIF_FORMULE).optional(),
  des: z.array(schemaDe).max(100).nullable().optional(),
  bonus: z.int().optional(),
  total: z.int().nullable().optional(),
  source: z.enum(SOURCES_JET),
  sujet: z.string().optional(),
  famille: z.string().optional(),
  seuil: z.int().optional(),
  sys: z.record(z.string(), z.unknown()).optional(),
});
/** A roll kept in the journal, die by die (§ 3.1). */
export type Jet = z.infer<typeof schemaJet>;

/** What makes the sentence of the journal (§ 3.1 `$defs.dit`): a template name and data, never a text. */
export const schemaDit = z.strictObject({
  modele: z.string().regex(MOTIF_NOM_POINTE),
  donnees: z.record(z.string(), z.unknown()),
});
/** The data of a journal sentence; the sentence is made at read time by the module's `dire` (§ 3.1, § 3.8). */
export type Dit = z.infer<typeof schemaDit>;

/**
 * A measure written by an entry (§ 3.1 `$defs.mesure`, § 3.8): a declared name, an integer, who and whom. `ecart` is the
 * rank, in `ecarts`, of the `nombre` delta this measure counts.
 */
export const schemaMesure = z.strictObject({
  nom: z.string().regex(MOTIF_NOM_POINTE),
  valeur: z.int(),
  sujet: z.string().optional(),
  cible: z.string().optional(),
  ecart: z.int().min(0).optional(),
});
/** A measure of an entry, for reports and statistics (§ 3.8). */
export type Mesure = z.infer<typeof schemaMesure>;

/**
 * A durable action an entry asks of a sheet (§ 3.1 `$defs.durable`, § 4.4): `n` numbers it within the entry, `action` has
 * the schema kept by the entity module of the participant, at shape `forme`.
 */
export const schemaDurable = z.strictObject({
  n: z.int().min(1),
  participant: z.string(),
  forme: z.int().min(1),
  action: z.record(z.string(), z.unknown()),
});
/** A durable action carried by an entry, played at the report (§ 4.4). */
export type Durable = z.infer<typeof schemaDurable>;

/**
 * What the device that writes the entry does ONCE (§ 3.1 `$defs.ordre`, § 7.4): a one-shot sound. Never a state; undoing
 * the entry does not « un-play » it.
 */
export const schemaOrdre = z.strictObject({
  genre: z.string(),
  donnees: z.record(z.string(), z.unknown()),
});
/** A one-shot order for the writing device (§ 3.1, § 7.4). */
export type Ordre = z.infer<typeof schemaOrdre>;

/**
 * Who acted (§ 3.1 `acteur`). `pour` is the key of the participant who acts in the fiction, and the ONLY field that says
 * so. Named `ActeurEntree` so that it is never mistaken for the account `Acteur` of the services.
 */
export const schemaActeurEntree = z.strictObject({
  compte: z.int().nullable().optional(),
  role: z.enum(ROLES_ACTEUR),
  pour: z.string().optional(),
  porte: z.enum(PORTES_ACTEUR),
});
/** The actor of an entry: account, role, the participant acted for, the door (§ 3.1). */
export type ActeurEntree = z.infer<typeof schemaActeurEntree>;

/**
 * Where in the session an entry falls (§ 3.1 `ou`): evening, scene, episode. `repere` names the state BEFORE this entry
 * (« debut », « etape-3 »): resets and the `repere` undo rule read it (§ 3.4).
 */
export const schemaOu = z.strictObject({
  soiree: z.int().min(1).optional(),
  scene: z.string().optional(),
  episode: z.string().optional(),
  repere: z.string().optional(),
});
/** Where an entry falls: evening, scene, episode, marker (§ 3.1). */
export type Ou = z.infer<typeof schemaOu>;

/**
 * The entry of the journal, envelope version 1 (§ 3.1). Immutable once filed. `donnees` is the accepted command, whose
 * schema is kept by the module of `sorte`. `sorte` is bounded as the column `seance_entrees.sorte` (128 characters).
 */
export const schemaEntree = z.strictObject({
  v: z.literal(1).describe('envelope shape'),
  id: z.string().regex(MOTIF_ID_ENTREE).describe('<pen>.<n>, n contiguous per pen'),
  le: z.iso.datetime({ offset: true }).describe('clock of the caller; no module reads the time'),
  sorte: z.string().max(128).regex(MOTIF_SORTE).describe('<module>:<command>'),
  forme: z.int().min(1).describe('schema version of `donnees` for this kind'),
  regles: z.int().min(1).describe('rules version of the module that decided'),
  acteur: schemaActeurEntree,
  ou: schemaOu.optional(),
  donnees: z.record(z.string(), z.unknown()).describe('the accepted command; schema kept by the module of `sorte`'),
  jets: z.array(schemaJet).max(64).optional(),
  cles: z.array(z.string().regex(MOTIF_NOM_TIRE)).max(64).optional()
    .describe('the names drawn at random for this entry, in the order asked'),
  ecarts: z.array(schemaEcart).max(500),
  dit: schemaDit.optional().describe('what makes the sentence of the journal; data, never a text'),
  vues: z.record(z.string(), z.enum(VUES_PARTICIPANT)).optional()
    .describe('what the table saw of each participant named, at the moment of the entry'),
  mesures: z.array(schemaMesure).max(32).optional(),
  durables: z.array(schemaDurable).max(16).optional(),
  ordres: z.array(schemaOrdre).max(16).optional()
    .describe('what the device that writes the entry does once; never a state'),
  cause: z.string().optional().describe('id of the mother entry; undoing the mother undoes its daughters'),
  remplace: z.string().optional().describe('id of an entry that no longer counts while this one counts'),
  cible: z.string().optional().describe('id of the entry aimed at (undo, redo)'),
  annulable: z.enum(ANNULABLES),
});
/** One entry of the session journal (§ 3.1). */
export type Entree = z.infer<typeof schemaEntree>;

/**
 * The JSON schema published with the contract (§ 3.1): the one of the zod above, under its id. The app and any other
 * reader validate an entry against it; nothing else describes the envelope.
 */
export const schemaJsonEntree: Record<string, unknown> = { $id: ID_SCHEMA_ENTREE, ...z.toJSONSchema(schemaEntree) };

/** One part of a public part (§ 3.2): the template and the data one audience reads. */
export const schemaPartLue = z.strictObject({
  modele: z.string().regex(MOTIF_NOM_POINTE),
  donnees: z.record(z.string(), z.unknown()),
});
/** What one audience reads of an entry: a template name and its data (§ 3.2). */
export type PartLue = z.infer<typeof schemaPartLue>;

/**
 * The public part of an ordinary entry (§ 3.2), the column `seance_entrees.public`: written once, never rebuilt. `table` is
 * what the whole table reads, or `null`; `soi` is, per participant key, what the player who holds that participant reads
 * IN ADDITION. `ref` is a random name: the cursor of a player's reading, never an entry id nor a rank.
 */
export const schemaPartPubliqueEntree = z.strictObject({
  v: z.literal(1),
  ref: z.string().regex(MOTIF_NOM_TIRE),
  table: schemaPartLue.nullable(),
  soi: z.record(z.string(), schemaPartLue).optional(),
});
/**
 * The public part of an undo (§ 3.2): it names the `ref` of its target, for the same readers as the target and never more.
 */
export const schemaPartPubliqueAnnulation = z.strictObject({
  v: z.literal(1),
  ref: z.string().regex(MOTIF_NOM_TIRE),
  annule: z.string().regex(MOTIF_NOM_TIRE),
});
/** The public part of an entry: either what the audiences read, or the undo of an earlier part (§ 3.2). */
export const schemaPartPublique = z.union([schemaPartPubliqueEntree, schemaPartPubliqueAnnulation]);
/** What players may read of an entry, as stored beside it (§ 3.2). An entry with no public part is read by the GM alone. */
export type PartPublique = z.infer<typeof schemaPartPublique>;

/**
 * A roll as a public part may show it (§ 3.2): no threshold, no bonus, no `sys`, no key. `sujet` names the roller as the
 * table sees them (a `pid`, an episode alias), `null` when hidden. A module's public schema reuses this shape.
 */
export const schemaJetPublic = z.strictObject({
  famille: z.string().optional(),
  des: z.array(schemaDe).max(100).nullable(),
  total: z.int().nullable(),
  source: z.enum(SOURCES_JET),
  sujet: z.string().nullable(),
});
/** A roll shown to the table: its dice and total, nothing the table does not see (§ 3.2). */
export type JetPublic = z.infer<typeof schemaJetPublic>;

/** The pen of the server when it writes online (§ 3.1): `srv.1`, `srv.2`… A lease has its own pen, given at take-away. */
export const PLUME_SERVEUR = 'srv';

/**
 * The module of the core that owns the kinds below (§ 3.7): sessions, evenings, participants, episodes, and the six kinds
 * that change what counts (§ 3.4).
 */
export const MODULE_SOCLE = 'table/socle';
/** The module that owns the state `fil` (§ 3.7, § 8.1). */
export const MODULE_FIL = 'table/fil';

/** The commands of `table/socle` (§ 3.7). The kind of an entry is `table/socle:<command>`. */
export const COMMANDES_SOCLE = [
  'ouvrir', 'soiree_ouvrir', 'soiree_fermer', 'clore', 'rouvrir',
  'participant_ajouter', 'participant_retirer', 'participant_sortir', 'participant_garder',
  'episode_creer', 'episode_clore', 'rafraichir', 'reporter',
  'annuler', 'retablir', 'remettre', 'corriger', 'migrer', 'geste',
] as const;
/** One command of `table/socle` (§ 3.7). */
export type CommandeSocle = (typeof COMMANDES_SOCLE)[number];

/** The commands of `table/fil` (§ 3.7); their data are in `types-fil.ts` (§ 8.1). */
export const COMMANDES_FIL = [
  'lancer', 'agir', 'montrer', 'masquer', 'remettre_ecran', 'calque', 'son', 'sons_couper',
  'jalon', 'compteur', 'marque', 'trouvaille', 'artefact', 'noter', 'note_retirer',
  'jet_libre', 'jet_cite', 'jet_completer',
] as const;
/** One command of `table/fil` (§ 3.7). */
export type CommandeFil = (typeof COMMANDES_FIL)[number];

/** The kind of journal a row of `seance_journaux` is (§ 3.7, § 11.4; a service list, not a CHECK). */
export const GENRES_JOURNAL = ['seance', 'libre', 'branche', 'orphelin'] as const;
/** The kind of a journal: the session's, an account's free dice, a branch, an orphan (§ 11.4). */
export type GenreJournal = (typeof GENRES_JOURNAL)[number];
