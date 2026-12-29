import type { LucideIcon } from 'lucide-react';

import { ChoixSegmente } from '../../../../ui/choix-segmente';

/**
 * One among a few, all in sight, in a hollow track. The behaviour is `ChoixSegmente` of `ui/` (one tab stop, the arrows), dressed for the
 * table. `ton` colours what is chosen: `table` for what the players see, `abime` for a damaged thing.
 */
export function SegmentsTable<T extends string>({ nom, options, valeur, onChange, ton, large, disabled }: {
  nom: string;
  options: readonly { valeur: T; libelle: string; desactive?: boolean; icone?: LucideIcon }[];
  valeur: T;
  onChange: (valeur: T) => void;
  ton?: 'table' | 'abime';
  /** The whole width of its place. */
  large?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className={`ts-segments${ton ? ` ts-ton-${ton}` : ''}${large ? ' ts-large' : ''}`}>
      <ChoixSegmente etiquette={nom} options={options} valeur={valeur} onChange={onChange} disabled={disabled} />
    </div>
  );
}
