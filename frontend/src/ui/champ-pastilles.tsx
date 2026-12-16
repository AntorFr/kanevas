import { X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';

import { Champ } from './composants';

const cle = (s: string) => s.toLocaleLowerCase('fr');
const longueur = (s: string) => Array.from(s).length;

/**
 * Adds `texte` to `liste`: trimmed, empty ignored, a duplicate without case ignored.
 * Returns the new list or the refusal to show; pure.
 */
export function ajouterPastille(
  liste: string[],
  texte: string,
  max: number,
  longueurMax: number,
  quoi: string,
): { liste: string[]; erreur?: string } {
  const t = texte.trim();
  if (t === '' || liste.some((x) => cle(x) === cle(t))) return { liste };
  if (longueur(t) > longueurMax) return { liste, erreur: `${longueurMax} caractères au plus.` };
  if (liste.length >= max) return { liste, erreur: `${max} ${quoi} au plus.` };
  return { liste: [...liste, t] };
}

/**
 * Pill field (charte, « Pill field »): a `Champ` and, under it, the typed values as neutral pills with a
 * remove cross. Enter or a comma adds (pasted text with commas adds one pill per value), leaving the field
 * validates the text in progress; a refusal shows under the field and keeps the input. The cap (`max`), the
 * length (`longueurMax`) and the plural noun of the refusal (`quoi`) belong to the caller; `propositions`
 * feed a native `datalist`.
 */
export function ChampPastilles({
  etiquette,
  valeurs,
  onChange,
  max,
  longueurMax,
  quoi,
  propositions,
  autoFocus,
  disabled,
}: {
  etiquette: string;
  valeurs: string[];
  onChange: (v: string[]) => void;
  max: number;
  longueurMax: number;
  quoi: string;
  propositions?: string[];
  autoFocus?: boolean;
  disabled?: boolean;
}) {
  const [saisie, setSaisie] = useState('');
  const [erreur, setErreur] = useState<string>();
  const idListe = useId();

  /** Adds each comma-separated piece of `texte`; stops on the first refusal and keeps what is left. */
  function valider(texte: string) {
    if (texte.trim() === '') return;
    let liste = valeurs;
    const morceaux = texte.split(',');
    for (let i = 0; i < morceaux.length; i++) {
      const r = ajouterPastille(liste, morceaux[i] ?? '', max, longueurMax, quoi);
      if (r.erreur) {
        if (liste !== valeurs) onChange(liste);
        setSaisie(morceaux.slice(i).join(','));
        setErreur(r.erreur);
        return;
      }
      liste = r.liste;
    }
    setErreur(undefined);
    if (liste !== valeurs) onChange(liste);
    setSaisie('');
  }

  function touche(e: KeyboardEvent) {
    if (e.key !== 'Enter') return;
    // Enter adds the pill; it never submits the form around.
    e.preventDefault();
    valider(saisie);
  }

  const avecListe = !!propositions && propositions.length > 0;
  return (
    <div className="champ-pastilles">
      <Champ
        etiquette={etiquette}
        value={saisie}
        autoFocus={autoFocus}
        autoComplete="off"
        disabled={disabled}
        erreur={erreur}
        list={avecListe ? idListe : undefined}
        onKeyDown={touche}
        onChange={(e: { target: { value: string } }) => {
          const v = e.target.value;
          if (v.includes(',')) valider(v);
          else {
            setSaisie(v);
            setErreur(undefined);
          }
        }}
        onBlur={() => valider(saisie)}
      />
      {avecListe && (
        <datalist id={idListe}>
          {propositions
            .filter((p) => !valeurs.some((v) => cle(v) === cle(p)))
            .map((p) => (
              <option key={p} value={p} />
            ))}
        </datalist>
      )}
      {valeurs.length > 0 && (
        <ul className="pastilles-saisies" aria-label={`${etiquette} saisis`}>
          {valeurs.map((v) => (
            <li key={v} className="pastille neutre">
              <span className="texte-pastille" title={v}>
                {v}
              </span>
              <button type="button" disabled={disabled} aria-label={`Retirer « ${v} »`} onClick={() => onChange(valeurs.filter((x) => x !== v))}>
                <X size={12} strokeWidth={2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
