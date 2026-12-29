import { Lock, X, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from 'react';

import { ToucheTable } from './touche-table';

/** What is open, the last one on top: Escape closes the top one only (a question asked over a panel). */
const ouverts: symbol[] = [];

/** The focus enters when it opens and goes back to the opener; Escape closes. The right-hand column stays usable: no focus trap. */
function useFlottant(ref: RefObject<HTMLElement | null>, onFermer: () => void, entree?: string): void {
  const fermer = useRef(onFermer);
  fermer.current = onFermer;
  useEffect(() => {
    const moi = Symbol('panneau');
    ouverts.push(moi);
    const ouvrant = document.activeElement as HTMLElement | null;
    ((entree ? ref.current?.querySelector<HTMLElement>(entree) : null) ?? ref.current)?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || ouverts.at(-1) !== moi) return;
      e.preventDefault();
      fermer.current();
    };
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('keydown', touche);
      ouverts.splice(ouverts.indexOf(moi), 1);
      queueMicrotask(() => {
        // Only if nothing else took it meanwhile: a key of the right-hand column may have opened another panel.
        if (ouvrant?.isConnected && (document.activeElement === document.body || document.activeElement === null)) ouvrant.focus();
      });
    };
  }, [ref, entree]);
}

/** A touch that begins AND ends on the veil closes; a text selected in the panel and released outside does not. */
function useVoile(onFermer: () => void) {
  const parti = useRef(false);
  return {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => { parti.current = e.target === e.currentTarget; },
    onClick: (e: { target: EventTarget; currentTarget: EventTarget }) => { if (parti.current && e.target === e.currentTarget) onFermer(); },
  };
}

/**
 * A panel over the centre of the table, never over the right-hand column: its nearest positioned ancestor must be the centre.
 * The cross, the veil and Escape close it. One panel at a time: the screen holds which one.
 */
export function PanneauTable({ titre, sousTitre, outils, place = 'centre', largeur, onFermer, children }: {
  titre: string;
  sousTitre?: ReactNode;
  /** Keys at the right of the heading, before the cross. */
  outils?: ReactNode;
  place?: 'gauche' | 'centre' | 'droite';
  /** In pixels, never more than the centre; absent, the whole centre. */
  largeur?: number;
  onFermer: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useFlottant(ref, onFermer);
  return (
    <div className={`ts-voile${place === 'centre' ? '' : ` ts-a-${place}`}`} {...useVoile(onFermer)}>
      <div className="ts-panneau" role="dialog" aria-labelledby={id} tabIndex={-1} ref={ref} style={dimension(largeur)}>
        <div className="ts-panneau-tete">
          <div className="ts-panneau-titres">
            <h2 className="ts-panneau-titre" id={id}>{titre}</h2>
            {sousTitre && <span className="ts-panneau-sous">{sousTitre}</span>}
          </div>
          {outils}
          <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer" onClick={onFermer} />
        </div>
        <div className="ts-panneau-corps">{children}</div>
      </div>
    </div>
  );
}

/**
 * A question over the centre, 600 px: what cannot be taken back, or a picture kept as a surprise. A gesture that can be undone asks
 * nothing. `actions` are two keys, the one that gives up first (it takes the focus); one of them is `principal`.
 */
export function QuestionTable({ titre, icone: Icone = Lock, actions, onFermer, children }: {
  titre: string;
  icone?: LucideIcon;
  actions: ReactNode;
  /** Gives up: the veil and Escape. */
  onFermer: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useFlottant(ref, onFermer, '.ts-actions button:not(:disabled)');
  return (
    <div className="ts-voile" {...useVoile(onFermer)}>
      <div className="ts-panneau ts-question" role="alertdialog" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`} tabIndex={-1} ref={ref} style={dimension(600)}>
        <div className="ts-question-tete">
          <span className="ts-question-icone" aria-hidden="true"><Icone size={20} strokeWidth={1.75} /></span>
          <h2 className="ts-panneau-titre" id={`${id}-t`}>{titre}</h2>
        </div>
        <div className="ts-question-texte" id={`${id}-d`}>{children}</div>
        <div className="ts-actions">{actions}</div>
      </div>
    </div>
  );
}

const dimension = (largeur?: number): CSSProperties | undefined => (largeur ? ({ '--ts-largeur': `${largeur}px` } as CSSProperties) : undefined);
