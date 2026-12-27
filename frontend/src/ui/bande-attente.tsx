import './bande-attente.css';

/** Waiting band (charte, « Waiting band »): a 2 px indeterminate bar, named, with no value. */
export function BandeAttente({ etiquette }: { etiquette: string }) {
  return (
    <div className="bande-attente" role="progressbar" aria-label={etiquette}>
      <span className="bande-attente-segment" />
    </div>
  );
}
