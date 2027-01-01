import { useRef, useState } from 'react';

/**
 * Segmented choice (charte, « Segments »): one exclusive choice among a few, `role="radiogroup"`
 * labelled by a legend, one `role="radio"` per segment, a single tab stop (the checked segment),
 * arrows move and select. Colours only through tokens (`.segments` in ui.css).
 * `activation="manuelle"`: the arrows only move the focus, Space or Enter chooses (a choice that moves another one).
 * A `refusee` option keeps the focus but is never chosen.
 */
export function Segments<T extends string>({
  legende,
  options,
  valeur,
  onChange,
  disabled,
  variante = 'neutre',
  flottante = false,
  deuxRangees = false,
  activation = 'automatique',
  retour = false,
  libelleMasque = false,
}: {
  legende: string;
  options: readonly { valeur: T; libelle: string; /** Variant « compte »: a number after the label. */ compte?: number; /** `mj`: this segment is the GM's writing gesture (amber when checked), whatever the group's variant. */ ton?: 'mj';
    /** Drawn in the third ink, still chosen like the others (a value already given elsewhere). */ discret?: boolean;
    /** Third ink, `aria-disabled`: it cannot be chosen. */ refusee?: boolean;
    /** The accessible name, where the label alone does not say it. */ nom?: string }[];
  /** `null`: no choice yet (a roll's attribute); the first segment then holds the tab stop. */
  valeur: T | null;
  onChange: (valeur: T) => void;
  disabled?: boolean;
  /** `mj`: the checked segment is amber (GM writing gesture), else the accent. */
  variante?: 'neutre' | 'mj';
  /** Floating variant (over a map, AD-modes-2): a surface of its own, the shadow of the floating controls. */
  flottante?: boolean;
  /** Under 440 px the segments wrap on two rows (the six attributes of a roll). */
  deuxRangees?: boolean;
  activation?: 'automatique' | 'manuelle';
  /** The options wrap on several lines. */
  retour?: boolean;
  /** The legend names the group without being seen. */
  libelleMasque?: boolean;
}) {
  const racine = useRef<HTMLDivElement>(null);
  const trouve = options.findIndex((o) => o.valeur === valeur);
  const courant = Math.max(0, trouve);

  // Manual activation: the tab stop follows the focus while it is in the group, then goes back to the choice.
  const [visee, setVisee] = useState<number | null>(null);
  const manuelle = activation === 'manuelle';
  const arret = manuelle && visee !== null && visee < options.length ? visee : courant;

  function touche(ev: React.KeyboardEvent) {
    const pas = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
    if (!pas || disabled) return;
    ev.preventDefault();
    const radios = racine.current?.querySelectorAll<HTMLElement>('[role="radio"]');
    const suivant = manuelle
      ? (Math.max(0, Array.prototype.indexOf.call(radios ?? [], ev.target)) + pas + options.length) % options.length
      : prochain(pas);
    if (suivant < 0) return;
    if (!manuelle) onChange(options[suivant]!.valeur);
    radios?.[suivant]?.focus();
  }

  /** The next option that can be chosen, from the chosen one (from an end while nothing is). */
  function prochain(pas: number) {
    let i = trouve < 0 ? (pas > 0 ? -1 : options.length) : courant;
    for (let essai = 0; essai < options.length; essai++) {
      i = (i + pas + options.length) % options.length;
      if (!options[i]!.refusee) return i;
    }
    return -1;
  }

  return (
    <fieldset className="segments-groupe">
      <legend className={libelleMasque ? 'lib-masque' : undefined}>{legende}</legend>
      <div
        ref={racine}
        className={`segments${variante === 'mj' ? ' mj' : ''}${flottante ? ' flottante' : ''}${deuxRangees ? ' deux-rangees' : ''}${retour ? ' retour' : ''}`}
        role="radiogroup"
        aria-label={legende}
        onKeyDown={touche}
        onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setVisee(null); }}
      >
        {options.map((o, i) => (
          <button
            key={o.valeur}
            type="button"
            role="radio"
            aria-checked={o.valeur === valeur}
            data-ton={o.ton}
            className={o.discret ? 'discret' : undefined}
            aria-disabled={o.refusee ? true : undefined}
            aria-label={o.nom}
            tabIndex={i === arret ? 0 : -1}
            disabled={disabled}
            onFocus={() => setVisee(i)}
            onClick={() => { if (!o.refusee) onChange(o.valeur); }}
          >
            {o.libelle}
            {o.compte !== undefined && <span className="segment-compte">{o.compte}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
