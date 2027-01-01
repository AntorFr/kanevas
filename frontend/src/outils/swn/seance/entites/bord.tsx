// Who is aboard, one at a time: the portraits side by side, and the actions under them are those of the one that is touched. The same
// row in a fight and in a race.
import { PortraitDe } from './commun';
import './vaisseau.css';

export interface MembreABord { cle: string; nom: string; portrait: string | null; dit: string }

export function AuxPostes({ navire, membres, choisi, onChoisir }: { navire: string; membres: readonly MembreABord[]; choisi: string | null; onChoisir: (cle: string) => void }) {
  if (membres.length === 0) return null;
  return (
    <div className="ts-bord" role="group" aria-label={`Équipage : ${navire}`}>
      {membres.map((x) => (
        <button key={x.cle} type="button" className="ts-bord-membre" aria-pressed={x.cle === choisi} onClick={() => onChoisir(x.cle)}>
          <PortraitDe personne={{ nom: x.nom, portrait: x.portrait }} taille="s" />
          <span><b>{x.nom}</b><small>{x.dit}</small></span>
        </button>
      ))}
    </div>
  );
}
