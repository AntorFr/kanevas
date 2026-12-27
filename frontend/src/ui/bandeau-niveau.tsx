import { Circle, CircleCheck } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

import { CaseValeur } from './case-valeur';
import { Bouton } from './composants';
import './bandeau-niveau.css';

/**
 * The level-up banner of E-45 (B-179): sticky under the frame's header, in every tab. The level, one box per kind of
 * points, the steps as a checklist (icon and word, never red nor amber), then the actions. It decides nothing: points
 * and steps are the module's. « C'est fini » writes nothing and shows once every step is ticked; « Annuler le passage »
 * writes, so it locks while the connection is lost (its confirmation is the caller's). Never more than two rows: each
 * group scrolls sideways before it wraps. While shown, the page's `scroll-padding-top` covers it, so that a focused
 * control is scrolled clear of it (WCAG 2.4.11).
 */
export function BandeauNiveau({
  niveau,
  points,
  etapes,
  onFini,
  onAnnuler,
  enCours,
  alerte,
}: {
  niveau: number;
  /** One per kind present: « Libres » 2, « Posés par un talent » « 3 → Tir ». */
  points: { nom: string; valeur: ReactNode }[];
  etapes: { nom: string; fait: boolean }[];
  onFini: () => void;
  onAnnuler: () => void;
  /** A write of the level is in flight: the actions that write wait. */
  enCours?: boolean;
  /** A refusal or a lost connection, said at the top of the banner. */
  alerte?: ReactNode;
}) {
  const racine = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = racine.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const page = document.documentElement;
    const avant = page.style.scrollPaddingTop;
    const mesurer = () => {
      page.style.scrollPaddingTop = `${el.offsetHeight + (parseFloat(getComputedStyle(el).top) || 0)}px`;
    };
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(el);
    mesurer();
    return () => {
      observateur.disconnect();
      page.style.scrollPaddingTop = avant;
    };
  }, []);
  const fini = etapes.every((e) => e.fait);
  return (
    <div ref={racine} className="bandeau-niveau" role="region" aria-label={`Passage au niveau ${niveau}`}>
      {alerte}
      <div className="bandeau-niveau-rangees">
        <div className="bandeau-niveau-groupe">
          <h2>Niveau {niveau}</h2>
          <div className="bandeau-niveau-points">
            {points.map((p) => (
              <CaseValeur key={p.nom} nom={p.nom} valeur={p.valeur} />
            ))}
          </div>
        </div>
        <div className="bandeau-niveau-groupe suite">
          <ol aria-label="Étapes">
            {etapes.map((e) => {
              const Icone = e.fait ? CircleCheck : Circle;
              return (
                <li key={e.nom} className={e.fait ? 'faite' : 'a-faire'} aria-label={`Étape ${e.nom} : ${e.fait ? 'faite' : 'à faire'}`}>
                  <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>{e.nom}</span>
                </li>
              );
            })}
          </ol>
          <div className="bandeau-niveau-actions">
            {fini && (
              <Bouton variante="principal" petit disabled={enCours} onClick={onFini}>
                C'est fini
              </Bouton>
            )}
            <Bouton variante="fantome" petit ecrit disabled={enCours} onClick={onAnnuler}>
              Annuler le passage au niveau {niveau}
            </Bouton>
          </div>
        </div>
      </div>
    </div>
  );
}
