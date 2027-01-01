import { lazy, Suspense } from 'react';

import { PageIntrouvable } from '../../../ui';
import type { PropsOutil } from '../../types';

// Its form reads the schemas of the elements: they are requested only when a session is prepared.
const Preparer = lazy(() => import('./preparer/preparer'));

/**
 * The entry of the tool `table/seance` for the generic screens of a tool (AD-133): the list of sessions
 * (`/univers/:id/outils/table/seance`) and, with a target, the page of one session in preparation (`…/seance/:cible`).
 *
 * The preparation is the GM's, outside Player mode: under it, both addresses do not exist. `data-ecran` says which of the
 * two the address asked for, and `data-seance` the key of the session.
 */
export default function Seance({ universId, cible, suffixeMode }: PropsOutil) {
  if (suffixeMode) return <PageIntrouvable />;
  const contenu = <Suspense fallback={null}><Preparer univers={universId} cle={cible} /></Suspense>;
  if (cible === undefined) return <section className="seance-preparer" data-ecran="seance-liste">{contenu}</section>;
  return <section className="seance-preparer" data-ecran="seance-preparer" data-seance={cible}>{contenu}</section>;
}
