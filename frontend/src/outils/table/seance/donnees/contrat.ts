// The contract of the BRIDGE between the page of the session and the app that embeds it (session model § 8.3, § 11.3;
// AD-seance-3). Both sides read this file and its examples (`src/outils/table/seance/exemples/pont/`): the page through
// the zod below, the app through a dated copy of the examples. Version 1.
//
// THE EXAMPLES. One JSON file per message (`pont/<name>.json`, the envelope as posted), per reply (`pont/reponses/<name>.json`,
// the bare object) and per event (`pont/evenements/<name>.json`, the envelope as received). `<name>` is the key of the
// message or the type of the event with hyphens (`nomExemplePont`: `son/tout_couper` -> `son-tout-couper`), then
// `--<variant>` when one key has several examples (`ecrire--repere.json`). A variant of a message is answered by the reply
// of the same name when there is one, else by the reply of its key. The files are generated from the example session by
// `contrat.test.ts`, which also checks them: they tell ONE story (a session taken away, its party, four gestures, the upload).
//
// WHERE THE PAGE LIVES. In the app the built site is served from `kanevas-local://localhost/` (`ORIGINE_LOCALE`), by the
// app itself, with no network. That local scheme serves READS OF BYTES ONLY, by GET and HEAD:
//   - the files of the site; any address without an extension answers `index.html`, in which the app writes the tag
//     `<meta name="kanevas-app" content="mj">` (or `joueurs`): the tag is how the page knows it runs in the app (`BALISE_APP`);
//   - `/_app/medias/<key>`: the bytes of a medium, with byte ranges (`adresseMediaLocale`);
//   - `/_app/artefacts/<key>/<path>`: one file of the archive of an animated display (`adresseArtefactLocale`);
//   - `/healthz`; and `/api/…`, which always answers 404 `hors_ligne` (never 401, on which the site would leave its page).
// EVERYTHING ELSE GOES THROUGH THE BRIDGE: every write (a body posted to a local scheme arrives empty) AND every read of the
// local base — the package, the party, its states, its journal. A read by address was possible; it is refused here because
// the scheme handler cannot tell which frame asks, while the bridge can: an isolated display sees both, and must read neither.
//
// THE ENVELOPE. A message is a flat JSON object `{ "v": 1, "type": "…", …fields }`: the envelope the app already laid, kept
// as it is. The page posts it with `window.webkit.messageHandlers.kanevas.postMessage(message)`, which returns a promise:
//   - it RESOLVES with the reply of that type (a bare object, no envelope: it answers one message);
//   - it REJECTS with an `Error` whose `message` is one code of `REFUS_PONT` (`refusDuPont`).
// The app speaks first through ONE function of the page, `window.__kanevas.recevoir(evenement)`: an event is an envelope
// too. The app accepts a message from the main frame of `kanevas-local://localhost` only, and judges the sender before it
// reads anything.
//
// WHAT CROSSES AS TEXT. The app holds NO rule and reads no entry: an entry, its public part, a state document and a package
// cross the bridge as STRINGS (the JSON text), filed and given back byte for byte. A message itself is plain JSON: no date
// object, no NaN, integers within 64 bits. Every schema is strict: an unknown field is refused, on both sides.
import { z } from 'zod';

import { schemaEspace } from '../../../../../../src/outils/table/seance/ecarts';
import { MOTIF_ID_ENTREE } from '../../../../../../src/outils/table/seance/entree';
import { schemaEmpreinte, schemaPlume, schemaSha256, schemaVersionModule } from '../../../../../../src/outils/table/seance/paquet';
import { LECTURES_SON, schemaVueTable } from '../../../../../../src/outils/table/seance/types-fil';

// ───────────────────────────────────────────────────────── the local address scheme

/** The scheme of the pages embedded in the app. Not `https` (WebKit refuses a handler for a scheme it serves) and not `file`. */
export const SCHEMA_LOCAL = 'kanevas-local';
/** The host of the local pages. It must not change: the page's web storage is attached to the origin. */
export const HOTE_LOCAL = 'localhost';
/** The origin of every local page: `kanevas-local://localhost`. The only sender the bridge accepts, from its main frame. */
export const ORIGINE_LOCALE = `${SCHEMA_LOCAL}://${HOTE_LOCAL}`;

/** The name of the tag the app writes in `index.html`: `<meta name="kanevas-app" content="mj">`. Absent: the page runs on the site. */
export const BALISE_APP = 'kanevas-app';
/**
 * The two doors of the app, the content of the tag: `mj` is the GM's view (it has the bridge and plays the session),
 * `joueurs` the view of the second screen (NO bridge: it receives events and reads media, nothing else).
 */
export const PORTES_APP = ['mj', 'joueurs'] as const;
/** Whose view the page runs in. */
export type PorteApp = (typeof PORTES_APP)[number];

/** The name of the message handler: `window.webkit.messageHandlers.kanevas`. */
export const NOM_PONT = 'kanevas';
/** The name of the object of the page the app calls: `window.__kanevas.recevoir(evenement)`. The page lays it before it posts anything. */
export const NOM_RECEVEUR = '__kanevas';
/** The version of this contract, the field `v` of every message and event. */
export const VERSION_PONT = 1;

/**
 * The address of a medium served by the app, from the root of the local origin. The key depends on the door:
 * - door `mj`: the SHA-256 print of the bytes (64 hexadecimal characters), as the package lists it in `medias`;
 * - door `joueurs`: the TOKEN the view names the medium by. The app serves a token only if the last view pushed
 *   (`joueurs`) cites it, so a mistake of a screen cannot show a hidden medium.
 */
export const adresseMediaLocale = (cle: string): string => `/_app/medias/${encodeURIComponent(cle)}`;

/**
 * The address of one file of the archive of an animated display, from the root of the local origin. `chemin` is the path
 * of the file inside the archive, kept as a path so that the files of an archive find their siblings. The key depends on
 * the door: the SHA-256 print of the archive for `mj`, the key of the display the last view pushed shows for `joueurs`.
 */
export const adresseArtefactLocale = (cle: string, chemin: string): string =>
  `/_app/artefacts/${encodeURIComponent(cle)}/${chemin.split('/').map(encodeURIComponent).join('/')}`;

// ───────────────────────────────────────────────────────────────── refusals

/**
 * Why the app does not take a message. The page's promise is rejected with an `Error` whose `message` is the code.
 *
 * The gate, before anything is read (the four codes the app already laid):
 * - `cadre_refuse`: the sender is not the main frame of the local origin;
 * - `message_invalide`: not an envelope, or a field of the type is missing or of the wrong kind;
 * - `version_inconnue`: `v` is not a version this app knows;
 * - `non_pris_en_charge`: this app does not act on that `type` (an older app, a newer page).
 *
 * The local base:
 * - `perimee`: the party's version is no longer the one the message names; nothing was written;
 * - `partie_inconnue`, `paquet_inconnu`: no such party, no such package on this device;
 * - `partie_existante`: a party of that key exists on another package;
 * - `partie_verrouillee`: the end of the upload was asked, or the lease was given back or broken: the party is read only.
 *
 * The sound:
 * - `media_absent`: the bytes of the medium are not on the device; `son_illisible`: they cannot be decoded.
 *
 * The synchronisation:
 * - `hors_reseau`: the server cannot be reached; `jeton_absent`: no token in the keychain; `jeton_refuse`: the server
 *   refuses the token (expired, revoked, no right); `occupe`: a gesture of synchronisation is already running.
 *
 * - `echec`: the app failed (a full disk, an error of the base). Nothing was written.
 */
export const REFUS_PONT = [
  'cadre_refuse', 'message_invalide', 'version_inconnue', 'non_pris_en_charge',
  'perimee', 'partie_inconnue', 'paquet_inconnu', 'partie_existante', 'partie_verrouillee',
  'media_absent', 'son_illisible',
  'hors_reseau', 'jeton_absent', 'jeton_refuse', 'occupe',
  'echec',
] as const;
/** The code of a refusal of the bridge. */
export type RefusPont = (typeof REFUS_PONT)[number];

/** The code a rejected promise of the bridge carries, `null` when what was thrown is not a refusal of the bridge. */
export function refusDuPont(erreur: unknown): RefusPont | null {
  const texte = typeof erreur === 'string' ? erreur : typeof erreur === 'object' && erreur !== null ? (erreur as { message?: unknown }).message : null;
  return typeof texte === 'string' && (REFUS_PONT as readonly string[]).includes(texte) ? (texte as RefusPont) : null;
}

// ───────────────────────────────────────────────────────────────── shared shapes

const v = z.literal(VERSION_PONT);
/** The id of a universe. */
const univers = z.int().min(1);
/** The key of a session, safe in an address. */
const cleSeance = z.string().min(1).max(64).regex(/^[a-z0-9][a-z0-9-]*$/);
/** A length of fade in seconds: 0 is at once. */
const fondu = z.number().min(0).max(60);
/** A volume of the device, linear, 0 to 1. */
const volume = z.number().min(0).max(1);
/** The id the page gives a playing sound: the key of the sound in the session. */
const idSon = z.string().min(1).max(200);

/**
 * The key of a party: ONE session taken away under ONE lease, on this device. `<universe id>.<session key>.<pen>`, made by
 * `clePartie`: the same lease always gives the same key, so creating a party twice creates it once.
 */
export const schemaClePartie = z.string().max(96).regex(/^[1-9][0-9]{0,14}\.[a-z0-9][a-z0-9-]{0,63}\.[a-z][a-z0-9]{1,11}$/);
/** The key of the party of a session taken away under a lease of pen `plume`. */
export const clePartie = (universId: number, seance: string, plume: string): string => `${universId}.${seance}.${plume}`;

/**
 * The level of a sound in decibels as the app applies it (factor `10^(dB/20)`): any finite number from −60 to 24. It is the
 * gain the session asks (`schemaGainDb`, an integer from −24 to 12) plus the gain of the loudness measure of the sound,
 * already added by the page. The four volumes of the device are apart (`son` / `volume`).
 */
export const schemaGainPont = z.number().min(-60).max(24);

/** Where the lease of a party stands on this device (session model § 11.3, column `statut_bail`). */
export const STATUTS_BAIL_LOCAL = ['actif', 'fin_demandee', 'rendu', 'rompu'] as const;

/** Where a row of the local journal comes from (session model § 11.3): the package, or a gesture played on this device, which is what goes up. */
export const ORIGINES_ENTREE = ['paquet', 'ici'] as const;

/**
 * A party as the local base holds it (session model § 11.3, table `parties`).
 *
 * - `version`: the local counter, 0 at creation, +1 per `ecrire`. One writer: the GM's page.
 * - `plume`: the pen of the lease; the id of an entry written here is `<plume>.<n>`. `dernier_n`: the last `n` written.
 * - `rang_depart`: the last rank of the journal of the package; `dernier_rang`: the last rank filed here.
 * - `rang_remonte`: the last rank the server acknowledged; `a_remonter`: how many entries written here it has not yet.
 * - `statut_bail`: only `actif` writes.
 */
export const schemaPartieLocale = z.strictObject({
  cle: schemaClePartie,
  univers,
  seance: cleSeance,
  plume: schemaPlume,
  empreinte_paquet: schemaEmpreinte,
  version: z.int().min(0),
  dernier_n: z.int().min(0),
  rang_depart: z.int().min(0),
  dernier_rang: z.int().min(0),
  rang_remonte: z.int().min(0),
  a_remonter: z.int().min(0),
  statut_bail: z.enum(STATUTS_BAIL_LOCAL),
});
/** A party of the local base. */
export type PartieLocale = z.infer<typeof schemaPartieLocale>;

/**
 * State documents by space, each as the JSON TEXT of the document. The page writes a document in the shape of the package
 * (`schemaEtatPaquet`: `module`, `forme`, `version`, `etat`, `pli`, `pli_rang`, `depart`, `alerte`) and reads it back with
 * that schema; the app files the text and gives it back, at the upload too.
 */
export const schemaEtatsEnTexte = z.record(schemaEspace, z.string().min(2));

/**
 * One row of the journal to file: its rank, its id (`<pen>.<n>`), the entry and its public part AS TEXTS (`public` is
 * `null` for an entry the GM alone reads). The page checks the texts (`schemaEntree`, `schemaPartPublique`), never the app.
 */
const ligneAEcrire = z.strictObject({
  rang: z.int().min(1),
  n: z.int().min(1),
  id: z.string().regex(MOTIF_ID_ENTREE),
  entree: z.string().min(2),
  public: z.string().nullable(),
});

/** One row of the local journal as read: as filed, with where it comes from. */
export const schemaLigneLocale = z.strictObject({
  rang: z.int().min(1),
  id: z.string().regex(MOTIF_ID_ENTREE),
  entree: z.string().min(2),
  public: z.string().nullable(),
  origine: z.enum(ORIGINES_ENTREE),
});
/** One row of the local journal. */
export type LigneLocale = z.infer<typeof schemaLigneLocale>;

/**
 * A session the device holds, downloaded or taken away.
 *
 * - `empreinte`, `version_format`, `version_kanevas`, `titre`: read by the app in the package.
 * - `medias`: how many media the package lists and how many are on the device, whole. `manques`: how many things the
 *   server said were missing in the preparation. « Prête à jouer » is: every medium present, a lease, a party.
 * - `bail`: the lease AS THE SERVER TOLD IT (the JSON text of `schemaBail`), `null` when the package was only downloaded.
 * - `partie`: the key of the party created on this package, `null` when none: the page then creates it (`creer_partie`).
 */
export const schemaSeanceLocale = z.strictObject({
  univers,
  seance: cleSeance,
  titre: z.string().min(1).max(200),
  empreinte: schemaEmpreinte,
  version_format: z.int().min(1),
  version_kanevas: z.string().min(1).max(32),
  descendu_le: z.iso.datetime({ offset: true }),
  medias: z.strictObject({ attendus: z.int().min(0), presents: z.int().min(0) }),
  manques: z.int().min(0),
  bail: z.string().nullable(),
  partie: schemaClePartie.nullable(),
});
/** A session held by the device. */
export type SeanceLocale = z.infer<typeof schemaSeanceLocale>;

/** One sound the app plays. */
const sonEnCours = z.strictObject({
  id: idSon,
  media: schemaSha256,
  nom: z.string().min(1).max(200),
  lecture: z.enum(LECTURES_SON),
  boucle: z.boolean(),
  gain_db: schemaGainPont,
});
/** The four volumes of the device: the general one and one per way of playing. */
const volumes = z.strictObject({ general: volume, fond: volume, musique: volume, bruitage: volume });
/**
 * What the app plays right now: the reply to `son` / `etat` and the body of the event `son_etat`. `interrompu`: the system
 * took the audio away (a call, another app); the app resumes by itself and says so again.
 */
export const schemaEtatSon = z.strictObject({ sons: z.array(sonEnCours), volumes, interrompu: z.boolean() });
/** What the app plays right now. */
export type EtatSon = z.infer<typeof schemaEtatSon>;

/** The second screen: plugged or not, and its size in points when it is. */
const ecran = z.strictObject({ branche: z.boolean(), largeur: z.int().min(1).nullable(), hauteur: z.int().min(1).nullable() });

// ───────────────────────────────────────────────────────── page → app: the local base

/**
 * `seances`: what the device holds. Reply: the sessions downloaded or taken away, most recent first.
 */
export const schemaSeances = z.strictObject({ v, type: z.literal('seances') });
/** The reply to `seances`. */
export const schemaSeancesReponse = z.strictObject({ seances: z.array(schemaSeanceLocale) });

/**
 * `lire_paquet`: the package of that print, AS THE SERVER GAVE IT (its JSON text). The page checks it (`schemaPaquet`).
 * Refusal: `paquet_inconnu`.
 */
export const schemaLirePaquet = z.strictObject({ v, type: z.literal('lire_paquet'), empreinte: schemaEmpreinte });
/** The reply to `lire_paquet`. */
export const schemaLirePaquetReponse = z.strictObject({ paquet: z.string().min(2) });

/**
 * `supprimer_paquet`: removes a package from the device: its text, and the media no other package lists; with it the party laid
 * on it, its states, its journal and its marks. Nothing happens on the server. Accepted when the package was only downloaded, or
 * when the lease of its party is over (`rendu`, `rompu`) AND nothing is left to bring back (`a_remonter` 0). Otherwise
 * `partie_existante`: what was played here leaves by `remonter` first. Sent twice, it is refused the second time (`paquet_inconnu`).
 */
export const schemaSupprimerPaquet = z.strictObject({ v, type: z.literal('supprimer_paquet'), empreinte: schemaEmpreinte });
/** The reply to `supprimer_paquet`. */
export const schemaSupprimerPaquetReponse = z.strictObject({ ok: z.literal(true) });

/**
 * `creer_partie`: lays the party of a session taken away, in ONE transaction: the row of the party (version 0, lease
 * `actif`), the state documents of the package and the journal of the package (origin `paquet`). The page sends what it
 * cut out of the package; the app reads none of it.
 *
 * - `plume`, `rang_depart` and `dernier_n` come from the lease (`bail`, `depuis_rang` and `dernier_n` of `schemaBail`).
 *   `dernier_n` is the last `n` the SERVER holds for this pen: the party starts from it, so that a device that lost its
 *   base (reinstalled) and takes the same lease again does not number its entries from 1, with ids already given.
 * - `journal`: the WHOLE journal of the package, by increasing rank, each row as texts; its ids are those of other pens.
 *
 * Sent twice with the same key and the same print, it is answered twice and written once. Refusals: `paquet_inconnu`,
 * `partie_existante` (that key on another print).
 */
export const schemaCreerPartie = z.strictObject({
  v,
  type: z.literal('creer_partie'),
  partie: schemaClePartie,
  univers,
  seance: cleSeance,
  empreinte: schemaEmpreinte,
  plume: schemaPlume,
  rang_depart: z.int().min(0),
  dernier_n: z.int().min(0),
  etats: schemaEtatsEnTexte,
  journal: z.array(z.strictObject({
    rang: z.int().min(1),
    id: z.string().regex(MOTIF_ID_ENTREE),
    entree: z.string().min(2),
    public: z.string().nullable(),
  })),
});
/** The reply to `creer_partie`: the version of the party (0 when it was just created). */
export const schemaCreerPartieReponse = z.strictObject({ version: z.int().min(0) });

/**
 * `lire_partie`: the party and EVERY state document it holds, by space, as texts. What the page reads when it opens, and
 * again after its process was ended. Refusal: `partie_inconnue`.
 */
export const schemaLirePartie = z.strictObject({ v, type: z.literal('lire_partie'), partie: schemaClePartie });
/** The reply to `lire_partie`. */
export const schemaLirePartieReponse = z.strictObject({ partie: schemaPartieLocale, etats: schemaEtatsEnTexte });

/**
 * `lire_journal`: the rows of the journal after rank `apres_rang` (0: from the start), by increasing rank, `limite` at
 * most (1 to 500). The page reads on while the last rank read is below `dernier_rang`. Refusal: `partie_inconnue`.
 */
export const schemaLireJournal = z.strictObject({
  v,
  type: z.literal('lire_journal'),
  partie: schemaClePartie,
  apres_rang: z.int().min(0),
  limite: z.int().min(1).max(500),
});
/** The reply to `lire_journal`. */
export const schemaLireJournalReponse = z.strictObject({ entrees: z.array(schemaLigneLocale), dernier_rang: z.int().min(0) });

/**
 * `ecrire`: ONE gesture = ONE message = ONE transaction (session model § 11.3). The entries of the gesture and the state
 * documents it touched are filed together or not at all, and the app answers AFTER the commit is on disk.
 *
 * - `version`: the version of the party the page read. Another one is refused `perimee`, nothing written — unless every
 *   entry of the message is already filed with the same texts: the write was done and its reply lost, so the app answers
 *   the current version again. Sent twice, a gesture is answered twice and written once.
 * - `entrees`: by increasing rank and `n`, contiguous with what the party holds (`dernier_rang + 1`, `dernier_n + 1`).
 * - `etats`: ONLY the spaces the gesture touched; a document replaces the one of its space.
 * - `repere`: the prints of the states taken after entry `apres_n` (every twenty gestures), sent at the upload;
 *   `empreintes` is the JSON text of `{ "<space>": "<print>" }`. The example `ecrire--repere.json` takes one after its
 *   fourth entry ONLY to show the field.
 *
 * Reply: the new version. Refusals: `partie_inconnue`, `partie_verrouillee`, `perimee`, `echec`.
 */
export const schemaEcrire = z.strictObject({
  v,
  type: z.literal('ecrire'),
  partie: schemaClePartie,
  version: z.int().min(0),
  entrees: z.array(ligneAEcrire).min(1).max(1000),
  etats: schemaEtatsEnTexte,
  repere: z.strictObject({ apres_n: z.int().min(1), empreintes: z.string().min(2) }).optional(),
});
/** The reply to `ecrire`. */
export const schemaEcrireReponse = z.strictObject({ version: z.int().min(1) });

/**
 * `verifier`: checks again that every medium of a package is on the device, whole. Reply: the prints of those that are
 * not. Refusal: `paquet_inconnu`.
 */
export const schemaVerifier = z.strictObject({ v, type: z.literal('verifier'), empreinte: schemaEmpreinte });
/** The reply to `verifier`. */
export const schemaVerifierReponse = z.strictObject({ medias_absents: z.array(schemaSha256) });

// ───────────────────────────────────────────────────────── page → app: the sound

/**
 * `son` / `demarrer`: plays a sound natively. `media` is the print of its bytes. `lecture` is how it plays (the volume of
 * that way applies); `boucle` loops it; `gain_db` is its level; `fondu` the length of the linear fade-in. Starting an
 * `id` that plays restarts it. The PAGE decides what replaces what: the app starts what it is told to and stops nothing
 * by itself. Refusals: `media_absent`, `son_illisible`.
 */
export const schemaSonDemarrer = z.strictObject({
  v,
  type: z.literal('son'),
  ordre: z.literal('demarrer'),
  id: idSon,
  media: schemaSha256,
  nom: z.string().min(1).max(200),
  lecture: z.enum(LECTURES_SON),
  boucle: z.boolean(),
  gain_db: schemaGainPont,
  fondu,
});
/** `son` / `arreter`: stops a sound with a linear fade-out. An unknown `id` is not an error. */
export const schemaSonArreter = z.strictObject({ v, type: z.literal('son'), ordre: z.literal('arreter'), id: idSon, fondu });
/** `son` / `gain`: changes the level of a playing sound, in decibels, over `fondu` seconds. An unknown `id` is not an error. */
export const schemaSonGain = z.strictObject({ v, type: z.literal('son'), ordre: z.literal('gain'), id: idSon, gain_db: schemaGainPont, fondu });
/** `son` / `tout_couper`: cuts everything that plays, or only these ways of playing when `lectures` is given. */
export const schemaSonToutCouper = z.strictObject({
  v,
  type: z.literal('son'),
  ordre: z.literal('tout_couper'),
  fondu,
  lectures: z.array(z.enum(LECTURES_SON)).min(1).optional(),
});
/** `son` / `volume`: sets one of the four volumes of the device. Device state: kept by the app, never written in the session. */
export const schemaSonVolume = z.strictObject({
  v,
  type: z.literal('son'),
  ordre: z.literal('volume'),
  cible: z.enum(['general', ...LECTURES_SON]),
  volume,
});
/** `son` / `etat`: what plays right now. The page asks it when it opens: the sound outlives the page's process. */
export const schemaSonEtat = z.strictObject({ v, type: z.literal('son'), ordre: z.literal('etat') });
/** The reply to every order of `son` but `etat`. */
export const schemaSonReponse = z.strictObject({ ok: z.literal(true) });

// ───────────────────────────────────────────────────────── page → app: the players' screen

/** A media token of a view, safe in an address. */
const jeton = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/**
 * `joueurs`: pushes the view BUILT for the players (`schemaVueTable`) to the second screen, and nothing else: neither the
 * package nor a state nor the journal ever enters the players' view. The app keeps the last view and gives it again, by
 * itself, when the screen is plugged back, when its page ends loading or after its process was ended.
 *
 * - `medias`: for each media token the view cites, the print of its bytes. The players' door serves these tokens and no other.
 * - `artefacts`: for the display the view shows, if any, the print of its archive, by the key of the display.
 *
 * Reply: whether a second screen is plugged. With none, nothing fails: the view is kept for when one comes.
 */
export const schemaJoueurs = z.strictObject({
  v,
  type: z.literal('joueurs'),
  vue: schemaVueTable,
  medias: z.record(jeton, schemaSha256),
  artefacts: z.record(z.string().min(1).max(64), schemaSha256),
});
/** The reply to `joueurs`. */
export const schemaJoueursReponse = z.strictObject({ branche: z.boolean() });

// ───────────────────────────────────────────────────────── page → app: the app itself

/** `etat`: what the page needs to know of the app when it opens. */
export const schemaEtatApp = z.strictObject({ v, type: z.literal('etat') });
/**
 * The reply to `etat`.
 *
 * - `app`: the version of the app. `appareil`: the name of the device, the one a lease shows.
 * - `ecran`: the second screen. `reseau`: whether the server can be reached right now.
 * - `jeton`: whether a GM's token is in the keychain; `univers`: the universe it opens, `null` without a token. The token
 *   itself never enters the page.
 */
export const schemaEtatAppReponse = z.strictObject({
  app: z.string().min(1).max(32),
  appareil: z.string().max(120),
  ecran,
  reseau: z.boolean(),
  jeton: z.boolean(),
  univers: univers.nullable(),
});

// ───────────────────────────────────────────────────────── page → app: the synchronisation
//
// The page of the table never speaks to a server and holds no token: the app does, natively. Each gesture below is
// ACCEPTED at once (the reply names its follow-up) and then tells its steps through the event `progression`; its result is
// the last event, and what the device holds afterwards is read with `seances`.

/**
 * `seances_serveur`: the sessions the server offers in that universe (`GET …/seances`). Reply: the JSON text of its answer
 * (`schemaSeancesLues`), one page; `curseur` asks the next. Refusals: `hors_reseau`, `jeton_absent`, `jeton_refuse`.
 */
export const schemaSeancesServeur = z.strictObject({ v, type: z.literal('seances_serveur'), univers, curseur: z.string().min(1).optional() });
/** The reply to `seances_serveur`. */
export const schemaSeancesServeurReponse = z.strictObject({ reponse: z.string().min(2) });

/**
 * `descendre`: downloads the package of a session and its media, without taking the lease: enough to read, not to play.
 * No effect on the server. Refusals at once: `hors_reseau`, `jeton_absent`, `occupe`.
 */
export const schemaDescendre = z.strictObject({ v, type: z.literal('descendre'), univers, seance: cleSeance });
/**
 * `emporter`: the GM's one button (session model § 11.1): downloads the package, takes the lease, downloads the media,
 * checks. `modules` are the rules and shapes of the PAGE: the server refuses the lease (`page_perimee`) when they are not
 * its own. On success the last `progression` carries the lease; the page then creates the party (`creer_partie`).
 */
export const schemaEmporter = z.strictObject({
  v,
  type: z.literal('emporter'),
  univers,
  seance: cleSeance,
  modules: z.array(schemaVersionModule).min(1),
});
/**
 * `remonter`: sends to the server what was played here and it has not yet. With `fin`, the last slice gives the lease back:
 * the app LOCKS the party first (`fin_demandee`), so that a lost answer is asked again and never played over.
 * Refusals at once: `partie_inconnue`, `hors_reseau`, `jeton_absent`, `occupe`.
 */
export const schemaRemonter = z.strictObject({ v, type: z.literal('remonter'), partie: schemaClePartie, fin: z.boolean() });
/** The reply to `descendre`, `emporter` and `remonter`: the name the events `progression` of this gesture carry. */
export const schemaSuiviReponse = z.strictObject({ suivi: z.string().min(1).max(64) });

// ───────────────────────────────────────────────────────── app → page: events

/** `son_fini`: a sound that does not loop reached its end by itself. */
export const schemaEvenementSonFini = z.strictObject({ v, type: z.literal('son_fini'), id: idSon });
/** `son_etat`: what plays changed without an order of the page (an interruption began or ended, a sound failed). */
export const schemaEvenementSonEtat = schemaEtatSon.extend({ v, type: z.literal('son_etat') });
/** `ecran`: the second screen was plugged or unplugged. */
export const schemaEvenementEcran = ecran.extend({ v, type: z.literal('ecran') });
/**
 * `reprise`: the app is active again (back from the background, or the page's process was started again). Events may have
 * been lost meanwhile: the page asks `etat` and `son` / `etat` again.
 */
export const schemaEvenementReprise = z.strictObject({ v, type: z.literal('reprise') });

/** The gestures of synchronisation that tell their progress. */
export const GESTES_SYNCHRO = ['descendre', 'emporter', 'remonter'] as const;
/** The steps of a gesture of synchronisation: the package, the lease, the media, the check, the upload. */
export const ETAPES_SYNCHRO = ['paquet', 'bail', 'medias', 'verification', 'envoi'] as const;

/**
 * `progression`: one step of a gesture of synchronisation. `fait` out of `total` counts bytes for `medias`, entries for
 * `envoi`; both are 0 when the step has nothing to count.
 *
 * The LAST event of a gesture has `fini: true`:
 * - `refus: null`: done. `reponse` is the JSON text of what the server answered last: the lease (`schemaBail`) for
 *   `emporter`, the answer to the last slice (`schemaRemonteeReponse`) for `remonter`, `null` for `descendre`.
 * - `refus`: why it stopped: a refusal of the take-away as the server words it (`paquet_perime`, `page_perimee`,
 *   `seance_emportee`), a code of `REFUS_PONT` (`hors_reseau`, `jeton_refuse`, `echec`), `format_inconnu` (the package is of
 *   a format this app does not play: said before any download) or `place_insuffisante`. `reponse` is `null`. What was
 *   already downloaded is kept; what was played is never lost.
 * - `empreinte`, in both cases: the print of the package this gesture filed on the device, `null` when it filed none
 *   (always for `remonter`).
 */
export const schemaEvenementProgression = z.strictObject({
  v,
  type: z.literal('progression'),
  suivi: z.string().min(1).max(64),
  geste: z.enum(GESTES_SYNCHRO),
  etape: z.enum(ETAPES_SYNCHRO),
  fait: z.int().min(0),
  total: z.int().min(0),
  fini: z.boolean(),
  refus: z.string().min(1).max(64).nullable(),
  reponse: z.string().nullable(),
  empreinte: schemaEmpreinte.nullable(),
});

/**
 * `vue`: for the door `joueurs` ONLY. The app hands the second view the view the GM's page pushed (`joueurs`), as it is.
 * It is the only thing that view ever receives.
 */
export const schemaEvenementVue = z.strictObject({ v, type: z.literal('vue'), vue: schemaVueTable });

// ───────────────────────────────────────────────────────────────── the tables

/**
 * Every message the page may post, by its key: the `type`, or `son/<ordre>` for the sound. For each, the strict schema of
 * the message and the strict schema of its reply. An example of each is in `exemples/pont/<nomExemplePont(key)>.json`, and
 * of its reply in `exemples/pont/reponses/`, under the same name.
 */
export const MESSAGES_PONT = {
  seances: { message: schemaSeances, reponse: schemaSeancesReponse },
  lire_paquet: { message: schemaLirePaquet, reponse: schemaLirePaquetReponse },
  supprimer_paquet: { message: schemaSupprimerPaquet, reponse: schemaSupprimerPaquetReponse },
  creer_partie: { message: schemaCreerPartie, reponse: schemaCreerPartieReponse },
  lire_partie: { message: schemaLirePartie, reponse: schemaLirePartieReponse },
  lire_journal: { message: schemaLireJournal, reponse: schemaLireJournalReponse },
  ecrire: { message: schemaEcrire, reponse: schemaEcrireReponse },
  verifier: { message: schemaVerifier, reponse: schemaVerifierReponse },
  'son/demarrer': { message: schemaSonDemarrer, reponse: schemaSonReponse },
  'son/arreter': { message: schemaSonArreter, reponse: schemaSonReponse },
  'son/gain': { message: schemaSonGain, reponse: schemaSonReponse },
  'son/tout_couper': { message: schemaSonToutCouper, reponse: schemaSonReponse },
  'son/volume': { message: schemaSonVolume, reponse: schemaSonReponse },
  'son/etat': { message: schemaSonEtat, reponse: schemaEtatSon },
  joueurs: { message: schemaJoueurs, reponse: schemaJoueursReponse },
  etat: { message: schemaEtatApp, reponse: schemaEtatAppReponse },
  seances_serveur: { message: schemaSeancesServeur, reponse: schemaSeancesServeurReponse },
  descendre: { message: schemaDescendre, reponse: schemaSuiviReponse },
  emporter: { message: schemaEmporter, reponse: schemaSuiviReponse },
  remonter: { message: schemaRemonter, reponse: schemaSuiviReponse },
} as const;
/** The key of a message of the bridge: its `type`, or `son/<ordre>`. */
export type CleMessagePont = keyof typeof MESSAGES_PONT;

/** Every event the app may send, by its `type`. An example of each is in `exemples/pont/evenements/<nomExemplePont(type)>.json`. */
export const EVENEMENTS_PONT = {
  son_fini: schemaEvenementSonFini,
  son_etat: schemaEvenementSonEtat,
  ecran: schemaEvenementEcran,
  reprise: schemaEvenementReprise,
  progression: schemaEvenementProgression,
  vue: schemaEvenementVue,
} as const;

/** Any message the page may post. */
export const schemaMessagePont = z.discriminatedUnion('type', [
  schemaSeances, schemaLirePaquet, schemaSupprimerPaquet, schemaCreerPartie, schemaLirePartie, schemaLireJournal, schemaEcrire, schemaVerifier,
  z.discriminatedUnion('ordre', [schemaSonDemarrer, schemaSonArreter, schemaSonGain, schemaSonToutCouper, schemaSonVolume, schemaSonEtat]),
  schemaJoueurs, schemaEtatApp, schemaSeancesServeur, schemaDescendre, schemaEmporter, schemaRemonter,
]);
/** Any message the page may post. */
export type MessagePont = z.infer<typeof schemaMessagePont>;

/** Any event the app may send. */
export const schemaEvenementPont = z.discriminatedUnion('type', [
  schemaEvenementSonFini, schemaEvenementSonEtat, schemaEvenementEcran, schemaEvenementReprise, schemaEvenementProgression, schemaEvenementVue,
]);
/** Any event the app may send. */
export type EvenementPont = z.infer<typeof schemaEvenementPont>;

/** The key of a message in `MESSAGES_PONT`: `son/<ordre>` for the sound, the `type` otherwise. */
export function cleMessagePont(message: { type: string; ordre?: unknown }): string {
  return message.type === 'son' && typeof message.ordre === 'string' ? `son/${message.ordre}` : message.type;
}

/**
 * The name of the example file of a message (by its key) or of an event (by its type), without its extension: the key with
 * hyphens. `lire_paquet` -> `lire-paquet`, `son/tout_couper` -> `son-tout-couper`. A second example of the same key adds
 * `--<variant>`.
 */
export const nomExemplePont = (cle: string): string => cle.replace(/[/_]/g, '-');

/** The message of that key. */
export type MessageDe<C extends CleMessagePont> = z.infer<(typeof MESSAGES_PONT)[C]['message']>;
/** The reply to the message of that key. */
export type ReponseDe<C extends CleMessagePont> = z.infer<(typeof MESSAGES_PONT)[C]['reponse']>;

/**
 * The bridge as the code of `donnees/` uses it: the one in the app (`window.webkit.messageHandlers.kanevas`), or a
 * simulated one that replays the examples. No file outside `donnees/` ever holds one.
 *
 * - `envoyer` posts one message and resolves with its reply, CHECKED against its schema; it rejects with an `Error` whose
 *   message is a code of `REFUS_PONT`. A realisation checks the message before it posts it (`message_invalide`).
 * - `ecouter` receives every event the app sends, checked; it returns the function that stops listening.
 */
export interface Pont {
  envoyer<C extends CleMessagePont>(cle: C, message: MessageDe<C>): Promise<ReponseDe<C>>;
  ecouter(surEvenement: (evenement: EvenementPont) => void): () => void;
}
