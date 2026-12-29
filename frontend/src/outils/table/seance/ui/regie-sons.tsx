import { Volume2, VolumeX } from 'lucide-react';

import { SectionRegie } from './regie';
import { ToucheSon } from './touche-son';
import { ToucheTable } from './touche-table';

/** A sound at hand in the column; `ambiance`: a background that lasts, not a short sound. Drawn by `ToucheSon` (`touche-son.tsx`). */
export type SonFavori = { cle: string; nom: string; joue: boolean; ambiance?: boolean; raison?: string };

/** Last block of the column, always at its foot: what plays, one key to stop it all, two to four sounds at hand, all the others. */
export function RegieSons({ enCours, muet, onVolume, volumeOuvert, onToutCouper, favoris, onSon, onTous, tousOuverts }: {
  /** The names of what plays, in the order it started. */
  enCours: string[];
  /** The device is at zero: said by the icon, it stops nothing. */
  muet?: boolean;
  onVolume: () => void;
  volumeOuvert: boolean;
  onToutCouper: () => void;
  /** Two to four; more belong to « Tous les sons ». */
  favoris: SonFavori[];
  onSon: (cle: string) => void;
  onTous: () => void;
  tousOuverts: boolean;
}) {
  return (
    <SectionRegie nom="Sons" className="ts-regie-sons">
      <div className="ts-sons-ligne">
        <ToucheTable forme="icone" variante="fantome" icone={muet ? VolumeX : Volume2} nom={muet ? 'Régler le volume, à zéro' : 'Régler le volume'} ouverte={volumeOuvert} onClick={onVolume} />
        <span className={`ts-sons-joue${enCours.length ? '' : ' ts-sons-rien'}`}>{enCours.length ? enCours.join(' · ') : 'Rien ne joue'}</span>
        {enCours.length > 0 && <ToucheTable marge="serree" onClick={onToutCouper}>Tout couper</ToucheTable>}
      </div>
      {favoris.length > 0 && (
        <div className="ts-regie-deux">
          {favoris.map((s) => <ToucheSon key={s.cle} titre={s.nom} lecture={s.ambiance ? 'fond' : 'bruitage'} joue={s.joue} raison={s.raison} onClick={() => onSon(s.cle)} />)}
        </div>
      )}
      <ToucheTable large ouverte={tousOuverts} onClick={onTous}>Tous les sons</ToucheTable>
    </SectionRegie>
  );
}
