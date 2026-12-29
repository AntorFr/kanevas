import { Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { ToucheTable } from './touche-table';

/** The width of the right-hand column, its padding included. */
export const LARGEUR_REGIE = 344;

type Props = {
  /** The GM's own view: the four blocks, from top to bottom. */
  modeJoueur?: false;
  /** What the players see (`RegieEcran`). */
  ecran: ReactNode;
  /** The block of the moment and what comes next (`RegieTour`, `RegieSuite`). */
  tour?: ReactNode;
  /** The last rolls (`RegieJournal`), where a screen has no journal of its own. */
  journal?: ReactNode;
  /** The sounds (`RegieSons`), at the foot. */
  sons?: ReactNode;
} | {
  /** The device is turned to the players: nothing but the preview is GIVEN, so nothing secret can be in the page. */
  modeJoueur: true;
  apercu: ReactNode;
  onRevenir: () => void;
};

/** The right-hand column, the same in every tab. It never scrolls: each block keeps to its place. */
export function RegieTable(props: Props) {
  if (props.modeJoueur) {
    return (
      <aside className="ts-regie" aria-label="Écran joueurs">
        <section className="ts-regie-section ts-regie-ecran">
          {props.apercu}
          <p className="ts-regie-note">L’iPad peut être montré : secrets, notes, adversaires et suite sont cachés.</p>
          <ToucheTable icone={Undo2} taille="grande" large onClick={props.onRevenir}>Revenir à mon écran</ToucheTable>
        </section>
      </aside>
    );
  }
  return (
    <aside className="ts-regie" aria-label="Régie">
      {props.ecran}
      {props.tour}
      {props.journal}
      {props.sons}
    </aside>
  );
}

/** One block of the column. */
export function SectionRegie({ nom, className, children }: { nom: string; className?: string; children: ReactNode }) {
  return <section className={`ts-regie-section${className ? ` ${className}` : ''}`} aria-label={nom}>{children}</section>;
}
