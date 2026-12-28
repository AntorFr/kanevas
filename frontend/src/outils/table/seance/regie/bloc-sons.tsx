import { Volume2 } from 'lucide-react';
import { useMemo, useSyncExternalStore } from 'react';

import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import type { AccesSeance } from '../donnees/port';
import { commandeFil } from '../gestes';
import { RegieSons, SectionRegie, ToucheTable } from '../ui';
import { commandeSon, useGestesRegie } from './gestes';
import { lecteurDe } from './lecteur';
import { direJouent, sonsEnCours, sonsOfferts } from './modele';
import { sonsConnus } from './sons-regles';

/** The keys of the panels of the sounds, in the registry of the shell. */
export const PANNEAU_SONS = 'regie-sons';
export const PANNEAU_VOLUME = 'regie-volume';

/** The sound of this device, kept up to date: what the output plays, and what it could not. */
export function useSonDeSeance(acces: AccesSeance) {
  const lecteur = lecteurDe(acces);
  const { sortie } = lecteur;
  return { lecteur, sortie: useSyncExternalStore(sortie.abonner, sortie.etat, sortie.etat), ...useSyncExternalStore(lecteur.abonner, lecteur.lire, lecteur.lire) };
}

/**
 * The last block of the column: what the session plays, one key to stop it all, the sounds at hand, all the others. A browser
 * that waits for a touch before any sound says so above, with the key that lifts it.
 */
export function BlocSons() {
  const { acces, seance, preparation, fil } = useSeance();
  const { panneau, ouvrir, fermer } = useCoquille();
  const g = useGestesRegie();
  const { lecteur, sortie, refuses, inconnus } = useSonDeSeance(acces);
  const connus = useMemo(() => sonsConnus(preparation), [preparation]);
  const { favoris } = sonsOfferts(preparation, fil.etat, connus);
  const close = seance.entete.statut === 'close';
  const basculer = (cle: string) => () => (panneau === cle ? fermer() : ouvrir(cle));
  return (
    <>
      {sortie.bloque && (
        <SectionRegie nom="Son en attente">
          <ToucheTable large icone={Volume2} precision="Le navigateur attend un toucher" onClick={() => void lecteur.sortie.activer()}>Activer le son</ToucheTable>
        </SectionRegie>
      )}
      <RegieSons
        enCours={close ? [] : direJouent(sonsEnCours(fil.etat, connus, refuses, inconnus))} muet={sortie.volumes.general === 0}
        onVolume={basculer(PANNEAU_VOLUME)} volumeOuvert={panneau === PANNEAU_VOLUME}
        onToutCouper={() => void g.jouer([commandeFil('sons_couper', {})])}
        favoris={(close || sortie.bloque ? [] : favoris).map((s) => ({ cle: s.cle, nom: s.nom, joue: s.joue, ambiance: s.lecture !== 'bruitage' }))}
        onSon={(cle) => { const s = favoris.find((x) => x.cle === cle); if (s) void g.jouer([commandeSon(s)]); }}
        onTous={basculer(PANNEAU_SONS)} tousOuverts={panneau === PANNEAU_SONS}
      />
    </>
  );
}
