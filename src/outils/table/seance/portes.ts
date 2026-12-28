import { z } from 'zod';

import { MAX_COMMANDES_JOUEUR, MAX_COMMANDES_LOT, MOTIF_CLE_MODULE, schemaCommandeEnvoyee, schemaCommandeJoueur } from './contrat.js';
import { MOTIFS_NE_COMPTE_PLUS, schemaEspace } from './ecarts.js';
import { MOTIF_NOM_TIRE, MOTIF_SORTE, schemaEntree, schemaPartPublique, schemaPartRecue, schemaPid } from './entree.js';
import { schemaFichierArtefact } from './manifeste.js';
import {
  OUVERTURES_SEANCE, schemaBail, schemaElementPaquet, schemaEmpreinte, schemaEnteteSeance, schemaManque, schemaParticipantPaquet,
  schemaScenarioSeance,
} from './paquet.js';
import { LECTURES_SON, schemaGainDb, schemaVueTable } from './types-fil.js';

/**
 * The shapes of the routes of the session (session model § 7.8, § 3.8, § 10.2, § 11.5): what each one reads in its body
 * and what it answers. One service function, three doors: the screen (`/api/univers/:id/outils/table/seance`), the token
 * (`/api/v1/…`) and MCP read the same zod.
 *
 * The session parameter is `:cle`, never `:sid`. A read is never a POST, and no GET writes. The package, the lease and
 * the upload are in `paquet.ts`; the view of the players' screen is `schemaVueTable` in `types-fil.ts`.
 */

/** The key of a session, of a scene: bounded as its column, safe in an address. */
const cleCourte = z.string().min(1).max(64).regex(/^[a-z0-9][a-z0-9-]*$/);
/** The key of a lore sheet or of one of its sections. */
const cleFiche = z.string().min(1).max(200);
/** The version a writer read, given back so that a stale write is refused (§ 11.5). */
const versionLue = z.int().min(1);

/** The address prefix of every route below, on the screen door; `:id` is the universe (§ 10.1). */
export const RACINE_SEANCE = '/api/univers/:id/outils/table/seance';
/** The same prefix on the token door (§ 10.1). */
export const RACINE_SEANCE_JETON = '/api/v1/univers/:id/outils/table/seance';

/**
 * `PUT /seances/:cle` (§ 7.8): creates the session, or changes its header. Without `version_lue` it creates; with it, it
 * changes the header read at that version. The status is not here: opening and closing are entries of the journal.
 */
export const schemaSeancePoser = z.strictObject({
  titre: z.string().min(1).max(200),
  serie: z.string().max(200).optional(),
  ouverture: z.enum(OUVERTURES_SEANCE).optional(),
  version_lue: versionLue.optional(),
});
/** The body that creates a session or changes its header (§ 7.8). */
export type SeancePoser = z.infer<typeof schemaSeancePoser>;

/**
 * A session as a list or a read returns it (§ 7.8 `GET /seances`): its header, when it was opened and closed, and the
 * lease that holds it, `null` when none is active.
 *
 * `bail` is also how a screen explains a `423 seance_emportee` (§ 11.1 « avec l'appareil et depuis quand »): the refusal
 * carries its code only, and the screen reads the session again to show `bail.appareil` and `bail.pris_le`.
 */
export const schemaSeanceLue = schemaEnteteSeance.extend({
  ouverte_le: z.iso.datetime({ offset: true }).nullable(),
  close_le: z.iso.datetime({ offset: true }).nullable(),
  bail: schemaBail.nullable(),
});
/** A session, read (§ 7.8). */
export type SeanceLue = z.infer<typeof schemaSeanceLue>;

/** `GET /seances` (§ 7.8): the sessions of the universe, by cursor. */
export const schemaSeancesLues = z.strictObject({ seances: z.array(schemaSeanceLue), curseur: z.string().nullable() });

/**
 * `PUT /seances/:cle/scenarios` (§ 7.8, § 1.1): the scenarios the session plays, IN ORDER. The first is the main one and
 * has no prefix; every other one needs a prefix, put before the keys of its elements.
 */
export const schemaScenariosPoser = z.strictObject({
  version_lue: versionLue,
  scenarios: z.array(z.strictObject({
    fiche: cleFiche,
    prefixe: z.string().regex(/^[a-z][a-z0-9-]{0,23}$/).optional(),
  })).max(16),
});

/**
 * `PUT /seances/:cle/scenes` (§ 7.8, § 1.1): the scenes the session cites, in order. A scene is a section of one of the
 * session's scenarios (`fiche` and `section`, both or neither); without them it has no prepared text.
 */
export const schemaScenesPoser = z.strictObject({
  version_lue: versionLue,
  scenes: z.array(z.strictObject({
    cle: cleCourte,
    titre: z.string().min(1).max(200),
    fiche: cleFiche.optional(),
    section: cleFiche.optional(),
  }).refine((s) => (s.fiche === undefined) === (s.section === undefined), { message: 'fiche and section go together' })).max(200),
});

/**
 * `PUT /seances/:cle/participants` (§ 7.8): who is expected, before the opening. `genre` is a kind a tool declared and
 * `source` the durable identity its contribution understands; the opening turns each into a start (§ 4.2). Once open, a
 * participant enters by an entry (`table/socle:participant_ajouter`), not by this route.
 */
export const schemaParticipantsPoser = z.strictObject({
  version_lue: versionLue,
  participants: z.array(z.strictObject({
    genre: z.string().min(1).max(64),
    source: z.string().min(1).max(200),
    nom: z.string().min(1).max(200).optional(),
  })).max(200),
});

/**
 * `PUT /seances/:cle/participants/:participant/confie` (§ 10.2): hands a participant to an account for this session, or
 * takes it back (`null`). A right, written by the service alone: never an entry, never replayed, never uploaded.
 */
export const schemaConfier = z.strictObject({ compteId: z.int().min(1).nullable() });

/**
 * One element as a batch writes it (§ 7.3, § 7.8): its key, its genre, the section that carries it (absent: none), its
 * place, the shape of its data and the data, checked by the strict schema of the genre. The key is lower-case letters,
 * digits and hyphens: no dot, since a dot joins the prefix of a scenario to the key in the play state (`<prefix>.<key>`).
 *
 * `version_lue` (§ 11.5, § 7.8 « écriture avec `version_lue` ») is the `version` the writer read of THIS element. Absent:
 * a creation, or a replayable batch write that asks for no guard. Present: the element is refused when its version has
 * moved, and counted in `refusees` of the report; the other elements of the batch are written.
 *
 * An element that opens an episode is also refused when its keys would not fit (`clesEpisodeTropLongues`, `contrat.ts`).
 */
export const schemaElementPose = z.strictObject({
  cle: cleCourte,
  genre: z.string().min(1).max(64),
  section: cleFiche.optional(),
  position: z.int().min(0).optional(),
  forme: z.int().min(1),
  donnees: z.record(z.string(), z.unknown()),
  version_lue: versionLue.optional(),
});
/** One element of preparation, as written (§ 7.8). */
export type ElementPose = z.infer<typeof schemaElementPose>;

/**
 * `PUT /scenarios/:fiche/elements?lot=` and `PUT /seances/:cle/elements?lot=` (§ 7.8): by key, replayable; NOTHING is
 * deleted by omission.
 *
 * `empreinte` (§ 11.5 « empreinte de la liste pour l'import par lot ») is the print of the LIST as the read returned it
 * (`schemaElementsLus.empreinte`). Present and stale: the whole batch is refused (`409`), nothing is written. Absent: no
 * guard on the list.
 */
export const schemaElementsPoser = z.strictObject({
  elements: z.array(schemaElementPose).min(1).max(500),
  empreinte: schemaEmpreinte.optional(),
});
/** The refusal of a batch of elements whose list print is no longer the current one (§ 11.5): `409`. */
export const REFUS_ELEMENTS_PERIMES = 'elements_perimes';

/** The counters of a batch, in the words of the import batches: created, updated, unchanged, refused (§ 7.8). */
export const schemaRapportElements = z.strictObject({
  creees: z.int().min(0),
  mises_a_jour: z.int().min(0),
  inchangees: z.int().min(0),
  refusees: z.int().min(0),
  refus: z.array(z.strictObject({ cle: z.string(), code: z.string(), champ: z.string().optional(), message: z.string() })),
});
/** What a batch of elements answers (§ 7.8). */
export type RapportElements = z.infer<typeof schemaRapportElements>;

/**
 * `GET /scenarios/:fiche/elements` and `GET /seances/:cle/elements` (§ 7.8): the elements, migrated, each with its
 * `version`, and the print of the whole list (§ 11.5), which a batch write gives back in `empreinte`.
 */
export const schemaElementsLus = z.strictObject({ elements: z.array(schemaElementPaquet), empreinte: schemaEmpreinte });

/**
 * A scene of the preparation read online (§ 7.8 `GET /seances/:cle/preparation`): the rendered HTML, its sounds and its
 * files. Each is fetched at `adresse`: a GET hashes nothing, the print of a medium belongs to the package.
 */
export const schemaScenePreparation = z.strictObject({
  cle: cleCourte,
  position: z.int().min(0),
  titre: z.string().min(1).max(200),
  section: cleFiche.nullable(),
  html: z.string(),
  sons: z.array(z.strictObject({
    cle: cleFiche, adresse: z.string().min(1), lecture: z.enum(LECTURES_SON), boucle: z.boolean(), gain_db: schemaGainDb,
  })),
  fichiers: z.array(z.strictObject({ cle: cleFiche, adresse: z.string().min(1), nom: z.string() })),
});

/**
 * `GET /seances/:cle/preparation` (§ 7.8): everything at once. GM outside player mode, and nobody else: for any other
 * reader the elements do not exist.
 */
export const schemaPreparation = z.strictObject({
  seance: schemaSeanceLue,
  scenarios: z.array(schemaScenarioSeance),
  scenes: z.array(schemaScenePreparation),
  elements: z.array(schemaElementPaquet),
  participants: z.array(schemaParticipantPaquet),
  manques: z.array(schemaManque),
});
/** The whole preparation of a session, read online (§ 7.8). */
export type Preparation = z.infer<typeof schemaPreparation>;

/** `GET /seances/:cle/manques` (§ 7.8): what would keep from playing. */
export const schemaManquesLus = z.strictObject({ manques: z.array(schemaManque) });

/** `PUT /artefacts/:cle` (§ 7.8): names the archive of the media library, by the key of its file. */
export const schemaArtefactPoser = z.strictObject({ fichier: cleFiche, version_lue: versionLue.optional() });

/** An animated display as read (§ 7.8 `GET /artefacts`, table `seance_artefacts`): its manifest and the files of its archive. */
export const schemaArtefactLu = z.strictObject({
  cle: cleCourte,
  fichier: cleFiche,
  forme: z.int().min(1),
  manifeste: z.record(z.string(), z.unknown()),
  contenu: z.array(schemaFichierArtefact),
  version: z.int().min(1),
});
/** `GET /artefacts` (§ 7.8). */
export const schemaArtefactsLus = z.strictObject({ artefacts: z.array(schemaArtefactLu) });

/**
 * The query of `GET /seances/:cle/journal` as a GM or an agent sends it (§ 3.8): by cursor (`apres`, a rank), filtered by
 * evening, scene, episode, kind. Query values come as texts.
 *
 * `journal` (§ 3.8 « Une branche ou un orphelin se lit par la même porte ») is the id of an ANNEX journal, as
 * `schemaJournalAnnexe.id` gives it. Absent: the journal of the session.
 */
export const schemaJournalDemande = z.strictObject({
  apres: z.string().regex(/^[0-9]{1,15}$/).optional(),
  soiree: z.string().regex(/^[1-9][0-9]{0,5}$/).optional(),
  scene: z.string().min(1).max(64).optional(),
  episode: z.string().min(1).max(64).optional(),
  sorte: z.string().max(128).regex(MOTIF_SORTE).optional(),
  journal: z.string().regex(/^[1-9][0-9]{0,14}$/).optional(),
});

/**
 * The query of the journal as a PLAYER sends it (§ 10.4): a request of its own. The cursor `apres` is the `ref` of the last
 * part read, never a rank. No filter: a filter by scene, episode or kind would name what a player may not know exists.
 */
export const schemaJournalDemandeJoueur = z.strictObject({ apres: z.string().regex(MOTIF_NOM_TIRE).optional() });

const ligneLue = z.strictObject({
  rang: z.int().min(1),
  entree: schemaEntree,
  compte: z.boolean(),
  pourquoi: z.enum(MOTIFS_NE_COMPTE_PLUS).nullable(),
  noms: z.record(z.string(), z.string()),
  phrase: z.string(),
});
const ligneIllisible = z.strictObject({
  rang: z.int().min(1),
  illisible: z.literal(true),
  entree: z.unknown(),
  refus: z.string().max(500),
  recu_le: z.iso.datetime({ offset: true }),
});
/**
 * One line of the journal as the GM or an agent reads it (§ 3.8), one of two cases.
 *
 * - The entry reads: the entry, whether it COUNTS (else why), the names of the participants it cites, and its sentence,
 *   made by the module's `dire`.
 * - The entry is UNREADABLE (§ 11.4, step 3: an uploaded entry whose envelope fails its schema stays filed): `illisible`,
 *   the entry AS STORED (any JSON; a text when what came was not JSON), the `refus` that says why it was not folded, and
 *   when it was received. It never counts, cites nobody and has no sentence: none of these fields is made up.
 *
 * Reading the journal never fails nor hides a row because of one unreadable entry.
 */
export const schemaLigneJournal = z.union([ligneLue, ligneIllisible]);
/** One line of the journal, read (§ 3.8). */
export type LigneJournal = z.infer<typeof schemaLigneJournal>;

/** `GET /seances/:cle/journal` (§ 3.8): the lines, and the cursor of the next page, `null` at the end. */
export const schemaJournalLu = z.strictObject({ lignes: z.array(schemaLigneJournal), curseur: z.string().nullable() });

/**
 * What a player reads of the journal (§ 10.4): parts AS RECEIVED (`schemaPartRecue`), in order, NEVER the stored public
 * part, the entry, its rank, its id nor its exact time. The service picks, for each entry, the reader's `soi` part or
 * else the part of the table, and leaves out an entry that has neither. The cursor is the `ref` of the last part read.
 */
export const schemaJournalJoueur = z.strictObject({ parts: z.array(schemaPartRecue), curseur: z.string().regex(MOTIF_NOM_TIRE).nullable() });

/** The kinds of an annex journal (§ 11.4): a branch, an orphan. */
export const GENRES_JOURNAL_ANNEXE = ['branche', 'orphelin'] as const;

/**
 * An annex journal as the list returns it (§ 11.4, table `seance_journaux`): what a device played and that could not go
 * after the journal of the session. `origine` is `<session key>:<pen>:<print of the package>`. `regle_le` is `null` until
 * the GM marks it settled; a session cannot be deleted while one of its branches is not (§ 2.3).
 */
export const schemaJournalAnnexe = z.strictObject({
  id: z.int().min(1),
  genre: z.enum(GENRES_JOURNAL_ANNEXE),
  origine: z.string().max(200),
  dernier_rang: z.int().min(0),
  cree_le: z.iso.datetime({ offset: true }),
  regle_le: z.iso.datetime({ offset: true }).nullable(),
});
/** An annex journal of a session (§ 11.4). */
export type JournalAnnexe = z.infer<typeof schemaJournalAnnexe>;

/** `GET /seances/:cle/journaux` (§ 11.4): the branches and the orphans of the session, oldest first. GM outside player mode. */
export const schemaJournauxAnnexesLus = z.strictObject({ journaux: z.array(schemaJournalAnnexe) });

/**
 * `GET /seances/:cle/journaux/:journal` (§ 11.4 « Le MJ voit les deux journaux et les deux états »): the annex journal and the
 * state documents its device sent with the last slice, by space, kept as they came (`seance_journaux.etats`), `null`
 * when none came. Its entries are read by the door of the journal, with the parameter `journal`.
 */
export const schemaJournalAnnexeLu = schemaJournalAnnexe.extend({ etats: z.record(z.string(), z.unknown()).nullable() });

/**
 * `PUT /seances/:cle/journaux/:journal/regle` (§ 11.4): the GM marks a branch settled, or takes the mark back. A branch
 * is never folded into the living session: the GM takes over by hand what they want to keep, then settles it.
 */
export const schemaJournalRegler = z.strictObject({ regle: z.boolean() });

/**
 * `POST /seances/:cle/commandes` (§ 11.5): a batch of commands, all or nothing. `geste` is a token drawn by the client:
 * sent twice, the batch is ANSWERED a second time, not replayed. `attendus` gives, per space, the version the sender saw:
 * a stale one is refused (`seance_perimee`); without it the command is relative and passes. `423 seance_emportee` under a lease.
 */
export const schemaLotCommandes = z.strictObject({
  geste: z.string().min(8).max(40),
  attendus: z.record(schemaEspace, z.int().min(1)).optional(),
  commandes: z.array(schemaCommandeEnvoyee).min(1).max(MAX_COMMANDES_LOT),
});
/** A batch of commands of a GM (§ 11.5). */
export type LotCommandes = z.infer<typeof schemaLotCommandes>;

/** The batch of a player (§ 10.3): ten commands at most, no expected version, each a `schemaCommandeJoueur`. */
export const schemaLotCommandesJoueur = z.strictObject({
  geste: z.string().min(8).max(40),
  commandes: z.array(schemaCommandeJoueur).min(1).max(MAX_COMMANDES_JOUEUR),
});

/**
 * What a GM receives for a batch (§ 5.1): the entries filed, each with its rank and its public part, and the new version of
 * every state document touched.
 */
export const schemaLotReponse = z.strictObject({
  entrees: z.array(z.strictObject({ rang: z.int().min(1), entree: schemaEntree, public: schemaPartPublique.nullable() })),
  versions: z.record(schemaEspace, z.int().min(1)),
});
/** The answer to a GM's batch (§ 5.1). */
export type LotReponse = z.infer<typeof schemaLotReponse>;

/** What a player receives for a batch, and nothing else (§ 5.1, § 10.3): no rank, no version, no entry id. */
export const schemaLotReponseJoueur = z.strictObject({ ok: z.literal(true) });

/**
 * What ONE module shows a player in addition (§ 8.2 `vuePour`): the module, the `pid` of the participant it is about
 * (`qui`, absent for an episode), and the data the module made, drawn by the component its tool registers.
 */
export const schemaVuePour = z.strictObject({
  module: z.string().regex(MOTIF_CLE_MODULE),
  qui: schemaPid.optional(),
  donnees: z.unknown(),
});

/**
 * `GET /seances/:cle/vue` (§ 8.3): the view built for this reader, and what each module shows them IN ADDITION for the
 * participants they hold (`vuePour`). `pour` is a LIST indexed by what the reader may know (`{ module, qui?, donnees }`),
 * never by a space: a space carries the key of a participant or of an episode, which may name a secret (§ 8.2). `pour` is
 * never sent to the table's screen.
 */
export const schemaVueLue = z.strictObject({
  vue: schemaVueTable,
  pour: z.array(schemaVuePour).optional(),
});
/** The view a reader receives online (§ 8.3). */
export type VueLue = z.infer<typeof schemaVueLue>;

/** The MCP tools of the session (§ 7.8). None plays: an agent prepares and reads back, it does not lead. */
export const OUTILS_MCP_SEANCE = [
  'seance_lister', 'seance_lire', 'seance_poser', 'seance_composer',
  'seance_elements_lire', 'seance_element_poser', 'seance_element_retirer', 'seance_manques',
  'seance_artefact_poser', 'seance_journal_lire',
] as const;
