import type { PropsPanneauSeance } from '../coquille/registre';
import { PanneauTable } from '../ui';
import { useJournal, useJournalVisible, type JournalUtilise } from './crochets';
import { JetsMontres, lancerLibre } from './des';
import { JournalMontre } from './journal';
import './journal.css';

/** The dice and the last rolls on the left, the whole journal on the right. */
export function PanneauJournalMontre({ j, onFermer }: { j: JournalUtilise; onFermer: () => void }) {
  return (
    <PanneauTable titre="Dés et journal" place="droite" largeur={900} onFermer={onFermer}>
      <div className="ts-suivi-deux">
        <JetsMontres j={j} onLancer={(jet) => void j.tenue.jouer([lancerLibre(jet)])} />
        <JournalMontre j={j} onAnnuler={(id) => void j.tenue.annuler(id)} onRetablir={(id) => void j.tenue.retablir(id)} />
      </div>
    </PanneauTable>
  );
}

/** The panel « Dés et journal » of the shell. */
export default function PanneauJournal({ onFermer }: PropsPanneauSeance) {
  const j = useJournal();
  useJournalVisible(j);
  return <PanneauJournalMontre j={j} onFermer={onFermer} />;
}
