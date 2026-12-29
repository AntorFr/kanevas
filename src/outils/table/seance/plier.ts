import { compter, ecartCompte, estLue, type Compte, type Ligne } from './compter.js';
import { appliquerEcart, type Ecart } from './ecarts.js';

/**
 * The fold (session model § 3.3): the state of a space is the fold, from its base, of the deltas that count. One code, on the
 * server and in the page, and no rule of any game.
 */

/** A delta that meant nothing on the document it met, and why. */
export interface EcartVain { ecart: Ecart; raison: string }

/**
 * Folds deltas one after the other. One that means nothing on the document as it then is changes nothing and is named in
 * `vains`: undoing what created a thing leaves without effect what was done to it since, and never fails. The base received
 * is left as it is.
 */
export function plier(base: unknown, ecarts: Iterable<Ecart>): { doc: unknown; vains: EcartVain[] } {
  let doc = base;
  const vains: EcartVain[] = [];
  const propres = new WeakSet<object>();
  for (const ecart of ecarts) {
    const r = appliquerEcart(doc, ecart, propres);
    if ('impossible' in r) vains.push({ ecart, raison: r.impossible }); else doc = r.doc;
  }
  return { doc, vains };
}

/** The deltas of one space that count, of the entries after a rank, in the order of the journal. */
export function ecartsQuiComptent(journal: readonly Ligne[], espace: string, depuis: number, compte: Compte = compter(journal)): Ecart[] {
  return journal.flatMap((l) => (estLue(l) && l.rang > depuis ? l.entree.ecarts.filter((e) => e.espace === espace && ecartCompte(compte, l, e)) : []));
}

/**
 * Folds a space again from its base (§ 3.3, « La règle »): `plier(pli, deltas that count of the entries of rank > pli_rang)`.
 * `null` is the document of a space whose creation no longer counts: the space does not exist.
 */
export const replier = (journal: readonly Ligne[], espace: string, base: { pli: unknown; pli_rang: number }, compte = compter(journal)): unknown =>
  plier(base.pli, ecartsQuiComptent(journal, espace, base.pli_rang, compte)).doc;
