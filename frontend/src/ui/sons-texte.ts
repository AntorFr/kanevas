import { useEffect, type RefObject } from 'react';

import { lire } from '../api';
import { lecteur, useLecteur } from '../sons/lecteur';

/** Where the sounds of a text play: the universe, and whether the GM views as a player. */
export interface ContexteSons {
  universId: string | number;
  modeJoueur: boolean;
}

const PLAY = '<polygon points="6 3 20 12 6 21 6 3"></polygon>';
const SQUARE = '<rect width="18" height="18" x="3" y="3" rx="2"></rect>';
const icone = (corps: string) =>
  `<svg class="son-icone" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;

export const idLectureTexte = (universId: string | number, cle: string) => `${universId}:${cle}`;

/** The state of a `button.son-lecture` the server rendered for `son:cle:K` (AD-sons-7): icon, name, `aria-pressed`. */
export function habillerBouton(b: HTMLElement, joue: boolean): void {
  const nom = b.dataset.nom ?? b.textContent ?? '';
  b.setAttribute('aria-pressed', String(joue));
  b.setAttribute('aria-label', joue ? `Arrêter ${nom}` : `Écouter ${nom}`);
  if (b.dataset.etat === String(joue) && b.querySelector('.son-icone')) return;
  b.dataset.etat = String(joue);
  const svg = b.querySelector('.son-icone');
  if (svg) svg.outerHTML = icone(joue ? SQUARE : PLAY);
  else b.insertAdjacentHTML('afterbegin', icone(joue ? SQUARE : PLAY));
}

/** Keeps the buttons of a rendered text in step with the player (click handling is `jouerBouton`). */
export function useBoutonsSon(ref: RefObject<HTMLElement | null>, html: string, contexte: ContexteSons | undefined): void {
  const etat = useLecteur();
  useEffect(() => {
    if (!contexte) return;
    for (const b of ref.current?.querySelectorAll<HTMLElement>('button.son-lecture') ?? []) {
      const cle = b.dataset.son ?? '';
      habillerBouton(b, etat.entrees.some((e) => e.id === idLectureTexte(contexte.universId, cle) && e.statut !== 'interrompue'));
    }
  }, [ref, html, etat, contexte?.universId]); // eslint-disable-line react-hooks/exhaustive-deps
}

interface SonLu {
  nom: string;
  type: 'musique' | 'fond' | 'bruitage';
  gain: number | null;
}

/** A click on a text's button: plays or stops the sound by the rule of its type (B-137), as the library does. */
export async function jouerBouton(b: HTMLElement, contexte: ContexteSons): Promise<void> {
  const cle = b.dataset.son;
  if (!cle) return;
  const base = `/api/univers/${contexte.universId}/sons/${encodeURIComponent(cle)}`;
  const mode = contexte.modeJoueur ? '?mode=joueur' : '';
  const id = idLectureTexte(contexte.universId, cle);
  const enCours = lecteur().etat().entrees.some((e) => e.id === id);
  if (enCours) return lecteur().arreter(id);
  try {
    const s = await lire<SonLu>(`${base}${mode}`);
    await lecteur().jouer({ id, nom: s.nom, type: s.type, url: `${base}/fichier${mode}`, gain: s.gain });
  } catch {
    /* the sound left meanwhile: the text keeps its button, the bar says nothing more */
  }
}
