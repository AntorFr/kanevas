import { CircleStop } from 'lucide-react';
import { useMemo } from 'react';

import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { commandeFil, commandeSocle } from '../gestes';
import { useVueDuMj } from '../joueurs/apercu';
import { QuestionTable, ToucheTable } from '../ui';
import { useGestesRegie } from './gestes';
import { resteOuvert, sonsEnCours } from './modele';
import { sonsConnus } from './sons-regles';
import './regie.css';

/**
 * The question « Clore la séance » asks: what is still open, and what closing does. It closes nothing else: a fight stays under
 * way, and is found again when the session is opened again. The sounds stop, in the same gesture. Giving up: the veil, Escape,
 * or its key.
 */
export default function PanneauClore({ onFermer }: PropsPanneauSeance) {
  const { preparation, fil } = useSeance();
  const { vue } = useVueDuMj();
  const g = useGestesRegie();
  const sons = sonsEnCours(fil.etat, useMemo(() => sonsConnus(preparation), [preparation]));
  const reste = resteOuvert(preparation, fil.etat, vue);
  const clore = (): void => {
    onFermer();
    void g.jouer([...(sons.length > 0 ? [commandeFil('sons_couper', {})] : []), commandeSocle('clore')]);
  };
  return (
    <QuestionTable
      titre="Clore la séance ?" icone={CircleStop} onFermer={onFermer}
      actions={<>
        <ToucheTable onClick={onFermer}>Continuer à jouer</ToucheTable>
        <ToucheTable variante="principal" disabled={g.occupe || g.fermee !== null} precision={g.fermee ?? undefined} onClick={clore}>Clore</ToucheTable>
      </>}
    >
      <div className="ts-regie-clore">
        {reste.length > 0 && <><p>Reste ouvert, et se retrouve en rouvrant la séance :</p><ul>{reste.map((r) => <li key={r}>{r}</li>)}</ul></>}
        {sons.length > 0 && <p>{sons.length === 1 ? 'Un son joue et s’arrêtera' : `${sons.length} sons jouent et s’arrêteront`} : {sons.join(', ')}.</p>}
        {reste.length === 0 && <p>Rien ne reste ouvert. La séance pourra être rouverte.</p>}
      </div>
    </QuestionTable>
  );
}
