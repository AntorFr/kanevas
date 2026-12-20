import { lire } from '../api';
import type { Fiche } from '../ecrans/fiche/types';
import { LIGNES_COMPTE, LIGNES_HORS_UNIVERS, type BlocMenu, type Ligne } from '../menu';

/** What E-44 lists, from the lines `lignesMenu` returns (AD-ouverture-1): no second list, no second visibility rule. */
export interface GroupeOuverture {
  titre: 'Outils' | 'Fonctions';
  lignes: Ligne[];
}

const BLOCS_OUTILS = ['outils-univers', 'outils-systeme'];
const BLOCS_FONCTIONS = ['univers', 'instance'];

/**
 * Tools under « Outils »; under « Fonctions » the lines of the `univers` and `instance` blocks, « Mes jetons d’API » and « Mes univers ».
 * Only lines that lead to an address; the search line, the theme, the sign-out and the disclosure are not lines of these blocks.
 */
export function lignesOuverture(menu: { gauche: BlocMenu[]; droite: BlocMenu[] }): GroupeOuverture[] {
  const blocs = [...menu.gauche, ...menu.droite];
  const de = (noms: string[]) => blocs.filter((b) => noms.includes(b.bloc)).flatMap((b) => b.lignes).filter((l) => l.cle !== 'recherche');
  const outils = de(BLOCS_OUTILS);
  if (blocs.length === 0) return [];
  const fonctions = [
    ...de(BLOCS_FONCTIONS),
    ...LIGNES_COMPTE.filter((l) => l.cle === 'jetons'),
    ...LIGNES_HORS_UNIVERS.filter((l) => l.cle === 'mes-univers'),
  ];
  return [
    { titre: 'Outils' as const, lignes: outils },
    { titre: 'Fonctions' as const, lignes: fonctions },
  ].filter((g) => g.lignes.length > 0);
}

const plier = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');

/** Lines whose name contains the typed words, case and accents ignored. */
export function filtrer(lignes: Ligne[], saisie: string): Ligne[] {
  const q = plier(saisie.trim());
  return q === '' ? lignes : lignes.filter((l) => plier(l.libelle).includes(q));
}

export const MAX_FICHES = 8;

type Lire = <T>(chemin: string, signal?: AbortSignal) => Promise<T>;

/** E-44's only call to the server (AD-ouverture-2, AD-63): the existing search, first page, 8 sheets at most. */
export async function chercherFiches(
  universId: number | string,
  saisie: string,
  { joueur = false, signal, lireFn = lire }: { joueur?: boolean; signal?: AbortSignal; lireFn?: Lire } = {},
): Promise<Fiche[]> {
  const chemin = `/api/univers/${universId}/fiches?q=${encodeURIComponent(saisie)}${joueur ? '&mode=joueur' : ''}`;
  const page = await lireFn<{ fiches: Fiche[] }>(chemin, signal);
  return page.fiches.slice(0, MAX_FICHES);
}

/** The typing delay of E-44: a request 150 ms after the last keystroke, the previous one aborted, an older answer dropped. */
export function rechercheDifferee<T>(
  chercher: (saisie: string, signal: AbortSignal) => Promise<T>,
  { delai = 150, surResultat, surErreur }: { delai?: number; surResultat?: (saisie: string, r: T) => void; surErreur?: (saisie: string, e: unknown) => void } = {},
) {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  let controle: AbortController | undefined;
  let n = 0;
  const annuler = () => {
    if (minuteur !== undefined) clearTimeout(minuteur);
    minuteur = undefined;
    controle?.abort();
    controle = undefined;
  };
  return {
    saisir(saisie: string) {
      annuler();
      const mien = ++n;
      minuteur = setTimeout(() => {
        minuteur = undefined;
        const c = (controle = new AbortController());
        chercher(saisie, c.signal).then(
          (r) => { if (mien === n && !c.signal.aborted) surResultat?.(saisie, r); },
          (e) => { if (mien === n && !c.signal.aborted) surErreur?.(saisie, e); },
        );
      }, delai);
    },
    fermer() {
      n += 1;
      annuler();
    },
  };
}

export type Choix = { nature: 'ligne'; ligne: Ligne } | { nature: 'fiche'; id: number } | { nature: 'recherche'; saisie: string };

/** The address the documents frame navigates for a choice (AD-ouverture-3); `mode=joueur` kept where the menu keeps it. */
export function ouvrirDocuments(choix: Choix, { universId, joueur = false }: { universId: number | string; joueur?: boolean }): string {
  const mode = joueur ? 'mode=joueur' : '';
  switch (choix.nature) {
    case 'ligne':
      return choix.ligne.chemin(universId) + (joueur && choix.ligne.garderMode ? '?mode=joueur' : '');
    case 'fiche':
      return `/univers/${universId}/fiche/${choix.id}${joueur ? `?${mode}` : ''}`;
    case 'recherche':
      return `/univers/${universId}/recherche?q=${encodeURIComponent(choix.saisie)}${joueur ? `&${mode}` : ''}`;
  }
}
