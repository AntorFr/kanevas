import type { PropsOutil } from '../../types';

/**
 * The entry of the tool `table/seance` for the generic screens of a tool (AD-133): the list of sessions
 * (`/univers/:id/outils/table/seance`) and, with a target, the page of one session in preparation (`…/seance/:cible`).
 *
 * EMPTY for now: the slice that builds the preparation (`preparer/`) fills the two places. `data-ecran` says which of the
 * two the address asked for, and `data-seance` the key of the session.
 */
export default function Seance({ cible }: PropsOutil) {
  if (cible === undefined) return <section className="seance-preparer" data-ecran="seance-liste" />;
  return <section className="seance-preparer" data-ecran="seance-preparer" data-seance={cible} />;
}
