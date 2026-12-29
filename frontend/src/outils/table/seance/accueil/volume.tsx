import { VolumeX } from 'lucide-react';

import type { EtatSortieSon, SortieSon } from '../donnees/port';
import { PanneauTable, Reglage, ToucheTable } from '../ui';

const VOLUMES = [['general', 'Général'], ['musique', 'Musique'], ['fond', 'Fonds'], ['bruitage', 'Bruitages']] as const;
/** A volume is set by tenths. */
const CRANS = 10;
/** « Tout couper » fades out over this, in seconds. */
const FONDU_S = 2;

/** What the key of the sound names: the music that plays, else what else does, else « Son ». */
export const sonNomme = ({ sons }: Pick<EtatSortieSon, 'sons'>): string => (sons.find((s) => s.lecture === 'musique') ?? sons[0])?.nom ?? 'Son';

/** The four volumes of the device, what plays under each, and the key that cuts everything. It reads the output and orders it; it holds nothing. */
export function PanneauVolume({ etat, sortie, onFermer }: { etat: EtatSortieSon; sortie: SortieSon; onFermer: () => void }) {
  return (
    <PanneauTable titre="Volume" place="droite" largeur={560} onFermer={onFermer}>
      <ul className="ts-accueil-volumes">
        {VOLUMES.map(([cle, nom]) => {
          const jouent = cle === 'general' ? [] : etat.sons.filter((s) => s.lecture === cle).map((s) => s.nom);
          return (
            <li key={cle}>
              <span className="ts-accueil-volume-nom"><b>{nom}</b>{jouent.length > 0 && <small>{jouent.join(', ')}</small>}</span>
              <Reglage nom={`Volume : ${nom}`} moins={`Baisser : ${nom}`} plus={`Monter : ${nom}`} valeur={Math.round(etat.volumes[cle] * CRANS)} maximum={CRANS} sur={CRANS} onChange={(v) => void sortie.reglerVolume(cle, v / CRANS)} />
            </li>
          );
        })}
      </ul>
      <ToucheTable icone={VolumeX} disabled={etat.sons.length === 0} precision={etat.sons.length === 0 ? 'Rien ne joue' : undefined} onClick={() => void sortie.toutCouper(FONDU_S)}>Tout couper</ToucheTable>
    </PanneauTable>
  );
}
