import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';

import { ToucheTable } from './touche-table';

export type EtapeChemin = {
  cle: string;
  nom: string;
  /** `libre`: open without a roll. `faite`: behind them. */
  etat: 'a-venir' | 'libre' | 'faite';
  /** Under the name: « sans jet ». */
  precision?: string;
};

/** The steps of a place, in equal columns: where they are, what is open, what is done. Any of them can be opened at any time. */
export function CheminEtapes({ nom, etapes, courante, onChoisir }: { nom: string; etapes: EtapeChemin[]; courante: string; onChoisir: (cle: string) => void }) {
  return (
    <ol className="ts-chemin" aria-label={nom} style={{ '--ts-colonnes': etapes.length } as CSSProperties}>
      {etapes.map((e, i) => (
        <li key={e.cle}>
          <button type="button" className={`ts-etape ts-etape-${e.etat}`} aria-current={e.cle === courante ? 'step' : undefined} onClick={() => onChoisir(e.cle)}>
            <span className="ts-etape-rond">{e.etat === 'faite' ? <><Check size={18} strokeWidth={2.5} aria-hidden="true" /><span className="ts-lu">{i + 1}, fait</span></> : i + 1}</span>
            <span className="ts-etape-nom">{e.nom}</span>
            {e.precision && <span className="ts-etape-precision">{e.precision}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** What the party has or has not yet (a badge, a code), in a row: a touch says it is acquired. */
export function ReperesEtape({ reperes, onBasculer }: { reperes: { cle: string; nom: string; acquis: boolean; precision?: string }[]; onBasculer: (cle: string) => void }) {
  return (
    <div className="ts-reperes" role="group" aria-label="Ce qu’ils ont">
      {reperes.map((r) => <ToucheTable key={r.cle} variante="repere" marge="serree" choisie={r.acquis} precision={r.precision ?? (r.acquis ? 'acquis' : 'pas encore')} onClick={() => onBasculer(r.cle)}>{r.nom}</ToucheTable>)}
    </div>
  );
}
