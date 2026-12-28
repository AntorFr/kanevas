// What the right-hand column and its panels show, worked out from the preparation, the thread and the view built for the
// players: pure functions, no component, no access. The rules stay in the core: nothing here decides what a gesture writes.
import type { EtatFil, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import type { PreparationJouee, RefusSon, SceneJouee } from '../donnees/port';
import { manifesteDe, rangees, type Rangee } from '../joueurs/reglages';
import { aConfirmer, direMiseEnPlace, elementsDe, imageDe, imageMontree, imagesDe, nomDeCle, numeroDe, scenesDe, type ImageNote } from '../notes/modele';
import { sonsDemandes, type SonConnu } from './sons-regles';

type Preparation = Pick<PreparationJouee, 'scenes' | 'elements' | 'participants' | 'artefacts' | 'fichiers'>;

/** The view before anything was read: nothing shown, nothing stepping back. */
export const VUE_VIDE: VueTable = { v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: {}, efface: [], calme: false };

// ───────────────────────────────────────────────────────────── what comes next

/** The scene that follows the one in play, and what going there will bring. */
export interface Suite {
  scene: SceneJouee;
  /** « Ensuite · Scène 2 »; « Pour commencer · Scène 1 » before any scene was launched. */
  rang: string;
  /** What its setting shows and plays, one line each. */
  details: string[];
  /** The surprise its setting would show (`null`: none, or already seen): going there asks first. */
  surprise: ImageNote | null;
}

/** What comes next: the scene after the one in play, in the order of the session; `null` after the last one. */
export function suiteDe(p: Preparation, fil: EtatFil): Suite | null {
  const scenes = scenesDe(p);
  const scene = fil.scene === null ? scenes[0] : scenes[scenes.findIndex((s) => s.cle === fil.scene) + 1];
  // A scene in play the preparation no longer lists has no « after »: the panel of the scenes still leads anywhere.
  if (!scene || (fil.scene !== null && !scenes.some((s) => s.cle === fil.scene))) return null;
  const { lignes, surprise } = direMiseEnPlace(p, fil, scene);
  return {
    scene, surprise,
    rang: `${fil.scene === null ? 'Pour commencer' : 'Ensuite'} · Scène ${numeroDe(p, scene.cle)}`,
    details: lignes.filter((l) => l.startsWith('Image') || l.startsWith('Sons')),
  };
}

/** The same words for a scene that was just launched: « C’est parti · Scène 2 ». */
export const rangFait = (p: Preparation, scene: string): string => `C’est parti · Scène ${numeroDe(p, scene)}`;

// ───────────────────────────────────────────────────────────── the moment

/** One layer the block of the moment lays or takes off: its key, what to lay, whether it is laid. */
export interface CalqueDuMoment { cle: string; calque: Rangee['calque']; pose: boolean }

/**
 * What the moment asks for. `initiative`: the order of the episode under way (a fight, a chase), shown to the players or not;
 * absent when no episode runs. `alerte`: offered while an episode runs, and everywhere while it sounds, so that it can always
 * be taken off.
 */
export function momentDe(p: PreparationJouee, fil: EtatFil, vue: VueTable): { initiative?: CalqueDuMoment & { titre: string }; alerte?: CalqueDuMoment } {
  const lignes = rangees(p, fil, vue);
  // The episode of the scene in play first: two may run at once.
  const episodes = lignes.filter((r) => r.genre === 'episode');
  const episode = episodes.find((r) => r.calque.genre === 'episode' && fil.episodes[r.calque.episode]?.scene === fil.scene) ?? episodes[0];
  const alerte = lignes.find((r) => r.genre === 'alerte');
  return {
    ...(episode ? { initiative: { cle: episode.cle, calque: episode.calque, pose: episode.pose, titre: episode.nom } } : {}),
    ...(alerte && (alerte.pose || episode) ? { alerte: { cle: alerte.cle, calque: alerte.calque, pose: alerte.pose } } : {}),
  };
}

// ───────────────────────────────────────────────────────────── the pictures

/** The scene the column speaks of: the one in play; before any was launched, the first. */
export const sceneDeRegie = (p: Preparation, fil: EtatFil): SceneJouee | null => {
  const scenes = scenesDe(p);
  return scenes.find((s) => s.cle === fil.scene) ?? scenes[0] ?? null;
};

/** Under the heading of a panel of the column: « Scène 2 · Le relais Kestrel ». */
export const sousTitreDe = (p: Preparation, scene: SceneJouee): string => `Scène ${numeroDe(p, scene.cle)} · ${scene.titre}`;

/** A picture of the panel: what it is, whether the players see it now, whether showing it must be asked first. */
export type ImageOfferte = ImageNote & { montree: boolean; aConfirmer: boolean };
/** An animated display of the panel. */
export interface AnimeOffert { cle: string; nom: string; montre: boolean }

/**
 * What the panel « Images » offers: the animated displays of the session, the pictures the scene prepared, then its other
 * files (a portrait, the picture of a stage), which may be shown too: the GM is never short of a picture he has.
 */
export function imagesOffertes(p: PreparationJouee, fil: EtatFil): { scene: SceneJouee | null; animes: AnimeOffert[]; images: ImageOfferte[]; autres: ImageOfferte[] } {
  const scene = sceneDeRegie(p, fil);
  const offrir = (i: ImageNote): ImageOfferte => ({ ...i, montree: imageMontree(i, fil), aConfirmer: aConfirmer(i, fil) });
  const images = scene ? imagesDe(p, scene).map(offrir) : [];
  const prises = new Set(images.map((i) => i.fichier));
  return {
    scene, images,
    autres: scene ? scene.fichiers.filter((f) => !prises.has(f.cle)).map((f) => offrir(imageDe(p, f.cle))) : [],
    animes: p.artefacts.map((a) => ({ cle: a.cle, nom: manifesteDe(p, a.cle)?.nom ?? nomDeCle(a.cle), montre: fil.ecran.vue.genre === 'artefact' && fil.ecran.vue.artefact === a.cle })),
  };
}

// ───────────────────────────────────────────────────────────── the sounds

/** A sound as a key shows it: `joue` is what the SESSION asks (a one-shot sound is never « playing »). */
export type SonOffert = SonConnu & { joue: boolean };

const REFUS_DITS: Readonly<Record<RefusSon, string>> = { media_absent: 'pas sur cet appareil', son_illisible: 'illisible' };

/** What plays, in words, in the order music then backgrounds; a sound this device cannot play says so beside its name. */
export function sonsEnCours(fil: EtatFil, connus: ReadonlyMap<string, SonConnu>, refuses: Readonly<Record<string, RefusSon>> = {}, inconnus: readonly string[] = []): string[] {
  return sonsDemandes(fil.son).map(({ cle }) => {
    const nom = connus.get(cle)?.nom ?? nomDeCle(cle);
    const refus = Object.hasOwn(refuses, cle) ? REFUS_DITS[refuses[cle]!] : inconnus.includes(cle) ? 'introuvable' : null;
    return refus ? `${nom} (${refus})` : nom;
  });
}

const demande = (fil: EtatFil, s: SonConnu): boolean => sonsDemandes(fil.son).some((d) => d.cle === s.cle && d.lecture === s.lecture);

/**
 * The sounds of the scene the column speaks of, by way of playing, and those that play and are NOT of this scene (a touch
 * stops them). `favoris`: two to four at hand in the column: the ones the scene marks, else its first one-shot sounds.
 */
export function sonsOfferts(p: PreparationJouee, fil: EtatFil, connus: ReadonlyMap<string, SonConnu>): { scene: SceneJouee | null; favoris: SonOffert[]; fonds: SonOffert[]; musiques: SonOffert[]; bruitages: SonOffert[]; ailleurs: SonOffert[] } {
  const scene = sceneDeRegie(p, fil);
  const offrir = (s: SonConnu): SonOffert => ({ ...s, joue: demande(fil, s) });
  const ici = (scene?.sons ?? []).map((s) => offrir(connus.get(s.cle) ?? { ...s, nom: nomDeCle(s.cle) }));
  const marques = scene === null || scene.section === null ? [] : elementsDe(p, 'son').filter((e) => e.section === scene.section && e.donnees.favori).map((e) => e.donnees.son);
  const favoris = marques.length > 0 ? marques.flatMap((cle) => ici.filter((s) => s.cle === cle)) : ici.filter((s) => s.lecture === 'bruitage');
  return {
    scene, favoris: favoris.slice(0, 4),
    fonds: ici.filter((s) => s.lecture === 'fond'), musiques: ici.filter((s) => s.lecture === 'musique'), bruitages: ici.filter((s) => s.lecture === 'bruitage'),
    ailleurs: sonsDemandes(fil.son).filter((d) => !ici.some((s) => s.cle === d.cle)).map((d) => {
      const connu = connus.get(d.cle);
      return { ...(connu ?? { cle: d.cle, media: '', nom: nomDeCle(d.cle), boucle: true, gain_db: d.gainDb }), lecture: d.lecture, joue: true };
    }),
  };
}
