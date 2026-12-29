import type { ReactNode } from 'react';

/** Whose side: the players', an enemy, an ally, nobody's. The words of the encounters (docs/systemes/outils/seance.md). */
export const CAMPS = ['joueurs', 'ennemi', 'allie', 'neutre'] as const;
export type CampTable = (typeof CAMPS)[number];
const MOTS: Partial<Record<CampTable, string>> = { allie: 'allié', neutre: 'neutre' };

/**
 * The side of someone, read on the frame of their portrait: white, red, light blue, dashes for nobody's. The word is written under an
 * ally and a neutral one (never the hue alone); `mot={false}` when it is written beside.
 */
export function Camp({ camp, mot = true, children }: { camp: CampTable; mot?: boolean; children: ReactNode }) {
  return <span className={`ts-camp ts-camp-${camp}`}>{children}{mot && MOTS[camp] && <span className="ts-camp-mot">{MOTS[camp]}</span>}</span>;
}
