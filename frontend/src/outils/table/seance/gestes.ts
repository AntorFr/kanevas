// What every part of the game screen shares about a gesture: how a command of the thread or of the core is written, and what
// the GM reads when it was not written (`port.ts`, `CODES_ERREUR_ACCES`). ONE wording for the whole screen: the notes, the
// players' screen, the journal, the column and the tools of a game system import these, never a copy.
import type { z } from 'zod';

import type { CommandeEnvoyee } from '../../../../../src/outils/table/seance/contrat';
import type { schemasCommandesFil } from '../../../../../src/outils/table/seance/types-fil';
import { estErreurAcces, type CodeErreurAcces } from './donnees/port';

/** The name of a command of the thread (`table/fil`). */
export type NomCommandeFil = keyof typeof schemasCommandesFil;

/** A command of the thread, its data held to the schema of the core. */
export const commandeFil = <N extends NomCommandeFil>(nom: N, donnees: z.input<(typeof schemasCommandesFil)[N]>): CommandeEnvoyee =>
  ({ sorte: `table/fil:${nom}`, forme: 1, donnees: donnees as Record<string, unknown> });

/** A command of the core (`table/socle`): opening, closing, undoing, giving back. */
export const commandeSocle = (nom: 'ouvrir' | 'clore' | 'rouvrir' | 'annuler' | 'retablir', donnees: Record<string, unknown> = {}): CommandeEnvoyee =>
  ({ sorte: `table/socle:${nom}`, forme: 1, donnees });

const DITS: Readonly<Record<Exclude<CodeErreurAcces, 'refuse'>, string>> = {
  introuvable: 'La séance n’existe plus.',
  seance_perimee: 'La séance a changé entre-temps. Rien n’a été écrit : recommence.',
  seance_emportee: 'La séance est emportée sur un appareil : elle ne se joue plus ici. Rien n’a été écrit.',
  partie_verrouillee: 'La partie est rendue au site : cet appareil ne l’écrit plus.',
  invalide: 'Ce geste ne s’écrit pas. Rien n’a été écrit.',
  indisponible: 'Pas de réponse. Rien n’a été écrit : recommence.',
};

/** The gesture was refused because the session is closed: what says so is over once the session is opened again. */
export const refusDeClose = (e: unknown): { close?: true } => (estErreurAcces(e) && e.refus?.code === 'seance_close' ? { close: true } : {});
/** Whether a failure kept on the screen is still true: a session opened again is not closed any more. */
export const vautEncore = (avis: { close?: true }, statut: string): boolean => avis.close !== true || statut === 'close';

/**
 * Why a gesture was not made, for the GM. Nothing was written, whatever the reason. A refusal of play has its own reason,
 * which its module wrote; what is not a failure of an access (a bug, a lost answer) reads as no answer.
 */
export function direEchec(e: unknown): string {
  if (!estErreurAcces(e)) return DITS.indisponible;
  return e.code === 'refuse' ? (e.refus?.raison || 'Ce geste est refusé.') : DITS[e.code];
}
