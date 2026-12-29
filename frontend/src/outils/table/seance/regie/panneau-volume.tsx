import { Volume2, VolumeX } from 'lucide-react';

import { Curseur } from '../../../../ui';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import type { SortieSon } from '../donnees/port';
import { commandeFil } from '../gestes';
import { PanneauTable, ToucheTable } from '../ui';
import { useSonDeSeance } from './bloc-sons';
import { useGestesRegie } from './gestes';
import { sonsDemandes } from './sons-regles';
import './regie.css';

const VOLUMES = [['general', 'Général'], ['musique', 'Musique'], ['fond', 'Fonds'], ['bruitage', 'Bruitages']] as const;
type Cible = (typeof VOLUMES)[number][0];

// The level each cut line had, so that its key gives it back even after the panel was closed. State of this screen.
const avantCoupure = new WeakMap<SortieSon, Partial<Record<Cible, number>>>();

/**
 * The four volumes of THIS device, and what plays under each: the slider sets, the icon cuts and gives back. They are no state
 * of the session: nothing here is written in it, and « Annuler » does not touch them. « Tout couper » is the gesture of the
 * session, the same as in the column: what it stops, it stops on every device, and it can be taken back.
 */
export default function PanneauVolumeSeance({ onFermer }: PropsPanneauSeance) {
  const { acces, fil } = useSeance();
  const g = useGestesRegie();
  const { lecteur, sortie } = useSonDeSeance(acces);
  const rienNeJoue = sonsDemandes(fil.etat.son).length === 0;
  const regler = (cle: Cible, volume: number): void => void lecteur.sortie.reglerVolume(cle, volume);
  const basculer = (cle: Cible): void => {
    const gardes = avantCoupure.get(lecteur.sortie) ?? {};
    const volume = sortie.volumes[cle];
    if (volume === 0) return regler(cle, gardes[cle] ?? 1);
    avantCoupure.set(lecteur.sortie, { ...gardes, [cle]: volume });
    regler(cle, 0);
  };
  return (
    <PanneauTable titre="Volume" sousTitre="De cet appareil seulement" place="droite" largeur={560} onFermer={onFermer}>
      <ul className="ts-regie-volumes">
        {VOLUMES.map(([cle, nom]) => {
          const jouent = cle === 'general' ? [] : sortie.sons.filter((s) => s.lecture === cle).map((s) => s.nom);
          const volume = sortie.volumes[cle];
          return (
            <li key={cle}>
              <ToucheTable forme="icone" variante="fantome" icone={volume === 0 ? VolumeX : Volume2} nom={`${volume === 0 ? 'Remettre' : 'Couper'} : ${nom}`} onClick={() => basculer(cle)} />
              <span className="ts-regie-volume-nom"><b>{nom}</b>{jouent.length > 0 && <small>{jouent.join(', ')}</small>}</span>
              <Curseur enLigne etiquette={`Volume : ${nom}`} valeur={volume} min={0} max={1} pas={0.05} onChange={(v) => regler(cle, v)} />
              <span className={`ts-regie-volume-dit${volume === 0 ? ' ts-regie-coupe' : ''}`}>{volume === 0 ? 'coupé' : `${Math.round(volume * 100)} %`}</span>
            </li>
          );
        })}
      </ul>
      <ToucheTable icone={VolumeX} disabled={g.fermee !== null || rienNeJoue} precision={rienNeJoue ? 'Rien ne joue' : g.fermee ?? undefined} onClick={() => void g.jouer([commandeFil('sons_couper', {})])}>Tout couper</ToucheTable>
    </PanneauTable>
  );
}
