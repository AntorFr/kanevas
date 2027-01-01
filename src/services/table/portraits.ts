import type { Db } from '../../db/db.js';
import { ErreurService } from '../erreurs.js';
import type { Acteur } from '../types.js';
import type { OutilContribuant } from './gardes.js';
import { fichierConnu } from './manques.js';
import { ficheMontree } from './moteur.js';
import type { ParticipantSeance } from './seances.js';

/**
 * Whose picture is which file (session model § 7.8, § 11.2 `portraits`). The core knows no game system: it follows the ONE
 * convention it asks of what a tool brings, the fields `portrait` (the key or the id of a file) and `fiche` (the key of a
 * lore sheet, whose illustration serves). Read only.
 */

/**
 * The files and the sheets a document names as a picture, at any depth, those nearest its root first. With `noms`, only under
 * a thing of one of these names (its key, or its field `cle`): a catalogue holds many people the session never meets.
 */
export function imagesDe(v: unknown, noms?: ReadonlySet<string>, retenu = noms === undefined): { portraits: string[]; fiches: string[] } {
  const sortie = { portraits: [] as string[], fiches: [] as string[] };
  if (typeof v !== 'object' || v === null) return sortie;
  const o = v as Record<string, unknown>;
  const ici = retenu || (typeof o.cle === 'string' && noms!.has(o.cle));
  if (ici && !Array.isArray(v)) {
    if (typeof o.portrait === 'string' || typeof o.portrait === 'number') sortie.portraits.push(String(o.portrait));
    if (typeof o.fiche === 'string') sortie.fiches.push(o.fiche);
  }
  for (const [cle, x] of Object.entries(o)) {
    const { portraits, fiches } = imagesDe(x, noms, ici || (!Array.isArray(v) && noms!.has(cle)));
    sortie.portraits.push(...portraits);
    sortie.fiches.push(...fiches);
  }
  return sortie;
}

/** What a tool refuses to read (a sheet gone, damaged) has no picture; any other error goes through. */
function luOuRien(lire: () => unknown): unknown {
  try {
    return lire();
  } catch (e) {
    if (e instanceof ErreurService) return null;
    throw e;
  }
}

/**
 * A tool's share as a participant of `genre` reads it for a picture. Its entries are keyed by source, which two kinds may
 * share: a kind that reserves a field (`images`) reads what that field holds, and no other kind reads it. The reserved
 * field's name is never one of its sources: a source keyed like it must not be handed every entry.
 */
function partDuGenre(v: unknown, genre: string, outil: OutilContribuant): unknown {
  if (typeof v !== 'object' || v === null) return v;
  const genres = outil.seance.genresParticipant;
  const sien = genres.find((g) => g.genre === genre)?.images;
  if (sien !== undefined) return (v as Record<string, unknown>)[sien];
  const reserves = new Set(genres.flatMap((g) => (g.images === undefined ? [] : [g.images])));
  return Object.fromEntries(Object.entries(v).filter(([champ]) => !reserves.has(champ)));
}

/**
 * The picture of each participant that has one: the key of its file, by the key of the participant. What the play holds of
 * them speaks first; before the play, the start their tool reads today; then what that tool brings for them to a session.
 */
export function portraitsDesParticipants(
  db: Db, acteur: Acteur, universId: number, seanceId: number, participants: readonly ParticipantSeance[], outils: readonly OutilContribuant[],
): Map<string, string> {
  const etats = new Map((db.prepare("SELECT espace, etat FROM seance_etats WHERE seance_id = ? AND espace LIKE 'entite:%'").all(seanceId) as
    { espace: string; etat: string }[]).map((e) => [e.espace, e.etat]));
  const parts = new Map<string, unknown>();
  const part = (outil: OutilContribuant): unknown => {
    if (!parts.has(outil.cle)) {
      const siens = participants.flatMap(({ genre, source }) =>
        (source !== null && outil.seance.genresParticipant.some((g) => g.genre === genre) ? [{ genre, source }] : []));
      parts.set(outil.cle, luOuRien(() => outil.seance.descendre(db, acteur, universId, siens)));
    }
    return parts.get(outil.cle);
  };
  const image = (images: ReturnType<typeof imagesDe>): string | null => {
    const cites = [...images.portraits, ...images.fiches.flatMap((f) => ficheMontree(db, acteur, universId, f)?.portrait ?? [])];
    return cites.find((cle) => fichierConnu(db, acteur, universId, cle) !== null) ?? null;
  };
  const portraits = new Map<string, string>();
  for (const { cle, genre, source } of participants) {
    const etat = etats.get(`entite:${cle}`);
    const outil = outils.find((o) => o.seance.genresParticipant.some((g) => g.genre === genre));
    const trouve = (etat === undefined ? null : image(imagesDe(JSON.parse(etat))))
      ?? (outil && source !== null
        ? (etat === undefined ? image(imagesDe(luOuRien(() => outil.seance.amorcer(db, acteur, universId, { genre, source })))) : null)
          ?? image(imagesDe(partDuGenre(part(outil), genre, outil), new Set([source])))
        : null);
    if (trouve !== null) portraits.set(cle, trouve);
  }
  return portraits;
}
