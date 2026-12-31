// The tabs of the game screen (card of the navigation, « Les onglets »): which ones a session shows, and which one the
// address names. They are neither modes nor lines of a menu: they are the state of ONE screen, kept in the query `?onglet=`,
// written with `replace` (the convention of `ui/onglets.tsx`). Pure: no React, no access.

/** The tabs, in the order of the bar. */
export const ONGLETS = ['notes', 'personnages', 'combat', 'vaisseaux', 'course', 'carte'] as const;
/** The key of a tab: what `?onglet=` carries. */
export type CleOnglet = (typeof ONGLETS)[number];

/** The label of each tab. */
export const LIBELLES_ONGLETS: Readonly<Record<CleOnglet, string>> = {
  notes: 'Notes', personnages: 'Personnages', combat: 'Combat', vaisseaux: 'Vaisseaux', course: 'Course', carte: 'Carte',
};

/** The name of the query parameter that carries the tab. */
export const PARAMETRE_ONGLET = 'onglet';

/** The tab shown when the address names none, or one the session does not show. */
export const ONGLET_DE_DEPART: CleOnglet = 'notes';

const estOnglet = (v: string | null): v is CleOnglet => v !== null && (ONGLETS as readonly string[]).includes(v);

/**
 * The tabs a session shows. Five always, even while no part fills them: the place is there. « Course » only when the
 * session has a race: `course` says so (a part of the tool that brings races decides, the core knows no game system).
 */
export function ongletsMontres(course: boolean): CleOnglet[] {
  return ONGLETS.filter((o) => o !== 'course' || course);
}

/** The tab an address names (`search`, with or without its `?`): the one of `?onglet=` when the session shows it, else the first. */
export function ongletDeLAdresse(search: string, montres: readonly CleOnglet[]): CleOnglet {
  const demande = new URLSearchParams(search).get(PARAMETRE_ONGLET);
  if (estOnglet(demande) && montres.includes(demande)) return demande;
  return montres.includes(ONGLET_DE_DEPART) ? ONGLET_DE_DEPART : (montres[0] ?? ONGLET_DE_DEPART);
}

/**
 * The query that names a tab, with its `?` (or empty): the other parameters are kept as they are and in their order; the
 * tab of departure is not written, so that the address of a session stays the one that was shared.
 */
export function adresseDeLOnglet(search: string, onglet: CleOnglet): string {
  const q = new URLSearchParams(search);
  if (onglet === ONGLET_DE_DEPART) q.delete(PARAMETRE_ONGLET);
  else q.set(PARAMETRE_ONGLET, onglet);
  const texte = q.toString();
  return texte ? `?${texte}` : '';
}
