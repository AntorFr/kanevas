import { z } from 'zod';

import { schemaChoixReport, schemaLigneReport } from './contrat.js';
import { schemaCleParticipant } from './entree.js';
import { STATUTS_SEANCE } from './paquet.js';

/**
 * The shapes of the doors of the report (session model § 4.5, § 7.8), under the address of a session:
 *
 * - `GET …/report` → `schemaReportLu`: what the session proposes to give back, participant by participant. It writes nothing.
 * - `PUT …/report` ← `schemaReportEcrire` → `schemaLotReponse` (`portes.ts`): the choices of the GM for ONE participant, their
 *   sheet and the entry `table/socle:reporter` in one transaction.
 *
 * A report is made online, on a session no device holds. On the screen it is open or closed; by token it is closed
 * (`seance_non_close`, 409): the read stays allowed. Closing a session reports nothing.
 */

/** What the session proposes to give back for one participant. */
export const schemaReportParticipant = z.strictObject({
  cle: schemaCleParticipant,
  nom: z.string(),
  genre: z.string(),
  /** Why the sheet cannot be compared now (deleted, unreadable); `null` when it can. There are then no lines. */
  illisible: z.string().nullable(),
  /** The print of the lines, sent back with the choices: a sheet or a session that moved meanwhile is then read again first. */
  empreinte: z.string().regex(/^[0-9a-f]{32}$/),
  /** The fields that moved on a side, then the actions still to do or to take back. Empty: nothing to report. */
  lignes: z.array(schemaLigneReport),
});
/** What the session proposes to give back for one participant. */
export type ReportParticipant = z.infer<typeof schemaReportParticipant>;

/** The answer of `GET …/report`. */
export const schemaReportLu = z.strictObject({
  statut: z.enum(STATUTS_SEANCE),
  /** The name of the device that holds the session, `null` when none does. While one does, nobody is listed. */
  emportee: z.string().nullable(),
  /** Everyone of the session who is not taken out of it, in the order they came in. */
  participants: z.array(schemaReportParticipant),
});
/** The answer of `GET …/report`. */
export type ReportLu = z.infer<typeof schemaReportLu>;

/** The body of `PUT …/report`. `geste` is drawn by the page, as in `schemaLotCommandes`: sent twice, it is played once. */
export const schemaReportEcrire = z.strictObject({
  geste: z.string().min(8).max(40),
  participant: schemaCleParticipant,
  empreinte: z.string().regex(/^[0-9a-f]{32}$/),
  choix: z.array(schemaChoixReport).min(1).max(200),
});
/** The body of `PUT …/report`. */
export type ReportEcrire = z.infer<typeof schemaReportEcrire>;

/** The refusals of the report the page tells apart; the others are those of any gesture (`seance_emportee`, `seance_perimee`). */
export const REFUS_REPORT = {
  /** The sheet or the session moved since the page read them: nothing was written, read again. */
  perime: 'report_perime',
  /** The participant is not in the session, or was taken out of it. */
  inconnu: 'participant_inconnu',
  /** A choice names no line of the report. */
  choix: 'choix_invalide',
  /** By token, or by a tool of an agent, only a closed session is reported: while it is open the GM does it on the screen. */
  nonClose: 'seance_non_close',
} as const;
