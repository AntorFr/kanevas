import { Check } from 'lucide-react';

import type { FamilleTable } from './racine';
import { classeFamille } from './racine';
import { ToucheTable } from './touche-table';

/** What someone may do once per scene: its name, what it does, and a key pushed in once used. A touch gives it back. */
export function Capacite({ nom, frequence = '1 / scène', texte, famille = 'comp', utilisee, onChange, disabled }: {
  nom: string;
  frequence?: string;
  texte?: string;
  famille?: FamilleTable;
  utilisee: boolean;
  onChange: (utilisee: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className={`ts-capacite ${classeFamille(famille)}`}>
      <p><b>{nom}</b> <small>{frequence}</small>{texte && <small className="ts-capacite-texte">{texte}</small>}</p>
      <ToucheTable marge="serree" icone={utilisee ? Check : undefined} depensee={utilisee} disabled={disabled} onClick={() => onChange(!utilisee)}
        nom={`${nom}, ${frequence} : ${utilisee ? 'utilisée, la rendre' : 'disponible, la marquer utilisée'}`}>
        {utilisee ? 'Utilisée' : 'Utiliser'}
      </ToucheTable>
    </div>
  );
}
