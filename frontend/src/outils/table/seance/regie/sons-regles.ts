// What must come out, worked out from what the session asks (`port.ts`, `SortieSon`: « the page decides WHAT plays, the output
// only executes »). Pure functions: the state `fil` (`/son`), the sounds the preparation knows and what the output holds give
// the orders to send. No output, no access, no clock here.
//
// The rules, all of them:
//  - the music and the backgrounds the session asks for play, at the gain it asks; nothing else of those two ways does;
//  - a one-shot sound is never in the state: it leaves in the `ordres` of the entry that played it, and is played once by the
//    device that sent the gesture. It ends by itself, and « tout couper » of the session does not reach it;
//  - a music that replaces another is two orders, one stop and one start: the output never stops a sound by itself.
import type { Entree } from '../../../../../../src/outils/table/seance/entree';
import type { SonDemande } from '../../../../../../src/outils/table/seance/types-fil';
import type { PreparationJouee, SonADemarrer, SonEnSortie, SonPrepare } from '../donnees/port';
import { nomSon } from '../notes/modele';

/** How long a background or a music fades in and out, in seconds. */
export const FONDU_S = 1.5;
/** How long a change of gain takes, in seconds. */
export const FONDU_GAIN_S = 0.5;

/** One order for the output. */
export type OrdreSortie =
  | { ordre: 'demarrer'; son: SonADemarrer }
  | { ordre: 'arreter'; id: string; fonduS: number }
  | { ordre: 'gain'; id: string; gainDb: number; fonduS: number };

type Preparation = Pick<PreparationJouee, 'scenes' | 'elements' | 'participants' | 'artefacts' | 'fichiers'>;

/** A sound of the session with its name: a scene lists it; a sound two scenes list is the same sound. */
export type SonConnu = SonPrepare & { nom: string };

/** Every sound the preparation knows, by key. */
export function sonsConnus(p: Preparation): Map<string, SonConnu> {
  const connus = new Map<string, SonConnu>();
  for (const s of p.scenes.flatMap((scene) => scene.sons)) if (!connus.has(s.cle)) connus.set(s.cle, { ...s, nom: nomSon(p, s.cle) });
  return connus;
}

/** What the session asks for right now: the music, then the backgrounds, each with the gain asked. */
export function sonsDemandes(demande: SonDemande): { cle: string; lecture: 'musique' | 'fond'; gainDb: number }[] {
  return [
    ...(demande.musique ? [{ cle: demande.musique.son, lecture: 'musique' as const, gainDb: demande.musique.gain_db }] : []),
    ...Object.entries(demande.fonds).map(([cle, f]) => ({ cle, lecture: 'fond' as const, gainDb: f.gain_db })),
  ];
}

/**
 * The orders that bring the output to what the session asks. `refuses`: the sounds this device could not play (their bytes are
 * missing or do not decode): they are not asked again while the session still asks for them. A sound asked that no scene
 * lists cannot be played: it is in `inconnus`, and no order is made for it.
 */
export function accorder(demande: SonDemande, connus: ReadonlyMap<string, SonConnu>, enSortie: readonly SonEnSortie[], refuses: ReadonlySet<string> = new Set()): { ordres: OrdreSortie[]; inconnus: string[] } {
  const voulus = sonsDemandes(demande);
  const ordres: OrdreSortie[] = [];
  const inconnus: string[] = [];
  // What stops goes first: a music that replaces another never plays over it at full level.
  for (const s of enSortie) {
    if (s.lecture === 'bruitage') continue;
    const voulu = voulus.find((x) => x.cle === s.id);
    if (!voulu || voulu.lecture !== s.lecture) ordres.push({ ordre: 'arreter', id: s.id, fonduS: FONDU_S });
  }
  for (const voulu of voulus) {
    const son = connus.get(voulu.cle);
    if (!son) {
      inconnus.push(voulu.cle);
      continue;
    }
    const joue = enSortie.find((s) => s.id === voulu.cle && s.lecture === voulu.lecture);
    if (!joue || joue.statut === 'interrompue') {
      if (!refuses.has(voulu.cle)) ordres.push({ ordre: 'demarrer', son: { id: son.cle, media: son.media, nom: son.nom, lecture: voulu.lecture, boucle: son.boucle, gainDb: voulu.gainDb, fonduS: FONDU_S } });
    } else if (joue.gainDb !== voulu.gainDb) ordres.push({ ordre: 'gain', id: voulu.cle, gainDb: voulu.gainDb, fonduS: FONDU_GAIN_S });
  }
  return { ordres, inconnus };
}

/** The one-shot sounds the entries of a gesture order (`schemaOrdreSon`), ready for the output. An order for a sound no scene lists is dropped. */
export function bruitagesDe(entrees: readonly Pick<Entree, 'ordres'>[], connus: ReadonlyMap<string, SonConnu>): SonADemarrer[] {
  const sons: SonADemarrer[] = [];
  for (const o of entrees.flatMap((e) => e.ordres ?? [])) {
    if (o.genre !== 'son') continue;
    const d = o.donnees as { son?: unknown; gain_db?: unknown };
    const son = typeof d.son === 'string' ? connus.get(d.son) : undefined;
    if (son) sons.push({ id: son.cle, media: son.media, nom: son.nom, lecture: 'bruitage', boucle: false, gainDb: typeof d.gain_db === 'number' ? d.gain_db : son.gain_db, fonduS: 0 });
  }
  return sons;
}
