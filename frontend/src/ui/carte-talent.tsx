import { useId, useState, type ReactNode } from 'react';

import { AideDepliable } from './aide-depliable';
import { Bouton, Champ } from './composants';
import './carte-talent.css';

/** The grid of `CarteTalent` cards. */
export function GrilleTalents({ children }: { children: ReactNode }) {
  return <div className="grille-talents">{children}</div>;
}

/**
 * A talent of E-45 (B-179): name, one-line summary, « ? » for the whole text, « Prendre ». A card that asks a skill
 * carries its list and keeps « Prendre » disabled until one is chosen. `prise` is the taken variant: the effect of the
 * bonus skill and « Choisir un autre talent ». No hover carries meaning.
 */
export function CarteTalent({
  nom,
  resume,
  texte,
  competences,
  onPrendre,
  prise,
  onChanger,
  enCours,
}: {
  nom: string;
  resume?: string | null;
  /** The whole text of the talent, behind the « ? ». */
  texte?: string | null;
  /** Given: the card asks which of these before « Prendre ». */
  competences?: { id: string; nom: string }[];
  onPrendre?: (competence?: string) => void;
  /** `effet`: « +3 points vers Tir ». */
  prise?: { effet?: string | null };
  onChanger?: () => void;
  /** A write is in flight: the card's buttons wait. */
  enCours?: boolean;
}) {
  const titre = useId();
  const [competence, setCompetence] = useState('');
  return (
    <article className={`carte-talent${prise ? ' prise' : ''}`} aria-labelledby={titre}>
      <h3 id={titre}>{nom}</h3>
      {resume && <p className="carte-talent-resume">{resume}</p>}
      <AideDepliable nom={nom} texte={texte} />
      {prise ? (
        <>
          {prise.effet && <p className="carte-talent-effet">{prise.effet}</p>}
          <div className="carte-talent-pied">
            <Bouton variante="fantome" petit ecrit disabled={enCours} onClick={onChanger}>
              Choisir un autre talent
            </Bouton>
          </div>
        </>
      ) : (
        <>
          {competences && (
            <Champ etiquette="Compétence" liste value={competence} onChange={(e: { target: { value: string } }) => setCompetence(e.target.value)}>
              <option value="">Choisir une compétence</option>
              {competences.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Champ>
          )}
          <div className="carte-talent-pied">
            <Bouton petit ecrit disabled={enCours || (competences !== undefined && competence === '')} onClick={() => onPrendre?.(competences ? competence : undefined)}>
              Prendre
            </Bouton>
          </div>
        </>
      )}
    </article>
  );
}
