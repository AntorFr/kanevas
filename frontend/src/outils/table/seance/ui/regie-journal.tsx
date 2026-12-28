import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { BlocTable, PastilleMj } from './bloc-table';
import { classeFamille, type FamilleTable } from './racine';
import { ToucheTable } from './touche-table';

/** One roll, told in short. The words of a result come from the rules, never from here. */
export type JetCourt = {
  cle: string;
  /** Who, and what for. */
  nom: string;
  famille: FamilleTable;
  /** The dice as they fell, drawn by the caller. */
  des?: ReactNode;
  total: number | string;
  /** « 2d6 +2, difficulté 8 ». */
  detail?: string;
  /** What the rules make of it, already worded. */
  verdict?: string;
};

/** A roll on one or two lines: who and what, the dice, the total. */
export function LigneJet({ jet }: { jet: JetCourt }) {
  return (
    <div className={`ts-jet-court ${classeFamille(jet.famille)}`}>
      <b className="ts-jet-nom">{jet.nom}</b>
      <span className="ts-jet-des">{jet.des}<b className="ts-jet-total">{jet.total}</b>{jet.verdict && <b className="ts-jet-verdict">{jet.verdict}</b>}</span>
      {jet.detail && <span className="ts-jet-detail">{jet.detail}</span>}
    </div>
  );
}

/** The free dice and the last rolls, the latest first: in the panel « Dés et journal », or in the column of a screen without a journal. */
export function RegieJournal({ jets, des, combien = 5 }: {
  jets: JetCourt[];
  /** The free dice, drawn by the caller. */
  des?: ReactNode;
  combien?: number;
}) {
  return (
    <BlocTable famille="ident" titre="Derniers jets" mjSeul bord="aucun" className="ts-regie-journal">
      {des && <div className="ts-journal-bac">{des}</div>}
      {jets.length
        ? <ol className="ts-jets">{jets.slice(0, combien).map((j) => <li key={j.cle}><LigneJet jet={j} /></li>)}</ol>
        : <p className="ts-vide">Rien encore.</p>}
    </BlocTable>
  );
}

/** The roll just made, floating at the foot of the centre when no journal is on the screen. The caller takes it away. */
export function DernierJet({ jet, children, onFermer }: {
  jet: JetCourt;
  /** What can still be added: the choice of an attribute. */
  children?: ReactNode;
  onFermer: () => void;
}) {
  return (
    <div className="ts-dernier-jet" role="status">
      <div className="ts-dernier-tete"><b>Dernier jet</b><PastilleMj /><ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer le dernier jet" onClick={onFermer} /></div>
      <div className="ts-dernier-corps"><LigneJet jet={jet} />{children}</div>
    </div>
  );
}
