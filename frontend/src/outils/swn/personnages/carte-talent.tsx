import { useId, useState, type ReactNode } from 'react';

import { Bouton, Champ, TexteAide, useAide } from '../../../ui';

/** The grid of `CarteTalent` cards. */
export function GrilleChoix({ children }: { children: ReactNode }) {
  return <div className="grille-choix">{children}</div>;
}

/**
 * A choice card (docs/charte.md « CarteTalent »; a talent at E-45, the choices of creation later): name, « ? » for the
 * whole text, one-line summary, content, then one of: the chosen mark, the reason it cannot be taken, or the button
 * (« Prendre » by default). A card that asks a skill carries its list and keeps the button inert until one is chosen.
 */
export function CarteTalent({
  nom,
  resume,
  aide,
  children,
  prendre,
  raison,
  marque,
  tenu,
  mot = 'Prendre',
}: {
  nom: string;
  resume?: string | null;
  /** The whole text behind the « ? »; `undefined`, there is no « ? ». */
  aide?: string | null;
  /** What the card shows under its summary (the effect of a bonus skill, another gesture). */
  children?: ReactNode;
  prendre?: {
    /** Given: the card asks which of these first. */
    competences?: { id: string; nom: string }[];
    onPrendre: (competence?: string) => void;
    /** This write is in flight. */
    enCours?: boolean;
    /** Another one is. */
    attente?: boolean;
  };
  /** Why it cannot be taken. */
  raison?: string | null;
  /** The card is chosen or held: « pris au niveau 2 », written after a « ✓ ». */
  marque?: string | null;
  /** Held, and yet `prendre` is offered (its next level): the mark is written and « Prendre » stays. */
  tenu?: string | null;
  /** The word of the button that takes it (« Choisir » at the creation). */
  mot?: string;
}) {
  const titre = useId();
  const a = useAide(nom);
  const [competence, setCompetence] = useState('');
  const competences = prendre?.competences;
  // A choice the list no longer offers is not a choice.
  const choisie = competences?.some((c) => c.id === competence) ? competence : '';
  const refusee = !marque && Boolean(raison);
  return (
    <article className={`carte-talent${marque || tenu ? ' prise' : ''}${refusee ? ' refusee' : ''}`} aria-labelledby={titre}>
      <div className="carte-talent-tete">
        <h3 id={titre}>{nom}</h3>
        {aide !== undefined && a.bouton}
      </div>
      {aide !== undefined && a.ouverte && <TexteAide id={a.id} texte={aide || 'Aucune description.'} />}
      {resume && <p className="carte-talent-resume">{resume}</p>}
      {(marque || tenu) && <p className="carte-talent-marque">{`✓ ${marque || tenu}`}</p>}
      {refusee && <p className="carte-talent-raison">{raison}</p>}
      {children}
      {!marque && !refusee && prendre && (
        <div className="carte-talent-pied">
          {competences && (
            <Champ etiquette="Compétence" liste value={choisie} onChange={(e: { target: { value: string } }) => setCompetence(e.target.value)}>
              <option value="">Choisir une compétence</option>
              {competences.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Champ>
          )}
          <Bouton
            variante="achat"
            petit
            ecrit
            enCours={prendre.enCours}
            disabled={prendre.attente || (competences !== undefined && choisie === '')}
            onClick={() => prendre.onPrendre(competences ? choisie : undefined)}
          >
            {mot}
          </Bouton>
        </div>
      )}
    </article>
  );
}
