import { useId, useState, type ReactNode } from 'react';

import { Bouton } from './composants';
import './jeux.css';

/**
 * « Derniers jets » (E-45): a floating panel, fixed above the assistant's button, closed by default as one button
 * with the count, open: a header with « Replier » and the entries in a list that scrolls inside the panel.
 * The entries are `EntreeJet`s, newest first; the caller keeps them (in memory, never stored).
 */
export function PanneauJets({
  nombre,
  children,
  vide = 'Aucun jet pour l’instant.',
  ouvertParDefaut = false,
}: {
  nombre: number;
  children?: ReactNode;
  vide?: string;
  ouvertParDefaut?: boolean;
}) {
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  const id = useId();
  return (
    <div className="panneau-jets">
      {ouvert && (
        <section id={id} className="panneau-jets-corps" aria-label="Derniers jets">
          <header className="panneau-jets-tete">
            <h2>Derniers jets</h2>
            <Bouton variante="fantome" petit aria-expanded={true} aria-controls={id} onClick={() => setOuvert(false)}>Replier</Bouton>
          </header>
          {nombre === 0 ? <p className="panneau-jets-vide">{vide}</p> : <ul className="panneau-jets-liste">{children}</ul>}
        </section>
      )}
      {!ouvert && (
        <button type="button" className="panneau-jets-bouton" aria-expanded={false} aria-controls={id} onClick={() => setOuvert(true)}>
          Derniers jets ({nombre})
        </button>
      )}
    </div>
  );
}
