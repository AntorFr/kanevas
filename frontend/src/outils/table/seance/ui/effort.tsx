import { Reglage } from './chiffres';
import type { FamilleTable } from './racine';
import { ToucheTable } from './touche-table';

/** One length of time the points are engaged for: until the end of the scene, of the day. */
export interface LigneEffort {
  cle: string;
  /** « Scène ». */
  nom: string;
  /** The same, in a sentence: « de la scène ». */
  quoi: string;
  engage: number;
}

/**
 * Points engaged and given back, one line per length of time; what is left is written at the top, and is what stops the « + ».
 * The names, the lengths and the total come from the module of the game: this component counts, it knows no rule.
 */
export function Effort({ titre = 'Effort dépensé', nom = 'Effort', famille = 'psy', total, lignes, onChange, desactive }: {
  titre?: string;
  nom?: string;
  famille?: FamilleTable;
  total: number;
  lignes: readonly LigneEffort[];
  /** The new count of one line: one more, one less, or 0 (« Rendre »). */
  onChange: (cle: string, engage: number) => void;
  desactive?: boolean;
}) {
  const reste = Math.max(0, total - lignes.reduce((n, l) => n + l.engage, 0));
  return (
    <div className={`ts-effort ts-fam-${famille}`} role="group" aria-label={titre}>
      <div className="ts-effort-tete"><b>{titre}</b><span>reste <strong>{reste}</strong> sur {total}</span></div>
      {lignes.map((l) => (
        <div className="ts-effort-ligne" key={l.cle}>
          <span>{l.nom}</span>
          <Reglage nom={`${nom} ${l.quoi}`} moins={`${nom} ${l.quoi} : en rendre un`} plus={`${nom} ${l.quoi} : en engager un`} valeur={l.engage} maximum={l.engage + reste} onChange={(n) => onChange(l.cle, n)} desactive={desactive} />
          <ToucheTable marge="serree" nom={`Rendre l’${nom} ${l.quoi}`} disabled={desactive || l.engage === 0} onClick={() => onChange(l.cle, 0)}>Rendre</ToucheTable>
        </div>
      ))}
    </div>
  );
}
