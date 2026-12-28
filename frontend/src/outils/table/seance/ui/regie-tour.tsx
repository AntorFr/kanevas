import { Eye, EyeOff, Play, Siren, Undo2 } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import { SectionRegie } from './regie';
import { ToucheTable } from './touche-table';

/**
 * Second block of the column, what the moment asks for: the initiative shown or not, the alert, and what a session adds
 * (`children`). With nothing to offer it is not there. The alert that sounds, and a reason to read, take the whole width.
 */
export function RegieTour({ initiative, alerte, children }: {
  /** In a fight only. */
  initiative?: { montree: boolean; onBasculer: () => void; raison?: string };
  /** Where an alert can be raised, and everywhere while it sounds. */
  alerte?: { sonne: boolean; onBasculer: () => void };
  children?: ReactNode;
}) {
  if (!initiative && !alerte && !children) return null;
  return (
    <SectionRegie nom="En ce moment">
      {children}
      {(initiative || alerte) && (
        <div className={initiative && alerte && !alerte.sonne && initiative.raison === undefined ? 'ts-regie-deux' : 'ts-regie-pile'}>
          {initiative && (
            <ToucheTable variante="table" marge="serree" large icone={initiative.montree ? Eye : EyeOff} choisie={initiative.montree} disabled={initiative.raison !== undefined} precision={initiative.raison} onClick={initiative.onBasculer}>Initiative</ToucheTable>
          )}
          {alerte && <ToucheTable variante="danger" marge="serree" large icone={Siren} choisie={alerte.sonne} onClick={alerte.onBasculer}>{alerte.sonne ? 'Fin de l’alerte' : 'Alerte'}</ToucheTable>}
        </div>
      )}
    </SectionRegie>
  );
}

/** What comes next, or what the GM made ready: its name, what it will bring, and the key that goes there. */
export function RegieSuite({ rang, titre, details = [], principale, onEnchainer, raison }: {
  /** « Ensuite · Scène 2 », « Prêt · Épilogue ». */
  rang: string;
  titre: string;
  /** « Image : surprise, à confirmer », « Sons : … ». */
  details?: string[];
  /** `false` when the centre already has its principal key: one per screen. */
  principale: boolean;
  onEnchainer: () => void;
  /** Why it cannot be done yet: the key is off and says so. */
  raison?: string;
}) {
  return (
    <SectionRegie nom={rang}>
      <div className="ts-suite-quoi">
        <span className="ts-suite-rang">{rang}</span>
        <h2 className="ts-suite-titre">{titre}</h2>
        {details.map((d) => <span className="ts-suite-detail" key={d}>{d}</span>)}
      </div>
      <ToucheTable variante={principale ? 'principal' : 'neutre'} taille="grande" large icone={Play} disabled={raison !== undefined} precision={raison} onClick={onEnchainer}>Enchaîner</ToucheTable>
    </SectionRegie>
  );
}

/** The scene has just changed: for a few seconds the same block takes it back. The caller holds the time, the bar only shows it. */
export function RegieSuiteFaite({ rang, titre, secondes = 6, onAnnuler }: { rang: string; titre: string; secondes?: number; onAnnuler: () => void }) {
  return (
    <SectionRegie nom="Changement de scène" className="ts-suite-faite">
      <div className="ts-suite-quoi" role="status">
        <span className="ts-suite-rang">{rang}</span>
        <span className="ts-suite-petit">{titre}</span>
      </div>
      <ToucheTable icone={Undo2} large onClick={onAnnuler}>Annuler</ToucheTable>
      <span className="ts-suite-barre" style={{ '--ts-secondes': `${secondes}s` } as CSSProperties} aria-hidden="true" />
    </SectionRegie>
  );
}
