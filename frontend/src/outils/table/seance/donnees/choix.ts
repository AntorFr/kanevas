// WHERE THE PAGE RUNS: on the site, or in the app, and there through which door. The one reading of the tag the app writes in
// `index.html` (`BALISE_APP` of `contrat.ts`), from which everything else is chosen: the realisation of the accesses
// (`contexte.tsx`), and what a lost connection means (`frontend/src/api.ts`).
//
// This file runs nothing of the session: it imports a type and nothing else, because the client of the API, which every page of
// Kanevas loads, reads it too. The name of the tag and its doors are written here a second time; `choix.test.ts` holds them
// equal to those of the contract.
import type { PorteApp } from './contrat';

const BALISE = 'kanevas-app';
const PORTES: readonly PorteApp[] = ['mj', 'joueurs'];

/**
 * Whose view the page runs in, read from the tag the app writes in `index.html`; `null` on the site, and for a tag whose
 * content is not a door.
 */
export function porteDeLApp(doc: Pick<Document, 'querySelector'> | undefined = typeof document === 'undefined' ? undefined : document): PorteApp | null {
  const contenu = doc?.querySelector(`meta[name="${BALISE}"]`)?.getAttribute('content');
  return PORTES.find((p) => p === contenu) ?? null;
}
