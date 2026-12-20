// The page's one WebGL context (AD-vue3d-1): one canvas and one `Rendu3D`, made at the first need and lent to the 3D view that
// shows them — the panel's, then the dialog's, which takes it from the panel and gives it back. Changing body reuses it.
import { Rendu3D } from './vue-3d-gl';

export interface Emprunt {
  toile: HTMLCanvasElement;
  rendu: Rendu3D;
  /** Gives the canvas back: the borrower under this one, if any, takes it again (its `surRetour`). */
  rendre: () => void;
}

interface Emprunteur {
  hote: HTMLElement;
  surRetrait: () => void;
  surRetour?: () => void;
}

let toile: HTMLCanvasElement | null = null;
let rendu: Rendu3D | null = null;
/** The borrowers, the one that has the canvas last. */
const pile: Emprunteur[] = [];

/** A lost context is dropped: the next borrow makes a new one. */
function perdu(e: Event): void {
  e.preventDefault();
  toile?.removeEventListener('webglcontextlost', perdu);
  toile?.remove();
  toile = null;
  rendu = null;
}

/** Borrows the page's canvas and projector, moving the canvas into `hote`. The borrower that had it is told (`surRetrait`).
 *  Throws where WebGL2 cannot run. */
export function emprunter(hote: HTMLElement, surRetrait: () => void, surRetour?: () => void): Emprunt {
  if (!toile || !rendu) {
    const c = document.createElement('canvas');
    const r = new Rendu3D(c);
    c.addEventListener('webglcontextlost', perdu);
    toile = c;
    rendu = r;
  }
  const moi: Emprunteur = { hote, surRetrait, surRetour };
  const dessus = pile[pile.length - 1];
  pile.push(moi);
  hote.appendChild(toile);
  dessus?.surRetrait();
  return {
    toile,
    rendu,
    rendre: () => {
      const i = pile.indexOf(moi);
      if (i < 0) return;
      pile.splice(i, 1);
      if (i !== pile.length) return;
      const dessous = pile[pile.length - 1];
      if (toile && dessous) {
        dessous.hote.appendChild(toile);
        dessous.surRetour?.();
      } else {
        toile?.remove();
      }
    },
  };
}

/** Lets go of the context, the textures and the canvas (the system page unmounts). */
export function detruire(): void {
  pile.length = 0;
  if (toile) toile.removeEventListener('webglcontextlost', perdu);
  rendu?.detruire();
  toile?.remove();
  toile = null;
  rendu = null;
}
