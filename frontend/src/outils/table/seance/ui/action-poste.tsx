import type { CSSProperties, ReactNode } from 'react';

import { ToucheTable } from './touche-table';

/** What a station can do: its name, its price at the right, and under them the roll — or, off, why it cannot be done. */
export function ActionPoste({ nom, prix, jet, raison, choisie, onToucher }: {
  nom: string;
  /** Worded by the rules: « 2 PC », « +1 PC ». Absent when it is free. */
  prix?: string;
  /** « 2d6 +4 ≥ 8 », or what it does when nothing is rolled. */
  jet?: string;
  /** Why it is impossible now: the key is off, and says this in place of the roll. */
  raison?: string;
  /** Its target is being chosen. */
  choisie?: boolean;
  onToucher: () => void;
}) {
  const dessous = raison ?? jet;
  return (
    <ToucheTable forme="libre" className="ts-acte" choisie={choisie} disabled={raison !== undefined} onClick={onToucher}>
      <span className="ts-acte-nom">{nom}</span>
      {prix && <b className="ts-acte-prix">{prix}</b>}
      {dessous && <small className="ts-acte-dessous">{dessous}</small>}
    </ToucheTable>
  );
}

/** The actions of one to three stations side by side, each under its name. */
export function ActionsPostes({ colonnes, postes }: { colonnes?: 1 | 2 | 3; postes: { cle: string; titre?: string; actions: ReactNode; vide?: string }[] }) {
  return (
    <div className="ts-postes" style={{ '--ts-colonnes': colonnes ?? Math.min(3, Math.max(1, postes.length)) } as CSSProperties}>
      {postes.map((p) => (
        <section key={p.cle} className="ts-poste" aria-label={p.titre}>
          {p.titre && <h4 className="ts-poste-titre">{p.titre}</h4>}
          {p.vide ? <p className="ts-petit">{p.vide}</p> : <div className="ts-actes">{p.actions}</div>}
        </section>
      ))}
    </div>
  );
}
