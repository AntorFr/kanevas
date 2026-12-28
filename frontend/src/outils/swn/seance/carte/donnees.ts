// The map of the session, read once: the package in the app, the address of the tool on the site; the same document in both
// (`src/outils/swn/carte/paquet.ts`), and the core that draws its sky. Nothing is asked of the network after that.
import { useCallback, useEffect, useState } from 'react';

import type { CoeurCarte } from '../../../../../../src/outils/swn/carte/coeur';
import { lirePaquetCarte, type PaquetCarte } from '../../../../../../src/outils/swn/carte/paquet';
import { chargerModule } from '../../../../wasm/charger';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { lirePartOutil, type PartLue } from '../../../table/seance/donnees/part-outil';
import type { AccesSeance } from '../../../table/seance/donnees/port';

/** `sans`: the package was made without the map, or by a version this one does not read. */
export type CarteLue = { etat: 'lecture' } | { etat: 'echec' } | { etat: 'sans' } | { etat: 'prete'; paquet: PaquetCarte; coeur: CoeurCarte };

/** The document in what the tool gave: under `carte` in its contribution to the package, by itself at its address. */
export function carteDeLaPart({ source, part }: PartLue): PaquetCarte | null {
  return lirePaquetCarte(source === 'paquet' ? (part as { carte?: unknown } | null)?.carte : part);
}

type Finie = Exclude<CarteLue, { etat: 'lecture' }>;
const lues = new WeakMap<AccesSeance, Promise<Finie>>();
/** Asked once per access; only a success is kept, so a failure is asked again. */
function lireCarte(acces: AccesSeance, univers: number, seance: string): Promise<Finie> {
  let lecture = lues.get(acces);
  if (!lecture) {
    lecture = Promise.all([lirePartOutil({ univers, seance, outil: 'swn/seance', chemin: 'swn/seance/carte' }), chargerModule('coeur')]).then(
      ([part, coeur]): Finie => { const paquet = carteDeLaPart(part); return paquet ? { etat: 'prete', paquet, coeur } : { etat: 'sans' }; },
      (): Finie => ({ etat: 'echec' }),
    );
    lues.set(acces, lecture);
    void lecture.then((l) => { if (l.etat !== 'prete') lues.delete(acces); });
  }
  return lecture;
}

export function useCarte(): { carte: CarteLue; relire: () => void } {
  const { acces, seance } = useSeance();
  const { univers, entete: { cle } } = seance;
  const [carte, setCarte] = useState<CarteLue>({ etat: 'lecture' });
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let vivant = true;
    setCarte({ etat: 'lecture' });
    void lireCarte(acces, univers, cle).then((l) => { if (vivant) setCarte(l); });
    return () => { vivant = false; };
  }, [acces, univers, cle, essai]);
  return { carte, relire: useCallback(() => setEssai((n) => n + 1), []) };
}
