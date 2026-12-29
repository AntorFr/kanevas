import { useMemo, type ReactNode } from 'react';

import { ChargesObjet, EffortJeu, SanteJeu } from './controles';
import { ContexteEnJeu, type EnJeu } from './en-jeu';
import { useJeu } from './jeu';
import { useJets } from './jets';
import type { FichePersonnage } from './types';

/** Gives the tabs their rolls and controls of play, inside the page's providers; nothing once a write is refused (E-45 « refusal »). */
export function FournisseurEnJeu({ fiche, children }: { fiche: FichePersonnage; children: ReactNode }) {
  const jeu = useJeu();
  const jets = useJets();
  const joue = !!jeu && jeu.jouable;
  const valeur = useMemo<EnJeu | null>(
    () => (joue ? { ...(jets ? { jets } : {}), sante: <SanteJeu f={fiche} />, effort: <EffortJeu f={fiche} />, charges: (o) => <ChargesObjet o={o} /> } : null),
    [joue, jets, fiche],
  );
  return <ContexteEnJeu.Provider value={valeur}>{children}</ContexteEnJeu.Provider>;
}
