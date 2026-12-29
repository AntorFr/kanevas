import type { HTMLAttributes, Ref } from 'react';

/** What a figure, a block or a die is about; it gives its colour everywhere (the families of the character sheet, `BlocFamille`). */
export const FAMILLES_TABLE = ['attr', 'sante', 'comp', 'combat', 'psy', 'objet', 'ident'] as const;
export type FamilleTable = (typeof FAMILLES_TABLE)[number];

/** The class that sets `--c`, `--ct`, `--cf`, `--pied` and what derives from them (palette.css). */
export const classeFamille = (famille: FamilleTable): string => `ts-fam-${famille}`;

/** The class that carries the palette. What is drawn outside of the root (a portal) needs it too, or falls back on Kanevas' colours. */
export const CLASSE_RACINE = 'ts-racine';

/**
 * The root of every screen of the session table: the palette (dark only, whatever the reader's theme), the sky, the text.
 * The palette lives on this class and nowhere else: never add it to `body`, nor its names to `ui/tokens.css`.
 */
export function RacineTable({ className, ...reste }: HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> }) {
  return <div {...reste} className={className ? `${CLASSE_RACINE} ${className}` : CLASSE_RACINE} />;
}
