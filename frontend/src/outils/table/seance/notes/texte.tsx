// The text of a scene, with its two links alive (session model § 7.4, § 7.6). The server renders them INERT and marked
// (`<span class="lien-seance" data-lien="jet" data-cle="…" data-seuil="…">`, `src/services/markdown.ts`): only here, where the
// session is played, does an action become a key and a roll a word that rolls. The mark is the server's own, rebuilt from
// the key it carries; nothing else of the HTML is touched, and a broken link stays the broken link the server explained.
import type { MouseEvent } from 'react';

import { jetDuLien } from '../../../../../../src/outils/table/seance/liens';
import type { JetDemande } from '../../../../../../src/outils/table/seance/types-fil';
import { Markdown } from '../../../../ui';
import { classeFamille } from '../ui';
import { texteDuHtml } from './modele';

const MARQUE = /<span class="lien-seance" data-lien="(jet|action)" data-cle="([^"<>]*)"(?: data-seuil="(\d+)")?>([\s\S]*?)<\/span>/g;
/** A roll is a word of the text, in the colour of its family (`MotTouchable`); an action triggers something: it is a key (`ToucheTable`). */
const CLASSES = { jet: `ts-mot ts-teinte ${classeFamille('comp')}`, action: 'ts-touche ts-libelle ts-serree ts-note-action' };

/** The HTML of a scene with its links as buttons, off while nothing can be written. */
export const rendreTouches = (html: string, ouvert: boolean): string => html.replace(MARQUE, (_tout, genre: 'jet' | 'action', cle: string, seuil: string | undefined, texte: string) =>
  `<button type="button" class="${CLASSES[genre]}" data-lien="${genre}" data-cle="${cle}"${seuil === undefined ? '' : ` data-seuil="${seuil}"`}${ouvert ? '' : ' disabled'}>${texte}</button>`);

/** What a link of a text asks for, read from what its button carries; `null` when it is none. */
export function lireTouche(d: { lien?: string; cle?: string; seuil?: string }, texte: string): { genre: 'action'; cle: string; libelle: string } | { genre: 'jet'; jet: JetDemande } | null {
  if (!d.cle) return null;
  if (d.lien === 'action') return { genre: 'action', cle: d.cle, libelle: texte };
  return d.lien === 'jet' && d.seuil !== undefined ? { genre: 'jet', jet: jetDuLien({ genre: 'jet', cle: d.cle, seuil: Number(d.seuil) }, texte) } : null;
}

/** The whole text of a scene. */
export function TexteScene({ html, ouvert, onJet, onAction }: { html: string; ouvert: boolean; onJet: (jet: JetDemande) => void; onAction: (cle: string, libelle: string) => void }) {
  if (texteDuHtml(html) === '') return <p className="ts-note-vide">Pas de note pour cette scène.</p>;
  const toucher = (e: MouseEvent<HTMLDivElement>) => {
    const b = (e.target as Element).closest?.('button[data-lien]') as HTMLButtonElement | null;
    const lu = b && !b.disabled ? lireTouche(b.dataset, (b.textContent ?? '').trim()) : null;
    if (lu?.genre === 'jet') onJet(lu.jet);
    else if (lu) onAction(lu.cle, lu.libelle);
  };
  return <div className="ts-note-texte" onClick={toucher}><Markdown html={rendreTouches(html, ouvert)} /></div>;
}
