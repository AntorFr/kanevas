import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

/**
 * The rules mark of the sheet's header (B-197, docs/charte.md « MarqueRegles »): « ✓ Conforme aux règles » or « ⚠ N problèmes de
 * règles », and in place the text that explains it. It judges nothing: the lines are the module's. Absent when the view cannot
 * judge (`problemes` is `null`). The panel is a text to read, not a menu: Escape, a tap outside or a second tap closes it.
 */
export function MarqueRegles({ problemes }: { problemes: string[] | null }) {
  const [ouverte, setOuverte] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const panneau = useRef<HTMLDivElement>(null);
  const id = useId();
  const n = problemes?.length ?? 0;

  const fermer = () => {
    setOuverte(false);
    bouton.current?.focus();
  };

  useEffect(() => {
    if (!ouverte) return;
    const dehors = (e: Event) => {
      const cible = e.target as Node;
      if (!panneau.current?.contains(cible) && !bouton.current?.contains(cible)) fermer();
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer();
    };
    // « click », not « pointerdown »: the browser moves the focus on the press, the mark takes it back after.
    document.addEventListener('click', dehors, true);
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('click', dehors, true);
      document.removeEventListener('keydown', touche);
    };
  }, [ouverte]);

  // Anchored under the mark, then pulled back inside the window.
  useLayoutEffect(() => {
    const el = panneau.current;
    if (!ouverte || !el) return;
    el.style.left = '0px';
    const depasse = el.getBoundingClientRect().right - (document.documentElement.clientWidth - 8);
    if (depasse > 0) el.style.left = `${-Math.min(depasse, el.getBoundingClientRect().left - 8)}px`;
    el.focus({ preventScroll: true });
  }, [ouverte]);

  if (problemes === null) return null;
  return (
    <div className="marque-regles">
      <button
        ref={bouton}
        type="button"
        className={`marque-regles-bouton ${n ? 'danger' : 'table'}`}
        aria-expanded={ouverte}
        aria-controls={ouverte ? id : undefined}
        onClick={() => setOuverte((o) => !o)}
      >
        <span className="marque-regles-pastille">
          <span aria-hidden="true">{n ? '⚠ ' : '✓ '}</span>
          {n ? `${n} problème${n > 1 ? 's' : ''} de règles` : 'Conforme aux règles'}
        </span>
      </button>
      {ouverte && (
        <div ref={panneau} id={id} className="marque-regles-panneau" role="dialog" aria-label={n ? 'Problèmes de règles' : 'Conforme aux règles'} tabIndex={-1}>
          {n ? (
            <>
              {problemes.map((ligne, i) => (
                <p key={i} className="marque-regles-titre">{ligne}</p>
              ))}
              <p>
                Le catalogue ou la règle maison a changé depuis ce niveau. Annulez les niveaux jusqu'à celui-là («{'\u00a0'}Annuler le passage
                au niveau N{'\u00a0'}»), ou demandez au MJ de rétablir la règle. Jouer à la table n'est pas touché.
              </p>
            </>
          ) : (
            <>
              <p className="marque-regles-titre">Conforme aux règles</p>
              <p>
                Chaque niveau tient sur le catalogue et les règles d'aujourd'hui. Les niveaux d'avant une base importée ne sont pas
                vérifiés.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
