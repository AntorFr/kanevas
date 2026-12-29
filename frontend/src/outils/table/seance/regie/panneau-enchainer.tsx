import { useEffect } from 'react';

import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { QuestionTable, ToucheTable } from '../ui';
import { enchainer } from './gestes';
import { useMemoireRegie } from './memoire';
import { suiteDe } from './modele';

/**
 * The question « Enchaîner » asks when the next scene would show a surprise: go there and show it, go there and leave the
 * players' screen alone, or give up (the veil, Escape). Laid over the centre by the shell, as a panel.
 */
export default function PanneauEnchainer({ onFermer }: PropsPanneauSeance) {
  const { acces, preparation, fil } = useSeance();
  const { question, tenue } = useMemoireRegie(acces);
  const suite = suiteDe(preparation, fil.etat);
  const demandee = suite && suite.scene.cle === question ? suite : null;
  // Nothing is asked (the scene changed meanwhile, or the panel was opened by its key alone): nothing to show.
  useEffect(() => { if (!demandee) onFermer(); }, [demandee, onFermer]);
  if (!demandee) return null;
  const partir = (mode: 'tout' | 'sans_ecran') => () => { onFermer(); void enchainer(acces, demandee.scene, mode); };
  const renoncer = (): void => { tenue.demander(null); onFermer(); };
  return (
    <QuestionTable
      titre="Cette scène montre une image surprise" onFermer={renoncer}
      actions={<>
        <ToucheTable onClick={partir('sans_ecran')}>Lancer sans l’écran</ToucheTable>
        <ToucheTable variante="principal" onClick={partir('tout')}>Lancer et montrer</ToucheTable>
      </>}
    >
      « {demandee.surprise?.titre ?? demandee.scene.titre} » apparaît tout de suite sur l’écran des joueurs.
    </QuestionTable>
  );
}
