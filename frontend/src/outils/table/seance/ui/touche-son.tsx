import { AudioLines, Music, Square, Volume2 } from 'lucide-react';

import { ToucheTable } from './touche-table';

/** The words of `LECTURES_SON` (src/outils/table/seance/types-fil.ts). */
export type LectureSon = 'bruitage' | 'musique' | 'fond';
const ICONES = { bruitage: Volume2, musique: Music, fond: AudioLines } as const;

/**
 * A sound: a touch plays it, a touch stops it. The full square takes the place of the picture while it plays. The whole width of its
 * place. `raison` says why it cannot play here (« pas sur cet iPad »): the key is then dark, and the reason is its second line.
 */
export function ToucheSon({ titre, lecture = 'bruitage', joue, raison, disabled, appui, onClick }: {
  titre: string;
  lecture?: LectureSon;
  joue: boolean;
  raison?: string;
  disabled?: boolean;
  appui?: boolean;
  onClick?: () => void;
}) {
  const Icone = joue ? Square : ICONES[lecture];
  return (
    <ToucheTable forme="libre" className="ts-son" choisie={joue} disabled={disabled || raison !== undefined} appui={appui} onClick={onClick}>
      <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
      <span className="ts-son-nom">{titre}{raison && <small>{raison}</small>}</span>
    </ToucheTable>
  );
}
