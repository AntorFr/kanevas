import { Eye, Flag, Lock, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * A note in two halves: what is said or shown to the players, and what is for the GM. Turned to the players, the first half is
 * alone, without its heading, and the other is NOT GIVEN to the page (`mj` is not rendered).
 */
export function MoitiesTable({ joueurs, mj, modeJoueur }: { joueurs: ReactNode; mj: ReactNode; modeJoueur?: boolean }) {
  if (modeJoueur) return <div className="ts-moities ts-moities-seule"><section className="ts-moitie ts-moitie-joueurs" aria-label="Aux joueurs"><div className="ts-moitie-corps">{joueurs}</div></section></div>;
  return (
    <div className="ts-moities">
      <section className="ts-moitie ts-moitie-joueurs">
        <h2 className="ts-moitie-titre"><Eye size={18} strokeWidth={1.75} aria-hidden="true" />Aux joueurs</h2>
        <div className="ts-moitie-corps">{joueurs}</div>
      </section>
      <section className="ts-moitie ts-moitie-mj">
        <h2 className="ts-moitie-titre"><Lock size={18} strokeWidth={1.75} aria-hidden="true" />Pour toi</h2>
        <div className="ts-moitie-corps">{mj}</div>
      </section>
    </div>
  );
}

/** What must not be missed, for the GM: hatched in amber. `forte` is a threat under way, in red. One key at most. */
export function EncadreMj({ icone: Icone = Flag, forte, action, children }: { icone?: LucideIcon; forte?: boolean; action?: ReactNode; children: ReactNode }) {
  return (
    <div className={`ts-encadre${forte ? ' ts-encadre-forte' : ''}`} role="note">
      <Icone className="ts-encadre-icone" size={18} strokeWidth={1.75} aria-hidden="true" />
      <div className="ts-encadre-texte">{children}</div>
      {action}
    </div>
  );
}
