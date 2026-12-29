import { Redo2, TriangleAlert, Undo2, X } from 'lucide-react';
import type { CSSProperties } from 'react';

import { useCoquille } from '../coquille/etat';
import { ToucheTable } from '../ui';
import { useJournal } from './crochets';
import { jetCourt } from './des';
import { jetDeLEntree, type JetDuJournal, type Journal } from './lecture';
import { SECONDES_BANDEAU, type Bandeau } from './tenue';
import './journal.css';

/**
 * What was just done, for a few seconds in the free place of the column: the way back is there, on every tab, whatever part
 * played the gesture, and it covers no key. Once undone, the same place gives it back. A roll says who, what for and its
 * total; its dice show when the place left is high enough. A failure stays until its seconds are over or it is closed.
 */
export function BandeauMontre({ bandeau: b, jet, occupe, onAnnuler, onRetablir, onFermer }: {
  bandeau: Bandeau | null;
  /** The roll the gesture speaks of (`jetDuBandeau`). */
  jet?: JetDuJournal | null;
  occupe: boolean;
  onAnnuler: (id: string) => void;
  onRetablir: (id: string) => void;
  onFermer: () => void;
}) {
  if (b === null) return null;
  const court = jet ? jetCourt(jet) : null;
  return (
    <div className={`ts-geste${b.genre === 'echec' ? ' ts-geste-echec' : ''}`} role={b.genre === 'echec' ? 'alert' : 'status'}>
      {b.genre === 'echec' && <TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />}
      {court
        ? <><span className="ts-geste-mots"><small>Dernier jet</small> <b>{court.nom}</b></span> <b className="ts-jet-total">{court.total}</b></>
        : <span className="ts-geste-mots">{b.phrase}</span>}
      {b.genre === 'fait' && <ToucheTable icone={Undo2} marge="serree" disabled={occupe} onClick={() => onAnnuler(b.visee.id)}>Annuler</ToucheTable>}
      {b.genre === 'annule' && <ToucheTable icone={Redo2} marge="serree" disabled={occupe || b.visee.raison !== null} precision={b.visee.raison ?? undefined} onClick={() => onRetablir(b.visee.id)}>Rétablir</ToucheTable>}
      {b.genre === 'echec' && <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer ce message" onClick={onFermer} />}
      {court?.des && <span className="ts-geste-des">{court.des}</span>}
      <span key={`${b.genre}${b.genre === 'echec' ? '' : b.visee.id}`} className="ts-suite-barre" style={{ '--ts-secondes': `${SECONDES_BANDEAU}s` } as CSSProperties} aria-hidden="true" />
    </div>
  );
}

/** The panel that shows the journal, by its key in the registry of the shell. */
export const CLE_PANNEAU_JOURNAL = 'journal';

/** The roll the message speaks of: the one just made, or the one just completed, whole. */
export const jetDuBandeau = (j: Journal, b: Bandeau | null): JetDuJournal | null => (b?.genre === 'fait' ? jetDeLEntree(j, b.ligne) : null);

/**
 * Whether the message is said. Where a journal is in sight (its panel, a fight, the race), its line and its key « Annuler » say
 * it already; any other panel lies over that journal. What could not be written is always said: no journal has a line of it.
 */
export const bandeauDit = (b: Bandeau | null, vus: number, panneau: string | null): boolean =>
  b !== null && (b.genre === 'echec' || vus === 0 || (panneau !== null && panneau !== CLE_PANNEAU_JOURNAL));

/** The message, wired. ONE of them on the game screen, in the place the column keeps for it. */
export default function BandeauDeSeance() {
  const j = useJournal();
  const { panneau, montrable } = useCoquille();
  // The tablet turned to the players: what was done may be a secret of the GM, so nothing of it is in the page.
  if (montrable || !bandeauDit(j.bandeau, j.vus, panneau)) return null;
  return (
    <BandeauMontre
      bandeau={j.bandeau} jet={jetDuBandeau(j.journal, j.bandeau)} occupe={j.occupe}
      onAnnuler={(id) => void j.tenue.annuler(id)} onRetablir={(id) => void j.tenue.retablir(id)} onFermer={j.tenue.fermerBandeau}
    />
  );
}
