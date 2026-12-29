import type { ReactNode } from 'react';

import { Pastille, Bouton } from './composants';
import './jeux.css';

/** `faces`: the die's kind (6, 8, 20…); its shape is drawn from it — d6 square, d8 lozenge, d20 hexagon. */
export type DeJet = { valeur: number; garde: boolean; faces?: number };

/**
 * One roll of « Derniers jets » (E-45): what was rolled, every die (kept filled, discarded struck through, each named
 * « 5, gardé » / « 2, écarté » — never the hue alone), the bonuses by name, the total, the outcome with its word, the
 * reminders and the re-roll. Pure display: the roll is computed by the module, in the page.
 */
export function EntreeJet({
  titre,
  detail,
  des,
  bonus = [],
  total,
  resultat,
  naturel,
  rappels = [],
  relance,
  relance_deja,
  onRelancer,
  recent,
  dessinDe,
  dit,
  outils,
  className,
  children,
}: {
  titre: string;
  /** Skill and attribute: « Hacker · Intelligence ». */
  detail?: string;
  des: readonly DeJet[];
  bonus?: readonly string[];
  total: number;
  resultat?: 'reussi' | 'rate';
  naturel?: boolean;
  rappels?: readonly string[];
  /** The label of the re-roll (« Raté ? Relancer (Expert, une fois par scène) »); absent: none offered. */
  relance?: string;
  /** The entry is itself a re-roll: « relancé ». */
  relance_deja?: boolean;
  onRelancer?: () => void;
  /** The newest entry: announced politely. */
  recent?: boolean;
  /** Draws a die instead of the flat shape (every kind, d4 to d20); its name stays « 5, gardé ». */
  dessinDe?: (de: DeJet) => ReactNode;
  /** Beside the total, in words: what was asked (« difficulté 10 »), never a judgement. */
  dit?: ReactNode;
  /** At the end of the heading: the menu of the entry. */
  outils?: ReactNode;
  className?: string;
  /** Under the entry: what follows from it (to whom the damage goes). */
  children?: ReactNode;
}) {
  return (
    <li className={className ? `entree-jet ${className}` : 'entree-jet'} aria-live={recent ? 'polite' : undefined}>
      <p className="entree-jet-titre">{titre}{detail && <span className="entree-jet-detail"> · {detail}</span>}{outils}</p>
      <ul className="entree-jet-des" aria-label="Dés">
        {des.map((d, i) => dessinDe ? (
          <li key={i} className="entree-jet-dessin" aria-label={`${d.valeur}, ${d.garde ? 'gardé' : 'écarté'}`}>{dessinDe(d)}</li>
        ) : (
          <li key={i} className={`entree-jet-de${d.garde ? ' garde' : ' ecarte'}`} data-de={d.faces ?? 6} aria-label={`${d.valeur}, ${d.garde ? 'gardé' : 'écarté'}`}>
            <span aria-hidden="true">{d.valeur}</span>
          </li>
        ))}
      </ul>
      {bonus.length > 0 && <p className="entree-jet-bonus">{bonus.join(' · ')}</p>}
      <p className="entree-jet-total">
        <span className="entree-jet-chiffre" aria-label={`Total : ${total}`}>{total}</span>
        {dit && <span className="entree-jet-dit">{dit}</span>}
        {resultat && <Pastille sens={resultat === 'reussi' ? 'table' : 'danger'}>{resultat === 'reussi' ? 'Réussi' : 'Raté'}</Pastille>}
        {naturel && <span className="entree-jet-naturel">naturel</span>}
        {relance_deja && <Pastille sens="neutre">relancé</Pastille>}
      </p>
      {rappels.length > 0 && (
        <ul className="entree-jet-rappels">{rappels.map((r, i) => <li key={i}>{r}</li>)}</ul>
      )}
      {relance && !relance_deja && onRelancer && <Bouton variante="fantome" petit onClick={onRelancer}>{relance}</Bouton>}
      {children}
    </li>
  );
}
