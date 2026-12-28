import { AudioWaveform, Volume2, VolumeX } from 'lucide-react';

import { SectionRegie } from './regie';
import { ToucheTable } from './touche-table';

/** A sound under the finger: lit while it plays. Also used in the notes of a scene. */
export function ToucheSon({ nom, joue, ambiance, raison, onToucher }: {
  nom: string;
  joue: boolean;
  /** A background that lasts, not a short sound. */
  ambiance?: boolean;
  /** Why it cannot play here (« pas sur cet iPad »). */
  raison?: string;
  onToucher: () => void;
}) {
  const Icone = ambiance ? AudioWaveform : Volume2;
  return (
    <ToucheTable forme="libre" className="ts-son" choisie={joue} disabled={raison !== undefined} onClick={onToucher}>
      <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
      <span className="ts-son-nom">{nom}{raison && <small>{raison}</small>}</span>
    </ToucheTable>
  );
}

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
          {favoris.map((s) => <ToucheSon key={s.cle} nom={s.nom} joue={s.joue} ambiance={s.ambiance} raison={s.raison} onToucher={() => onSon(s.cle)} />)}
        </div>
      )}
      <ToucheTable large ouverte={tousOuverts} onClick={onTous}>Tous les sons</ToucheTable>
    </SectionRegie>
  );
}
