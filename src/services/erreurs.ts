/**
 * Error raised by the service functions. `code` tells the routes which HTTP
 * answer to give; `message` is the French text shown to the user when the
 * refusal is meant to be displayed (docs/ecrans.md).
 *
 *  - introuvable : 404 — also what a caller without a role gets (B-4, AD-22)
 *  - refuse      : 403 — the caller can see the thing but may not do this
 *  - invalide    : 400/422 — bad input or a rule broken by the request
 *  - indisponible : 503 — a derived result could not be produced (an illustration render), fixed message, never the cause
 *  - conflit     : 409 (`section_modifiee` AD-59, `relation_existante`, `limite_relations`,
 *                  `fiche_deja_placee`, `carte_pleine`), except `empreinte_perimee` (AD-140): 412
 */
export type CodeErreur = 'introuvable' | 'refuse' | 'invalide' | 'conflit' | 'indisponible';

export class ErreurService extends Error {
  constructor(
    readonly code: CodeErreur,
    message: string,
    readonly detail?: string,
    /** The request field a refusal is about (import API, `invalide` with `champ`). */
    readonly champ?: string,
    /** Rank of the offending command in a batch refused by the map core (the assistant's tools name it). */
    readonly index?: number,
  ) {
    super(message);
    this.name = 'ErreurService';
  }
}

/** A refusal of a character's action (AD-personnages-monter-4): `code` `action_refusee`, or `action_inconnue` for a gesture outside
 *  the list, and in `codeModule` the module's own code. */
export class ErreurActionPersonnage extends ErreurService {
  constructor(message: string, readonly codeModule: string) {
    super('invalide', message, codeModule === 'action_inconnue' ? 'action_inconnue' : 'action_refusee');
  }
}

export const introuvable = () => new ErreurService('introuvable', 'Page introuvable.');
export const refuse = (message = 'Action réservée au MJ.') =>
  new ErreurService('refuse', message);
export const invalide = (message: string) => new ErreurService('invalide', message);
