// What the players see right now, held for whoever draws it: the television, the preview of the column, the enlarged view. One store
// an access, so that two previews read the view once. It reads when someone looks, again at each signal, and stops when nobody does.
import { useSyncExternalStore } from 'react';

import type { VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { estErreurAcces, type AccesSeance, type AccesVue, type CodeErreurAcces } from '../donnees/port';

/** The access of the players or the one of the GM: both build the same view. */
export type SourceVue = Pick<AccesVue, 'lireVue'> & { suivre(surChangement: () => void): () => void };

/** The view, `null` until it was read; `echec`: why the last read failed, `null` after a good one. The last view stays meanwhile. */
export interface VueTenue { vue: VueTable | null; echec: CodeErreurAcces | null }

export interface TenueVue {
  lire(): VueTenue;
  /** The first one to look starts the reads, the last one to leave stops them. */
  abonner(surChangement: () => void): () => void;
}

/** How long before a read that failed is tried again. */
const RELANCE_MS = 3000;
type Plus = (faire: () => void) => () => void;
const plusTard: Plus = (faire) => {
  const minuterie = setTimeout(faire, RELANCE_MS);
  return () => clearTimeout(minuterie);
};

const RIEN: VueTenue = { vue: null, echec: null };

/** The store of one access. A view equal to the last one keeps its identity: what draws it does not move. */
export function tenirVue(source: SourceVue, relancer: Plus = plusTard): TenueVue {
  let tenue = RIEN;
  let texte: string | null = null;
  const abonnes = new Set<() => void>();
  let arreter: (() => void) | null = null;
  let sansRelance: (() => void) | null = null;
  // Grows each time the reads start or stop: the answer of an older turn is dropped.
  let tour = 0;
  let lit = false;
  let encore = false;
  const poser = (t: VueTenue): void => {
    tenue = t;
    for (const f of [...abonnes]) f();
  };
  async function lire(): Promise<void> {
    if (lit) { encore = true; return; }
    const t = tour;
    lit = true;
    sansRelance?.();
    sansRelance = null;
    do {
      encore = false;
      try {
        const { vue } = await source.lireVue();
        if (t !== tour) return;
        const lu = JSON.stringify(vue);
        if (lu !== texte || tenue.echec !== null) poser({ vue: lu === texte ? tenue.vue : vue, echec: null });
        texte = lu;
      } catch (e) {
        if (t !== tour) return;
        const echec = estErreurAcces(e) ? e.code : 'indisponible';
        // The session went away, or is not for this reader: what it showed goes too, and nothing is asked again before a signal.
        if (echec === 'introuvable') { texte = null; poser({ vue: null, echec }); } else {
          if (tenue.echec !== echec) poser({ ...tenue, echec });
          if (!encore) sansRelance = relancer(() => void lire());
        }
      }
    } while (encore);
    lit = false;
  }
  return {
    lire: () => tenue,
    abonner(surChangement) {
      const abonne = (): void => surChangement();
      abonnes.add(abonne);
      if (abonnes.size === 1) {
        tour += 1;
        lit = encore = false;
        arreter = source.suivre(() => void lire());
        void lire();
      }
      return () => {
        if (!abonnes.delete(abonne) || abonnes.size > 0) return;
        tour += 1;
        lit = encore = false;
        arreter?.();
        sansRelance?.();
        arreter = sansRelance = null;
      };
    },
  };
}

const tenues = new WeakMap<object, TenueVue>();
/** The store of an access, the same for everyone who asks. */
export function tenueDe(acces: AccesVue | AccesSeance): TenueVue {
  let tenue = tenues.get(acces);
  if (!tenue) tenues.set(acces, (tenue = tenirVue({ lireVue: () => acces.lireVue(), suivre: (f) => acces.suivre(() => f()) })));
  return tenue;
}

/** What the players see, kept up to date while the component is there. */
export function useVueTenue(acces: AccesVue | AccesSeance): VueTenue {
  const tenue = tenueDe(acces);
  return useSyncExternalStore(tenue.abonner, tenue.lire, tenue.lire);
}
