import type { ReactNode } from 'react';

import { Bouton, Case } from './composants';
import './liste-cochable.css';

export interface LigneCochable {
  id: string;
  /** The name of the line, also the accessible name of its box (« Fichier inutilisé 1 » for a file). */
  nom: string;
  /** Slot of the small marks after the name (type, « Privé »). */
  marques?: ReactNode;
  /** The size column, e.g. « 4,2 Mo »; `attenue` puts it (and its words) in the quiet text colour. */
  taille: string;
  tailleNote?: string;
  attenue?: boolean;
  /** « Portée par 3 sections » or « — »; absent for a group with no such column. */
  detail?: string;
  /** The name is not a name (a file): shown as a plain label, no tooltip. */
  sansNom?: boolean;
}

export interface GroupeCochable {
  id: string;
  titre: string;
  /** Read under the title when the group has no line. */
  vide: string;
  lignes: LigneCochable[];
}

/**
 * Tick list of the sound purge (E-38, charte « Sound administration »): one `ul` per group, a box per line, none ticked by
 * default and no « tick all ». While `verrouille` the boxes are `aria-disabled` and the button reads « Effacement… ».
 */
export function ListeCochable({
  groupes,
  coches,
  onBascule,
  verrouille,
  resume,
  bouton,
  onAction,
  pied,
  children,
}: {
  groupes: GroupeCochable[];
  coches: ReadonlySet<string>;
  onBascule: (id: string) => void;
  verrouille?: boolean;
  /** The summary of the ticks (`role="status"`). */
  resume: string;
  bouton: string;
  /** The button is inactive while nothing is ticked. */
  onAction: () => void;
  /** More lines to read below the groups (« Charger la suite »). */
  pied?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="liste-cochable" aria-busy={verrouille || undefined}>
      {groupes.map((g) => (
        <section key={g.id} className="lc-groupe" aria-label={g.titre}>
          <h3 className="lc-titre">{g.titre}</h3>
          {g.lignes.length === 0 ? (
            <p className="lc-vide">{g.vide}</p>
          ) : (
            <ul className="lc-lignes">
              {g.lignes.map((l) => (
                <li key={l.id} className={`lc-ligne${coches.has(l.id) ? ' coche' : ''}`} data-id={l.id}>
                  <Case
                    etiquette=""
                    aria-label={l.nom}
                    checked={coches.has(l.id)}
                    aria-disabled={verrouille || undefined}
                    onChange={() => {
                      if (!verrouille) onBascule(l.id);
                    }}
                  />
                  <span className="lc-nom" title={l.sansNom ? undefined : l.nom}>
                    {l.nom}
                  </span>
                  {l.marques && <span className="lc-marques">{l.marques}</span>}
                  <span className={`lc-taille${l.attenue ? ' attenue' : ''}`}>
                    {l.taille}
                    {l.tailleNote && <span className="lc-note"> — {l.tailleNote}</span>}
                  </span>
                  {l.detail !== undefined && <span className="lc-detail">{l.detail}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {pied}
      <div className="lc-pied">
        <p className="lc-resume" role="status" aria-live="polite">
          {resume}
        </p>
        <Bouton variante="danger" disabled={coches.size === 0} enCours={verrouille} onClick={onAction}>
          {verrouille ? 'Effacement…' : bouton}
        </Bouton>
      </div>
      {children}
    </div>
  );
}
