import { useId, type CSSProperties, type ReactNode } from 'react';

/**
 * A titled block: a `section` named by its own `h2`, an aid at the end of the heading, a body. The markup only: `classe` is the
 * class of the section (`<classe>-corps` that of the body), and whoever gives it dresses it (the character sheet, the session table).
 */
export function BlocTitre({ classe, supplement, style, titre, aide, outils, nu, children }: {
  classe: string;
  /** Further classes of the section (a family, a place in a grid). */
  supplement?: string;
  style?: CSSProperties;
  titre: string;
  /** A few words at the end of the heading. */
  aide?: ReactNode;
  /** A mark or a key at the end of the heading, as it is. */
  outils?: ReactNode;
  /** The children bring their own margins: no body around them. */
  nu?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={supplement ? `${classe} ${supplement}` : classe} style={style} aria-labelledby={id}>
      <h2 id={outils ? undefined : id}>
        {outils ? <span id={id}>{titre}</span> : titre}
        {aide && <small>{aide}</small>}
        {outils}
      </h2>
      {nu ? children : <div className={`${classe}-corps`}>{children}</div>}
    </section>
  );
}
