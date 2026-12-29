import { Check, Dices, Minus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';

import { BlocTable, MjSeul } from './blocs-table';
import { CaseTable } from './chiffres';
import { classeFamille, type FamilleTable } from './racine';
import { ToucheTable } from './touche-table';

/** A thing that exists for this session only: a gauge, a counter, a yes or no, a text. */
export type ElementPropre = {
  cle: string;
  nom: string;
  famille: FamilleTable;
  /** Under the name: « 1d12 dès 1 ». */
  precision?: string;
  /** What to remember, at the right. */
  aide?: ReactNode;
  /** The name can be touched: it tells its rule. */
  onRegle?: () => void;
  regleOuverte?: boolean;
  /** It rolls: an icon alone, before the name. */
  jet?: { nom: string; possible: boolean; onLancer: () => void };
  forme:
    | { type: 'jauge' | 'compteur'; valeur: number; min?: number; max?: number; onFixer: (valeur: number) => void; onSaisir?: () => void }
    | { type: 'case'; oui: boolean; onBasculer: () => void }
    | { type: 'texte'; texte: ReactNode };
};

function Reglage({ e, serree }: { e: ElementPropre; serree?: boolean }) {
  const f = e.forme;
  if (f.type === 'texte') return <div className="ts-propre-texte">{f.texte}</div>;
  if (f.type === 'case') return <ToucheTable variante="repere" marge="serree" icone={f.oui ? Check : undefined} choisie={f.oui} nom={`${e.nom} : ${f.oui ? 'oui' : 'non'}`} onClick={f.onBasculer}>{f.oui ? 'Oui' : 'Non'}</ToucheTable>;
  const { valeur, min = 0, max, onFixer } = f;
  return (
    <>
      <span className="ts-propre-pas" role="group" aria-label={e.nom}>
        <ToucheTable forme="ronde" icone={Minus} nom={`${e.nom} : un de moins`} disabled={valeur <= min} onClick={() => onFixer(valeur - 1)} />
        {/* The name says the value: the figure is a node (its maximum small after it), which the box does not read. */}
        <CaseTable seule famille={e.famille} nom={`${e.nom} : ${valeur}${max === undefined ? '' : ` sur ${max}`}`} valeur={<span>{valeur}{max !== undefined && <small>/{max}</small>}</span>} onToucher={f.onSaisir} />
        <ToucheTable forme="ronde" icone={Plus} nom={`${e.nom} : un de plus`} disabled={max !== undefined && valeur >= max} onClick={() => onFixer(valeur + 1)} />
      </span>
      {f.type === 'jauge' && max !== undefined && !serree && (
        <span className="ts-jauge">
          {Array.from({ length: max - min }, (_, i) => {
            const n = min + i + 1;
            // The last full step, touched again, empties: a gauge set one too high comes back in one touch.
            return <button key={n} type="button" className={`ts-jauge-cran${n <= valeur ? ' ts-jauge-plein' : ''}`} aria-label={`${e.nom} : ${n === valeur ? n - 1 : n}`} onClick={() => onFixer(n === valeur ? n - 1 : n)}><span /></button>;
          })}
        </span>
      )}
    </>
  );
}

/** One element, on its line. `serree`: inside of a card of the fight, the name and the setting only. */
export function LignePropre({ element: e, serree }: { element: ElementPropre; serree?: boolean }) {
  return (
    <div className={`ts-propre ${classeFamille(e.famille)}${serree ? ' ts-propre-serree' : ''}`}>
      <div className="ts-propre-nom">
        {e.jet && <ToucheTable forme="libre" jet={e.famille} className="ts-propre-de" nom={e.jet.nom} disabled={!e.jet.possible} onClick={e.jet.onLancer}><Dices size={serree ? 22 : 26} strokeWidth={1.5} aria-hidden="true" /></ToucheTable>}
        <span>
          {e.onRegle ? <button type="button" className="ts-propre-regle" aria-expanded={e.regleOuverte ?? false} onClick={e.onRegle}>{e.nom}</button> : <b>{e.nom}</b>}
          {e.precision && <span className="ts-petit">{e.precision}</span>}
        </span>
      </div>
      <Reglage e={e} serree={serree} />
      {e.aide && !serree && <div className="ts-propre-aide">{e.aide}</div>}
    </div>
  );
}

/** What this session adds to someone, in its own block, for the GM. With nothing to say it is not there. */
export function PropreSeance({ seance, elements }: { seance: string; elements: ElementPropre[] }) {
  if (elements.length === 0) return null;
  return (
    <BlocTable famille="ident" titre={`Propre à la séance · ${seance}`} outils={<MjSeul />}>
      <div className="ts-propres">{elements.map((e) => <LignePropre key={e.cle} element={e} />)}</div>
    </BlocTable>
  );
}
