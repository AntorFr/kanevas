import { CircleAlert, X } from 'lucide-react';

import { useSeance } from '../donnees/contexte';
import { vautEncore } from '../gestes';
import { ToucheTable } from '../ui';
import { useMemoireNotes } from './memoire';

/**
 * What a gesture of the notes could not do: nothing was written and why, or what a list of effects had to skip. It stays until
 * the next gesture or until it is closed. What WAS done is said once, by the banner of the journal (`journal/bandeau.tsx`),
 * which carries the one key « Annuler » of the gesture: there is none here.
 */
export function AvisGeste() {
  const { avis, tenue } = useMemoireNotes();
  const { statut } = useSeance().seance.entete;
  if (!avis || !vautEncore(avis, statut) || !(avis.echec || avis.sautes.length > 0)) return null;
  return (
    <div className={`ts-note-avis${avis.echec ? ' ts-note-avis-echec' : ''}`} role={avis.echec ? 'alert' : 'status'}>
      {avis.echec && <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />}
      <span className="ts-note-avis-mots">{avis.phrase}{avis.sautes.length > 0 && <small>Sauté : {avis.sautes.join(' ')}</small>}</span>
      <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer ce message" onClick={() => tenue.changer({ avis: null })} />
    </div>
  );
}
