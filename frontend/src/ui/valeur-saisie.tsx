import { useId, useLayoutEffect, useRef, useState } from 'react';

import './valeur-saisie.css';

/** « 10 000 000 », with plain spaces (the display never wraps, see the style). */
const chiffres = (n: number) => n.toLocaleString('fr-FR').replace(/\s/g, ' ');

/**
 * A whole number typed in its place (charte, « Value typed in place »). Read, a button « <nom> : <value>, modifier »; open, a
 * field named `nom`, its text selected. Enter or leaving sends, Escape gives up, and the keyboard goes back to the button. A
 * text that is no whole number in the bounds says them and sends nothing. Without `onChange` (no right), plain text.
 * `desactive` while a write waits: the button keeps the focus but does not open, an open field is read-only.
 */
export function ValeurSaisie({ nom, valeur, minimum, maximum, onChange, desactive }: {
  nom: string;
  valeur: number;
  minimum: number;
  maximum: number;
  /** Called with a new value, inside the bounds and different from `valeur`. */
  onChange?: (valeur: number) => void;
  desactive?: boolean;
}) {
  const [brut, setBrut] = useState<string | null>(null);
  const [refus, setRefus] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  /** Set once the field is closed: the blur of its removal sends nothing more. */
  const ferme = useRef(true);
  const rendreFocus = useRef(false);
  const idRefus = useId();
  const ouvert = brut !== null && onChange !== undefined;

  useLayoutEffect(() => {
    if (ouvert) champ.current?.select();
    else if (rendreFocus.current) {
      rendreFocus.current = false;
      bouton.current?.focus();
    }
  }, [ouvert]);

  if (!onChange) return <span className="valeur-saisie"><b className="valeur-saisie-chiffre">{chiffres(valeur)}</b></span>;

  function fermer(focus: boolean) {
    ferme.current = true;
    rendreFocus.current = focus;
    setBrut(null);
    setRefus(false);
  }

  function envoyer(focus: boolean) {
    if (ferme.current || brut === null || desactive) return;
    const texte = brut.trim();
    const nombre = /^\d+(\s+\d+)*$/.test(texte) ? Number(texte.replace(/\s/g, '')) : NaN;
    if (!(nombre >= minimum && nombre <= maximum)) return setRefus(true);
    fermer(focus);
    if (nombre !== valeur) onChange!(nombre);
  }

  if (!ouvert) {
    return (
      <span className="valeur-saisie">
        <button
          ref={bouton} type="button" className="valeur-saisie-bouton" aria-label={`${nom} : ${chiffres(valeur)}, modifier`} aria-disabled={desactive || undefined}
          onClick={() => {
            if (desactive) return;
            ferme.current = false;
            setBrut(chiffres(valeur));
          }}
        >
          <b className="valeur-saisie-chiffre">{chiffres(valeur)}</b>
        </button>
      </span>
    );
  }

  return (
    <span className="valeur-saisie">
      <input
        ref={champ} className="valeur-saisie-champ" type="text" inputMode="numeric" autoComplete="off" aria-label={nom} readOnly={desactive}
        aria-invalid={refus || undefined} aria-describedby={refus ? idRefus : undefined}
        value={brut} onChange={(e) => { setBrut(e.target.value); setRefus(false); }} onBlur={() => envoyer(false)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') { e.preventDefault(); envoyer(true); }
          // Escape is the field's alone: a dialog or a panel around it stays open.
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(true); }
        }}
      />
      {refus && <span className="valeur-saisie-refus" id={idRefus} role="alert">Entre {chiffres(minimum)} et {chiffres(maximum)}.</span>}
    </span>
  );
}
