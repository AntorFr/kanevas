import { Eye, EyeOff, Images, MonitorOff, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { SectionRegie } from './regie';
import { ToucheTable } from './touche-table';

/** What the preview says at a glance: they see something, nothing, the alert, or no screen is plugged. */
export type EtatEcranRegie = 'montre' | 'rien' | 'alerte' | 'debranche';

/** The preview of the players' screen, 16/9, with the colours of THEIR screen inside. A touch opens it larger. */
export function ApercuEcran({ etat, onAgrandir, agrandi, children }: {
  etat: EtatEcranRegie;
  onAgrandir?: () => void;
  agrandi?: boolean;
  /** The view itself, drawn to fill its box. Nothing in it can be touched. */
  children?: ReactNode;
}) {
  const dedans = <span className="ts-apercu-vue ts-joueurs" aria-hidden="true">{children}</span>;
  const classe = `ts-apercu ts-apercu-${etat}`;
  if (!onAgrandir) return <div className={classe}>{dedans}</div>;
  return <button type="button" className={classe} aria-label="Agrandir l’écran joueurs et le régler" aria-expanded={agrandi} onClick={onAgrandir}>{dedans}</button>;
}

const DIT = { rien: 'Rien ne leur est montré', debranche: 'Aucun écran joueur connecté' };

/** First block of the column: the preview, what they see in words, the pictures, and one key to hide everything or put it back. */
export function RegieEcran({ etat, phrase, apercu, onAgrandir, agrandi, onImages, imagesOuvertes, masque, onMasquer, onRemettre, children }: {
  etat: EtatEcranRegie;
  /** What they see, in words. Absent, what the state says by itself. */
  phrase?: string;
  apercu?: ReactNode;
  onAgrandir?: () => void;
  agrandi?: boolean;
  onImages: () => void;
  imagesOuvertes: boolean;
  /** Everything was hidden by the key: it now puts it back. */
  masque: boolean;
  onMasquer: () => void;
  onRemettre: () => void;
  /** The settings of an animated display, under the keys. */
  children?: ReactNode;
}) {
  const voient = etat === 'montre' || etat === 'alerte';
  const Icone = voient ? Eye : etat === 'debranche' ? MonitorOff : EyeOff;
  return (
    <SectionRegie nom="Écran joueurs" className="ts-regie-ecran">
      <ApercuEcran etat={etat} onAgrandir={onAgrandir} agrandi={agrandi}>{apercu}</ApercuEcran>
      <p className={`ts-regie-vu${voient ? ' ts-regie-voient' : ''}`}><Icone size={18} strokeWidth={1.75} aria-hidden="true" /><span>{phrase ?? (voient ? 'Ils voient l’écran' : DIT[etat])}</span></p>
      <div className="ts-regie-deux">
        <ToucheTable icone={Images} marge="serree" ouverte={imagesOuvertes} onClick={onImages}>Images</ToucheTable>
        {masque
          ? <ToucheTable icone={Undo2} marge="serree" onClick={onRemettre}>Remettre</ToucheTable>
          : <ToucheTable marge="serree" disabled={etat === 'rien'} onClick={onMasquer}>Tout masquer</ToucheTable>}
      </div>
      {children}
    </SectionRegie>
  );
}
