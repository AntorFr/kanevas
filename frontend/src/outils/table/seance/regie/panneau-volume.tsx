import { VolumeX } from 'lucide-react';

import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { commandeFil } from '../gestes';
import { PanneauTable, Reglage, ToucheTable } from '../ui';
import { useSonDeSeance } from './bloc-sons';
import { useGestesRegie } from './gestes';
import { sonsDemandes } from './sons-regles';
import './regie.css';

const VOLUMES = [['general', 'Général'], ['musique', 'Musique'], ['fond', 'Fonds'], ['bruitage', 'Bruitages']] as const;
/** A volume is set by tenths. */
const CRANS = 10;

/**
 * The four volumes of THIS device, and what plays under each. They are no state of the session: nothing here is written in
 * it, and « Annuler » does not touch them. « Tout couper » is the gesture of the session, the same as in the column: what it
 * stops, it stops on every device, and it can be taken back.
 */
export default function PanneauVolumeSeance({ onFermer }: PropsPanneauSeance) {
  const { acces, fil } = useSeance();
  const g = useGestesRegie();
  const { lecteur, sortie } = useSonDeSeance(acces);
  const rienNeJoue = sonsDemandes(fil.etat.son).length === 0;
  return (
    <PanneauTable titre="Volume" sousTitre="De cet appareil seulement" place="droite" largeur={560} onFermer={onFermer}>
      <ul className="ts-regie-volumes">
        {VOLUMES.map(([cle, nom]) => {
          const jouent = cle === 'general' ? [] : sortie.sons.filter((s) => s.lecture === cle).map((s) => s.nom);
          return (
            <li key={cle}>
              <span className="ts-regie-volume-nom"><b>{nom}</b>{jouent.length > 0 && <small>{jouent.join(', ')}</small>}</span>
              <Reglage nom={`Volume : ${nom}`} moins={`Baisser : ${nom}`} plus={`Monter : ${nom}`} valeur={Math.round(sortie.volumes[cle] * CRANS)} maximum={CRANS} sur={CRANS} onChange={(v) => void lecteur.sortie.reglerVolume(cle, v / CRANS)} />
            </li>
          );
        })}
      </ul>
      <ToucheTable icone={VolumeX} disabled={g.fermee !== null || rienNeJoue} precision={rienNeJoue ? 'Rien ne joue' : g.fermee ?? undefined} onClick={() => void g.jouer([commandeFil('sons_couper', {})])}>Tout couper</ToucheTable>
    </PanneauTable>
  );
}
