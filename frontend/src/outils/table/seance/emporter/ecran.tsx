import { useEffect, useState, useSyncExternalStore } from 'react';

import '../../../../ecrans/liste.css';
import { PageIntrouvable } from '../../../../ui';
import { emportDeLaPage, type AccesEmport, type SeanceEmport } from '../donnees/emport';
import { Emporter } from './emporter';

/** The take-away on an access of the caller, who closes it. */
export function EmporterBranche({ acces, onOuvrir, onRetour }: { acces: AccesEmport; onOuvrir: (s: SeanceEmport) => void; onRetour: () => void }) {
  const etat = useSyncExternalStore(acces.abonner, acces.etat, acces.etat);
  return (
    <Emporter
      etat={etat} onRetour={onRetour} onOuvrir={onOuvrir} onRelire={() => void acces.relire()} onOublier={acces.oublier} onRetirer={acces.retirer}
      onEmporter={(s) => void acces.emporter(s)} onRapporter={(s, c) => void acces.rapporter(s, c)} onEnvoyer={(s, c) => void acces.envoyer(s, c)} onCompleter={(s, c) => void acces.completer(s, c)}
    />
  );
}

/** The take-away as a screen of the page: in the app only. The home opens it and takes it back (`accueil/ecran.tsx`). */
export default function EcranEmporter({ onOuvrir, onRetour }: { onOuvrir: (s: SeanceEmport) => void; onRetour: () => void }) {
  const [acces, setAcces] = useState<AccesEmport | null | undefined>(undefined);
  useEffect(() => {
    const a = emportDeLaPage();
    setAcces(a);
    return () => a?.fermer();
  }, []);
  if (acces === undefined) return null;
  if (acces === null) return <PageIntrouvable />;
  return <EmporterBranche acces={acces} onOuvrir={onOuvrir} onRetour={onRetour} />;
}
