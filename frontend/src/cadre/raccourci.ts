import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { adresseUnivers, refUniversDeLAdresse, universDeRef } from '../adresse-univers';
import { useUnivers, useVue } from '../cadre-contexte';
import { LIGNES_UNIVERS } from '../menu';
import { ecranEnregistre } from '../registre';

/** The search line of the menu (E-17): the one address `/` and the bar's « Rechercher » go to. */
const LIGNE_RECHERCHE = LIGNES_UNIVERS.find((l) => l.cle === 'recherche')!;

/** The address of the search of a universe, keeping the GM's Player mode; `undefined` when no screen answers it. */
export function adresseRecherche(ref: number | string, mode: 'mj' | 'joueur'): string | undefined {
  const adresse = LIGNE_RECHERCHE.chemin(ref);
  return ecranEnregistre(adresse) ? adresse + (mode === 'joueur' ? '?mode=joueur' : '') : undefined;
}

/** True when the key goes to something the user is typing in, or to an open dialog. */
export function saisieEnCours(actif: Element | null, doc: Document = document): boolean {
  if (actif instanceof HTMLElement) {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(actif.tagName) || actif.isContentEditable || actif.closest('[contenteditable]')) return true;
  }
  return doc.querySelector('[role="dialog"], [role="alertdialog"], dialog[open], [aria-modal="true"]') !== null;
}

/**
 * The `/` key opens the search of the universe in the address (E-17), set once by the frame. It does
 * nothing in a field, an editor or an open dialog (the universe menu is one), outside a universe, or with a modifier.
 * In player mode the GM keeps the mode (`mode=joueur`).
 */
export function useRaccourciRecherche() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { mode } = useVue();
  const { univers } = useUnivers();
  const ref = refUniversDeLAdresse(pathname);
  const lu = univers.etat === 'ok' ? universDeRef(univers.valeur, ref) : undefined;
  const id = ref === null ? null : lu ? adresseUnivers(lu) : ref;
  useEffect(() => {
    if (id === null || adresseRecherche(id, 'mj') === undefined) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (saisieEnCours(document.activeElement)) return;
      e.preventDefault();
      const adresse = adresseRecherche(id, 'mj')!;
      if (pathname !== adresse) navigate(adresseRecherche(id, mode)!);
      // Already there, or arriving: the field takes the focus.
      setTimeout(() => document.querySelector<HTMLElement>('[data-champ-recherche]')?.focus(), 0);
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [id, pathname, mode, navigate]);
}
