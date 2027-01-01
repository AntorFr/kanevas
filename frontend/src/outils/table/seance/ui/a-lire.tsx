import { Eye } from 'lucide-react';
import type { ReactNode } from 'react';

/** The words of someone, between « », in italics: the GM changes voice. An unclosed quote stays as it is. */
function paroles(texte: string): ReactNode[] {
  return texte.split(/(«[^»]*»)/).map((m, i) => (m.startsWith('«') && m.endsWith('»') ? <em key={i}>{m}</em> : m));
}

/**
 * A text to read aloud, in the face made for reading. `place="moitie"`: inside of the half « Aux joueurs », without its own
 * ground. A string is cut into paragraphs at its empty lines; anything else is laid as it comes.
 */
export function ALire({ place = 'seul', grand, children }: { place?: 'seul' | 'moitie'; grand?: boolean; children: ReactNode }) {
  const texte = typeof children === 'string' ? children.split(/\n\s*\n/).filter((p) => p.trim()).map((p, i) => <p key={i}>{paroles(p.trim())}</p>) : children;
  if (place === 'moitie') return <div className={`ts-lire ts-lire-moitie${grand ? ' ts-lire-grand' : ''}`}>{texte}</div>;
  return (
    <section className={`ts-lire ts-lire-seul${grand ? ' ts-lire-grand' : ''}`} aria-label="À lire">
      <span className="ts-lire-pastille"><Eye size={14} strokeWidth={1.75} aria-hidden="true" />À lire</span>
      {texte}
    </section>
  );
}
