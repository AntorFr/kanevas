const PASTILLES = 5;

/** A skill's level as five dots: level N fills N + 1 of them, a skill not learnt (−1) none. `role="img"`, the row's name is the control. */
export function PastillesNiveau({ niveau, neuf }: { niveau: number; /** The last filled dot was just bought. */ neuf?: boolean }) {
  const pleines = Math.max(0, Math.min(PASTILLES, niveau + 1));
  return (
    <span className="pastilles-niveau" role="img" aria-label={niveau < 0 ? 'non appris' : `niveau ${niveau}${neuf ? ', acheté à ce niveau' : ''}`}>
      {Array.from({ length: PASTILLES }, (_, i) => (
        <i key={i} className={i < pleines ? (neuf && i === pleines - 1 ? 'plein neuf' : 'plein') : undefined} />
      ))}
    </span>
  );
}
