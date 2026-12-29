import type { Db } from '../../db/db.js';
import type { SIGNAUX_FLUX } from '../../outils/table/seance/portes.js';
import { CLE_SOCLE_SEANCE } from '../../outils/table/activation.js';
import { ErreurService } from '../erreurs.js';
import { accessible } from '../outils.js';
import type { Acteur } from '../types.js';
import { empreinteDuLecteur } from './lecture-jeu.js';

/**
 * The live streams of the sessions (session model § 8.3): in memory, one process. A stream carries a SIGNAL and nothing else, not
 * even a version: the page then reads again what is theirs. Each stream keeps the print of what its reader last could read,
 * and is signalled only when that print moves, so that a player never sees a gesture hidden from them go by.
 *
 * Whoever writes calls `signaler`; what is written elsewhere (a text of a scenario, a file, a tool turned off) is seen at the
 * next heartbeat, where every stream is compared again. A reader the session is no longer open to is let go there too.
 */

interface Flux {
  db: Db; acteur: Acteur; universId: number; cle: string; affichage: boolean;
  empreinte: string;
  ecrire(octets: string): void; fermer(): void;
}

const ouverts = new Set<Flux>();
let minuteur: NodeJS.Timeout | null = null;
let periode = 20_000;
/** The streams to compare at the next turn; `null` when none is planned. */
let attendus: Set<Flux> | null = null;

const trame = (signal: (typeof SIGNAUX_FLUX)[number]): string => `event: ${signal}\ndata: {}\n\n`;

function envoyer(f: Flux, signal: (typeof SIGNAUX_FLUX)[number]): void {
  try { f.ecrire(trame(signal)); } catch { f.fermer(); }
}

/** What this reader may read now, as a print; `null` when the session is no longer theirs to follow. */
function empreinteDe(f: Omit<Flux, 'empreinte'>): string | null {
  try {
    if (!accessible(f.db, f.acteur, f.universId, CLE_SOCLE_SEANCE)) return null;
    return empreinteDuLecteur(f.db, f.acteur, f.universId, f.cle, f.affichage);
  } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return null;
    // A module that breaks its contract: the reading itself says so to whoever asks; the stream only says that it moved.
    return 'illisible';
  }
}

function comparer(f: Flux): void {
  if (!ouverts.has(f)) return;
  const e = empreinteDe(f);
  if (e === null) { f.fermer(); return; }
  if (e === f.empreinte) return;
  f.empreinte = e;
  envoyer(f, 'maj');
}

function armer(): void {
  if (minuteur || ouverts.size === 0) return;
  minuteur = setInterval(() => {
    for (const f of [...ouverts]) { comparer(f); if (ouverts.has(f)) envoyer(f, 'battement'); }
  }, periode);
  minuteur.unref();
}

function desarmer(): void {
  if (minuteur) { clearInterval(minuteur); minuteur = null; }
}

/** The period of the heartbeat (ms), 20 s by default: under the 30 s of silence after which a page gives a stream up. Tests shorten it. */
export function reglerBattementSeance(ms: number): void {
  periode = ms;
  desarmer();
  armer();
}

/**
 * Follows a session: one `maj` at once, then one at each change of what this reader may read. `introuvable` when the session is
 * not theirs, before anything is written. Gives back its release, to call when the connection ends.
 */
export function suivreSeance(
  db: Db, acteur: Acteur, universId: number, cle: string, affichage: boolean, sortie: { ecrire(octets: string): void; fermer(): void },
): { commencer(): void; liberer(): void } {
  const depart = empreinteDuLecteur(db, acteur, universId, cle, affichage);
  const f: Flux = {
    db, acteur, universId, cle, affichage, empreinte: depart, ecrire: sortie.ecrire,
    fermer: () => { liberer(); try { sortie.fermer(); } catch { /* already closed */ } },
  };
  const liberer = (): void => { ouverts.delete(f); if (ouverts.size === 0) desarmer(); };
  return { commencer: () => { ouverts.add(f); armer(); envoyer(f, 'maj'); }, liberer };
}

/**
 * Says that a session may have changed: `cle` for one, nothing for all those of the universe (an element of a scenario serves
 * several). Called AFTER the transaction. The streams are compared at the next turn of the loop, once however many times it is
 * said: the writer never waits for its followers.
 */
export function signaler(universId: number, cle?: string): void {
  const vises = [...ouverts].filter((f) => f.universId === universId && (cle === undefined || f.cle === cle));
  if (vises.length === 0) return;
  if (attendus) { for (const f of vises) attendus.add(f); return; }
  attendus = new Set(vises);
  setImmediate(() => {
    const tour = attendus ?? new Set<Flux>();
    attendus = null;
    for (const f of tour) comparer(f);
  });
}

/** Closes every stream (the server stops). */
export function fermerFluxSeances(): void {
  for (const f of [...ouverts]) f.fermer();
  desarmer();
}
