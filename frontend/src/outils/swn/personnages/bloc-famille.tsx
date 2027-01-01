import type { CSSProperties, ReactNode } from 'react';

import { BlocTitre } from '../../../ui/bloc-titre';

export type Famille = 'attr' | 'sante' | 'comp' | 'combat' | 'psy' | 'objet' | 'ident';

/**
 * A block of the sheet, its header bar in the colour of its family (docs/charte.md « Family block »). The title is the block's `h2`;
 * the family sets the `--cv-*` of the boxed figures it holds (`CaseValeur`), by tokens only.
 * The markup is `BlocTitre` of `ui/`, shared with the session table, which dresses it with its own palette.
 */
export function BlocFamille({ famille, titre, aide, children }: { famille: Famille; titre: string; aide?: ReactNode; children: ReactNode }) {
  const style = {
    '--c': `var(--pj-${famille})`,
    '--ct': `var(--pj-${famille}-texte)`,
    '--cf': `var(--pj-${famille}-fond)`,
    '--cv-texte': `var(--pj-${famille}-texte)`,
    '--cv-fond': 'var(--pj-bloc)',
    '--cv-rond': `var(--pj-${famille})`,
    '--cv-sur-rond': 'var(--pj-sur-tete)',
  } as CSSProperties;
  return <BlocTitre classe="bloc-famille" supplement={famille === 'objet' ? 'pj-objet' : undefined} style={style} titre={titre} aide={aide}>{children}</BlocTitre>;
}
