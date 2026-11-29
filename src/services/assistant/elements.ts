import type { Db } from '../../db/db.js';
import { modulesActifs } from '../../outils/registre.js';
import { ErreurService } from '../erreurs.js';
import { resoudreOutil } from '../outils.js';
import { ELEMENTS_LIVRES_GLOBAUX } from './elements-livres/index.js';

/** The three kinds of element of the library (B-141). */
export type SorteElement = 'instruction' | 'skill' | 'agent';
/** `globale`: active everywhere; `{outil}`: active where that tool (its key, e.g. `swn/galaxie`) is activated. */
export type PorteeElement = 'globale' | { outil: string };

/** A delivered element: code, no row, no version (AD-agentique-2). `outils` is for an agent only. */
export interface ElementLivre {
  cle: string;
  sorte: SorteElement;
  nom: string;
  description: string;
  contenu: string;
  outils?: string[];
  portee: PorteeElement;
}

/** Who asks, read by the caller from `membres` (never an account): a GM or not. */
export interface Audience { mj: boolean }

const livres = (): ElementLivre[] => [
  ...ELEMENTS_LIVRES_GLOBAUX,
  ...modulesActifs().flatMap((m) => m.elementsAgentiques?.() ?? []),
];

function outilActif(db: Db, universId: number, cle: string): boolean {
  try {
    return resoudreOutil(db, universId, cle).active;
  } catch (e) {
    // A tool the universe's system does not offer, or an unknown universe: not active.
    if (e instanceof ErreurService) return false;
    throw e;
  }
}

/**
 * What is active in a universe for an audience (AD-agentique-1), re-read at each call, never stored.
 * Delivered sources only for now; no delivered element is GM-only, so the audience changes nothing yet.
 */
export function elementsActifs(db: Db, universId: number, _audience: Audience): ElementLivre[] {
  return livres().filter((e) => e.portee === 'globale' || outilActif(db, universId, e.portee.outil));
}

/** The inverse read for the screen: where an element is active, in the words of E-39. */
export function ouEstActif(_db: Db, element: ElementLivre): string {
  if (element.portee === 'globale') return 'Partout';
  const cle = element.portee.outil;
  const outil = modulesActifs().flatMap((m) => m.outils).find((o) => o.cle === cle);
  return `Là où l'outil ${outil?.libelle ?? cle} est activé`;
}

/** Every delivered element, whatever the universe: the administrator's library (E-39). */
export function elementsLivres(): ElementLivre[] {
  return livres();
}
