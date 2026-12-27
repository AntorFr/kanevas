import type { Db } from '../../db/db.js';
import { ErreurService } from '../erreurs.js';
import { rendreMarkdown } from '../markdown.js';
import {
  elementsAjoutes,
  elementsLivres,
  importsSysteme,
  importsUnivers,
  lireElementAjoute,
  ouEstActif,
  type ElementAjoute,
  type ElementLivre,
  type ImportSysteme,
  type ImportUnivers,
  type SorteElement,
} from './elements.js';

/** An element of the library as the administrator reads it (AD-agentique-7). */
export interface VueElement {
  id: string;
  sorte: SorteElement;
  nom: string;
  description: string;
  origine: 'livre' | 'ajoute';
  globale: boolean;
  actifDans: string;
  outils?: string[];
  /** A delivered element has no row and no date: never an invented one. */
  cree: string | null;
  modifie: string | null;
  /** Added elements only (AD-ajout-5). */
  version?: number;
  imports?: ImportUnivers[];
  /** Added elements only (AD-sourcesys-2): the imports into a game system, with its universe count. */
  importsSysteme?: ImportSysteme[];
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

const vueAjoute = (db: Db, e: ElementAjoute): VueElement => ({
  id: e.id,
  sorte: e.sorte,
  nom: e.nom,
  description: e.description,
  origine: 'ajoute',
  globale: e.global,
  actifDans: e.global ? 'Partout' : ouEstActifAjoute(db, e),
  ...(e.outils ? { outils: e.outils } : {}),
  cree: e.cree_le,
  modifie: e.modifie_le,
  version: e.version,
  imports: importsUnivers(db, e.id),
  importsSysteme: importsSysteme(db, e.id),
});

const ouEstActifAjoute = (db: Db, e: ElementAjoute): string => {
  const noms = [...importsSysteme(db, e.id).map((i) => i.systeme.nom), ...importsUnivers(db, e.id).map((i) => i.univers.nom)];
  return noms.length === 0 ? 'Nulle part' : noms.join(', ');
};

/** The administrator's guard is the route's; this only reads. Delivered elements first, then the added ones. */
export function listerElements(db: Db): VueElement[] {
  return [...elementsLivres().map((e) => vue(db, e)), ...elementsAjoutes(db).map((e) => vueAjoute(db, e))];
}

/** The view an added element has after a write (same shape as the read, with its text). */
export function vueElementAjoute(db: Db, id: string): VueElement & { contenu: string; html: string } {
  const e = lireElementAjoute(db, id);
  return { ...vueAjoute(db, e), contenu: e.contenu, html: rendreMarkdown(e.contenu, { nature: 'texte' }) };
}

export function lireElement(db: Db, id: string): VueElement & { contenu: string; html: string } {
  if (!id.startsWith('livre:')) return vueElementAjoute(db, id);
  const e = id.startsWith('livre:') ? elementsLivres().find((x) => `livre:${x.cle}` === id) : undefined;
  if (!e) throw new ErreurService('introuvable', 'Introuvable.');
  // The delivered text is code: the reader gets it through the one renderer (AD-95), never a raw source rendered elsewhere.
  return { ...vue(db, e), contenu: e.contenu, html: rendreMarkdown(e.contenu, { nature: 'texte' }) };
}
