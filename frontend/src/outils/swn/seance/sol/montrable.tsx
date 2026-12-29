import { useMedia } from '../entites/monde';
import { Portrait } from '../../../table/seance/ui';
import type { CombatOuvert } from './crochets';
import { montrableDe } from './lecture';

/** The fight while the tablet is turned to the players: who plays, who follows. Nothing of the GM is handed to it. */
export function CombatMontrable({ c }: { c: CombatOuvert | null }) {
  const media = useMedia();
  if (!c) return <div className="ts-sol-tourne"><h1>Pas de combat en cours</h1></div>;
  const { titre, round, qui, suite } = montrableDe(c.monde, c.l, c.etat);
  return (
    <div className="ts-sol-tourne">
      {round !== null && <span className="ts-sol-round">Round {round}</span>}
      {qui && <span className="ts-sol-grand"><Portrait nom={qui.nom ?? '?'} src={media(qui.media)} taille="plein" /></span>}
      <h1>{titre}</h1>
      {suite.length > 0 && <ol aria-label="Ensuite">{suite.map((x) => <li key={x.cle}><Portrait nom={x.nom ?? '?'} src={media(x.media)} taille={72} />{x.nom && <span>{x.nom}</span>}</li>)}</ol>}
    </div>
  );
}
