import { CircleAlert, Undo2, X } from 'lucide-react';

import { ToucheTable } from '../ui';
import { useGestesNotes } from './gestes';
import { useMemoireNotes } from './memoire';

/**
 * What the last gesture did, and what takes it back. It stays until the next gesture or until it is closed: nobody races a
 * countdown at a table. Laid over the foot of its place, so that no key moves under a finger.
 */
export function AvisGeste() {
  const { avis, tenue } = useMemoireNotes();
  const { annuler, ouvert } = useGestesNotes();
  if (!avis) return null;
  return (
    <div className={`ts-note-avis${avis.echec ? ' ts-note-avis-echec' : ''}`} role={avis.echec ? 'alert' : 'status'}>
      {avis.echec && <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />}
      <span className="ts-note-avis-mots">{avis.phrase}{avis.sautes.length > 0 && <small>Sauté : {avis.sautes.join(' ')}</small>}</span>
      {avis.cible !== null && <ToucheTable marge="serree" icone={Undo2} disabled={!ouvert} onClick={() => void annuler(avis.cible!, avis.phrase)}>Annuler</ToucheTable>}
      <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer ce message" onClick={() => tenue.changer({ avis: null })} />
    </div>
  );
}
