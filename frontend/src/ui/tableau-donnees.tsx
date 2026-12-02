import type { ReactNode } from 'react';

/**
 * Read-only data table (charte, « Tableau de données »): the name of each row is a `<button>` that selects it
 * (`aria-current="true"`), headers in sentence case, rows of 40 px at least; below 760 px each row is a block and
 * each cell is preceded by its header (`data-l`). No sort, no resize.
 */
export interface Colonne<T> {
  cle: string;
  entete: string;
  cellule: (ligne: T) => ReactNode;
  /** The cell that names the row: it holds the button that selects it. */
  nom?: boolean;
}

export function TableauDonnees<T>({
  nom,
  colonnes,
  lignes,
  id,
  selection,
  onChoisir,
}: {
  /** Accessible name of the table. */
  nom: string;
  colonnes: readonly Colonne<T>[];
  lignes: readonly T[];
  id: (ligne: T) => string;
  selection: string | null;
  onChoisir: (id: string) => void;
}) {
  return (
    <table className="tableau-donnees" aria-label={nom}>
      <thead>
        <tr>
          {colonnes.map((c) => (
            <th key={c.cle} scope="col">{c.entete}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lignes.map((l) => {
          const i = id(l);
          const choisie = i === selection;
          return (
            <tr key={i} className={choisie ? 'choisie' : undefined}>
              {colonnes.map((c) => (
                <td key={c.cle} data-l={c.entete}>
                  {c.nom ? (
                    <button type="button" className="tableau-nom" data-ligne={i} aria-current={choisie ? 'true' : undefined} onClick={() => onChoisir(i)}>
                      <span className="tableau-nom-texte">{c.cellule(l)}</span>
                      {choisie && <span className="tableau-choisie"> (sélectionné)</span>}
                    </button>
                  ) : (
                    c.cellule(l)
                  )}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
