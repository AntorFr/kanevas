import { matchPath } from 'react-router-dom';

import type { Item } from './menu';

/** Id of the universe in the address, or null outside a universe (or when the address uses its key). */
export function universDeLAdresse(chemin: string): number | null {
  const ref = refUniversDeLAdresse(chemin);
  return ref && /^\d+$/.test(ref) ? Number(ref) : null;
}

/** The universe reference of the address (an id, a key or a former key, B-101), or null outside a universe. */
export function refUniversDeLAdresse(chemin: string): string | null {
  const m = matchPath({ path: '/univers/:id/*' }, chemin);
  const ref = m?.params.id;
  return ref && ref !== 'nouveau' ? ref : null;
}

/** The universe a reference names in the account's list: by id (digits only) or by current key. */
export function universDeRef<T extends { id: number; cle?: string }>(liste: T[], ref: string | null): T | undefined {
  if (ref === null) return undefined;
  return /^\d+$/.test(ref) ? liste.find((u) => u.id === Number(ref)) : liste.find((u) => u.cle === ref);
}

/** What a link to a universe carries: its key when the answer has it, else its id. */
export const adresseUnivers = (u: { id: number; cle?: string }): string => u.cle ?? String(u.id);

/**
 * An item is current on its own address and below it; a sheet's address is under no item, so the
 * sheet names its type (`section`, the label of the item it hangs under) and that item is current.
 */
export function itemCourant(item: Item, id: number | string, pathname: string, section?: string, slugs: string[] = []): boolean {
  if (section !== undefined && estAdresseFiche(pathname, id, slugs)) return item.libelle === section;
  const chemin = item.chemin(id);
  return pathname === chemin || (chemin !== `/univers/${id}` && pathname.startsWith(`${chemin}/`));
}

/** A sheet's address: `/fiche/<id or key>`, or `/<type>/<name>` (the type word, not the plural slug) for a key `type:name` whose type is registered (B-101). */
export function estAdresseFiche(pathname: string, id: number | string, slugs: string[] = []): boolean {
  if (pathname.startsWith(`/univers/${id}/fiche/`)) return true;
  const m = matchPath({ path: '/univers/:u/:a/:b' }, pathname);
  return m !== null && m.params.u === String(id) && slugs.includes(m.params.a!);
}

/** True on the address of an element of a system's space (`…/fiches/…`): its type stays current in the system's bar. */
export const estFicheDeSysteme = (pathname: string, sid: string): boolean => matchPath({ path: '/systemes/:sid/fiches/*' }, pathname)?.params.sid === sid;

/** The base of the links of a universe: its address, key or id (`ancetre` links, crumbs). */
export const racineUnivers = (ref: number | string): string => `/univers/${ref}`;
