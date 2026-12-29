import { z } from 'zod';

import { MAX_COMMANDES_JOUEUR, MAX_COMMANDES_LOT, MOTIF_CLE_MODULE, schemaCommandeEnvoyee, schemaCommandeJoueur } from './contrat.js';
import { MOTIFS_NE_COMPTE_PLUS, schemaEspace } from './ecarts.js';
import { MOTIF_NOM_TIRE, MOTIF_SORTE, schemaCleParticipant, schemaEntree, schemaPartPublique, schemaPartRecue, schemaPid } from './entree.js';
import { schemaFichierArtefact } from './manifeste.js';
import {
  OUVERTURES_SEANCE, schemaBail, schemaElementPaquet, schemaEmpreinte, schemaEnteteSeance, schemaManque, schemaParticipantPaquet,
  schemaPlume, schemaReserve, schemaScenarioSeance, schemaVersionModule,
} from './paquet.js';
import { LECTURES_SON, schemaGainDb, schemaVueTable } from './types-fil.js';

export { schemaReportEcrire, schemaReportLu } from './report.js';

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

/**
 * A session among the others, to choose from. For the GM: `image`, the address of the picture that stands for it (never one marked
 * as a surprise; the scenario's when no scene has one), and `arret`, the scene it stopped at. Both absent for a player.
 */
export const schemaSeanceListee = schemaSeanceLue.extend({
  image: z.string().nullable().optional(),
  arret: z.strictObject({ rang: z.int().min(1), titre: z.string() }).nullable().optional(),
});
/** A session of the list (§ 7.8). */
export type SeanceListee = z.infer<typeof schemaSeanceListee>;

/** `GET /seances` (§ 7.8): the sessions of the universe, by cursor. */
export const schemaSeancesLues = z.strictObject({ seances: z.array(schemaSeanceListee), curseur: z.string().nullable() });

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
 *
 * `fiche` is the key of the scenario sheet the scene comes from, as `PUT …/scenes` takes it: a page that writes the list
 * again gives it back without guessing it from a prefix. `null` when the scene has no text, or when its sheet is gone.
 *
 * `section` is the BARE key of the section in that sheet, as `PUT …/scenes` takes it too. The elements, the thread and the
 * package name a section of an annex scenario behind the prefix of its scenario: `sectionEnSeance` gives that name.
 */
export const schemaScenePreparation = z.strictObject({
  cle: cleCourte,
  position: z.int().min(0),
  titre: z.string().min(1).max(200),
  fiche: cleFiche.nullable(),
  section: cleFiche.nullable(),
  html: z.string(),
  sons: z.array(z.strictObject({
    cle: cleFiche, nom: z.string(), adresse: z.string().min(1), lecture: z.enum(LECTURES_SON), boucle: z.boolean(), gain_db: schemaGainDb,
  })),
  fichiers: z.array(z.strictObject({ cle: cleFiche, adresse: z.string().min(1), nom: z.string() })),
});

/**
 * The key of a section as a session names it (`schemaElementPaquet.section`, `schemaScenePaquet.section`): bare in the main
 * scenario, whose prefix is empty; behind the prefix in an annex one, unless the name would not fit.
 */
export const nomDeSection = (prefixe: string, cle: string): string =>
  prefixe === '' || prefixe.length + 1 + cle.length > 200 ? cle : `${prefixe}.${cle}`;

/** The name the elements give to the section of a scene of `schemaPreparation`; `null` when the scene has no text. */
export const sectionEnSeance = (
  scenarios: readonly { fiche: string | null; prefixe: string }[], scene: { fiche: string | null; section: string | null },
): string | null =>
  (scene.section === null ? null : nomDeSection(scenarios.find((s) => s.fiche !== null && s.fiche === scene.fiche)?.prefixe ?? '', scene.section));

/**
 * A participant of the preparation read online: as the package lists it, and WHO HOLDS IT for this session. `confie` is the
 * account the GM handed it to (`PUT …/participants/:participant/confie`, § 10.2), `null` when it was handed to nobody. The
 * link of a sheet to its player is not said here: it belongs to the tool.
 *
 * `source` is the durable identity, as `PUT …/participants` takes it with `genre`: a page that writes the list again gives it
 * back. `null` for someone who entered during the play from no sheet. `portrait` is the ADDRESS of their picture, `null`
 * without one.
 */
export const schemaParticipantPreparation = schemaParticipantPaquet.extend({
  source: z.string().min(1).max(200).nullable(),
  confie: z.int().min(1).nullable(),
  portrait: z.string().min(1).nullable(),
});

/** A lore sheet the preparation cites: its name for the GM, and the ADDRESS of its illustration, `null` without one. */
export const schemaFichePreparation = z.strictObject({ nom: z.string(), portrait: z.string().min(1).nullable() });

/**
 * `GET /seances/:cle/preparation` (§ 7.8): everything at once. GM outside player mode, and nobody else: for any other
 * reader the elements do not exist. `reserve` is who may walk in without notice (§ 4.2), each with a start ready to play:
 * the same lines as `GET /seances/:cle/reserve`. `fiches` holds each lore sheet an element cites, under the key it is cited
 * by; one that does not exist is not there, it is in `manques`. `fichiers` holds the PORTRAITS the reserve and the elements name
 * by the key of a file, which no scene lists: without them someone who is not in the session yet has no face.
 */
export const schemaPreparation = z.strictObject({
  seance: schemaSeanceLue,
  scenarios: z.array(schemaScenarioSeance),
  scenes: z.array(schemaScenePreparation),
  elements: z.array(schemaElementPaquet),
  participants: z.array(schemaParticipantPreparation),
  fiches: z.record(cleFiche, schemaFichePreparation),
  fichiers: schemaScenePreparation.shape.fichiers,
  reserve: z.array(schemaReserve),
  manques: z.array(schemaManque),
});
/** The whole preparation of a session, read online (§ 7.8). */
export type Preparation = z.infer<typeof schemaPreparation>;

/**
 * `GET /seances/:cle/reserve` (§ 4.2): the reserve alone, for a screen that opens « Ajouter quelqu'un » without reading
 * the whole preparation again. GM outside player mode.
 */
export const schemaReserveLue = z.strictObject({ reserve: z.array(schemaReserve) });
/** The reserve of a session, read online. */
export type ReserveLue = z.infer<typeof schemaReserveLue>;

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
  refus: z.string().max(500).nullable(),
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
 *   made by the module's `dire`. `refus` is `null` for an entry that was folded; for one the server filed WITHOUT folding
 *   it (§ 11.4: it read, and the rules refused it), it is the reason kept with the row. Such an entry never counts, and
 *   `pourquoi` stays `null`: nothing undid it.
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
 * `GET /orphelins` (§ 11.4), at the level of the UNIVERSE: the orphans no session of the server lists, because the session
 * their device played is unknown here (never created, or deleted). Oldest first. GM outside player mode.
 */
export const schemaOrphelinsLus = z.strictObject({ journaux: z.array(schemaJournalAnnexe) });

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
 * `PUT /seances/:cle/direct` (§ 8.1, view of genre `outil`): what the drawing of `module` shows right now. `reglages` is read by the
 * tool alone, as in the command `montrer`.
 */
export const schemaDirect = z.strictObject({ module: z.string().regex(MOTIF_CLE_MODULE), reglages: z.record(z.string(), z.unknown()) });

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

/**
 * One state document as read (§ 4.1, § 11.2 `etats`): the module that owns it, the shape of `etat` TODAY (an older one is
 * brought to it in memory, reading writes nothing), its version (it grows by one at each write: the guard of `attendus`),
 * the state itself and `alerte`, the reason why its module refuses it today (`null` when it accepts it). `etat` is checked
 * by the schema of its module, never here.
 */
export const schemaEtatLu = z.strictObject({
  module: z.string().regex(MOTIF_CLE_MODULE),
  forme: z.int().min(1),
  version: z.int().min(1),
  etat: z.unknown(),
  alerte: z.string().nullable(),
});
/** One state document, read. */
export interface EtatLu<E = unknown> extends Omit<z.infer<typeof schemaEtatLu>, 'etat'> { etat: E }

/** The query of `GET /seances/:cle/etats`: `espaces`, the spaces asked, separated by commas; absent, every space. */
export const schemaEtatsDemande = z.strictObject({ espaces: z.string().min(1).max(8000).optional() });
/**
 * `GET /seances/:cle/etats` (§ 4.1): the state documents by space. A space asked that does not exist is absent from the
 * answer. GM outside player mode; for anyone else the states do not exist (§ 10.1).
 */
export const schemaEtatsLus = z.strictObject({ etats: z.record(schemaEspace, schemaEtatLu) });

/**
 * `GET /seances/:cle/versions`: the ONE light reading that says something changed. The version of every state document
 * (one whose creation was undone included), the version of the header, the pen of the active lease (`null` without one),
 * and a text that changes whenever the preparation does (a print, a counter: compared, never read). GM outside player mode.
 */
export const schemaVersionsLues = z.strictObject({
  versions: z.record(schemaEspace, z.int().min(0)),
  seance: z.int().min(1),
  bail: z.string().nullable(),
  preparation: z.string().max(200),
});
/** What says that something changed. */
export type VersionsLues = z.infer<typeof schemaVersionsLues>;

/**
 * `GET /seances/:cle/jeu`: what the game screen opens with. `role` is `mj` for a GM outside player mode, `joueur` for
 * anyone else the session is open to; `modules` are the rules and shape versions the session is played with.
 */
export const schemaJeuLu = z.strictObject({
  role: z.enum(['mj', 'joueur']),
  seance: schemaSeanceLue,
  scenarios: z.array(schemaScenarioSeance),
  modules: z.array(schemaVersionModule),
});
/** What the game screen opens with. */
export type JeuLu = z.infer<typeof schemaJeuLu>;

/** What a sheet became since the session copied it (§ 11.1): the same, changed, or no longer readable. */
export const FRAICHEURS = ['meme', 'change', 'illisible'] as const;
/**
 * The answer of `GET /seances/:cle/fraicheur`: the lease that holds the session if there is one, and, for each participant that
 * has a sheet its tool can read again, whether refreshing it would change something. An improvised participant is left out.
 */
export const schemaFraicheur = z.strictObject({
  bail: schemaPlume.nullable(),
  participants: z.array(z.strictObject({ cle: schemaCleParticipant, nom: z.string().min(1).max(200), fraicheur: z.enum(FRAICHEURS) })),
});
export type Fraicheur = z.infer<typeof schemaFraicheur>;

/** The two signals of the stream `GET /seances/:cle/flux`: `maj` on opening and at each change, `battement` every 20 s. */
export const SIGNAUX_FLUX = ['maj', 'battement'] as const;

/**
 * EVERY route of the session, under `RACINE_SEANCE` (and the same under `RACINE_SEANCE_JETON`), named once: the server lays
 * them, the page calls them (`adressesSeance` in the page's `http.ts`, held to this table by its test). `corps` is what a
 * write reads, `reponse` what the route answers; a route that answers bytes (a medium, a file, a stream) has neither.
 * The package, the lease and the upload are the last five; their shapes are in `paquet.ts`, the freshness is above.
 */
export const ROUTES_SEANCE = [
  { methode: 'GET', chemin: '/seances', reponse: 'schemaSeancesLues' },
  { methode: 'GET', chemin: '/seances/:cle', reponse: 'schemaSeanceLue' },
  { methode: 'PUT', chemin: '/seances/:cle', corps: 'schemaSeancePoser', reponse: 'schemaSeanceLue' },
  { methode: 'DELETE', chemin: '/seances/:cle' },
  { methode: 'PUT', chemin: '/seances/:cle/scenarios', corps: 'schemaScenariosPoser', reponse: 'schemaSeanceLue' },
  { methode: 'PUT', chemin: '/seances/:cle/scenes', corps: 'schemaScenesPoser', reponse: 'schemaSeanceLue' },
  { methode: 'PUT', chemin: '/seances/:cle/participants', corps: 'schemaParticipantsPoser', reponse: 'schemaSeanceLue' },
  { methode: 'PUT', chemin: '/seances/:cle/participants/:participant/confie', corps: 'schemaConfier' },
  { methode: 'GET', chemin: '/scenarios/:fiche/elements', reponse: 'schemaElementsLus' },
  { methode: 'PUT', chemin: '/scenarios/:fiche/elements', corps: 'schemaElementsPoser', reponse: 'schemaRapportElements' },
  { methode: 'DELETE', chemin: '/scenarios/:fiche/elements/:element' },
  { methode: 'GET', chemin: '/seances/:cle/elements', reponse: 'schemaElementsLus' },
  { methode: 'PUT', chemin: '/seances/:cle/elements', corps: 'schemaElementsPoser', reponse: 'schemaRapportElements' },
  { methode: 'DELETE', chemin: '/seances/:cle/elements/:element' },
  { methode: 'GET', chemin: '/seances/:cle/preparation', reponse: 'schemaPreparation' },
  { methode: 'GET', chemin: '/seances/:cle/reserve', reponse: 'schemaReserveLue' },
  { methode: 'GET', chemin: '/seances/:cle/manques', reponse: 'schemaManquesLus' },
  { methode: 'GET', chemin: '/artefacts', reponse: 'schemaArtefactsLus' },
  { methode: 'PUT', chemin: '/artefacts/:cle', corps: 'schemaArtefactPoser', reponse: 'schemaArtefactLu' },
  { methode: 'DELETE', chemin: '/artefacts/:cle' },
  /** One file of the archive of a display, for the GM: bytes. `*` is the path of the file in the archive. */
  { methode: 'GET', chemin: '/artefacts/:cle/fichiers/*' },
  /** What the game screen opens with. */
  { methode: 'GET', chemin: '/seances/:cle/jeu', reponse: 'schemaJeuLu' },
  /** Query `schemaEtatsDemande`. */
  { methode: 'GET', chemin: '/seances/:cle/etats', reponse: 'schemaEtatsLus' },
  { methode: 'GET', chemin: '/seances/:cle/versions', reponse: 'schemaVersionsLues' },
  /** The stream (`SIGNAUX_FLUX`); `?role=affichage` follows the view of a player, whoever reads. */
  { methode: 'GET', chemin: '/seances/:cle/flux' },
  /** Query `schemaJournalDemande` for a GM, `schemaJournalDemandeJoueur` for a player (who receives `schemaJournalJoueur`). */
  { methode: 'GET', chemin: '/seances/:cle/journal', reponse: 'schemaJournalLu' },
  { methode: 'GET', chemin: '/seances/:cle/journaux', reponse: 'schemaJournauxAnnexesLus' },
  { methode: 'GET', chemin: '/seances/:cle/journaux/:journal', reponse: 'schemaJournalAnnexeLu' },
  { methode: 'PUT', chemin: '/seances/:cle/journaux/:journal/regle', corps: 'schemaJournalRegler', reponse: 'schemaJournalAnnexe' },
  /** The orphans of sessions the server does not know, at the level of the universe. */
  { methode: 'GET', chemin: '/orphelins', reponse: 'schemaOrphelinsLus' },
  /** `schemaLotCommandes` for a GM (answer `schemaLotReponse`), `schemaLotCommandesJoueur` for a player (`schemaLotReponseJoueur`). */
  { methode: 'POST', chemin: '/seances/:cle/commandes', corps: 'schemaLotCommandes', reponse: 'schemaLotReponse' },
  /** What the drawing of a tool shows while the GM moves it: in memory, never journalled. On the session door alone, as the commands. */
  { methode: 'PUT', chemin: '/seances/:cle/direct', corps: 'schemaDirect' },
  /** The view built for the reader; `?role=affichage` forces the view of a player (the table's screen), without `pour`. */
  { methode: 'GET', chemin: '/seances/:cle/vue', reponse: 'schemaVueLue' },
  /** One medium the view names by its token: bytes. */
  { methode: 'GET', chemin: '/seances/:cle/vue/medias/:jeton' },
  /** One file of the display the view shows: bytes. `*` is the path of the file in the archive. */
  { methode: 'GET', chemin: '/seances/:cle/vue/artefacts/:artefact/*' },
  /** What a device takes away (§ 11.2), then whether the sheets it copied changed on the site. */
  { methode: 'GET', chemin: '/seances/:cle/paquet', reponse: 'schemaPaquet' },
  { methode: 'GET', chemin: '/seances/:cle/fraicheur', reponse: 'schemaFraicheur' },
  { methode: 'POST', chemin: '/seances/:cle/bail', corps: 'schemaBailDemande', reponse: 'schemaBail' },
  /** Query `bail` (the pen aimed at) and `rompre=1` (session door only). */
  { methode: 'DELETE', chemin: '/seances/:cle/bail', reponse: 'schemaBail' },
  { methode: 'PUT', chemin: '/seances/:cle/remontee', corps: 'schemaRemontee', reponse: 'schemaRemonteeReponse' },
  /** What the session gives back to the sheets (`report.ts`); online only. */
  { methode: 'GET', chemin: '/seances/:cle/report', reponse: 'schemaReportLu' },
  { methode: 'PUT', chemin: '/seances/:cle/report', corps: 'schemaReportEcrire', reponse: 'schemaLotReponse' },
] as const satisfies readonly { methode: 'GET' | 'PUT' | 'POST' | 'DELETE'; chemin: string; corps?: string; reponse?: string }[];

/** The MCP tools of the session (§ 7.8). None plays: an agent prepares and reads back, it does not lead. */
export const OUTILS_MCP_SEANCE = [
  'seance_lister', 'seance_lire', 'seance_poser', 'seance_composer', 'seance_supprimer',
  'seance_elements_lire', 'seance_element_poser', 'seance_element_retirer', 'seance_manques',
  'seance_artefacts_lister', 'seance_artefact_poser', 'seance_artefact_retirer', 'seance_journal_lire', 'seance_branche_regler',
  'seance_confier', 'seance_report_lire', 'seance_report_ecrire',
] as const;
