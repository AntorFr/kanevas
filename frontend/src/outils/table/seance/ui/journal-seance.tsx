import { Ellipsis, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { BlocTable, MjSeul } from './blocs-table';
import type { CampTable } from './camp';
import { ToucheTable } from './touche-table';

/** One line of the journal, already worded: this component holds no rule and reads no entry. */
export type EntreeJournal = {
  cle: string;
  /** Who did it, underlined at the colour of its side; dashes for someone neutral. */
  acteur?: { nom: string; camp: CampTable };
  titre: ReactNode;
  detail?: ReactNode;
  /** What the rules ask of the GM after it (`EncadreMj`), or what is still to settle. */
  suite?: ReactNode;
  /** It no longer counts, and why (« annulée »). It stays in the journal, struck out. */
  annulee?: string;
  /** It can be taken back alone: what its menu says will happen. Absent, no menu. */
  retour?: string;
};

function Entree({ entree: e, ouverte, onMenu, onRetour }: { entree: EntreeJournal; ouverte: boolean; onMenu: (cle: string | null) => void; onRetour: (cle: string) => void }) {
  const mots = [e.acteur?.nom, typeof e.titre === 'string' ? e.titre : null].filter(Boolean).join(' ');
  return (
    <li className={`ts-entree${e.annulee ? ' ts-entree-annulee' : ''}`}>
      <div className="ts-entree-mots">
        <b className="ts-entree-titre">{e.acteur && <><span className={`ts-acteur ts-acteur-${e.acteur.camp}`}>{e.acteur.nom}</span> </>}{e.annulee ? <s>{e.titre}</s> : e.titre}</b>
        {e.annulee && <span className="ts-entree-detail">{e.annulee}</span>}
        {e.detail && <div className="ts-entree-detail">{e.detail}</div>}
      </div>
      {e.retour !== undefined && !e.annulee && <ToucheTable forme="icone" variante="fantome" icone={Ellipsis} nom={`Menu : ${mots || 'cette action'}`} ouverte={ouverte} onClick={() => onMenu(ouverte ? null : e.cle)} />}
      {ouverte && !e.annulee && (
        <div className="ts-entree-menu">
          {e.retour && <span className="ts-petit">{e.retour}</span>}
          <ToucheTable icone={Undo2} marge="serree" onClick={() => onRetour(e.cle)}>Annuler l’action</ToucheTable>
        </div>
      )}
      {e.suite && !e.annulee && <div className="ts-entree-suite">{e.suite}</div>}
    </li>
  );
}

/** The journal of a fight: what waits for an answer first, then round by round. Each line has its own way back, the foot takes back the last one. */
export function JournalSeance({ attente = [], rounds, menu, onMenu, onRetour, annuler, des }: {
  /** What is still to settle, above everything. */
  attente?: EntreeJournal[];
  /** The latest round first; `titre` is « Round 2 ». */
  rounds: { titre: string; entrees: EntreeJournal[] }[];
  /** The key of the line whose menu is open. */
  menu: string | null;
  onMenu: (cle: string | null) => void;
  onRetour: (cle: string) => void;
  /** Takes back the last gesture; `raison` when there is none. */
  annuler?: { onToucher: () => void; raison?: string };
  /** The free dice, drawn by the caller. */
  des?: ReactNode;
}) {
  const ligne = (e: EntreeJournal) => <Entree key={e.cle} entree={e} ouverte={menu === e.cle} onMenu={onMenu} onRetour={onRetour} />;
  const vide = attente.length === 0 && rounds.every((r) => r.entrees.length === 0);
  return (
    <BlocTable famille="ident" titre="Journal" outils={<MjSeul />} nu className="ts-journal">
      <div className="ts-journal-file">
        {attente.length > 0 && <section aria-label="À régler"><h3 className="ts-journal-round">À régler</h3><ul>{attente.map(ligne)}</ul></section>}
        {rounds.filter((r) => r.entrees.length > 0).map((r) => <section key={r.titre} aria-label={r.titre}><h3 className="ts-journal-round">{r.titre}</h3><ul>{r.entrees.map(ligne)}</ul></section>)}
        {vide && <p className="ts-vide">Rien encore.</p>}
      </div>
      {(des || annuler) && (
        <div className="ts-journal-pied">
          {des && <div className="ts-journal-bac">{des}</div>}
          {annuler && <ToucheTable icone={Undo2} marge="serree" disabled={annuler.raison !== undefined} precision={annuler.raison} onClick={annuler.onToucher}>Annuler</ToucheTable>}
        </div>
      )}
    </BlocTable>
  );
}
