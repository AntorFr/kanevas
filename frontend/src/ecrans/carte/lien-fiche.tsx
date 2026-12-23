import type { ReactNode } from 'react';

import { useQuitterSurface } from '../../cadre/retour';
import { adresseFiche } from './types';

/**
 * A link from E-11 to a sheet's page (E-9): it leaves through `ouvrirFiche`, which keeps the map's view on its entry and carries
 * « Retour à la carte » (AD-annexe-4). Still an anchor: the address is real, a modified click opens it as any link.
 */
export function LienFiche({ universId, ficheId, title, children }: { universId: string; ficheId: number; title?: string; children: ReactNode }) {
  const { ouvrirFiche } = useQuitterSurface();
  return (
    <a
      href={adresseFiche(universId, ficheId)}
      title={title}
      onClick={(ev) => {
        if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        ouvrirFiche(ficheId, { depuis: universId });
      }}
    >
      {children}
    </a>
  );
}
