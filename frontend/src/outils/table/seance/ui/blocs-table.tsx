import { Eye, Lock, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { BlocTitre } from '../../../../ui/bloc-titre';
import { EntreeJet } from '../../../../ui/entree-jet';
import { De } from './de';
import { classeFamille, type FamilleTable } from './racine';

/**
 * A titled block, laid on the sky: its plate has the colour of what it is about. `outils` holds a mark (`MjSeul`) or a key; `nu` when
 * the children bring their own margins (a list from edge to edge).
 */
export function BlocTable({ famille, className, ...reste }: { famille: FamilleTable; className?: string } & Pick<ComponentProps<typeof BlocTitre>, 'titre' | 'aide' | 'outils' | 'nu' | 'children'>) {
  return <BlocTitre {...reste} classe="ts-bloc" supplement={className ? `${classeFamille(famille)} ${className}` : classeFamille(famille)} />;
}

/** A state, in a word: never touched, so neither edge nor bar. `table`: the players see it; `mj`: the GM only; `accent`: where we are. */
export function PastilleTable({ sens = 'neutre', icone: Icone, children }: { sens?: 'neutre' | 'accent' | 'table' | 'mj'; icone?: LucideIcon; children: ReactNode }) {
  return <span className={sens === 'neutre' ? 'ts-pastille' : `ts-pastille ts-sens-${sens}`}>{Icone && <Icone size={14} strokeWidth={2} aria-hidden="true" />}{children}</span>;
}

/** What only the GM sees, said in words. */
export const MjSeul = () => <PastilleTable sens="mj" icone={Lock}>MJ seul</PastilleTable>;

/**
 * A roll, as the journal and the last roll show it (`EntreeJet` of `ui/`): the dice drawn, the total, what was asked. It takes no
 * verdict: the app does not know everything that was added at the table, the GM says who is hit. What follows (roll again, to whom the damage goes) is given as `children`, in keys of the table.
 */
export function JetTable({ famille = 'ident', des, ...reste }: { famille?: FamilleTable; des: readonly { valeur: number; faces: number; garde?: boolean }[] } & Omit<ComponentProps<typeof EntreeJet>, 'des' | 'resultat' | 'dessinDe' | 'className' | 'relance' | 'relance_deja' | 'onRelancer'>) {
  return (
    <EntreeJet {...reste} className={`ts-jet-lance ${classeFamille(famille)}`} des={des.map((d) => ({ ...d, garde: d.garde ?? true }))}
      dessinDe={(d) => <De faces={d.faces ?? 6} valeur={d.valeur} taille={40} ecarte={!d.garde} />} />
  );
}

/**
 * A picture to show, sixteen by nine, and its title: green and « À l’écran » when the players see it, amber and « Surprise » when it was
 * kept as one (the screen asks before showing it, `QuestionTable`).
 */
export function VignetteTable({ titre, src, montree, surprise, onToucher, disabled }: { titre: string; src: string; montree?: boolean; surprise?: boolean; onToucher: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={`ts-vignette${montree ? ' ts-montree' : surprise ? ' ts-surprise' : ''}`} aria-pressed={Boolean(montree)} disabled={disabled} onClick={onToucher}>
      <span className="ts-vignette-cadre">
        <img src={src} alt="" />
        {montree ? <PastilleTable sens="table" icone={Eye}>À l’écran</PastilleTable> : surprise && <PastilleTable sens="mj" icone={Lock}>Surprise</PastilleTable>}
      </span>
      <span>{titre}</span>
    </button>
  );
}
