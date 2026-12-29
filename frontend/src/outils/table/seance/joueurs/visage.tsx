import { Rocket, UserRound } from 'lucide-react';

/** The face of someone the view shows; without a picture, the shape of someone (or of a ship): nothing says who it is. */
export function Visage({ src, classe, forme = 'personnes', cle }: {
  src: string | null;
  classe?: string;
  forme?: 'personnes' | 'vaisseaux';
  /** Follows the same one from a place to another (`OrdreJoueurs`). */
  cle?: string;
}) {
  const Forme = forme === 'vaisseaux' ? Rocket : UserRound;
  return <span className={`tsj-visage${classe ? ` ${classe}` : ''}`} data-tsj-cle={cle}>{src ? <img src={src} alt="" /> : <Forme strokeWidth={1.5} aria-hidden="true" />}</span>;
}
