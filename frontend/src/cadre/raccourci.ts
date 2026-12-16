import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { refUniversDeLAdresse, universDeRef } from '../adresse-univers';
import { useUnivers } from '../cadre-contexte';
import { LIGNES_UNIVERS } from '../menu';
import { ecranEnregistre } from '../registre';
import { useOuverture } from './OuvertureRapide';

/** The search line of the menu (E-17): `/` and the bar's « Rechercher » open E-44 instead of going there; its address stays the target of E-44's « full search » line. */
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
 * The `/` key opens the quick opening (E-44) of the universe in the address; this file is the only listener of the key.
 * It does nothing in a field, an editor or an open dialog (the universe menu is one), outside a universe, with a modifier,
 * or in an address the account has no role in (the frame mounts E-44 only inside a universe).
 */
export function useRaccourciRecherche() {
  const { pathname } = useLocation();
  const { univers } = useUnivers();
  const { ouvrirPalette } = useOuverture();
  const ref = refUniversDeLAdresse(pathname);
  const lu = univers.etat === 'ok' ? universDeRef(univers.valeur, ref) : undefined;
  const dedans = ref !== null && (univers.etat !== 'ok' || lu !== undefined);
  useEffect(() => {
    if (!dedans) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (saisieEnCours(document.activeElement)) return;
      e.preventDefault();
      ouvrirPalette();
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [dedans, ouvrirPalette]);
}
