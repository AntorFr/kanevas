// One space fight of the tab « Combat »: before it begins, under way, or on the tablet turned to the players.
import { useMonde } from '../entites/monde';
import { PortraitDe } from '../entites/commun';
import { CombatEnCours } from './combat';
import { combatDe, montrableDe } from './lecture';
import { PreparerCombat } from './preparer';
import './espace.css';

export function CombatSpatial({ episode, onListe }: { episode: string; onListe: () => void }) {
  const c = combatDe(useMonde(), episode);
  if (!c) return <p className="ts-vide">Lecture du combat…</p>;
  return c.e.phase === 'cours' ? <CombatEnCours episode={episode} c={c} onListe={onListe} /> : <PreparerCombat episode={episode} c={c} onListe={onListe} />;
}

/** The fight while the tablet is turned to the players: who plays, who follows. No figure but the round, nothing of the GM. */
export function SpatialMontrable({ episode }: { episode: string }) {
  const monde = useMonde();
  const c = combatDe(monde, episode);
  if (!c) return <div className="ts-sol-tourne"><h1>Pas de combat en cours</h1></div>;
  const { titre, round, qui, suite } = montrableDe(monde, c);
  return (
    <div className="ts-sol-tourne">
      {round !== null && <span className="ts-sol-round">Round {round}</span>}
      {qui && <span className="ts-esp-grand"><PortraitDe personne={{ nom: qui.nom ?? '?', portrait: qui.media }} taille="plein" /></span>}
      <h1>{titre}</h1>
      {suite.length > 0 && <ol className="ts-esp-suite" aria-label="Ensuite">{suite.map((x) => <li key={x.cle}><span><PortraitDe personne={{ nom: x.nom ?? '?', portrait: x.media }} taille="plein" /></span>{x.nom && <span>{x.nom}</span>}</li>)}</ol>}
    </div>
  );
}
