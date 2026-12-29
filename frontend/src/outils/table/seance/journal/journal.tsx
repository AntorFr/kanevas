import { Undo2, Redo2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { JournalSeance, ToucheTable, type EntreeJournal } from '../ui';
import { useJournal, useJournalVisible, type JournalUtilise } from './crochets';
import { LIGNES_MONTREES, sections, type LigneDite, type LigneMontree } from './lecture';
import './journal.css';

export interface PropsJournalMontre {
  /** What the session gives: `useJournal()`. */
  j: Pick<JournalUtilise, 'journal' | 'pret' | 'enRetard' | 'occupe' | 'fermee' | 'dernier' | 'lieu'>;
  onAnnuler: (id: string) => void;
  onRetablir: (id: string) => void;
  /** The title a line falls under, in place of its scene: « Round 2 » in a fight. */
  lieu?: (l: LigneDite) => string;
  /** What a caller adds to a line: who acted and on which side, what is still to settle. */
  habiller?: (l: LigneMontree) => Partial<Pick<EntreeJournal, 'acteur' | 'titre' | 'detail' | 'suite'>> | undefined;
  /** The lines still to settle, above everything. */
  attente?: EntreeJournal[];
  /** The free dice, at the foot. */
  des?: ReactNode;
}

/**
 * The journal of the session, always in sight where it is laid: an undone line stays, struck out, and says why. Each line has
 * its own way back, an undo has its « Rétablir », and the key at the foot NAMES the gesture it takes back, or says why it cannot.
 * It fills the box it is put in.
 */
export function JournalMontre({ j, onAnnuler, onRetablir, lieu = j.lieu, habiller, attente, des }: PropsJournalMontre) {
  const [menu, setMenu] = useState<string | null>(null);
  const [combien, setCombien] = useState(LIGNES_MONTREES);
  const { sections: rounds, reste } = sections(j.journal, { lieu, combien });
  const libre = j.fermee === null && !j.occupe;
  const entree = (l: LigneMontree): EntreeJournal => {
    const plus = habiller?.(l);
    const retablir = l.retablir && libre && <ToucheTable icone={Redo2} marge="serree" onClick={() => onRetablir(l.cle)}>Rétablir</ToucheTable>;
    return {
      cle: l.cle, titre: l.titre, detail: l.detail, annulee: l.annulee, retour: libre ? l.retour : undefined, ...plus,
      ...(retablir ? { suite: <>{plus?.suite}{retablir}</> } : {}),
    };
  };
  const { dernier } = j;
  const raison = j.fermee ?? dernier.raison;
  return (
    <div className="ts-suivi">
      <JournalSeance attente={attente} rounds={rounds.map((r) => ({ titre: r.titre, entrees: r.entrees.map(entree) }))} menu={menu} onMenu={setMenu} onRetour={(cle) => { setMenu(null); onAnnuler(cle); }} des={des} />
      {j.enRetard && <p className="ts-suivi-mot" role="status">Le journal n’a pas pu être relu : il est peut-être en retard.</p>}
      {reste > 0 && <ToucheTable variante="fantome" large onClick={() => setCombien((n) => n + LIGNES_MONTREES)}>Voir les lignes d’avant ({reste})</ToucheTable>}
      <ToucheTable
        className="ts-suivi-annuler" icone={Undo2} large disabled={raison !== null || j.occupe || dernier.id === null}
        nom={dernier.phrase === null ? undefined : `Annuler : ${dernier.phrase}${raison === null ? '' : ` ${raison}`}`}
        precision={<>{dernier.phrase !== null && <span className="ts-suivi-vise">{dernier.phrase}</span>}{raison}</>}
        onClick={() => { if (dernier.id !== null) onAnnuler(dernier.id); }}
      >Annuler</ToucheTable>
    </div>
  );
}

/** The journal of the open session, wired: what a fight lays at its right, and the panel « Dés et journal » beside the rolls. */
export function JournalDeSeance(props: Pick<PropsJournalMontre, 'lieu' | 'habiller' | 'attente' | 'des'>) {
  const j = useJournal();
  useJournalVisible(j);
  return <JournalMontre {...props} j={j} onAnnuler={(id) => void j.tenue.annuler(id)} onRetablir={(id) => void j.tenue.retablir(id)} />;
}
