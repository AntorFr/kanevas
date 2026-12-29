import { Eye, EyeOff, UserRound } from 'lucide-react';

import type { VueParticipant } from '../../../../../../src/outils/table/seance/entree';
import { ToucheTable } from './touche-table';

const VUES = {
  portrait: { icone: Eye, mot: 'Visible', dit: 'les joueurs voient son image', suivante: 'silhouette' },
  silhouette: { icone: UserRound, mot: 'Silhouette', dit: 'les joueurs voient une silhouette', suivante: 'cache' },
  cache: { icone: EyeOff, mot: 'Caché', dit: 'les joueurs ne le voient pas', suivante: 'portrait' },
} as const satisfies Record<VueParticipant, { icone: typeof Eye; mot: string; dit: string; suivante: VueParticipant }>;

/** What the players see of an opponent: the picture and its word. A touch goes to the next one: visible, a shape, hidden. */
export function ChoixVisibilite({ vue, onChange, disabled, de }: { vue: VueParticipant; onChange: (vue: VueParticipant) => void; disabled?: boolean; /** Of whom, for the accessible name. */ de?: string }) {
  const { icone: Icone, mot, dit, suivante } = VUES[vue];
  return (
    <ToucheTable forme="libre" variante="fantome" className={`ts-vue ts-vue-${vue}`} disabled={disabled} nom={`${de ? `${de}, ` : ''}${mot} : ${dit}, changer`} onClick={() => onChange(suivante)}>
      <Icone size={20} strokeWidth={1.75} aria-hidden="true" />
      <span>{mot}</span>
    </ToucheTable>
  );
}
