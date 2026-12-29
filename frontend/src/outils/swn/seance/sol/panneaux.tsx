// The one panel of this part, over the centre: what it is about is in the memory of the screen, the shell only knows that it is open.
import type { PropsPanneauSeance } from '../../../table/seance/coquille/registre';
import { useCoquille } from '../../../table/seance/coquille/etat';
import { MondeDeLaSeance } from '../entites/monde';
import { useMemoire, type PanneauSol } from './memoire';
import { useCombat } from './crochets';
import { PanneauAjouter } from './panneau-ajouter';
import { PanneauCibles, PanneauPv } from './panneau-coup';
import { PanneauFiche } from './panneau-fiche';
import { PanneauGerer, PanneauNouveau, PanneauRemettre } from './panneau-liste';
import { PanneauFinir, PanneauReglages } from './panneau-reglages';
import { PanneauZone } from './panneau-zone';
import './sol.css';

function DuCombat({ p, onFermer }: { p: PanneauSol; onFermer: () => void }) {
  const c = useCombat(p.episode);
  if (!c) return null;
  const commun = { c, onFermer };
  switch (p.genre) {
    case 'cibles': return <PanneauCibles key={p.tir} {...commun} nom={p.tir} remplace={p.remplace} />;
    case 'pv': return <PanneauPv {...commun} qui={p.qui} membre={p.membre} />;
    case 'zone': return <PanneauZone key={p.attente} {...commun} nom={p.attente} />;
    case 'reglages': return <PanneauReglages {...commun} qui={p.qui} />;
    case 'fiche': return <PanneauFiche key={p.qui} {...commun} qui={p.qui} />;
    case 'ajouter': return <PanneauAjouter {...commun} />;
    case 'finir': return <PanneauFinir {...commun} />;
  }
}

export default function PanneauxSol({ onFermer }: PropsPanneauSeance) {
  const { panneau } = useMemoire();
  // The shell never opens it then; a panel that is all the GM's says so itself too.
  if (useCoquille().montrable || !panneau) return null;
  return (
    <MondeDeLaSeance>
      {panneau.genre === 'nouveau' ? <PanneauNouveau onFermer={onFermer} />
        : panneau.genre === 'gerer' ? <PanneauGerer p={panneau} onFermer={onFermer} />
          : panneau.genre === 'remettre' ? <PanneauRemettre episode={panneau.episode} onFermer={onFermer} />
            : <DuCombat p={panneau} onFermer={onFermer} />}
    </MondeDeLaSeance>
  );
}
