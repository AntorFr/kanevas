import { useEffect, useRef, type RefObject } from 'react';

/**
 * Where a row must scroll so that `[debut, fin]` is seen, with `marge` around; the same place when it already is.
 * The row alone scrolls: `scrollIntoView` would also move what contains it.
 */
export function defilement(vue: { gauche: number; largeur: number }, objet: { debut: number; fin: number }, marge: number): number {
  if (objet.debut - marge < vue.gauche) return Math.max(0, objet.debut - marge);
  if (objet.fin + marge > vue.gauche + vue.largeur) return objet.fin + marge - vue.largeur;
  return vue.gauche;
}

/** Keeps the child marked `data-courant` in sight each time `cle` changes. */
export function useGarderVisible<T extends HTMLElement>(cle: string | undefined, marge = 40): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const file = ref.current;
    const objet = file?.querySelector<HTMLElement>('[data-courant]');
    if (!file || !objet) return;
    const f = file.getBoundingClientRect();
    const o = objet.getBoundingClientRect();
    const debut = o.left - f.left + file.scrollLeft;
    file.scrollLeft = defilement({ gauche: file.scrollLeft, largeur: file.clientWidth }, { debut, fin: debut + o.width }, marge);
  }, [cle, marge]);
  return ref;
}
