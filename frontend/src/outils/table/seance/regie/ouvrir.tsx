import { Play, RotateCcw } from 'lucide-react';
import { useState } from 'react';

import type { AccesSeance, PreparationJouee, SeanceJouee } from '../donnees/port';
import { commandeSocle, direEchec } from '../gestes';
import { ToucheTable } from '../ui';
import './regie.css';

/** What is missing, in a word; a kind the screen does not know is said as the server names it. */
const QUOI: Readonly<Record<string, string>> = { scenario: 'Scénario', section: 'Section', son: 'Son', image: 'Image', participant: 'Participant', element: 'Élément', scene: 'Scène' };
/** As many lines as one reads before opening; the count says how many there are. */
const MAX_MANQUES = 6;

/**
 * A session that is prepared and was never opened: the centre of the game screen offers to open it. Opening is the GM's
 * decision, never the screen's: nothing starts by itself. What the preparation lacks is said first; it keeps nothing from
 * opening (a closed or an open session can always be prepared further).
 */
export function OuvrirSeance({ acces, seance, preparation, onRelire }: {
  acces: AccesSeance;
  seance: SeanceJouee;
  /** `null`: the preparation could not be read. */
  preparation: PreparationJouee | null;
  /** Reads the session again: the store then shows it open. */
  onRelire: () => void;
}) {
  const [occupe, setOccupe] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const ouvrir = async (): Promise<void> => {
    if (occupe) return;
    setOccupe(true);
    setEchec(null);
    try {
      await acces.commander([commandeSocle('ouvrir')]);
      onRelire();
    } catch (e) {
      setEchec(direEchec(e));
      setOccupe(false);
    }
  };
  const manques = preparation?.manques ?? [];
  return (
    <div className="ts-ouvrir">
      <h2>{seance.entete.titre}</h2>
      <p>La séance est préparée, pas encore ouverte. Rien ne se joue et rien n’est montré aux joueurs tant que tu ne l’ouvres pas.</p>
      {preparation === null && <p role="status">Sa préparation ne se lit pas pour l’instant.</p>}
      {manques.length > 0 && (
        <>
          <p role="status">{manques.length === 1 ? 'Une chose manque' : `${manques.length} choses manquent`} à sa préparation. Tu peux l’ouvrir quand même.</p>
          <ul className="ts-ouvrir-manques" aria-label="Ce qui manque à la préparation">
            {manques.slice(0, MAX_MANQUES).map((m) => <li key={`${m.quoi}:${m.cle}:${m.ou}`}>{Object.hasOwn(QUOI, m.quoi) ? QUOI[m.quoi] : m.quoi} « {m.cle} »{m.ou && ` (${m.ou})`}</li>)}
            {manques.length > MAX_MANQUES && <li>et {manques.length - MAX_MANQUES} de plus, à lire dans « Préparer ».</li>}
          </ul>
        </>
      )}
      <ToucheTable variante="principal" taille="grande" icone={Play} disabled={occupe} onClick={() => void ouvrir()}>Ouvrir la séance</ToucheTable>
      {echec && (
        <div role="alert">
          <p>{echec}</p>
          <ToucheTable icone={RotateCcw} onClick={onRelire}>Relire la séance</ToucheTable>
        </div>
      )}
    </div>
  );
}
