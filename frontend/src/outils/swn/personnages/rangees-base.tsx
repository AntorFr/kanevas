import { useEffect, useId, useRef } from 'react';

import { Bouton, Champ, Compteur } from '../../../ui';

export interface Rangee {
  /** Stable while the row lives: never shown. */
  cle: string;
  /** The chosen entry; `''` while none is. */
  id: string;
  niveau: number;
  /** Why the line is refused, written under it. */
  erreur?: string | null;
}

/**
 * The rows of an imported base (docs/charte.md « RangeesBase »): lines of a form sent whole, each an entry and its level. The
 * caller holds them; this only adds, removes and places the focus (to the new row, or to the one before the row removed).
 */
export function RangeesBase({
  legende,
  nomRangee,
  ajouter,
  options,
  rangees,
  minimum = 0,
  maximum = 4,
  onChange,
}: {
  legende: string;
  /** « Compétence »: each field is named with it and its rank, « Compétence 3 ». */
  nomRangee: string;
  /** « Ajouter une compétence ». */
  ajouter: string;
  options: readonly { id: string; nom: string }[];
  rangees: Rangee[];
  minimum?: number;
  maximum?: number;
  onChange: (rangees: Rangee[]) => void;
}) {
  const prefixe = useId();
  const compte = useRef(0);
  const racine = useRef<HTMLFieldSetElement>(null);
  /** The row whose field takes the focus once drawn; `''`: the « add » button. */
  const aViser = useRef<string | null>(null);

  useEffect(() => {
    const cle = aViser.current;
    if (cle === null) return;
    const cible = cle === ''
      ? racine.current?.querySelector<HTMLElement>('.rangees-base-ajouter')
      : [...(racine.current?.querySelectorAll<HTMLElement>('[data-rangee]') ?? [])].find((e) => e.dataset.rangee === cle)?.querySelector('select');
    if (!cible) return;
    aViser.current = null;
    cible.focus();
  }, [rangees]);

  const changer = (cle: string, de: Partial<Rangee>) => onChange(rangees.map((r) => (r.cle === cle ? { ...r, ...de } : r)));
  const retirer = (i: number) => {
    const restantes = rangees.filter((_, k) => k !== i);
    aViser.current = restantes[Math.max(0, i - 1)]?.cle ?? '';
    onChange(restantes);
  };
  const neuve = () => {
    let cle: string;
    do cle = `${prefixe}-${++compte.current}`;
    while (rangees.some((r) => r.cle === cle));
    aViser.current = cle;
    onChange([...rangees, { cle, id: '', niveau: minimum }]);
  };

  return (
    <fieldset ref={racine} className="rangees-base">
      <legend>{legende}</legend>
      <ul>
        {rangees.map((r, i) => {
          const nom = `${nomRangee} ${i + 1}`;
          const rang = `${nomRangee.toLowerCase()} ${i + 1}`;
          const idErreur = `${prefixe}-erreur-${r.cle}`;
          return (
            <li key={r.cle} data-rangee={r.cle}>
              <div className="rangees-base-ligne">
                <Champ
                  etiquette={nom}
                  liste
                  value={r.id}
                  aria-invalid={r.erreur ? true : undefined}
                  aria-describedby={r.erreur ? idErreur : undefined}
                  // The refusal was of the former entry.
                  onChange={(e: { target: { value: string } }) => changer(r.cle, { id: e.target.value, erreur: undefined })}
                >
                  <option value="">Choisir</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nom}
                    </option>
                  ))}
                </Champ>
                <Compteur
                  valeur={r.niveau}
                  minimum={minimum}
                  maximum={maximum}
                  etiquette={`Niveau, ${rang}`}
                  diminuer={`Baisser le niveau, ${rang}`}
                  augmenter={`Monter le niveau, ${rang}`}
                  onChange={(niveau) => changer(r.cle, { niveau, erreur: undefined })}
                />
                <Bouton variante="fantome" petit className="pj-annuler" aria-label={`Retirer, ${rang}`} onClick={() => retirer(i)}>
                  Retirer
                </Bouton>
              </div>
              {r.erreur && <p id={idErreur} className="rangees-base-erreur">{`Erreur : ${r.erreur}`}</p>}
            </li>
          );
        })}
      </ul>
      <Bouton petit className="rangees-base-ajouter" onClick={neuve}>
        {ajouter}
      </Bouton>
    </fieldset>
  );
}
