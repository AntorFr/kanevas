// What the right-hand column and its panels show, worked out from the preparation, the thread and the view built for the
// players: pure functions, no component, no access. The rules stay in the core: nothing here decides what a gesture writes.
import { episodesEnCours } from '../../../../../../src/outils/table/seance/rangement';
import type { EtatFil, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import type { PreparationJouee, RefusSon, SceneJouee } from '../donnees/port';
import { direVue, manifesteDe, rangees, type Rangee } from '../joueurs/reglages';
import { aConfirmer, direMiseEnPlace, elementsDe, imageDe, imageMontree, imagesDe, nomDeCle, nomSon, numeroDe, scenesDe, type ImageNote } from '../notes/modele';
import { sonsDemandes, type SonConnu } from './sons-regles';

const de = <T,>(o: Readonly<Record<string, T>>, cle: string): T | undefined => (Object.hasOwn(o, cle) ? o[cle] : undefined);

type Preparation = Pick<PreparationJouee, 'scenes' | 'elements' | 'participants' | 'artefacts' | 'fichiers'>;

/** The view before anything was read: nothing shown, nothing stepping back. */
export const VUE_VIDE: VueTable = { v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: {}, efface: [], calme: false };

// ───────────────────────────────────────────────────────────── what comes next

/** The scene that follows the one in play, and what going there will bring. */
export interface Suite {
  scene: SceneJouee;
  /** « Ensuite · Scène 2 »; « Pour commencer · Scène 1 » before any scene was launched. */
  rang: string;
  /** What its setting shows and plays, one line each; without a setting, what the scene has ready, said as such. */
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
  const dit = (debut: string): string[] => lignes.filter((l) => l.startsWith(debut));
  return {
    scene, surprise,
    rang: `${fil.scene === null ? 'Pour commencer' : 'Ensuite'} · Scène ${numeroDe(p, scene.cle)}`,
    details: [dit('Image'), dit('Sons')].flatMap((l, i) => (l.length > 0 ? l : i === 0 ? imagePrete(p, fil, scene) : sonsPrets(p, scene))),
  };
}

// Launching a scene shows and plays what its setting says, and nothing else: what is only READY is never said as « Image : ».
function imagePrete(p: Preparation, fil: EtatFil, scene: SceneJouee): string[] {
  const image = imagesDe(p, scene)[0];
  return image ? [`Image prête : ${aConfirmer(image, fil) ? 'surprise, à confirmer' : image.titre}`] : [];
}
function sonsPrets(p: Preparation, scene: SceneJouee): string[] {
  const sons = [...scene.sons.filter((s) => s.lecture === 'fond'), ...scene.sons.filter((s) => s.lecture === 'musique').slice(0, 1)];
  return sons.length > 0 ? [`Sons prêts : ${sons.map((s) => nomSon(p, s.cle)).join(', ')}`] : [];
}

/** The same words for a scene that was just launched: « C’est parti · Scène 2 ». */
export const rangFait = (p: Preparation, scene: string): string => `C’est parti · Scène ${numeroDe(p, scene)}`;

// ───────────────────────────────────────────────────────────── the moment

/** One layer the block of the moment lays or takes off: its key, what to lay, whether it is laid. */
export interface CalqueDuMoment { cle: string; calque: Rangee['calque']; pose: boolean }

export interface Moment {
  initiative?: CalqueDuMoment & { titre: string };
  suivi?: Extract<Rangee, { genre: 'suivi' }> & { /** The picture of its stage: a file. */ image: string | null };
  compteur?: Extract<Rangee, { genre: 'compteur' }>;
  alerte?: CalqueDuMoment;
}

/**
 * What the moment asks for. `initiative`: the order of the episode under way (a fight, a chase), shown to the players or not.
 * Otherwise, what the scene follows: `suivi`, its first tracker, and `compteur`, its first
 * counter with one value for all (the enlarged view has the others). `alerte`: offered while an episode runs or beside a
 * counter, and everywhere while it sounds, so that it can always be taken off. An episode left under way in ANOTHER scene does
 * not hide what this one follows, but on the tab where it is played (`auCombat`).
 */
export function momentDe(p: PreparationJouee, fil: EtatFil, vue: VueTable, auCombat = false): Moment {
  const lignes = rangees(p, fil, vue);
  // The episode of the scene in play first: two may run at once.
  const episodes = lignes.filter((r) => r.genre === 'episode');
  const episode = episodes.find((r) => r.calque.genre === 'episode' && de(fil.episodes, r.calque.episode)?.scene === fil.scene) ?? episodes[0];
  const alerte = lignes.find((r) => r.genre === 'alerte');
  const suivi = lignes.find((r) => r.genre === 'suivi' && r.jalons.length > 0) as Moment['suivi'];
  const compteur = lignes.find((r) => r.genre === 'compteur' && !r.parPersonne) as Moment['compteur'];
  const dIci = episode?.calque.genre === 'episode' && de(fil.episodes, episode.calque.episode)?.scene === fil.scene;
  if (episode && (auCombat || dIci || !(suivi || compteur))) {
    return {
      initiative: { cle: episode.cle, calque: episode.calque, pose: episode.pose, titre: episode.nom },
      ...(alerte ? { alerte: { cle: alerte.cle, calque: alerte.calque, pose: alerte.pose } } : {}),
    };
  }
  const jalon = suivi?.jalons[suivi.rang]?.cle;
  return {
    ...(suivi ? { suivi: { ...suivi, image: elementsDe(p, 'jalon').find((e) => e.cle === jalon)?.donnees.image ?? null } } : {}),
    ...(compteur ? { compteur } : {}),
    ...(alerte && (alerte.pose || compteur) ? { alerte: { cle: alerte.cle, calque: alerte.calque, pose: alerte.pose } } : {}),
  };
}

// ───────────────────────────────────────────────────────────── closing the session

/** What is still open when the GM closes, one line each: the episodes under way, the rolls that wait for a total, what the players see. */
export function resteOuvert(p: PreparationJouee, fil: EtatFil, vue: VueTable | null): string[] {
  const attente = Object.keys(fil.jets_attente).length;
  const vu = vue ? direVue(p, fil, vue) : null;
  return [
    ...episodesEnCours(fil).map(([, e]) => `« ${e.titre} » n’est pas terminé.`),
    ...(attente > 0 ? [attente === 1 ? 'Un jet attend son total.' : `${attente} jets attendent leur total.`] : []),
    ...(vu === null ? [] : [`Les joueurs voient encore : ${vu}.`]),
  ];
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

/** What plays, in the two lines the column has: beyond two sounds, the first and how many more. */
export const direJouent = (noms: readonly string[]): string[] => (noms.length <= 2 ? [...noms] : [noms[0]!, `et ${noms.length - 1} autres`]);

const demande = (fil: EtatFil, s: SonConnu): boolean => sonsDemandes(fil.son).some((d) => d.cle === s.cle && d.lecture === s.lecture);

/**
 * The sounds of the session. Those of the scene the column speaks of, by way of playing; those that play and are NOT of this
 * scene (a touch stops them); then those of each other scene, in the order of the session. `favoris`: up to four at hand in
 * the column: the ones the scene marks, then its one-shot sounds, then its others.
 */
export function sonsOfferts(p: PreparationJouee, fil: EtatFil, connus: ReadonlyMap<string, SonConnu>): {
  scene: SceneJouee | null; favoris: SonOffert[]; fonds: SonOffert[]; musiques: SonOffert[]; bruitages: SonOffert[]; ailleurs: SonOffert[];
  autres: { scene: SceneJouee; sons: SonOffert[] }[];
} {
  const scene = sceneDeRegie(p, fil);
  const offrir = (s: SonConnu): SonOffert => ({ ...s, joue: demande(fil, s) });
  // Each scene has its own way to play a sound and its own gain.
  const sonsDe = (s: SceneJouee | null): SonOffert[] => (s?.sons ?? []).map((x) => offrir({ ...x, nom: connus.get(x.cle)?.nom ?? nomDeCle(x.cle) }));
  const ici = sonsDe(scene);
  const marques = scene === null || scene.section === null ? [] : elementsDe(p, 'son').filter((e) => e.section === scene.section && e.donnees.favori).map((e) => e.donnees.son);
  const favoris = [...new Set([...marques.flatMap((cle) => ici.filter((s) => s.cle === cle)), ...ici.filter((s) => s.lecture === 'bruitage'), ...ici])];
  const RANG = { fond: 0, musique: 1, bruitage: 2 } as const;
  return {
    scene, favoris: favoris.slice(0, 4),
    fonds: ici.filter((s) => s.lecture === 'fond'), musiques: ici.filter((s) => s.lecture === 'musique'), bruitages: ici.filter((s) => s.lecture === 'bruitage'),
    ailleurs: sonsDemandes(fil.son).filter((d) => !ici.some((s) => s.cle === d.cle)).map((d) => {
      const connu = connus.get(d.cle);
      return { ...(connu ?? { cle: d.cle, media: '', nom: nomDeCle(d.cle), boucle: true, gain_db: d.gainDb }), lecture: d.lecture, joue: true };
    }),
    autres: scenesDe(p).filter((s) => s.cle !== scene?.cle && s.sons.length > 0).map((s) => ({ scene: s, sons: sonsDe(s).sort((a, b) => RANG[a.lecture] - RANG[b.lecture]) })),
  };
}
