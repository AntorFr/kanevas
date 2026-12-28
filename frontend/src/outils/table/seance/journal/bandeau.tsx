import { Redo2, TriangleAlert, Undo2, X } from 'lucide-react';
import type { CSSProperties } from 'react';

import { DernierJet, ToucheTable } from '../ui';
import { useCoquille } from '../coquille/etat';
import { useJournal } from './crochets';
import { jetCourt } from './des';
import { jetsDe } from './lecture';
import { SECONDES_BANDEAU, type Bandeau } from './tenue';
import './journal.css';

/**
 * What was just done, for a few seconds at the foot of the centre: the way back is there, on every tab, whatever part played the
 * gesture. Once undone, the same place gives it back. `jetFlottant`: no journal is on the screen, so a roll shows its dice.
 */
export function BandeauMontre({ bandeau: b, occupe, jetFlottant, onAnnuler, onRetablir, onFermer }: {
  bandeau: Bandeau | null;
  occupe: boolean;
  jetFlottant: boolean;
  onAnnuler: (id: string) => void;
  onRetablir: (id: string) => void;
  onFermer: () => void;
}) {
  if (b === null) return null;
  const touche = b.genre === 'fait'
    ? <ToucheTable icone={Undo2} marge="serree" disabled={occupe} onClick={() => onAnnuler(b.visee.id)}>Annuler</ToucheTable>
    : b.genre === 'annule'
      ? <ToucheTable icone={Redo2} marge="serree" disabled={occupe || b.visee.raison !== null} precision={b.visee.raison ?? undefined} onClick={() => onRetablir(b.visee.id)}>Rétablir</ToucheTable>
      : null;
  const jet = b.genre === 'fait' && jetFlottant ? jetsDe(b.ligne)[0] : undefined;
  if (jet) return <DernierJet jet={jetCourt(jet)} onFermer={onFermer}><div className="ts-geste-suite">{touche}</div></DernierJet>;
  return (
    <div className={`ts-geste${b.genre === 'echec' ? ' ts-geste-echec' : ''}`} role={b.genre === 'echec' ? 'alert' : 'status'}>
      {b.genre === 'echec' && <TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />}
      <span className="ts-geste-mots">{b.phrase}</span>
      {touche}
      <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer ce message" onClick={onFermer} />
      <span key={`${b.genre}${b.genre === 'echec' ? '' : b.visee.id}`} className="ts-suite-barre" style={{ '--ts-secondes': `${SECONDES_BANDEAU}s` } as CSSProperties} aria-hidden="true" />
    </div>
  );
}

/** The panel that shows the journal, by its key in the registry of the shell. */
export const CLE_PANNEAU_JOURNAL = 'journal';

/** The tabs whose part shows the journal of what is played there: the fight on the ground, the fight in space, the race. */
const ONGLETS_A_JOURNAL: readonly string[] = ['combat', 'vaisseaux', 'course'];
/** Whether the last roll floats over the centre: never where the journal is already in sight, or it would be said twice. */
export const jetFlotte = (panneau: string | null, onglet: string): boolean => panneau !== CLE_PANNEAU_JOURNAL && !ONGLETS_A_JOURNAL.includes(onglet);

/** The banner, wired. ONE of them on the game screen, over the centre: its nearest positioned ancestor must be the centre. */
export default function BandeauDeSeance() {
  const j = useJournal();
  const { panneau, montrable, onglet } = useCoquille();
  // The tablet turned to the players: what was done may be a secret of the GM, so nothing of it is in the page.
  if (montrable) return null;
  return (
    <BandeauMontre
      bandeau={j.bandeau} occupe={j.occupe} jetFlottant={jetFlotte(panneau, onglet)}
      onAnnuler={(id) => void j.tenue.annuler(id)} onRetablir={(id) => void j.tenue.retablir(id)} onFermer={j.tenue.fermerBandeau}
    />
  );
}
