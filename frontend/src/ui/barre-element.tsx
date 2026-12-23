import { BookOpen } from 'lucide-react';
import { useRef, type ReactNode } from 'react';

import { Bouton } from './composants';
import './barre-element.css';

/**
 * Element bar (charte, « Barre d’élément »): the one floating bar of a selected element — its name and type, « Fiche » when the
 * caller reads a sheet for it, an optional danger action. `role="toolbar"`; left/right arrows move between the controls.
 * It exists only with a selection (the caller does not mount it otherwise). Full width below 760 px, above the sheet.
 */
export function BarreElement({ nom, type, onFiche, action, className }: {
  nom: string;
  type?: string;
  /** Absent when there is no readable sheet: the button is then not drawn at all (no hint that a sheet exists). */
  onFiche?: () => void;
  /** The optional danger action (« Retirer de la carte »), drawn after « Fiche ». */
  action?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  function touche(ev: React.KeyboardEvent) {
    const pas = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
    if (!pas) return;
    const cibles = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
    const i = cibles.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    ev.preventDefault();
    cibles[(i + pas + cibles.length) % cibles.length]?.focus();
  }
  return (
    <div ref={ref} className={`barre-element${className ? ` ${className}` : ''}`} role="toolbar" aria-label={`Actions de ${nom}`} onKeyDown={touche}>
      <div className="barre-element-identite">
        <span className="barre-element-nom" title={nom}>{nom}</span>
        {type && <span className="barre-element-type">{type}</span>}
      </div>
      <div className="barre-element-controles">
        {onFiche && <Bouton petit icone={BookOpen} onClick={onFiche}>Fiche</Bouton>}
        {action}
      </div>
    </div>
  );
}
