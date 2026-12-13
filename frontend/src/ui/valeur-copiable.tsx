import { Copy, Info } from 'lucide-react';
import { useId, useState } from 'react';

import { Bouton } from './composants';
import { useToasts } from './toast';

/**
 * Copyable value (charte, « Valeur copiable »): a value shown to be copied — the token (`secret`, with its note), the
 * base address of E-18. « Copier » never fires by itself; it copies, then a toast says so.
 */
export function ValeurCopiable({
  etiquette,
  valeur,
  secret,
  messageCopie,
  echecCopie,
}: {
  etiquette: string;
  valeur: string;
  /** A value shown once: the stronger line and the note « Il ne sera plus affiché. ». */
  secret?: boolean;
  messageCopie: string;
  /** When given, a failed copy selects the value and writes this line under it instead of a toast (E-40). */
  echecCopie?: string;
}) {
  const [echec, setEchec] = useState(false);
  const id = useId();
  const { toast } = useToasts();
  async function copier() {
    try {
      await navigator.clipboard.writeText(valeur);
      setEchec(false);
      toast(messageCopie);
    } catch {
      if (echecCopie === undefined) return toast('Copie impossible : sélectionnez la valeur.');
      setEchec(true);
      const cible = document.getElementById(id);
      if (cible) {
        const plage = document.createRange();
        plage.selectNodeContents(cible);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(plage);
      }
    }
  }
  return (
    <div className="valeur-copiable-bloc">
      <div className={`valeur-copiable${secret ? ' secret' : ''}`}>
        <code id={id} aria-label={etiquette} tabIndex={0}>
          {valeur}
        </code>
        <Bouton icone={Copy} aria-label={`Copier : ${etiquette}`} onClick={() => void copier()}>
          Copier
        </Bouton>
      </div>
      {echec && echecCopie !== undefined && (
        <p className="valeur-copiable-note" role="status">
          {echecCopie}
        </p>
      )}
      {secret && (
        <p className="valeur-copiable-note">
          <Info size={16} strokeWidth={1.75} aria-hidden="true" />
          Il ne sera plus affiché.
        </p>
      )}
    </div>
  );
}
