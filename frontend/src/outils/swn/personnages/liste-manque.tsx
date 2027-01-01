import { useId } from 'react';

const MONTREES = 3;

/**
 * What is left of a step of the creation (docs/charte.md « ListeManque »): a standing list, never an incident, of three lines
 * at most then « et N de plus ». Nothing is shown when nothing is missing.
 */
export function ListeManque({ manques }: { manques: string[] }) {
  const titre = useId();
  if (manques.length === 0) return null;
  const reste = manques.length - MONTREES;
  return (
    <section className="liste-manque" role="status" aria-labelledby={titre}>
      <p id={titre} className="liste-manque-titre">Pour finir cette étape</p>
      <ul>
        {manques.slice(0, MONTREES).map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ul>
      {reste > 0 && <p>{`et ${reste} de plus`}</p>}
    </section>
  );
}
