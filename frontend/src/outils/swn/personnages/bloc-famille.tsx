import { useId, type CSSProperties, type ReactNode } from 'react';

export type Famille = 'attr' | 'sante' | 'comp' | 'combat' | 'psy' | 'objet' | 'ident';

/**
 * A block of the sheet, its header bar in the colour of its family (docs/charte.md « Family block »). The title is the block's `h2`;
 * the family sets the `--cv-*` of the boxed figures it holds (`CaseValeur`), by tokens only.
 */
export function BlocFamille({ famille, titre, aide, children }: { famille: Famille; titre: string; aide?: ReactNode; children: ReactNode }) {
  const id = useId();
  const style = {
    '--c': `var(--pj-${famille})`,
    '--ct': `var(--pj-${famille}-texte)`,
    '--cf': `var(--pj-${famille}-fond)`,
    '--cv-texte': `var(--pj-${famille}-texte)`,
    '--cv-fond': 'var(--pj-bloc)',
    '--cv-rond': `var(--pj-${famille})`,
    '--cv-sur-rond': 'var(--pj-sur-tete)',
  } as CSSProperties;
  return (
    <section className="bloc-famille" style={style} aria-labelledby={id}>
      <h2 id={id}>
        {titre}
        {aide && <small>{aide}</small>}
      </h2>
      <div className="bloc-famille-corps">{children}</div>
    </section>
  );
}
