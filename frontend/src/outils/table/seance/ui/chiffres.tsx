import { Minus, Plus } from 'lucide-react';
import type { ComponentProps } from 'react';

import { CaseBoite } from '../../../../ui/case-valeur';
import { Compteur, type PropsBoutonCompteur } from '../../../../ui/compteur';
import { JetonsPoints } from '../../../../ui/jetons-points';
import { classeFamille, type FamilleTable } from './racine';
import { ToucheTable } from './touche-table';

/** `ts-chiffres` dresses the shared figures of `ui/`; the family gives the colour, the one around it when absent. */
const classe = (famille?: FamilleTable, plus?: string) => ['ts-chiffres', famille && classeFamille(famille), plus].filter(Boolean).join(' ');

/** A figure of the game in its box (`CaseBoite` of `ui/`): a bar at its foot when it is touched, none when it is read. Never a gauge for hit points. */
export function CaseTable({ famille, className, ...reste }: ComponentProps<typeof CaseBoite> & { famille?: FamilleTable }) {
  return <CaseBoite {...reste} className={classe(famille, className)} />;
}

const MoinsPlus = ({ sens, nom, disabled, onClick }: PropsBoutonCompteur) => <ToucheTable forme="ronde" icone={sens === 'moins' ? Minus : Plus} nom={nom} disabled={disabled} onClick={onClick} />;

/**
 * Minus, box, plus (`Compteur` of `ui/`): sets a figure one notch at a time. The box is typed in when `saisie`, opens something with
 * `onToucher` (a keypad), and is only read otherwise.
 */
export function Reglage({ famille, nom, valeur, minimum = 0, maximum = 999, onChange, saisie, onToucher, gris, desactive, sur, refus, moins, plus }: {
  famille?: FamilleTable;
  /** What is set: « PV de Marta Venn ». Names the group, the box, and the two keys when they have no name of their own. */
  nom: string;
  valeur: number;
  minimum?: number;
  maximum?: number;
  onChange: (valeur: number) => void;
  saisie?: boolean;
  onToucher?: () => void;
  /** At zero the box goes grey: hit points, and nothing else. */
  gris?: boolean;
  desactive?: boolean;
  /** « sur 24 », recalled beside. */
  sur?: number;
  refus?: string;
  /** Accessible names of the two keys. */
  moins?: string;
  plus?: string;
}) {
  const zero = gris && valeur === 0;
  return (
    <Compteur
      className={classe(famille, `ts-reglage${zero ? ' ts-zero' : ''}`)} bouton={MoinsPlus} etiquette={nom} diminuer={moins ?? `Retirer un : ${nom}`} augmenter={plus ?? `Ajouter un : ${nom}`}
      valeur={valeur} minimum={minimum} maximum={maximum} onChange={onChange} desactive={desactive} sur={sur} refus={refus} saisie={saisie}
      centre={<CaseBoite seule nom={nom} valeur={valeur} etat={zero ? 'zero' : undefined} onToucher={onToucher} disabled={desactive} geste={onToucher && 'régler'} />}
    />
  );
}

/**
 * A reserve, in tokens (`JetonsPoints` of `ui/`): a full one is still there. A touch on a full one uses one, on an empty one gives one back.
 * Beyond six, rows of five. `lecture`: small, read only.
 */
export function JetonsTable({ famille, nom, reste, total, onChange, lecture, desactive }: {
  famille?: FamilleTable;
  nom: string;
  reste: number;
  total: number;
  onChange?: (reste: number) => void;
  lecture?: boolean;
  desactive?: boolean;
}) {
  return (
    <JetonsPoints
      className={classe(famille)} etiquette={nom} points={Array.from({ length: total }, (_, i) => (i < reste ? 'plein' : 'vide'))} colonnes={total > 6 ? 5 : undefined}
      nom={(rang, etat) => `${nom} ${rang} : ${etat === 'plein' ? 'disponible' : 'utilisé'}`} lecture={lecture || !onChange ? `${nom} : ${reste} sur ${total}` : undefined}
      desactive={desactive} onPoint={(_, etat) => onChange?.(etat === 'plein' ? reste - 1 : reste + 1)}
    />
  );
}
