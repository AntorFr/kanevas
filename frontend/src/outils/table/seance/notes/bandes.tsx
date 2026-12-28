import { Suspense, lazy, useMemo, type ComponentType } from 'react';

import type { SceneJouee } from '../donnees/port';
import { OUTILS_SEANCE, type PropsBandeNotes } from '../modules';
import type { Poste } from './modele';

const chargees = new Map<string, ComponentType<PropsBandeNotes>>();
/** The band each tool lays at the foot of « Pour toi » (`OutilSeance.bandeNotes`): who the notes of this place name. */
export function Bandes({ mots, scene, poste }: { mots: string; scene: SceneJouee; poste: Poste | null }) {
  const bandes = useMemo(() => OUTILS_SEANCE.flatMap((o) => {
    if (!o.bandeNotes) return [];
    if (!chargees.has(o.outil)) chargees.set(o.outil, lazy(o.bandeNotes));
    return [{ outil: o.outil, Bande: chargees.get(o.outil)! }];
  }), []);
  const deja = poste?.genre === 'hote' ? poste.element.donnees.fiche : null;
  return <Suspense fallback={null}>{bandes.map(({ outil, Bande }) => <Bande key={outil} mots={mots} scene={scene.cle} deja={deja} />)}</Suspense>;
}
