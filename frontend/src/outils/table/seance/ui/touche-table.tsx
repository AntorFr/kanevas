import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import { classeFamille, type FamilleTable } from './racine';

/** The look of a key. One `principal` per screen; `danger` is the alert only; `table` is what the players see (green when they do). */
export type VarianteTouche = 'neutre' | 'principal' | 'danger' | 'table' | 'repere' | 'fantome';

type Commun = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type' | 'aria-label' | 'aria-pressed' | 'aria-expanded' | 'aria-disabled'> & {
  /** `neutre` by default; `repere` is a fact acquired or not (turquoise once acquired); `fantome` has no relief, it leads elsewhere. */
  variante?: VarianteTouche;
  /** It rolls dice at once: the colour of the roll's family, a bar at the foot. Takes the place of the variant. */
  jet?: FamilleTable;
  /** A two-state key: chosen, shown to the players, acquired, sounding. Absent, the key has no such state. */
  choisie?: boolean;
  /** The key opens a panel, and whether it is open. */
  ouverte?: boolean;
  /** Spent, once per scene: pushed in and dull, a touch gives it back. */
  depensee?: boolean;
  /** Held down by hand: the control board only. */
  appui?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

type Libellee = Commun & {
  forme?: 'libelle';
  children: ReactNode;
  icone?: LucideIcon;
  /** A second line, 14 px: the formula of the roll, who comes next — or why the key is off. */
  precision?: ReactNode;
  /** 44 px, or 52 px. */
  taille?: 'normale' | 'grande';
  /** Side padding: 16, 12 or 10 px. */
  marge?: 'normale' | 'serree' | 'etroite';
  /** The whole width of its place. */
  large?: boolean;
  /** Accessible name, when the label does not say everything. */
  nom?: string;
};

type Icone = Commun & {
  /** An icon alone, 44 × 44; `ronde` is the − or the + of a counter. */
  forme: 'icone' | 'ronde';
  icone: LucideIcon;
  /** Accessible name: an icon alone always has one. */
  nom: string;
  children?: undefined;
};

type Libre = Commun & {
  /** The recipe of the key without a layout: a target, an action of a station, a sound. The caller's class lays it out. */
  forme: 'libre';
  children: ReactNode;
  nom?: string;
};

export type PropsToucheTable = Libellee | Icone | Libre;

/**
 * A key of the session table: whatever triggers or chooses is one, and nothing else has its edge. A variant changes the colour,
 * a state changes the relief, neither the size (ui.css). At least 44 × 44 px in every form.
 *
 * Off is a real `disabled`: the same piece, dark, never transparent; an impossible action stays in place and says why in
 * `precision`. It reads no connection: the table is played offline (`Bouton` of `ui/` does).
 */
export function ToucheTable(props: PropsToucheTable) {
  const {
    variante = 'neutre', jet, choisie, ouverte, depensee, appui, className, forme = 'libelle', nom, children,
    icone: Icone, precision, taille, marge, large, ...reste
  } = props as Commun & { forme?: 'libelle' | 'icone' | 'ronde' | 'libre'; nom?: string; children?: ReactNode } & Partial<Pick<Libellee, 'icone' | 'precision' | 'taille' | 'marge' | 'large'>>;
  const classes = [
    'ts-touche',
    forme === 'libelle' && 'ts-libelle',
    (forme === 'icone' || forme === 'ronde') && 'ts-icone',
    forme === 'ronde' && 'ts-ronde',
    marge === 'serree' && 'ts-serree',
    marge === 'etroite' && 'ts-etroite',
    taille === 'grande' && 'ts-grande',
    large && 'ts-large',
    precision && 'ts-deux',
    jet ? `ts-jet ${classeFamille(jet)}` : variante !== 'neutre' && `ts-${variante}`,
    depensee !== undefined && 'ts-depensee',
    appui && 'ts-appui',
    className,
  ];
  const seule = forme === 'icone' || forme === 'ronde';
  return (
    <button
      type="button"
      {...reste}
      className={classes.filter(Boolean).join(' ')}
      aria-label={nom}
      aria-pressed={depensee ?? choisie}
      aria-expanded={ouverte}
    >
      {Icone && <Icone size={forme === 'icone' ? 20 : 18} strokeWidth={forme === 'ronde' ? 2.25 : 1.75} aria-hidden="true" />}
      {!seule && (precision ? <span className="ts-mots"><span>{children}</span><small>{precision}</small></span> : children)}
    </button>
  );
}
