import { Alerte, Bouton } from '../../../ui';
import type { Echec } from './soumission';

/** The failure of a dialog: its words, and « Recharger » / « Réessayer » when the case has one. */
export function EchecDialogue({ echec, onRecharger, onReessayer }: { echec: Echec | null; onRecharger: () => void; onReessayer: () => void }) {
  if (!echec || echec.champ) return null;
  return (
    <Alerte
      action={
        echec.action ? <Bouton petit onClick={echec.action === 'recharger' ? onRecharger : onReessayer}>{echec.action === 'recharger' ? 'Recharger' : 'Réessayer'}</Bouton> : undefined
      }
    >
      {echec.texte}
    </Alerte>
  );
}
