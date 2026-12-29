import { z } from 'zod';

import { cleEpisode, type ElementLu, type Lecture, type ModuleSeance, type Refus } from './contrat.js';
import { appliquerEcart, type Ecart } from './ecarts.js';
import { MODULE_FIL, type Ordre } from './entree.js';
import { EFFETS_SOCLE, schemaEffet, type Effet, type GenreSocle, type DonneesSocle } from './elements.js';
import { empreinte } from './empreinte.js';
import type { ApportOutil } from './frontiere.js';
import { lireManifeste, type Manifeste } from './manifeste.js';
import { nomDeCle, titreDeFichier } from './nommer.js';
import type { Paquet } from './paquet.js';
import type { Branche, Calque, EtatFil, LectureSon, Vue } from './types-fil.js';

/**
 * The effects of the thread (session model § 7.4, § 8.1): each is a pure function (state, effect) -> deltas. The commands of
 * `table/fil` and the lists of effects of an action both go through them, so that a button and a gesture of the GM write
 * the same thing. An effect alone is refused when it means nothing; in a list it is SKIPPED, and the entry says so.
 */

// ---- What the thread reads of the preparation.

/** The gain of a sound as a scene prepared it (`sections_sons`). */
export interface SonPrepare { cle: string; lecture: LectureSon; gain_db: number }
/** A scene of the session: `section` is the key of the section that carries its elements, `null` when it has none. */
export interface SceneLue { cle: string; titre: string; section: string | null; sons?: readonly SonPrepare[] }
/** An animated display and its manifest, already read (`lireManifeste`). */
export interface ArtefactPrepare { cle: string; manifeste: Manifeste }

/** The dice the tool of the game system prepares for a cited roll (§ 7.6). `des` is a formula, `3d6`; its `+k` adds to `bonus`. */
export interface DesPrepares { des: string; garder?: { n: number; sens: 'haut' | 'bas' }; bonus: number; sys: Record<string, unknown> }
/** What was chosen before the dice, in the words of the game system (an attribute…): the core carries it and reads nothing of it. */
export type ChoixJet = Record<string, string>;

/**
 * A drawing a tool brings to the players' screen (§ 8.1, view of genre `outil`), pure: the server and the page of the GM run
 * the same one. `module` names who draws it; `reglages` is what the GM's screen says of it, `donnees` what leaves for the players.
 *
 * `rendre` makes the public data from the share of the tool (`systeme`). It is the ONE place that decides what the players read of
 * it, and it takes out what is not for them BEFORE anything leaves. `null`: nothing of it is for them. `nom` is public, for the
 * journal and for the line under the preview.
 */
export interface VueOutil {
  module: string;
  reglages: z.ZodType;
  donnees: z.ZodType;
  rendre(part: unknown, reglages: unknown): { nom: string; donnees: unknown } | null;
}

/**
 * What one active tool brings to the thread: what the core already reads of it (`ApportOutil`), its cited rolls and its
 * effects. The members have the names and the types of its contribution. `joueurs: true` marks a kind of participant that
 * the players PLAY: the thread names the others in no public part and gives them no name on the players' screen, since it
 * cannot tell an opponent from an ally. `joueurs(participant)` says it of ONE participant, for a kind both sides use (a
 * ship is the players' or their opponents'): its answer wins over the mark of the kind; `undefined` leaves the mark to say.
 */
export interface OutilFil extends ApportOutil {
  genresParticipant: readonly { genre: string; module: string; joueurs?: true }[];
  joueurs?(participant: { cle: string; genre: string; etat: unknown }): boolean | undefined;
  rafraichir?(participant: { cle: string; genre: string; espace: string; etat: unknown; amorce: unknown }, contexte: unknown): Ecart[];
  jets?: {
    verifier(cle: string, ctx: unknown): boolean;
    candidats(l: Lecture<unknown>, cle: string): { participant: string; bonus: number }[];
    /** `choix` counts in the dice prepared: the total falls once, right. A choice the tool does not know is refused, in words. */
    preparer(l: Lecture<unknown>, cle: string, sujet: string, choix?: ChoixJet): DesPrepares | { refus: string };
  };
  genresEffet?: readonly {
    effet: string; schema: z.ZodObject;
    appliquer(l: Lecture<unknown>, effet: unknown): { ecarts: Ecart[]; ordres?: Ordre[] };
  }[];
  vues?: readonly VueOutil[];
}

/**
 * What the thread needs of the preparation, gathered once by the caller (the server from its services, the page from the
 * package). Everything in it is for the GM: nothing of it leaves for the players but what `vue.ts` builds.
 */
export interface PreparationFil {
  /** Every element the session reads, already migrated, those of a side scenario under its prefix (§ 7.2). */
  elements: readonly ElementLu[];
  scenes: readonly SceneLue[];
  artefacts?: readonly ArtefactPrepare[];
  /** The files that exist, by key, with their name. Absent: nothing is known of them, and none is held to be missing. */
  fichiers?: Readonly<Record<string, { nom: string }>>;
  /** The lore sheets shown as portraits, by key: their name for the GM, and the key of their picture. */
  fiches?: Readonly<Record<string, { nom: string; portrait: string | null }>>;
  /** The key of the picture of a participant, `null` when it has none. */
  portrait?: (participant: string, l: Lecture<unknown>) => string | null;
  /** The names the waiting screen bears: PUBLIC. Absent, it is a sky without a word. */
  attente?: { univers: string | null; seance: string };
  outils?: readonly OutilFil[];
}

/** The part of a preparation a package carries (§ 11.2); the caller adds the pictures and the tools. */
export function preparationDuPaquet(p: Pick<Paquet, 'elements' | 'scenes' | 'artefacts' | 'fichiers'> & Partial<Pick<Paquet, 'seance' | 'univers'>>): Pick<PreparationFil, 'elements' | 'scenes' | 'artefacts' | 'fichiers' | 'attente'> {
  const fichiers: Record<string, { nom: string }> = {};
  for (const s of p.scenes) {
    for (const son of s.sons) fichiers[son.cle] ??= { nom: son.nom ?? nomDeCle(son.cle) };
    for (const f of s.fichiers) fichiers[f.cle] = { nom: f.nom };
  }
  // The files no scene lists (a portrait): the package names them by key too.
  for (const f of p.fichiers) fichiers[f.cle] = { nom: f.nom };
  return {
    elements: p.elements, scenes: p.scenes, fichiers,
    ...(p.seance ? { attente: { univers: p.univers?.nom ?? null, seance: p.seance.titre } } : {}),
    artefacts: p.artefacts.flatMap((a) => {
      const lu = lireManifeste(a.manifeste);
      return 'manifeste' in lu ? [{ cle: a.cle, manifeste: lu.manifeste }] : [];
    }),
  };
}

/** The value a collection holds under a key of its own, never one of its prototype. */
export const de = <T,>(o: Readonly<Record<string, T>> | undefined, cle: string): T | undefined =>
  (o !== undefined && Object.hasOwn(o, cle) ? o[cle] : undefined);

/** One segment of a path: a key may hold any character, a JSON pointer escapes two of them. */
export const segment = (cle: string): string => cle.replace(/~/g, '~0').replace(/\//g, '~1');

/** An element of one genre of the core, its data under their type. */
export type ElementDe<G extends GenreSocle> = Omit<ElementLu, 'donnees'> & { donnees: DonneesSocle[G] };

const prefixes = (depuis: string | undefined): string[] => {
  const i = depuis === undefined ? -1 : depuis.indexOf('.');
  return i > 0 ? [`${depuis!.slice(0, i)}.`, ''] : [''];
};

/**
 * The element a key names. `depuis` is the key of the element that cites it: inside a side scenario a key is written bare
 * and means first the one of that scenario (§ 1.1 « Plusieurs scénarios »), then the one of the main scenario.
 */
export function elementDe<G extends GenreSocle>(p: PreparationFil, genre: G, cle: string, depuis?: string): ElementDe<G> | undefined {
  for (const prefixe of prefixes(depuis)) {
    const e = p.elements.find((x) => x.genre === genre && x.cle === prefixe + cle);
    if (e) return e as unknown as ElementDe<G>;
  }
  return undefined;
}

/** The elements of one genre, in the order of the preparation. */
export const elementsDe = <G extends GenreSocle>(p: PreparationFil, genre: G): ElementDe<G>[] =>
  p.elements.filter((x) => x.genre === genre) as unknown as ElementDe<G>[];

/** The starting setting of a scene (§ 7.4): the action marked `mise_en_place` in its section. One at most, held by the service. */
export function miseEnPlaceDe(p: PreparationFil, scene: SceneLue): ElementDe<'action'> | undefined {
  return scene.section === null ? undefined
    : elementsDe(p, 'action').filter((a) => a.donnees.mise_en_place === true && a.section === scene.section).sort((a, b) => a.position - b.position)[0];
}

const absent = (p: PreparationFil, fichier: string): boolean => p.fichiers !== undefined && de(p.fichiers, fichier) === undefined;
/** The name of a file for the GM, read as a title; its key when nothing better is known. */
export const nomFichier = (p: PreparationFil, cle: string): string => {
  const nom = de(p.fichiers, cle)?.nom;
  return nom === undefined ? nomDeCle(cle) : titreDeFichier(nom);
};

// ---- Who may be named to the players.

/** The module of an episode among the tools. */
const moduleDe = (p: PreparationFil, cle: string): ModuleSeance | undefined => p.outils?.flatMap((o) => [...o.modules]).find((m) => m.cle === cle);

/**
 * Whether the players play this participant. Its tool says it of the participant itself when it can (`joueurs(participant)`,
 * from the state of its entity: `etat` is `undefined` before the entity is born); else the mark of its kind holds (`joueurs: true`).
 */
export function coteJoueurs(p: PreparationFil, qui: { cle: string; genre: string }, etat: unknown): boolean {
  for (const o of p.outils ?? []) {
    const genre = o.genresParticipant.find((g) => g.genre === qui.genre);
    if (genre) return o.joueurs?.({ cle: qui.cle, genre: qui.genre, etat }) ?? genre.joueurs === true;
  }
  return false;
}

/**
 * The name the table knows a participant by OUTSIDE an episode: its `pid`, or `null` when it must not be named (§ 3.2,
 * § 8.2). It is named when the players play it or when a running episode shows its portrait; a running episode that hides it, or
 * shows a shape, always wins: a counter or a find must not tell who the shape is, nor that someone is hidden.
 */
export function nomPublic(l: Lecture<unknown>, p: PreparationFil, cle: string): string | null {
  const fil = l.etat<EtatFil>('fil');
  const qui = de(fil?.participants, cle);
  if (!fil || !qui || qui.retire) return null;
  let montre = coteJoueurs(p, { cle, genre: qui.genre }, l.etat(`entite:${cle}`));
  for (const [k, e] of Object.entries(fil.episodes)) {
    if (e.statut !== 'en_cours') continue;
    const etat = l.etat(`episode:${k}`);
    const vue = etat === undefined ? undefined : de(moduleDe(p, e.module)?.vues?.(etat), cle);
    if (vue === 'cache' || vue === 'silhouette') return null;
    if (vue === 'portrait') montre = true;
  }
  return montre ? qui.pid : null;
}

// ---- Displays: their state against the schemas of their manifest.

const convertis = new WeakMap<object, z.ZodType | null>();
const convertir = (schema: Readonly<Record<string, unknown>>): z.ZodType | null => {
  let zod = convertis.get(schema);
  if (zod === undefined) {
    try { zod = z.fromJSONSchema(schema as Parameters<typeof z.fromJSONSchema>[0]); } catch { zod = null; }
    convertis.set(schema, zod);
  }
  return zod;
};
/** Whether a JSON schema of a manifest can be judged at all: what the deposit of a display asks of each field. */
export const schemaSeLit = (schema: Readonly<Record<string, unknown>>): boolean => convertir(schema) !== null;
/** What is wrong with a value against a JSON schema of a manifest (§ 7.7); `null` when it fits. A schema that does not read fits nothing. */
export function fauteDeSchema(schema: Readonly<Record<string, unknown>>, valeur: unknown): string | null {
  const zod = convertir(schema);
  if (zod === null) return 'le manifeste ne se lit pas';
  const lu = zod.safeParse(valeur);
  if (lu.success) return null;
  const i = lu.error.issues[0]!;
  return `${i.path.length > 0 ? `${i.path.join('.')} : ` : ''}${i.message}`;
}

/** The state a display starts from. */
export const departArtefact = (m: Manifeste): EtatFil['artefacts'][string] => ({ etat: { ...m.etat_depart }, branches: {} });
/**
 * The written state of a display, brought back to its manifest when it no longer fits it (the archive was laid again while the
 * session runs): the fields and the plugs that still hold stay, the others start again. The same object when nothing is wrong,
 * so that nothing is written for nothing.
 */
export function etatTenu(m: Manifeste, range: EtatFil['artefacts'][string] | undefined): EtatFil['artefacts'][string] {
  if (range === undefined) return departArtefact(m);
  const branches = Object.entries(range.branches).filter(([champ]) => m.branchables?.includes(champ));
  const tient = m.etat ? fauteDeSchema(m.etat, range.etat) === null : Object.keys(range.etat).length === 0;
  if (tient && branches.length === Object.keys(range.branches).length) return range;
  const bons = Object.entries(range.etat).filter(([champ, v]) => { const s = de(m.etat?.properties, champ); return s !== undefined && fauteDeSchema(s, v) === null; });
  return { etat: tient ? range.etat : { ...m.etat_depart, ...Object.fromEntries(bons) }, branches: Object.fromEntries(branches) };
}
export const artefactDe = (p: PreparationFil, cle: string): ArtefactPrepare | undefined => p.artefacts?.find((a) => a.cle === cle);

// ---- One effect.

/**
 * What an effect writes, or why it means nothing. `cree`: it had to make the object it writes in (a counter added to the
 * preparation after the opening). Undone out of turn, it would take away what the later gestures wrote there: the entry
 * that carries it is undone only as the last gesture.
 */
export type Fait = { ecarts: Ecart[]; ordres?: Ordre[]; cree?: true } | { refus: Refus };

const non = (code: string, raison: string, champ?: string): { refus: Refus } => ({ refus: { code, raison, ...(champ === undefined ? {} : { champ }) } });
/** A delta `valeur` of the thread; without `apres`, the key is removed. */
export const poser = (chemin: string, ...apres: [] | [unknown]): Ecart =>
  (apres.length === 0 ? { espace: 'fil', chemin, g: 'valeur' } : { espace: 'fil', chemin, g: 'valeur', apres: apres[0] });

/** What the players' screen would come back to: the view and the layers of now. */
export const ecranActuel = (etat: EtatFil): { vue: Vue; calques: Record<string, Calque> } => ({ vue: etat.ecran.vue, calques: etat.ecran.calques });

const compteurMontrable = (p: PreparationFil, sur: string, depuis?: string): { cle: string } | { refus: Refus } => {
  const c = elementDe(p, 'compteur', sur, depuis);
  if (!c) return non('compteur_inconnu', `Le compteur « ${sur} » n’est pas dans la préparation.`, 'sur');
  return c.donnees.aux_joueurs ? { cle: c.cle } : non('compteur_du_mj', `« ${c.donnees.nom} » n’est que pour le MJ : les joueurs ne le voient pas.`, 'sur');
};

/**
 * What the drawing of a tool gives the players for these settings: its data, checked against the schema it publishes; or why it
 * gives nothing. `faute` is for the GM. A tool that fails gives nothing, and never fails the rest of the screen.
 */
export function rendreOutil(p: PreparationFil, module: string, reglages: unknown): { nom: string; donnees: unknown } | { faute: string; code: 'vue_inconnue' | 'reglages_invalides' | 'rien_a_montrer' | 'vue_en_panne' } {
  for (const o of p.outils ?? []) for (const v of o.vues ?? []) {
    if (v.module !== module) continue;
    const lus = v.reglages.safeParse(reglages);
    if (!lus.success) return { code: 'reglages_invalides', faute: `/${lus.error.issues[0]!.path.join('/')} ${lus.error.issues[0]!.message}` };
    try {
      const fait = v.rendre(o.systeme, lus.data);
      if (fait === null) return { code: 'rien_a_montrer', faute: 'nothing of it is for the players' };
      const donnees = v.donnees.safeParse(JSON.parse(JSON.stringify(fait.donnees)));
      return donnees.success ? { nom: fait.nom, donnees: donnees.data } : { code: 'vue_en_panne', faute: `shows what its schema does not hold: /${donnees.error.issues[0]!.path.join('/')} ${donnees.error.issues[0]!.message}` };
    } catch (x) { return { code: 'vue_en_panne', faute: x instanceof Error ? x.message : String(x) }; }
  }
  return { code: 'vue_inconnue', faute: 'no active tool draws it' };
}
const REFUS_VUE_OUTIL = {
  vue_inconnue: 'Aucun outil actif ne dessine cette vue.', reglages_invalides: 'Cette vue ne se lit pas.',
  rien_a_montrer: 'Rien de cette vue n’est ouvert aux joueurs.', vue_en_panne: 'Cette vue n’a pas pu être préparée pour les joueurs.',
} as const;

/** The key of an episode as the state names it, whether it is open or only prepared; `undefined` when nothing has this key. */
function episodeDe(p: PreparationFil, etat: EtatFil, cle: string, depuis?: string): string | undefined {
  return prefixes(depuis).map((x) => cleEpisode(x.slice(0, -1), cle))
    .find((k) => de(etat.episodes, k) !== undefined || p.elements.some((e) => e.cle === k));
}

/**
 * Takes off the layers that show the episode that ends, on the screen and on the one kept: nobody waits for a turn in a fight
 * that is over. An episode shown as the WHOLE view stays: it is its result, and the GM chooses what comes next.
 */
export const retirerOrdreDe = (etat: EtatFil, episode: string): Ecart[] =>
  ([['/ecran', etat.ecran], ['/ecran/garde', etat.ecran.garde]] as const).flatMap(([ou, ecran]) =>
    Object.entries(ecran?.calques ?? {}).filter(([, c]) => c.genre === 'episode' && c.episode === episode).map(([cle]) => poser(`${ou}/calques/${segment(cle)}`)));

/** Takes off the layers that show an episode, all but the one at `sauf`. */
const retirerOrdres = (chemin: string, calques: Readonly<Record<string, Calque>>, sauf?: string): Ecart[] =>
  Object.entries(calques).filter(([cle, c]) => c.genre === 'episode' && cle !== sauf).map(([cle]) => poser(`${chemin}/${segment(cle)}`));

/**
 * Changes what the screen shows (§ 8.1 « `garde`, l'écran d'avant »). A portrait, a display and the drawing of a tool put the screen before away, if
 * nothing is there already; any other view but the waiting one empties it: an old picture must not come back.
 */
export function montrer(p: PreparationFil, etat: EtatFil, vue: Vue, depuis?: string): Fait {
  const ecarts: Ecart[] = [];
  let posee: Vue = vue;
  switch (vue.genre) {
    case 'image':
      if (absent(p, vue.image)) return non('image_absente', `L’image « ${vue.image} » n’existe pas.`, 'vue.image');
      if (elementsDe(p, 'image').some((e) => e.donnees.fichier === vue.image && e.donnees.surprise)) ecarts.push(poser(`/ecran/vus/${segment(vue.image)}`, true));
      break;
    case 'portrait':
      if (vue.participant !== undefined && de(etat.participants, vue.participant) === undefined) return non('participant_inconnu', `« ${vue.participant} » n’est pas dans la séance.`, 'vue.participant');
      if (vue.fiche !== undefined && p.fiches !== undefined && de(p.fiches, vue.fiche) === undefined) return non('fiche_inconnue', `La fiche « ${vue.fiche} » n’existe pas.`, 'vue.fiche');
      break;
    case 'compteur': {
      const c = compteurMontrable(p, vue.sur, depuis);
      if ('refus' in c) return c;
      posee = { ...vue, sur: c.cle };
      break;
    }
    case 'episode': {
      const k = episodeDe(p, etat, vue.episode, depuis);
      if (k === undefined) return non('episode_inconnu', `L’épisode « ${vue.episode} » n’est pas dans la séance.`, 'vue.episode');
      posee = { ...vue, episode: k };
      break;
    }
    case 'artefact': {
      const a = artefactDe(p, vue.artefact);
      if (!a) return non('artefact_inconnu', `L’affichage « ${vue.artefact} » n’existe pas.`, 'vue.artefact');
      const faute = a.manifeste.reglages ? fauteDeSchema(a.manifeste.reglages, vue.reglages) : Object.keys(vue.reglages).length > 0 ? 'cet affichage n’a pas de réglage' : null;
      if (faute) return non('reglages_invalides', `Les réglages de « ${a.manifeste.nom} » ne vont pas : ${faute}.`, 'vue.reglages');
      const tenu = etatTenu(a.manifeste, de(etat.artefacts, vue.artefact));
      if (tenu !== de(etat.artefacts, vue.artefact)) ecarts.push(poser(`/artefacts/${segment(vue.artefact)}`, tenu));
      break;
    }
    case 'outil': {
      const rendu = rendreOutil(p, vue.module, vue.reglages);
      if ('faute' in rendu) return non(rendu.code, REFUS_VUE_OUTIL[rendu.code], 'vue');
      break;
    }
    default:
  }
  const cree = ecarts.some((e) => e.chemin.startsWith('/artefacts/'));
  if (vue.genre === 'portrait' || vue.genre === 'artefact' || vue.genre === 'outil') {
    if (etat.ecran.garde === null) ecarts.push(poser('/ecran/garde', ecranActuel(etat)));
  } else if (vue.genre !== 'rien') ecarts.push(poser('/ecran/garde', null));
  // One episode at a time on their screen: shown as the whole view, it takes the place of the order that was laid over it.
  if (posee.genre === 'episode') ecarts.push(...retirerOrdres('/ecran/calques', etat.ecran.calques));
  return { ecarts: [...ecarts, poser('/ecran/vue', posee)], ...(cree ? { cree } : {}) };
}

/**
 * Lays or removes a layer (§ 8.1). While the screen before is kept, the layer follows it: an alert that goes off during a
 * portrait is still there when the picture comes back. The KEY of a layer is read by the players' screen.
 *
 * The players see ONE episode at a time: an order that is laid takes the place of the one before it, whatever its key, and of
 * an episode shown as the whole view. It is all in the same entry: one undo gives the order before back.
 */
export function calquer(p: PreparationFil, etat: EtatFil, calque: string, pose: Calque | null, depuis?: string): Fait {
  if (de(etat.participants, calque) !== undefined || de(etat.episodes, calque) !== undefined) {
    return non('calque_interdit', 'Le nom d’un calque se lit sur l’écran des joueurs : il ne nomme ni un participant ni un épisode.', 'calque');
  }
  let posee = pose;
  if (pose?.genre === 'compteur') {
    const c = compteurMontrable(p, pose.sur, depuis);
    if ('refus' in c) return c;
    posee = { ...pose, sur: c.cle };
  } else if (pose?.genre === 'suivi') {
    const s = elementDe(p, 'suivi', pose.suivi, depuis);
    if (!s) return non('suivi_inconnu', `Le suivi « ${pose.suivi} » n’est pas dans la préparation.`, 'pose.suivi');
    posee = { ...pose, suivi: s.cle };
  } else if (pose?.genre === 'episode') {
    const k = episodeDe(p, etat, pose.episode, depuis);
    if (k === undefined) return non('episode_inconnu', `L’épisode « ${pose.episode} » n’est pas dans la séance.`, 'pose.episode');
    posee = { ...pose, episode: k };
  }
  const ecarts: Ecart[] = [];
  for (const [ou, ecran] of [['/ecran', etat.ecran], ['/ecran/garde', etat.ecran.garde]] as const) {
    if (ecran === null) continue;
    if (posee?.genre === 'episode') {
      ecarts.push(...retirerOrdres(`${ou}/calques`, ecran.calques, calque));
      if (ecran.vue.genre === 'episode') ecarts.push(poser(`${ou}/vue`, { genre: 'rien' }));
    }
    const chemin = `${ou}/calques/${segment(calque)}`;
    ecarts.push(posee === null ? poser(chemin) : poser(chemin, posee));
  }
  return { ecarts };
}

/** The gain a scene prepared for a sound, else none (0 dB). */
const gainPrepare = (p: PreparationFil, scene: string | null, son: string, lecture: LectureSon): number => {
  const sons = (s: SceneLue): SonPrepare | undefined => s.sons?.find((x) => x.cle === son && x.lecture === lecture);
  const ici = p.scenes.find((s) => s.cle === scene);
  return (ici && sons(ici))?.gain_db ?? 0;
};

/**
 * Changes the sound ASKED (§ 8.1): nothing plays here. A one-shot sound leaves no state: it goes in the orders of the entry.
 * `scene`: the scene whose prepared gain holds when none is given.
 */
export function sonner(p: PreparationFil, etat: EtatFil, d: { lecture: LectureSon; son: string; actif?: boolean | undefined; gain_db?: number | undefined }, scene: string | null = etat.scene): Fait {
  const arrete = d.actif === false;
  if (!arrete && absent(p, d.son)) return non('son_absent', `Le son « ${d.son} » n’existe pas.`, 'son');
  if (d.lecture === 'bruitage') {
    if (arrete) return non('bruitage_sans_arret', 'Un bruitage part une fois : il ne s’arrête pas d’ici.', 'actif');
    return { ecarts: [], ordres: [{ genre: 'son', donnees: { son: d.son, ...(d.gain_db === undefined ? {} : { gain_db: d.gain_db }) } }] };
  }
  const gain_db = d.gain_db ?? gainPrepare(p, scene, d.son, d.lecture);
  if (d.lecture === 'fond') return { ecarts: [arrete ? poser(`/son/fonds/${segment(d.son)}`) : poser(`/son/fonds/${segment(d.son)}`, { gain_db })] };
  // Stopping a music that no longer plays must not stop the one that does.
  if (arrete) return { ecarts: etat.son.musique?.son === d.son ? [poser('/son/musique', null)] : [] };
  return { ecarts: [poser('/son/musique', { son: d.son, gain_db })] };
}

/** Stops the music, the backgrounds, or both (§ 7.4). */
export const couperSons = (lectures: readonly ('musique' | 'fond')[] = ['musique', 'fond']): Fait => ({
  ecarts: [...(lectures.includes('musique') ? [poser('/son/musique', null)] : []), ...(lectures.includes('fond') ? [poser('/son/fonds', {})] : [])],
});

/** Moves a tracker to a stage (§ 7.3). What the stage does to each participant is shown, never applied. */
export function avancer(p: PreparationFil, suivi: string, jalon: string, depuis?: string): Fait {
  const s = elementDe(p, 'suivi', suivi, depuis);
  if (!s) return non('suivi_inconnu', `Le suivi « ${suivi} » n’est pas dans la préparation.`, 'suivi');
  const j = elementDe(p, 'jalon', jalon, depuis);
  if (!j || elementDe(p, 'suivi', j.donnees.suivi, j.cle)?.cle !== s.cle) return non('jalon_inconnu', `« ${jalon} » n’est pas une étape de « ${s.donnees.titre} ».`, 'jalon');
  return { ecarts: [poser(`/suivis/${segment(s.cle)}`, { jalon: j.cle })] };
}

/** Adds to a counter or sets it (§ 7.3), between 0 and its maximum. */
export function compter(p: PreparationFil, etat: EtatFil, d: { sur: string; delta?: number | undefined; valeur?: number | undefined; participant?: string | undefined }, depuis?: string): Fait {
  const c = elementDe(p, 'compteur', d.sur, depuis);
  if (!c) return non('compteur_inconnu', `Le compteur « ${d.sur} » n’est pas dans la préparation.`, 'sur');
  const { nom, max, pour, sauf } = c.donnees;
  if ((pour === 'participant') !== (d.participant !== undefined)) {
    return pour === 'participant' ? non('participant_requis', `« ${nom} » se compte par personne : il faut dire pour qui.`, 'participant')
      : non('participant_de_trop', `« ${nom} » est le même pour tous.`, 'participant');
  }
  if (d.participant !== undefined) {
    if (de(etat.participants, d.participant) === undefined) return non('participant_inconnu', `« ${d.participant} » n’est pas dans la séance.`, 'participant');
    const exempte = sauf?.find((s) => s.participant === d.participant);
    if (exempte) return non('participant_exempte', `« ${nom} » ne compte pas pour cette personne : ${exempte.mot}.`, 'participant');
  }
  if (d.valeur !== undefined && (d.valeur < 0 || (max !== undefined && d.valeur > max))) {
    return non('valeur_hors_bornes', `« ${nom} » va de 0 ${max === undefined ? 'en montant' : `à ${max}`}.`, 'valeur');
  }
  const base = `/compteurs/${segment(c.cle)}`;
  const range = de(etat.compteurs, c.cle);
  const depart = d.valeur ?? Math.min(max ?? Infinity, Math.max(0, d.delta!));
  if (!range) return { ecarts: [poser(base, d.participant === undefined ? { valeur: depart, par: {} } : { valeur: 0, par: { [d.participant]: depart } })], cree: true };
  const chemin = d.participant === undefined ? `${base}/valeur` : `${base}/par/${segment(d.participant)}`;
  if (d.participant !== undefined && de(range.par, d.participant) === undefined) return { ecarts: [poser(chemin, depart)], cree: true };
  return { ecarts: [d.valeur !== undefined ? poser(chemin, d.valeur) : { espace: 'fil', chemin, g: 'nombre', delta: d.delta!, bornes: [0, max ?? null] }] };
}

/** A partial change of the state of a display, and its plugs (§ 7.7). A plugged field is no longer written by hand. */
export function reglerArtefact(p: PreparationFil, etat: EtatFil, d: { artefact: string; etat?: Record<string, unknown> | undefined; branches?: Record<string, Branche | null> | undefined }, depuis?: string): Fait {
  const a = artefactDe(p, d.artefact);
  if (!a) return non('artefact_inconnu', `L’affichage « ${d.artefact} » n’existe pas.`, 'artefact');
  const m = a.manifeste;
  const range = de(etat.artefacts, d.artefact);
  const avant = etatTenu(m, range);
  const branches: Record<string, Branche> = { ...avant.branches };
  const ecritures: [string, Branche | null][] = [];
  for (const [champ, b] of Object.entries(d.branches ?? {})) {
    if (!m.branchables?.includes(champ)) return non('champ_non_branchable', `« ${champ} » ne se branche pas dans « ${m.nom} ».`, `branches.${champ}`);
    let posee = b;
    if (b !== null && 'compteur' in b) {
      const c = compteurMontrable(p, b.compteur, depuis);
      if ('refus' in c) return c;
      posee = { compteur: c.cle };
    } else if (b !== null) {
      const k = episodeDe(p, etat, b.episode, depuis);
      if (k === undefined) return non('episode_inconnu', `L’épisode « ${b.episode} » n’est pas dans la séance.`, `branches.${champ}.episode`);
      const module = moduleDe(p, de(etat.episodes, k)?.module ?? '');
      if (module && de(module.publie, b.donnee) === undefined) return non('donnee_inconnue', `Cet épisode ne publie pas « ${b.donnee} ».`, `branches.${champ}.donnee`);
      posee = { episode: k, donnee: b.donnee };
    }
    if (posee === null) delete branches[champ]; else branches[champ] = posee;
    ecritures.push([champ, posee]);
  }
  const change = Object.entries(d.etat ?? {});
  for (const [champ] of change) if (de(branches, champ) !== undefined) return non('champ_branche', `« ${champ} » suit la séance : débranchez-le pour l’écrire à la main.`, `etat.${champ}`);
  const apres = { ...avant.etat, ...d.etat };
  if (change.length > 0) {
    const faute = m.etat ? fauteDeSchema(m.etat, apres) : 'cet affichage n’a pas d’état';
    if (faute) return non('etat_invalide', `« ${m.nom} » refuse ce changement : ${faute}.`, 'etat');
  }
  const base = `/artefacts/${segment(d.artefact)}`;
  // Never written yet, or no longer as its manifest wants it: written whole.
  if (avant !== range) return { ecarts: [poser(base, { etat: apres, branches })], cree: true };
  return { ecarts: [
    ...change.map(([champ, v]) => poser(`${base}/etat/${segment(champ)}`, v)),
    ...ecritures.map(([champ, b]) => (b === null ? poser(`${base}/branches/${segment(champ)}`) : poser(`${base}/branches/${segment(champ)}`, b))),
  ] };
}

/** One effect of the core on the thread. */
function unEffet(p: PreparationFil, etat: EtatFil, e: Effet, depuis: string, scene: string | null): Fait {
  switch (e.effet) {
    case 'montrer': return montrer(p, etat, e.vue, depuis);
    case 'calque': return calquer(p, etat, e.calque, e.pose, depuis);
    case 'son': return sonner(p, etat, e, scene);
    case 'sons_couper': return couperSons(e.lectures);
    case 'artefact': return reglerArtefact(p, etat, e, depuis);
    case 'compteur': return compter(p, etat, e, depuis);
    case 'jalon': return avancer(p, e.suivi, e.jalon, depuis);
  }
}

// ---- A list of effects.

/** An effect that was skipped: its rank in the list, its name, and why. It is written in the entry (§ 7.4). */
export interface EffetSaute { rang: number; effet: string; raison: string }
/** What a list of effects gives. */
export interface EffetsJoues { ecarts: Ecart[]; ordres: Ordre[]; sautes: EffetSaute[]; cree: boolean }

/** An entry carries sixteen orders at most (`schemaEntree`). */
const MAX_ORDRES = 16;
const surLEcran = (e: Ecart): boolean => e.espace === 'fil' && (e.chemin === '/ecran' || e.chemin.startsWith('/ecran/'));

/**
 * Plays a list of effects, one after the other, each on what the one before left (§ 7.4). What cites something absent is
 * skipped and said: it never keeps a scene from being launched.
 *
 * `depuis` is the key of the action. `sansEcran` leaves what the players look at alone. `scene` is the scene the prepared
 * gains are read in.
 */
export function jouerEffets(p: PreparationFil, l: Lecture<unknown>, effets: readonly unknown[], o: { depuis: string; sansEcran?: boolean; scene?: string | null }): EffetsJoues {
  const travail = new Map<string, unknown>();
  const etatDe = <T,>(espace: string): T | undefined => (travail.has(espace) ? travail.get(espace) : l.etat(espace)) as T | undefined;
  const lu: Lecture<unknown> = { ...l, etat: etatDe };
  const out: EffetsJoues = { ecarts: [], ordres: [], sautes: [], cree: false };
  for (const [rang, brut] of effets.entries()) {
    const nom = String((brut as { effet?: unknown } | null)?.effet ?? '');
    const sauter = (raison: string): void => { out.sautes.push({ rang, effet: nom, raison }); };
    let fait: Fait;
    if ((EFFETS_SOCLE as readonly string[]).includes(nom)) {
      if (o.sansEcran && (nom === 'montrer' || nom === 'calque')) continue;
      const e = schemaEffet.safeParse(brut);
      if (!e.success) { sauter('Cet effet ne se lit pas.'); continue; }
      const etat = etatDe<EtatFil>('fil')!;
      fait = unEffet(p, etat, e.data, o.depuis, o.scene ?? etat.scene);
    } else {
      const outil = p.outils?.find((x) => x.genresEffet?.some((g) => g.effet === nom));
      const genre = outil?.genresEffet?.find((g) => g.effet === nom);
      const e = genre?.schema.safeParse(brut);
      if (!outil || !genre || !e?.success) { sauter(genre ? 'Cet effet ne se lit pas.' : 'Aucun outil actif ne connaît cet effet.'); continue; }
      const { ecarts, ordres } = genre.appliquer({ ...lu, systeme: outil.systeme }, e.data);
      fait = { ecarts: o.sansEcran ? ecarts.filter((x) => !surLEcran(x)) : ecarts, ...(ordres ? { ordres } : {}) };
    }
    if ('refus' in fait) { sauter(fait.refus.raison); continue; }
    if (out.ordres.length + (fait.ordres?.length ?? 0) > MAX_ORDRES) { sauter('Trop de bruitages d’un coup.'); continue; }
    const essai = new Map<string, unknown>();
    const refuse = fait.ecarts.some((x) => {
      const doc = essai.has(x.espace) ? essai.get(x.espace) : etatDe(x.espace);
      const r = doc === undefined ? { impossible: '' } : appliquerEcart(doc, x);
      if ('impossible' in r) return true;
      essai.set(x.espace, r.doc);
      return false;
    });
    if (refuse) { sauter('Cet effet ne s’applique pas à l’état de la séance.'); continue; }
    for (const [espace, doc] of essai) travail.set(espace, doc);
    out.ecarts.push(...fait.ecarts);
    out.ordres.push(...(fait.ordres ?? []));
    if (fait.cree) out.cree = true;
  }
  return out;
}

/** The token that names a medium in a view (§ 8.2): the short print of the salt of the session and the key of the file. */
export const jetonMedia = (sel: string, cle: string): string => `j${empreinte([sel, cle]).slice(0, 16)}`;

/** The kind of an entry of the thread. */
export const sorteFil = (nom: string): string => `${MODULE_FIL}:${nom}`;
