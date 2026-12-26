import { useEffect, useRef, useState, type RefObject } from 'react';

/** What the pill keeps of the universe name and of the title before the commands row gives room back. */
const NOM_LISIBLE = 96;
const TITRE_LISIBLE = 48;

/**
 * The width budget of a surface's top row, measured rather than cut at a width (AD-navigation-univers-7: no breakpoint of its
 * own): true when the commands, the Mode toggle in full, would leave the pill less than what it needs to be read; the toggle then
 * shrinks to one icon. Also gives the frame the pill's width (`--w-pastille`), which its banners do not exceed.
 */
export function useBudgetPastille(racine: RefObject<HTMLElement | null>): boolean {
  const [serre, setSerre] = useState(false);
  // The toggle's width in full, kept from the last time it was drawn so.
  const pleine = useRef(0);
  const serreCourant = useRef(serre);
  serreCourant.current = serre;
  useEffect(() => {
    const cadre = racine.current;
    const pastille = cadre?.querySelector<HTMLElement>('.pastille-cadre');
    const commandes = cadre?.querySelector<HTMLElement>('.commandes');
    if (!cadre || !pastille || !commandes || typeof ResizeObserver === 'undefined') return;
    const largeur = (el: Element | null) => (el as HTMLElement | null)?.offsetWidth ?? 0;
    // An element's width with its cut text given back up to `max`.
    const avec = (el: HTMLElement | null, texte: HTMLElement | null, max: number) =>
      el && texte ? el.offsetWidth - texte.clientWidth + Math.min(texte.scrollWidth, max) : largeur(el);
    const mesurer = () => {
      cadre.style.setProperty('--w-pastille', `${pastille.offsetWidth}px`);
      const bascule = commandes.querySelector<HTMLElement>(':scope > .mode, :scope > .commandes-modes + .bouton-icone');
      if (!bascule) return;
      if (bascule.classList.contains('mode')) pleine.current = bascule.offsetWidth;
      const style = getComputedStyle(cadre);
      const disponible = cadre.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - parseFloat(style.columnGap);
      const rangee = commandes.offsetWidth - bascule.offsetWidth + pleine.current;
      const enfants = Array.from(pastille.children).filter((e): e is HTMLElement => (e as HTMLElement).offsetWidth > 0);
      const css = getComputedStyle(pastille);
      let besoin = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight) + 2 + parseFloat(css.columnGap) * (enfants.length - 1);
      for (const e of enfants) {
        if (e.classList.contains('menu-univers-racine')) besoin += avec(e, e.querySelector<HTMLElement>('.bouton-univers .nom'), NOM_LISIBLE);
        else if (e.classList.contains('nom-outil')) besoin += avec(e, e.querySelector<HTMLElement>('.tronque'), Infinity);
        else if (e.classList.contains('titre-cadre')) besoin += Math.min(e.scrollWidth, TITRE_LISIBLE);
        else besoin += e.offsetWidth;
      }
      const trop = rangee + besoin > disponible;
      if (trop !== serreCourant.current) setSerre(trop);
    };
    mesurer();
    const tailles = new ResizeObserver(mesurer);
    for (const e of [cadre, pastille, commandes]) tailles.observe(e);
    // A name or a title that arrives in a pill already at its narrowest changes no box.
    const textes = new MutationObserver(mesurer);
    textes.observe(pastille, { childList: true, subtree: true, characterData: true });
    return () => {
      tailles.disconnect();
      textes.disconnect();
    };
  }, [racine, serre]);
  return serre;
}
