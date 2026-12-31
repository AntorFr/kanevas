import type { ReactNode } from 'react';

import { Bulle, useBulle, type ContenuBulle } from './bulle';
import { classeFamille, type FamilleTable } from './racine';

/**
 * A word that is touched, inside a text: dots under it, and nothing else has them. In the ink of the text; `famille` gives it the colour
 * of the roll it asks for, `vers` that of what leads elsewhere. With a `bulle` it says what it is; otherwise it does `onToucher`.
 */
export function MotTouchable({ children, famille, vers, nom, onToucher, bulle }: {
  children: ReactNode;
  famille?: FamilleTable;
  vers?: boolean;
  /** Accessible name, when the word does not say what the touch does. */
  nom?: string;
  onToucher?: () => void;
  bulle?: ContenuBulle;
}) {
  const b = useBulle();
  return (
    <>
      <button type="button" ref={b.ref} className={`ts-mot${famille ? ` ts-teinte ${classeFamille(famille)}` : ''}${vers ? ' ts-vers' : ''}`}
        aria-label={nom} aria-expanded={bulle ? b.ouverte : undefined} onClick={bulle ? b.basculer : onToucher}>
        {children}
      </button>
      {bulle && b.ouverte && <Bulle ancre={b.ref} famille={famille} {...bulle} onFermer={b.fermer} />}
    </>
  );
}
