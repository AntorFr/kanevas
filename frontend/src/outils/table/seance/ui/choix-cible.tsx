import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { Camp, type CampTable } from './camp';
import { Portrait } from './portrait';
import { ToucheTable } from './touche-table';

export interface Cible {
  cle: string;
  nom: string;
  src?: string | null;
  camp: CampTable;
  /** Under the name: « CA 17 ». */
  precision?: ReactNode;
  /** Out of the fight: the portrait goes grey, the target stays. */
  eteint?: boolean;
  /** Cannot be aimed at: the key is off; `precision` says why. */
  impossible?: boolean;
}

/**
 * Who is hit: one key per target, its portrait framed by its side, and at the end « Raté », an empty place. The app never says whether a
 * shot hits: whoever touches decides. A touch decides at once; with `choisies` it chooses, and a tick says so.
 */
export function ChoixCible({ cibles, onChoisir, onRate, choisies, colonnes = 7, nom = 'Qui est visé' }: {
  cibles: readonly Cible[];
  onChoisir: (cle: string) => void;
  /** Absent: nobody can be missed here (an area). */
  onRate?: () => void;
  /** Those already chosen: the keys keep their state. */
  choisies?: readonly string[];
  colonnes?: number;
  nom?: string;
}) {
  return (
    <div className="ts-cibles" role="group" aria-label={nom} style={{ gridTemplateColumns: `repeat(${colonnes}, minmax(0, 1fr))` }}>
      {cibles.map((c) => {
        const choisie = choisies?.includes(c.cle);
        return (
          <ToucheTable key={c.cle} forme="libre" className="ts-cible" choisie={choisie} disabled={c.impossible} onClick={() => onChoisir(c.cle)}>
            <Camp camp={c.camp}><Portrait nom={c.nom} src={c.src} taille={68} eteint={c.eteint} /></Camp>
            <span className="ts-cible-nom">{c.nom}</span>
            {c.precision !== undefined && <small>{c.precision}</small>}
            {choisie && <span className="ts-cible-marque" aria-hidden="true"><Check size={18} strokeWidth={3} /></span>}
          </ToucheTable>
        );
      })}
      {onRate && (
        <ToucheTable forme="libre" className="ts-cible ts-rate" nom="Raté : personne n’est touché" onClick={onRate}>
          <span className="ts-place-vide"><X size={28} strokeWidth={1.75} aria-hidden="true" /></span>
          <b>Raté</b>
        </ToucheTable>
      )}
    </div>
  );
}
