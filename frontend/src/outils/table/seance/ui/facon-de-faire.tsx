import { Check, ChevronDown, ChevronUp, Dices } from 'lucide-react';
import type { ReactNode } from 'react';

import { ToucheTable } from './touche-table';

/**
 * How it is done, at the right of the way:
 * - `jet`: a roll, one key;
 * - `sans-jet`: it works by itself, or with what they have (`mots`);
 * - `fermee`: something is missing; the key says how to get it.
 * Absent, the way is only told.
 */
export type MoyenFacon =
  | { type: 'jet'; libelle: string; onLancer: () => void; raison?: string }
  | { type: 'sans-jet'; mots?: string }
  | { type: 'fermee'; question?: string; ouverte: boolean; onBasculer: () => void; reponse: ReactNode };

/** One way past an obstacle: what they try, what it costs, how it is settled. */
export function FaconDeFaire({ titre, detail, moyen }: { titre: string; detail?: ReactNode; moyen?: MoyenFacon }) {
  const etat = moyen?.type === 'sans-jet' ? ' ts-facon-ouverte' : moyen?.type === 'fermee' ? ' ts-facon-fermee' : '';
  return (
    <article className={`ts-facon${etat}`}>
      <div className="ts-facon-mots"><h3>{titre}</h3>{detail && <div className="ts-facon-detail">{detail}</div>}</div>
      {moyen?.type === 'jet' && <ToucheTable jet="comp" marge="serree" icone={Dices} disabled={moyen.raison !== undefined} precision={moyen.raison} onClick={moyen.onLancer}>{moyen.libelle}</ToucheTable>}
      {moyen?.type === 'sans-jet' && <span className="ts-facon-acquis"><Check size={18} strokeWidth={2.25} aria-hidden="true" />{moyen.mots ?? 'sans jet'}</span>}
      {moyen?.type === 'fermee' && (
        <ToucheTable marge="serree" ouverte={moyen.ouverte} onClick={moyen.onBasculer}>
          {moyen.question ?? 'Comment l’avoir ?'}{moyen.ouverte ? <ChevronUp size={18} strokeWidth={1.75} aria-hidden="true" /> : <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />}
        </ToucheTable>
      )}
      {moyen?.type === 'fermee' && moyen.ouverte && <div className="ts-facon-reponse">{moyen.reponse}</div>}
    </article>
  );
}
