import type { Db } from '../../db/db.js';
import { ErreurService } from '../erreurs.js';
import { rendreMarkdown } from '../markdown.js';
import { elementsLivres, ouEstActif, type ElementLivre, type SorteElement } from './elements.js';

/** An element of the library as the administrator reads it (AD-agentique-7). */
export interface VueElement {
  id: string;
  sorte: SorteElement;
  nom: string;
  description: string;
  origine: 'livre';
  globale: boolean;
  actifDans: string;
  outils?: string[];
  /** A delivered element has no row and no date: never an invented one. */
  cree: null;
  modifie: null;
}

const vue = (db: Db, e: ElementLivre): VueElement => ({
  id: `livre:${e.cle}`,
  sorte: e.sorte,
  nom: e.nom,
  description: e.description,
  origine: 'livre',
  globale: e.portee === 'globale',
  actifDans: ouEstActif(db, e),
  ...(e.outils ? { outils: e.outils } : {}),
  cree: null,
  modifie: null,
});

/** The administrator's guard is the route's; this only reads. */
export function listerElements(db: Db): VueElement[] {
  return elementsLivres().map((e) => vue(db, e));
}

export function lireElement(db: Db, id: string): VueElement & { contenu: string; html: string } {
  const e = id.startsWith('livre:') ? elementsLivres().find((x) => `livre:${x.cle}` === id) : undefined;
  if (!e) throw new ErreurService('introuvable', 'Introuvable.');
  // The delivered text is code: the reader gets it through the one renderer (AD-95), never a raw source rendered elsewhere.
  return { ...vue(db, e), contenu: e.contenu, html: rendreMarkdown(e.contenu, { nature: 'texte' }) };
}
