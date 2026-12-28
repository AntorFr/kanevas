import './preparer.css';

import { useMemo } from 'react';

import { entourageHttp } from '../donnees/entourage';
import { accesPreparationHttp } from '../donnees/http';
import { ListeSeances } from './liste';
import { PagePreparation } from './page';

/** The preparation of the sessions of a universe, on the server: the list, or the page of one session. */
export default function Preparer({ univers, cle }: { univers: number; cle?: string }) {
  const [acces, entourage] = useMemo(() => [accesPreparationHttp(univers), entourageHttp(univers)] as const, [univers]);
  return cle === undefined ? <ListeSeances {...{ univers, acces, entourage }} /> : <PagePreparation key={cle} {...{ univers, cle, acces, entourage }} />;
}
