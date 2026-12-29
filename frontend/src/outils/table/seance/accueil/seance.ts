// What the home of the app shows of ONE session the device holds: made from its package, its thread and its line on the device.
// Pure: no React, no bridge. A session that does not read is named and says so; it never keeps the others from being opened.
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import type { PartieLocale, SeanceLocale } from '../donnees/contrat';

/**
 * Where a session stands on this device.
 *
 * - `prete`: taken away, every file on the device, and the page has its rules: it plays without a network. `incomplete`: taken
 *   away, files or rules are missing (`fichiersManquants`, `sansRegles`).
 * - `a_emporter`: only downloaded. There is no party on it: it is not opened from here.
 * - `remontee`: its upload was asked; this device no longer writes it. `rendue`: the site writes it again. Both still read.
 */
export type EtatSurAppareil = 'prete' | 'incomplete' | 'a_emporter' | 'remontee' | 'rendue';

export interface JoueurAccueil { cle: string; nom: string }

export interface SeanceAccueil {
  univers: number;
  seance: string;
  titre: string;
  serie: string;
  /** The print of its picture: the first of the scene reached, else of the session, NEVER one marked as a surprise. */
  image: string | null;
  /** The scene it stopped at, `null` when none was launched. */
  arret: { rang: number; titre: string } | null;
  /** The last time it was played, `null` when it never was. */
  jouee_le: string | null;
  joueurs: JoueurAccueil[];
  etat: EtatSurAppareil;
  fichiersManquants: number;
  /** This page does not play by the rules of the package: one module at least would refuse its gestures. */
  sansRegles: boolean;
  /** The lines played here that the site has not received. */
  aRemonter: number;
}

/** A session of the device that could not be read: the name of its line, and nothing else. */
export interface SeanceAbimee { univers: number; seance: string; titre: string }

/** The first picture that may be shown before the game starts: of this scene, else of the session in the order of its scenes. */
export function imageAccueil(paquet: Paquet, scene: string | null): string | null {
  const surprises = new Set(paquet.elements.flatMap((e) => (e.genre === 'image' && e.donnees.surprise === true && typeof e.donnees.fichier === 'string' ? [e.donnees.fichier] : [])));
  const images = new Set(paquet.medias.filter((m) => m.type.startsWith('image/')).map((m) => m.sha256));
  const scenes = [...paquet.scenes].sort((a, b) => Number(b.cle === scene) - Number(a.cle === scene) || a.position - b.position);
  for (const s of scenes) for (const f of s.fichiers) if (f.media && images.has(f.media) && !surprises.has(f.cle)) return f.media;
  return null;
}

/** The last hour written in the evenings of the thread. */
const derniereSoiree = (fil: EtatFil | null): string | null =>
  Object.values(fil?.soirees ?? {}).flatMap((s) => [s.ouverte_le, s.fermee_le]).filter((d) => d !== null).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;

/** Where the session stands, from its line on the device and its party. `regles`: the page plays by the rules of its package. */
export function etatSurAppareil(locale: SeanceLocale, partie: PartieLocale | null, regles = true): EtatSurAppareil {
  if (locale.bail === null) return 'a_emporter';
  if (partie?.statut_bail === 'fin_demandee') return 'remontee';
  if (partie !== null && partie.statut_bail !== 'actif') return 'rendue';
  return !regles || locale.medias.presents < locale.medias.attendus ? 'incomplete' : 'prete';
}

/**
 * One session. `fil` is the thread of its party, or of its package while there is none; `null` when it was never opened.
 * `genresJoueurs` are the kinds of participant the players play, as the rules of the tools say; `regles`, as `etatSurAppareil`.
 */
export function seanceAccueil(d: { locale: SeanceLocale; paquet: Paquet; partie: PartieLocale | null; fil: EtatFil | null; genresJoueurs: ReadonlySet<string>; regles?: boolean }): SeanceAccueil {
  const { locale, paquet, partie, fil } = d;
  const scene = paquet.scenes.find((s) => s.cle === fil?.scene);
  const participants = fil
    ? Object.entries(fil.participants).filter(([, p]) => !p.retire && p.sorti === null && p.portee === 'seance').map(([cle, p]) => ({ cle, genre: p.genre, nom: p.nom }))
    : paquet.participants;
  return {
    univers: locale.univers, seance: locale.seance, titre: paquet.seance.titre, serie: paquet.seance.serie,
    image: imageAccueil(paquet, scene?.cle ?? null),
    arret: scene ? { rang: scene.position + 1, titre: scene.titre } : null,
    jouee_le: derniereSoiree(fil),
    joueurs: participants.filter((p) => d.genresJoueurs.has(p.genre)).map(({ cle, nom }) => ({ cle, nom })),
    etat: etatSurAppareil(locale, partie, d.regles),
    fichiersManquants: Math.max(0, locale.medias.attendus - locale.medias.presents),
    sansRegles: d.regles === false,
    aRemonter: partie?.a_remonter ?? 0,
  };
}

/** Whether a touch opens it: a session only downloaded has no party. */
export const ouvrable = (s: SeanceAccueil): boolean => s.etat !== 'a_emporter';

/**
 * What the home puts first: the session played last among those this device still plays, and the others, the latest played
 * first. None was played: nothing goes first, they are all offered alike.
 */
export function ranger(seances: readonly SeanceAccueil[]): { une: SeanceAccueil | null; autres: SeanceAccueil[] } {
  const heure = (s: SeanceAccueil): number => (s.jouee_le === null ? -Infinity : Date.parse(s.jouee_le));
  // `sort` keeps the order of the device (the most recent first) between two that were never played.
  const rangees = [...seances].sort((a, b) => (heure(a) === heure(b) ? 0 : heure(b) - heure(a)));
  const une = rangees.find((s) => s.jouee_le !== null && (s.etat === 'prete' || s.etat === 'incomplete')) ?? null;
  return { une, autres: rangees.filter((s) => s !== une) };
}
