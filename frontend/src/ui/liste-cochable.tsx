import type { ReactNode } from 'react';

import { Bouton, Case } from './composants';
import './liste-cochable.css';

export interface LigneCochable {
  id: string;
  /** The name of the line, also the accessible name of its box (« Fichier inutilisé 1 » for a file). */
  nom: string;
  /** Small mark right after the name (« Privé »). */
  etiquette?: ReactNode;
  /** The « Type » column cell; absent for a group with no such column. */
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
  /** Column headings; a column without heading is not drawn (the group's lines carry no such cell). */
  entetes: { marques?: string; taille: string; detail?: string };
  /** Read under the title when the group has no line. */
  vide: string;
  lignes: LigneCochable[];
}

const classeColonnes = (g: GroupeCochable) => (g.entetes.marques ? 'lc-sons' : 'lc-simple');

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
          {g.lignes.length > 0 && (
            <div className={`lc-entete ${classeColonnes(g)}`} aria-hidden="true">
              <span />
              <span>{g.titre}</span>
              {g.entetes.marques && <span>{g.entetes.marques}</span>}
              <span>{g.entetes.taille}</span>
              {g.entetes.detail && <span>{g.entetes.detail}</span>}
            </div>
          )}
          {g.lignes.length === 0 ? (
            <p className="lc-vide">{g.vide}</p>
          ) : (
            <ul className="lc-lignes">
              {g.lignes.map((l) => (
                <li key={l.id} className={`lc-ligne ${classeColonnes(g)}${coches.has(l.id) ? ' coche' : ''}`} data-id={l.id}>
                  <Case
                    etiquette=""
                    aria-label={l.nom}
                    checked={coches.has(l.id)}
                    aria-disabled={verrouille || undefined}
                    onChange={() => {
                      if (!verrouille) onBascule(l.id);
                    }}
                  />
                  <span className="lc-nom">
                    <span className="lc-texte" title={l.sansNom ? undefined : l.nom}>
                      {l.nom}
                    </span>
                    {l.etiquette}
                  </span>
                  {g.entetes.marques && (
                    <span className="lc-marques" data-l={g.entetes.marques}>
                      {l.marques}
                    </span>
                  )}
                  <span className={`lc-taille${l.attenue ? ' attenue' : ''}`} data-l={g.entetes.taille}>
                    {l.taille}
                    {l.tailleNote && <span className="lc-note"> — {l.tailleNote}</span>}
                  </span>
                  {g.entetes.detail && (
                    <span className="lc-detail" data-l={g.entetes.detail}>
                      {l.detail}
                    </span>
                  )}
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
