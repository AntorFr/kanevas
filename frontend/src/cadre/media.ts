import { useEffect, useState } from 'react';

/** True while the media query matches (false where there is no window). */
export function useMedia(requete: string): boolean {
  const [oui, setOui] = useState(() => typeof window !== 'undefined' && window.matchMedia(requete).matches);
  useEffect(() => {
    const mq = window.matchMedia(requete);
    const maj = () => setOui(mq.matches);
    maj();
    mq.addEventListener('change', maj);
    return () => mq.removeEventListener('change', maj);
  }, [requete]);
  return oui;
}

/** The phone width of the documents frame (docs/ecrans.md): the tree is a drawer, the breadcrumb a second row. */
export const TELEPHONE = '(max-width: 759px)';
