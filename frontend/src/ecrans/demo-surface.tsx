import { Eraser, Grid2x2, Plus } from 'lucide-react';

import { BandeauSurface, CommandesSurface, PanneauSurface } from '../cadre/surface';
import { useTitreAriane } from '../cadre-contexte';
import type { Ecran } from '../registre';
import { PageIntrouvable } from '../ui';
import './demo-surface.css';

/** The stub flag the server injects (AD-55): the demonstration surface exists only then, otherwise it is an unknown address. */
const bouchon = typeof document !== 'undefined' && document.querySelector('meta[name="kanevas-bouchon"]') !== null;

function Demo() {
  useTitreAriane('Surface de démonstration', 'Démonstration');
  return (
    <div className="demo-surface" role="img" aria-label="Surface quadrillée">
      <CommandesSurface
        principales={[{ libelle: 'Ajouter', icone: Plus, primaire: true, onChoisir: () => {} }]}
        secondaires={[{ libelle: 'Effacer', icone: Eraser, onChoisir: () => {} }, { libelle: 'Grille', icone: Grid2x2, onChoisir: () => {} }]}
      />
      <PanneauSurface cote="droite" etiquette="Panneau de démonstration">
        <p>Un panneau flottant à droite de la surface.</p>
      </PanneauSurface>
      <BandeauSurface>
        <div className="bandeau lecture flottant" role="status">Un bandeau sous la pastille.</div>
      </BandeauSurface>
    </div>
  );
}

function PageDemoSurface() {
  if (!bouchon) return <PageIntrouvable />;
  return <Demo />;
}

export default { chemin: '/univers/:id/demo-surface', composant: PageDemoSurface, nature: 'surface', outil: 'cartes' } satisfies Ecran;
