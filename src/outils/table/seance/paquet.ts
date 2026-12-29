import { z } from 'zod';

import { MOTIF_CLE_MODULE } from './contrat.js';
import { schemaEspace } from './ecarts.js';
import { SORTE_ILLISIBLE, schemaCleParticipant, schemaEntree, schemaPartPublique, schemaPid } from './entree.js';
import { schemaFichierArtefact } from './manifeste.js';
import { LECTURES_SON, schemaGainDb } from './types-fil.js';

/**
 * Taking a session away and bringing it back (session model § 11): the package the app downloads (§ 11.2), the lease that
 * hands it the pen (§ 11.1), and the upload of what was played (§ 11.4). A versioned contract: the app refuses an unknown
 * `version_format` BEFORE any download.
 */

/** The version of the package and of the upload this file describes (§ 11.2, § 11.6: the server reads N and N−1). */
export const VERSION_FORMAT = 1;
/** The id of the published schema of a package, `version_format` 1 (§ 11.2). */
export const ID_SCHEMA_PAQUET = 'kanevas:table/seance/paquet/1';

/** A print of the canonical JSON of a document: 32 hexadecimal characters (§ 11.2), the length of `seance_baux.empreinte_paquet`. */
export const schemaEmpreinte = z.string().regex(/^[0-9a-f]{32}$/);
/** The print of a file's bytes: 64 hexadecimal characters; the app files its media under it (§ 11.2). */
export const schemaSha256 = z.string().regex(/^[0-9a-f]{64}$/);
/** A pen (§ 3.1): the prefix of the ids of the entries written under one lease, 2 to 12 characters (`b3`). */
export const schemaPlume = z.string().regex(/^[a-z][a-z0-9]{1,11}$/);

/** The life cycle of a session (§ 1.1): prepared, open, closed; a closed one may be reopened. */
export const STATUTS_SEANCE = ['preparee', 'ouverte', 'close'] as const;
/** The status of a session (§ 1.1). */
export type StatutSeance = (typeof STATUTS_SEANCE)[number];
/** Who, besides the game masters, may read a session (§ 10.1): nobody, those who hold a participant, every member. */
export const OUVERTURES_SEANCE = ['personne', 'participants', 'membres'] as const;
/** The opening of a session to its players (§ 10.1); `personne` by default. */
export type OuvertureSeance = (typeof OUVERTURES_SEANCE)[number];
/** The status of a lease on the server (§ 11.1, `seance_baux.statut`): held, given back, broken. */
export const STATUTS_BAIL = ['actif', 'rendu', 'rompu'] as const;
/** The status of a lease (§ 11.1). */
export type StatutBail = (typeof STATUTS_BAIL)[number];

/** The key of a session, of a scene, of a display: bounded as its column (64 characters). */
const cleCourte = z.string().min(1).max(64);
/** The key of a lore sheet or of one of its sections: 200 characters at most. */
const cleFiche = z.string().min(1).max(200);

/** The header of a session (§ 1.1, table `seance_seances`): `version` guards the header and the composition, never the play. */
export const schemaEnteteSeance = z.strictObject({
  cle: cleCourte,
  titre: z.string().min(1).max(200),
  serie: z.string().max(200),
  statut: z.enum(STATUTS_SEANCE),
  ouverture: z.enum(OUVERTURES_SEANCE),
  version: z.int().min(1),
});
/** The header of a session (§ 1.1). */
export type EnteteSeance = z.infer<typeof schemaEnteteSeance>;

/**
 * A scenario the session plays (§ 1.1, table `seance_scenarios`). Position 0 is the main one, with an empty prefix; every
 * other one has a prefix, put before the keys of its elements (`escale.vigilance`). `fiche` is `null` once its sheet is gone.
 */
export const schemaScenarioSeance = z.strictObject({
  position: z.int().min(0),
  fiche: cleFiche.nullable(),
  prefixe: z.string().max(24),
});
/** A scenario of a session, in order (§ 1.1). */
export type ScenarioSeance = z.infer<typeof schemaScenarioSeance>;

/** A participant as the package lists it (§ 11.2 `participants`): its key, its public id, its kind, its name. */
export const schemaParticipantPaquet = z.strictObject({
  cle: schemaCleParticipant,
  pid: schemaPid,
  genre: z.string().min(1).max(64),
  nom: z.string().min(1).max(200),
});

/**
 * An element of preparation as it is read (§ 7.2, § 11.2 `elements`): ALREADY migrated to the shape the modules read.
 * `section` is the key of the section that carries it, `null` when it has none. `version` guards its writing.
 */
export const schemaElementPaquet = z.strictObject({
  cle: cleFiche,
  genre: z.string().min(1).max(64),
  section: cleFiche.nullable(),
  position: z.int().min(0),
  forme: z.int().min(1),
  version: z.int().min(1),
  donnees: z.record(z.string(), z.unknown()),
});
/** An element of preparation, read (§ 7.2). */
export type ElementPaquet = z.infer<typeof schemaElementPaquet>;

/** A file of the media library as a package names it: its key, the print of its bytes (found in `medias`), its name. */
export const schemaFichierPaquet = z.strictObject({ cle: cleFiche, media: schemaSha256, nom: z.string() });
/** A file of the media library, by key, in a package. */
export type FichierPaquet = z.infer<typeof schemaFichierPaquet>;

/**
 * A scene of the package (§ 11.2 `scenes`): the rendered HTML for the GM, its links, images and rights already resolved
 * by the server and its media addresses rewritten as local ones; the links `jet:` and `action:` are buttons carrying their
 * key. `media` is the print of the file's bytes, found in `medias`. `nom` is the name of a sound, which the journal says; optional, so
 * that a package already on a device still reads (its sound is then named from its key); the server always writes it.
 */
export const schemaScenePaquet = z.strictObject({
  cle: cleCourte,
  position: z.int().min(0),
  titre: z.string().min(1).max(200),
  section: cleFiche.nullable(),
  html: z.string(),
  sons: z.array(z.strictObject({
    cle: cleFiche, nom: z.string().optional(), media: schemaSha256, lecture: z.enum(LECTURES_SON), boucle: z.boolean(), gain_db: schemaGainDb,
  })),
  fichiers: z.array(schemaFichierPaquet),
});

/** The rules and the shape of one module, as the package and a lease name them (§ 11.1, § 11.2 `modules`). */
export const schemaVersionModule = z.strictObject({
  cle: z.string().regex(MOTIF_CLE_MODULE),
  regles: z.int().min(1),
  forme: z.int().min(1),
});
/** One module with its rules version and its state shape version (§ 11.2). */
export type VersionModule = z.infer<typeof schemaVersionModule>;

/**
 * A state document as stored (§ 11.2 `etats`, table `seance_etats`): `etat` is the fold of what counts; `pli` at `pli_rang`
 * is the base of the fold; `depart` is the document as the play first met it; `alerte` says why its module refuses it today.
 */
export const schemaEtatPaquet = z.strictObject({
  module: z.string().regex(MOTIF_CLE_MODULE),
  forme: z.int().min(1),
  version: z.int().min(1),
  etat: z.unknown(),
  pli: z.unknown(),
  pli_rang: z.int().min(0),
  depart: z.unknown(),
  alerte: z.string().max(500).nullable(),
});
/** One state document with its base, its start and its version (§ 11.2). */
export type EtatPaquet = z.infer<typeof schemaEtatPaquet>;

/**
 * One row of a journal (§ 11.2 `journal.entrees`): its rank, the entry as filed and its public part. `entree` normally
 * passes `schemaEntree`; an entry that could not be read is kept as it came and is not checked here (`repliEntreeIllisible`).
 * `public` is always a readable part or `null`: an uploaded public part that is not JSON, or that fails
 * `schemaPartPublique`, is filed as `null`, so that the entry is read by the GM alone.
 *
 * Two flags say what the server set aside (§ 11.4, step 3), so that the app counts as the server does:
 *
 * - `pliee: false`: the entry is filed but was never folded; none of its effects counts. ABSENT means folded: a row never
 *   carries `pliee: true`, so that one journal has one print.
 * - `sorte`: present only with the reserved kind, the COLUMN of an entry that could not be read; the entry of such a row is
 *   whatever was received, and is never read as an entry, even when it happens to pass `schemaEntree`.
 */
export const schemaLigneJournalPaquet = z.strictObject({
  rang: z.int().min(1),
  entree: z.unknown(),
  public: schemaPartPublique.nullable(),
  pliee: z.literal(false).optional(),
  sorte: z.literal(SORTE_ILLISIBLE).optional(),
});
/** One row of the journal of a package (§ 11.2). */
export type LigneJournalPaquet = z.infer<typeof schemaLigneJournalPaquet>;

/**
 * A ready start for someone who may walk in without notice (§ 4.2, § 11.2 `reserve`): `source` is the durable identity the
 * contribution of the tool understands; `amorce` is what its entity module turns into a state.
 */
export const schemaReserve = z.strictObject({
  genre: z.string().min(1).max(64),
  source: z.string().min(1).max(200),
  nom: z.string().min(1).max(200),
  amorce: z.unknown(),
});

/** One medium of the package (§ 11.2 `medias`): the bytes are NOT in the package; the app takes them by `adresse`. */
export const schemaMediaPaquet = z.strictObject({
  sha256: schemaSha256,
  taille: z.int().min(0),
  type: z.string().min(1).max(120),
  extension: z.string().max(16),
  adresse: z.string().min(1),
});

/** What would keep from playing (§ 7.8, § 11.2 `manques`): what is missing, its key, and where it is cited. */
export const schemaManque = z.strictObject({
  quoi: z.string().min(1).max(64),
  cle: z.string().min(1).max(200),
  ou: z.string().max(200),
});
/** One thing missing in the preparation (§ 7.8). */
export type Manque = z.infer<typeof schemaManque>;

/**
 * The package (§ 11.2), `version_format` 1: everything the app needs to play without the server.
 *
 * - `empreinte`: the print of the canonical JSON of the package WITHOUT `empreinte` nor `version_kanevas`.
 * - `journal`: the WHOLE journal, not its last entries; the projections are rebuilt from it at the download.
 * - `modules`: the rules and shapes the server has; the page takes the lease only if its own are the same.
 * - `contributions`: the share of each tool, by tool key, as its `descendre` returned it.
 * - `fichiers`: the files of the media library the session may show BY KEY, each once: those the scenes list, and those no
 *   scene lists (the portrait of a participant, of a sheet). Without it a key outside a scene has no bytes on the device.
 * - `portraits`: whose picture is which file: under the key of a participant, or of a lore sheet, the key of a line of
 *   `fichiers`. The two never meet: the key of a participant has a dot, the key of a sheet has none. Whoever has no picture is
 *   not in it. Optional, so that a package already on a device still reads; the server always writes it.
 * - `univers`: its name, which the waiting screen of the players bears. Optional, for the same reason as `portraits`.
 * - Under a lease the app writes the journal and the states, nothing else: all the rest is read only (§ 1.2).
 */
export const schemaPaquet = z.strictObject({
  version_format: z.literal(VERSION_FORMAT),
  version_kanevas: z.string().min(1).max(32),
  empreinte: schemaEmpreinte,
  seance: schemaEnteteSeance,
  univers: z.strictObject({ nom: z.string().min(1).max(200) }).optional(),
  scenarios: z.array(schemaScenarioSeance),
  scenes: z.array(schemaScenePaquet),
  elements: z.array(schemaElementPaquet),
  participants: z.array(schemaParticipantPaquet),
  reserve: z.array(schemaReserve),
  modules: z.array(schemaVersionModule),
  etats: z.record(schemaEspace, schemaEtatPaquet),
  journal: z.strictObject({ dernier_rang: z.int().min(0), entrees: z.array(schemaLigneJournalPaquet) }),
  contributions: z.record(z.string(), z.unknown()),
  artefacts: z.array(z.strictObject({
    cle: cleCourte, media: schemaSha256,
    manifeste: z.record(z.string(), z.unknown()), contenu: z.array(schemaFichierArtefact),
  })),
  fichiers: z.array(schemaFichierPaquet),
  portraits: z.record(cleFiche, cleFiche).optional(),
  medias: z.array(schemaMediaPaquet),
  manques: z.array(schemaManque),
});
/** The package of a session (§ 11.2). */
export type Paquet = z.infer<typeof schemaPaquet>;

/**
 * The JSON schema published with the contract (§ 11.2 « publié avec son schéma JSON »): the one of the zod above, under its
 * id. The app validates a package against it. The file of examples the same sentence asks for is NOT here: it comes with
 * the example session.
 */
export const schemaJsonPaquet: Record<string, unknown> = { $id: ID_SCHEMA_PAQUET, ...z.toJSONSchema(schemaPaquet) };

/** The fields of a package its print leaves out (§ 11.2): otherwise each release would make every package stale. */
export const HORS_EMPREINTE = ['empreinte', 'version_kanevas'] as const;

/**
 * The body that takes a lease (§ 11.1 `POST …/bail`): the print of the package downloaded, the name of the device, and the
 * modules of the page. Refusals: `seance_non_ouverte`, `paquet_perime`, `page_perimee`, `seance_emportee`.
 */
export const schemaBailDemande = z.strictObject({
  empreinte: schemaEmpreinte,
  appareil: z.string().max(120),
  modules: z.array(schemaVersionModule).min(1),
});
/** What a device sends to take the pen of a session (§ 11.1). */
export type BailDemande = z.infer<typeof schemaBailDemande>;

/**
 * A lease as the server tells it (§ 11.1, table `seance_baux`): `bail` is its pen, the name the upload gives back.
 * `depuis_rang` is the last rank of the journal when it was taken; `dernier_n` the last `n` the server filed under it.
 */
export const schemaBail = z.strictObject({
  bail: schemaPlume,
  appareil: z.string().max(120),
  statut: z.enum(STATUTS_BAIL),
  depuis_rang: z.int().min(0),
  dernier_n: z.int().min(0),
  pris_le: z.iso.datetime({ offset: true }),
  rendu_le: z.iso.datetime({ offset: true }).nullable(),
});
/** A lease: which device holds, or held, the pen (§ 11.1). */
export type Bail = z.infer<typeof schemaBail>;

/**
 * The refusals of the take-away gestures (§ 11.1, § 11.5), with the HTTP status the door answers.
 *
 * `seance_emportee` (§ 11.1 « `423`, avec l'appareil et depuis quand »): the answer carries the code ONLY. The screen that
 * receives it reads the session again and shows `bail.appareil` and `bail.pris_le` of `schemaSeanceLue` (`portes.ts`).
 *
 * `seance_non_ouverte`: only an open session is taken away (opening it reads the sheets, which a device cannot do).
 */
export const REFUS_EMPORT = {
  seance_non_ouverte: 409,
  paquet_perime: 409,
  page_perimee: 409,
  seance_emportee: 423,
  seance_perimee: 409,
} as const;
/** The code of a refusal of the take-away gestures (§ 11.1, § 11.5). */
export type RefusEmport = keyof typeof REFUS_EMPORT;

/**
 * One slice of an upload (§ 11.4 `PUT …/remontee`), under 8 MiB. `entree` and `public` are the TEXTS the app filed: it
 * sends back exactly what it stored, and the server compares by canonical JSON. `empreintes` are the prints of the states
 * taken after entry `apres_n`. With the last slice (`fin: true`) the app also sends its state documents, as texts.
 *
 * A played game is never refused: a body that does not fit this schema is still filed, as an orphan; the only refusal of
 * substance is a body that is not JSON.
 */
export const schemaRemontee = z.strictObject({
  version_format: z.literal(VERSION_FORMAT),
  bail: schemaPlume,
  empreinte_paquet: schemaEmpreinte,
  depuis_n: z.int().min(0),
  entrees: z.array(z.strictObject({ n: z.int().min(1), entree: z.string(), public: z.string().nullable() })),
  empreintes: z.strictObject({ apres_n: z.int().min(0), etats: z.record(schemaEspace, z.string().min(1)) }).optional(),
  etats: z.record(schemaEspace, z.string()).optional(),
  fin: z.boolean(),
});
/** One slice of what a device played, brought back (§ 11.4). */
export type Remontee = z.infer<typeof schemaRemontee>;

/** Where the server filed the entries of an upload (§ 11.4): after the session's journal, in a branch, in an orphan. */
export const RANGEMENTS = ['seance', 'branche', 'orphelin'] as const;
/** Where an upload was filed (§ 11.4). */
export type Rangement = (typeof RANGEMENTS)[number];

/**
 * The two warnings the model names (§ 11.4): a same id with another content, a state print that differs. The code of a
 * warning stays an open text: the control replay adds its own.
 */
export const AVERTISSEMENTS_REMONTEE = ['entree_differente', 'etat_divergent'] as const;

/**
 * The answer to a slice (§ 11.4): how many entries were received, already known (`inchangees`), filed but not folded
 * (`non_pliees`); `dernier_n` is the last `n` the server holds, from which the app sends the rest. A warning is never a
 * correction.
 */
export const schemaRemonteeReponse = z.strictObject({
  bail: schemaPlume,
  rangees_en: z.enum(RANGEMENTS),
  recues: z.int().min(0),
  inchangees: z.int().min(0),
  non_pliees: z.int().min(0),
  dernier_n: z.int().min(0),
  avertissements: z.array(z.strictObject({
    code: z.string().min(1).max(64),
    espace: schemaEspace.optional(),
    entree: z.string().optional(),
    detail: z.string(),
  })),
});
/** What the server answers to a slice of an upload (§ 11.4). */
export type RemonteeReponse = z.infer<typeof schemaRemonteeReponse>;

/**
 * The origin of a branch or of an orphan journal (§ 11.4, column `seance_journaux.origine`):
 * `<session key>:<pen>:<print of the package>`.
 */
export const origineJournal = (cleSeance: string, plume: string, empreintePaquet: string): string =>
  `${cleSeance}:${plume}:${empreintePaquet}`;

/** The columns of `seance_entrees` an unreadable entry still needs (§ 2.3, table 8): all are required by the base. */
export interface RepliEntreeIllisible { id: string; plume: string; sorte: string; le: string; entree: string; pliee: 0; refus: string }

/**
 * Whether the text of an uploaded entry reads as an entry (§ 11.4, step 3): JSON, and the envelope of `schemaEntree`.
 */
export function entreeLisible(texte: string): boolean {
  try { return schemaEntree.safeParse(JSON.parse(texte)).success; } catch { return false; }
}

/**
 * The fallback that files an entry whose envelope cannot be read (§ 11.4, step 3 « l'entrée reste rangée », against § 2.3
 * where `entree` must be JSON and `sorte` and `le` are required). A played game is never refused, so the row is written
 * with:
 *
 * - `id`: `<pen of the lease>.<n>`, the id the upload gave its place; `plume`: the pen of the lease;
 * - `sorte`: the reserved `table/socle:illisible`, whatever the text says;
 * - `le`: the hour the server RECEIVED it (the caller's clock: this file reads none);
 * - `entree`: the text received when it is JSON, otherwise that text encoded as a JSON string;
 * - `pliee`: 0, and `refus`: why.
 *
 * The row is never folded and never rewritten. The journal reads it as its unreadable case (`schemaLigneJournal`).
 */
export function repliEntreeIllisible(d: { bail: string; n: number; texte: string; recuLe: string; refus: string }): RepliEntreeIllisible {
  let json = true;
  try { JSON.parse(d.texte); } catch { json = false; }
  return {
    id: `${d.bail}.${d.n}`, plume: d.bail, sorte: SORTE_ILLISIBLE, le: d.recuLe,
    entree: json ? d.texte : JSON.stringify(d.texte), pliee: 0, refus: d.refus.slice(0, 500),
  };
}
