import { z } from 'zod';

import { refParticipant, schemaChoixReport, schemaEpisodeCreer, schemasCeQuiCompte } from './contrat.js';
import { schemaCleParticipant } from './entree.js';
import { PORTEES_PARTICIPANT, schemaSourceParticipant } from './types-fil.js';

/**
 * The data of the NINETEEN commands of `table/socle` (session model § 3.7), one strict schema each, as `types-fil.ts` does
 * for `table/fil`. The model writes the data of seven of them (the six kinds that change what counts, § 3.4, and
 * `episode_creer`, § 5.2) and only part of the others (§ 4.1, § 4.2, § 4.3, § 4.5, § 4.6, § 6.5): the rest is fixed here.
 *
 * None of these commands may be sent by a player. The value of `annulable` some of them must carry is in
 * `ANNULABLES_IMPOSES` (`entree.ts`). Nothing here knows a game system: a participant has a kind someone declared and a
 * start its entity module understands.
 */

/** The key of an episode, of a scene: bounded as its column (64 characters). */
const cleCourte = z.string().min(1).max(64);

/**
 * The data of `table/socle:participant_ajouter` (§ 4.2, § 5.2, § 6.5): ONE participant enters the session, with everything
 * the thread files of it and the start its entity module turns into a state. The same shape serves three cases:
 *
 * - someone who walks in without notice: `source` and `amorce` are taken from the reserve of the package (§ 4.2);
 * - an improvised one: `source` is `null`, and `amorce` is whatever its entity module accepts as a start (§ 6.5: a whole
 *   profile); it lives in the session, and the report proposes to make it a sheet;
 * - one that is born with an episode: the core writes this entry itself, daughter of `episode_creer`, from what `naitre`
 *   returned (`ParticipantNe`).
 *
 * `cle` is the NEW key of the participant, never a reference. `episode` is required for the reach `episode`, and refused
 * otherwise. The `pid` is not here: the core draws it (`hasard.cle()`), and it is written in `cles` of the entry.
 */
export const schemaParticipantAjouter = z.strictObject({
  cle: schemaCleParticipant,
  genre: z.string().min(1).max(64),
  nom: z.string().min(1).max(200),
  portee: z.enum(PORTEES_PARTICIPANT),
  episode: cleCourte.optional(),
  source: schemaSourceParticipant.nullable(),
  amorce: z.unknown(),
}).refine((d) => (d.portee === 'episode') === (d.episode !== undefined), { message: 'an episode for the reach `episode`, and only for it', path: ['episode'] });
/** The data that bring one participant into the session (§ 4.2). */
export type ParticipantAjouter = z.infer<typeof schemaParticipantAjouter>;

/**
 * The data of each command of `table/socle` (§ 3.7).
 *
 * - `ouvrir {}`: opens the session; the starts are in the deltas of the entry (§ 4.2). `clore {}`, `rouvrir {}`: the
 *   status of the session (§ 1.1). The session is the one of the journal: it is never named in the data.
 * - `soiree_ouvrir {}`, `soiree_fermer {}`: one evening is open at a time; the entry that opens the evening `n` and the one
 *   that closes it both carry `ou.soiree: n`, laid by the core.
 * - `participant_ajouter`: `schemaParticipantAjouter`.
 * - `participant_retirer { cle }`: takes back a participant added by mistake (`/participants/<key>/retire`).
 * - `participant_sortir { cle, motif }`: it left play (§ 4.1, § 4.6); `motif` is a free word (`mort`, `parti`, `capture`…).
 *   It stays readable and is no longer proposed.
 * - `participant_garder { cle, membre? }`: an episode participant passes to the reach of the session (§ 4.1). With
 *   `membre`, one member of a squad becomes a participant of its own.
 * - `episode_creer`: `schemaEpisodeCreer` (§ 5.2). `episode_clore { cle }`: status `fini`; the journal stays.
 * - `rafraichir { participants }`: reads their durable sheets again, online and outside a lease (§ 4.3).
 * - `reporter { participant, choix }`: the GM's choices for ONE participant, written on its sheet in the same
 *   transaction as the entry (§ 4.5).
 * - `annuler`, `retablir`, `remettre`, `corriger`, `migrer`, `geste`: `schemasCeQuiCompte` (§ 3.4).
 */
export const schemasCommandesSocle = {
  ouvrir: z.strictObject({}),
  soiree_ouvrir: z.strictObject({}),
  soiree_fermer: z.strictObject({}),
  clore: z.strictObject({}),
  rouvrir: z.strictObject({}),
  participant_ajouter: schemaParticipantAjouter,
  participant_retirer: z.strictObject({ cle: refParticipant() }),
  participant_sortir: z.strictObject({ cle: refParticipant(), motif: z.string().min(1).max(64) }),
  participant_garder: z.strictObject({ cle: refParticipant(), membre: z.string().min(1).max(64).optional() }),
  episode_creer: schemaEpisodeCreer,
  episode_clore: z.strictObject({ cle: cleCourte }),
  rafraichir: z.strictObject({ participants: z.array(refParticipant()).min(1).max(200) }),
  reporter: z.strictObject({ participant: refParticipant(), choix: z.array(schemaChoixReport).max(200) }),
  ...schemasCeQuiCompte,
} as const;
