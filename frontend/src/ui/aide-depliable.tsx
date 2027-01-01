import { useId, useState, type ReactNode } from 'react';

import './valeurs.css';

/**
 * The « ? » of E-45 (B-177): a tap, never a hover. A 24 px button, `aria-expanded` / `aria-controls`, accessible name
 * « Aide : <name> »; the text unfolds in line. The text is the catalogue's own plain text, shown as paragraphs — no HTML is
 * ever built from it. `prefers-reduced-motion` is honoured in `valeurs.css` (no transition at all).
 * With `libelle` the button shows those words, which are its name, instead of the « ? ».
 */
export function useAide(nom: string, libelle?: string) {
  const [ouverte, setOuverte] = useState(false);
  const id = useId();
  return {
    ouverte,
    bouton: (
      <button type="button" className={libelle ? 'aide-lien' : 'aide-bouton'} aria-expanded={ouverte} aria-controls={id} aria-label={libelle ? undefined : `Aide : ${nom}`} onClick={() => setOuverte((o) => !o)}>
        {libelle ?? '?'}
      </button>
    ),
    id,
  };
}

/** The unfolded text; `children` is a structured content written under it. */
export function TexteAide({ id, texte, children }: { id: string; texte?: string | null; children?: ReactNode }) {
  return (
    <div id={id} className="aide-texte" role="region" aria-label="Aide">
      {texte?.split(/\n{2,}/).map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {children}
    </div>
  );
}

/** Button and unfolded text together, for a place that has no row of its own. A name with no text nor content shows nothing. */
export function AideDepliable({ nom, texte, libelle, children }: { nom: string; texte?: string | null; libelle?: string; children?: ReactNode }) {
  const aide = useAide(nom, libelle);
  if (!texte && !children) return null;
  return (
    <span className={`aide-depliable${libelle ? ' libellee' : ''}`}>
      {aide.bouton}
      {aide.ouverte && <TexteAide id={aide.id} texte={texte}>{children}</TexteAide>}
    </span>
  );
}
