// What the GM reads and sets of the players' screen, worked out from the preparation, the thread and the view BUILT for the players:
// pure functions. The rules stay in the core; what steps back during the alert is what the view says (`efface`), never guessed here.
import type { DonneesSocle } from '../../../../../../src/outils/table/seance/elements';
import type { Manifeste } from '../../../../../../src/outils/table/seance/manifeste';
import { deNom, titreDeFichier } from '../../../../../../src/outils/table/seance/nommer';
import type { ElementPaquet } from '../../../../../../src/outils/table/seance/paquet';
import type { Branche, Calque, EtatFil, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { convient, type Publiee } from '../artefacts/publications';
import type { PreparationJouee } from '../donnees/port';

type Genre = 'suivi' | 'jalon' | 'compteur' | 'image';
type Element<G extends Genre> = Omit<ElementPaquet, 'donnees'> & { donnees: DonneesSocle[G] };
const elements = <G extends Genre>(p: PreparationJouee, genre: G): Element<G>[] => p.elements.filter((e) => e.genre === genre) as unknown as Element<G>[];
const de = <T,>(o: Readonly<Record<string, T>> | undefined, cle: string): T | undefined => (o !== undefined && Object.hasOwn(o, cle) ? o[cle] : undefined);

/** A key made readable, for what nothing names. */
const nomDeCle = (cle: string): string => {
  const mots = cle.slice(cle.lastIndexOf('.') + 1).replace(/[-_]+/g, ' ').trim();
  return mots.charAt(0).toUpperCase() + mots.slice(1);
};

/** A picture no element names: its file read as a title, else its key. */
const nomDImage = (p: PreparationJouee, cle: string): string => {
  const f = p.scenes.flatMap((s) => s.fichiers).find((x) => x.cle === cle);
  return f ? titreDeFichier(f.nom) : nomDeCle(cle);
};

/** The manifest of a display, as the preparation brings it. */
export const manifesteDe = (p: PreparationJouee, cle: string): Manifeste | undefined => p.artefacts.find((a) => a.cle === cle)?.manifeste as unknown as Manifeste | undefined;

// ───────────────────────────────────────────────────────────── what they see, in words

function direFond(p: PreparationJouee, fil: EtatFil, vue: VueTable): string | null {
  const demandee = fil.ecran.vue;
  if (vue.vue.genre === 'rien') return demandee.genre === 'rien' ? null : 'le ciel (rien d’autre ne peut être montré)';
  switch (demandee.genre) {
    case 'rien': return null;
    case 'image': return demandee.titre ?? elements(p, 'image').find((e) => e.donnees.fichier === demandee.image)?.donnees.titre ?? nomDImage(p, demandee.image);
    case 'portrait': {
      const nom = demandee.participant === undefined ? undefined : (de(fil.participants, demandee.participant) ?? Object.values(fil.participants).find((x) => x.pid === demandee.participant))?.nom;
      return `le portrait ${deNom(nom ?? (demandee.fiche ?? '').split('-').map(nomDeCle).join(' '))}`;
    }
    case 'titre': return `« ${demandee.texte} »`;
    case 'compteur': return vue.vue.genre === 'compteur' ? vue.vue.nom : nomDeCle(demandee.sur);
    case 'carte': return 'le ciel : la carte ne se montre pas encore ici';
    case 'episode': return de(fil.episodes, demandee.episode)?.titre ?? nomDeCle(demandee.episode);
    case 'outil': return vue.vue.genre === 'outil' ? vue.vue.nom : null;
    case 'artefact': return manifesteDe(p, demandee.artefact)?.nom ?? nomDeCle(demandee.artefact);
  }
}

/** What the players see, in one line; `null` when nothing is shown to them. What steps back is not in it: they do not see it. */
export function direVue(p: PreparationJouee, fil: EtatFil, vue: VueTable): string | null {
  const calques = Object.entries(vue.calques).filter(([cle]) => !vue.efface.includes(cle)).map(([cle, c]) => {
    switch (c.genre) {
      case 'suivi': case 'compteur': return c.nom;
      case 'alerte': return 'l’alerte';
      case 'annonce': return 'une annonce';
      case 'episode': { const pose = de(fil.ecran.calques, cle); return (pose?.genre === 'episode' ? de(fil.episodes, pose.episode)?.titre : undefined) ?? 'l’ordre de jeu'; }
    }
  });
  const tout = [direFond(p, fil, vue), ...calques].filter((x) => x !== null);
  const phrase = tout.join(' + ');
  return phrase === '' ? null : phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

/** The state of the preview (`EtatEcranRegie`). Whether a screen is plugged is not known to the page: the caller says it when it does. */
export const etatDeLEcran = (vue: VueTable, branche = true): 'montre' | 'rien' | 'alerte' | 'debranche' => {
  if (!branche) return 'debranche';
  if (Object.values(vue.calques).some((c) => c.genre === 'alerte')) return 'alerte';
  return vue.vue.genre === 'rien' && Object.keys(vue.calques).length === 0 ? 'rien' : 'montre';
};

// ───────────────────────────────────────────────────────────── the rows of the enlarged view

/** What each row shares: the key of its layer (the one laid, or the one it would take), whether it is laid, why it steps back. */
interface Commun { cle: string; nom: string; pose: boolean; retrait: string | null; calque: Calque }
export type Rangee =
  | (Commun & { genre: 'suivi'; suivi: string; jalons: { cle: string; nom: string }[]; /** Its stage now; −1: none yet. */ rang: number })
  | (Commun & { genre: 'compteur'; sur: string; valeur: number; max: number | null; parPersonne: boolean })
  | (Commun & { genre: 'episode' })
  | (Commun & { genre: 'alerte' });

/** The reason a layer steps back, in the words of `retraits` (`vue.ts`), which is not imported: it brings the whole core into the page. */
export const RETRAITS = { suivi: 'S’efface pendant l’alerte.', compteur: 'S’efface : l’alarme a sonné, on se bat.' } as const;

/**
 * The layers the GM may lay now, one row each: the trackers and the counters of the scene under way (those of no scene too), the running
 * episodes, the alert; and any layer already laid, wherever it comes from, so that it can always be taken off.
 */
export function rangees(p: PreparationJouee, fil: EtatFil, vue: VueTable): Rangee[] {
  const section = p.scenes.find((s) => s.cle === fil.scene)?.section ?? null;
  const ici = (e: { section: string | null }): boolean => e.section === null || e.section === section;
  const poses = Object.entries(fil.ecran.calques);
  const commun = (calque: Calque, nom: string, defaut: string, meme: (c: Calque) => boolean): Commun => {
    const cle = poses.find(([, c]) => meme(c))?.[0];
    const retrait = cle !== undefined && vue.efface.includes(cle) && (calque.genre === 'suivi' || calque.genre === 'compteur') ? RETRAITS[calque.genre] : null;
    return { cle: cle ?? defaut, nom, pose: cle !== undefined, retrait, calque };
  };
  const out: Rangee[] = [];
  for (const e of elements(p, 'suivi')) {
    const r = commun({ genre: 'suivi', suivi: e.cle }, e.donnees.titre, e.cle, (c) => c.genre === 'suivi' && c.suivi === e.cle);
    if (!r.pose && !(e.donnees.scenes ? fil.scene !== null && e.donnees.scenes.includes(fil.scene) : ici(e))) continue;
    const jalons = elements(p, 'jalon').filter((j) => j.donnees.suivi === e.cle).sort((a, b) => a.position - b.position).map((j) => ({ cle: j.cle, nom: j.donnees.nom }));
    out.push({ ...r, genre: 'suivi', suivi: e.cle, jalons, rang: jalons.findIndex((j) => j.cle === de(fil.suivis, e.cle)?.jalon) });
  }
  for (const e of elements(p, 'compteur')) {
    if (!e.donnees.aux_joueurs) continue;
    const r = commun({ genre: 'compteur', sur: e.cle }, e.donnees.nom, e.cle, (c) => c.genre === 'compteur' && c.sur === e.cle);
    if (!r.pose && !ici(e)) continue;
    out.push({ ...r, genre: 'compteur', sur: e.cle, valeur: de(fil.compteurs, e.cle)?.valeur ?? 0, max: e.donnees.max ?? null, parPersonne: e.donnees.pour === 'participant' });
  }
  const enCours = Object.entries(fil.episodes).filter(([, e]) => e.statut === 'en_cours');
  for (const [cle, e] of enCours) out.push({ ...commun({ genre: 'episode', episode: cle }, e.titre, enCours.length === 1 ? 'ordre' : `ordre-${cle}`, (c) => c.genre === 'episode' && c.episode === cle), genre: 'episode' });
  out.push({ ...commun({ genre: 'alerte', teinte: 'rouge' }, 'Alerte', 'alerte', (c) => c.genre === 'alerte'), genre: 'alerte' });
  return out;
}

/** The announcement on the screen: its layer and its text, `null` when there is none. */
export function annonceDe(fil: EtatFil): { cle: string; texte: string } | null {
  for (const [cle, c] of Object.entries(fil.ecran.calques)) if (c.genre === 'annonce') return { cle, texte: c.texte };
  return null;
}

// ───────────────────────────────────────────────────────────── the settings of a display

/** One field of the state of a display the GM may set by hand, from its schema in the manifest. */
export interface ChampArtefact {
  champ: string;
  nom: string;
  valeur: unknown;
  /** Never sent to the players (`reserve_mj`). */
  reserve: boolean;
  forme: { genre: 'nombre'; min: number; max: number } | { genre: 'choix'; valeurs: string[] } | { genre: 'oui_non' } | { genre: 'texte'; max: number } | { genre: 'lu' };
  /** What it follows, `null` when it follows nothing. A field that follows something is not set by hand. */
  suit: { branche: Branche; nom: string } | null;
  /** What it may follow: the counters shown to the players, for a field that takes a number, and what the episodes publish in its shape. */
  sources: { branche: Branche; nom: string }[];
}

/** A key of the schema as words: `points_restants`, « Points restants ». A `title` of the schema wins. */
const nomDuChamp = (champ: string, schema: Record<string, unknown>): string => (typeof schema.title === 'string' && schema.title !== '' ? schema.title : nomDeCle(champ));

/**
 * The state of a display for the copy of the GM, the reserved fields included. The thread holds what was set by hand; what follows a
 * datum is read in the view built for the players, which resolved it.
 */
export function etatPourLeMj(manifeste: Manifeste, range: EtatFil['artefacts'][string] | undefined, vue: VueTable['vue']): Record<string, unknown> {
  const base = range?.etat ?? { ...manifeste.etat_depart };
  const suivis = Object.keys(range?.branches ?? {});
  const vus = vue.genre === 'artefact' ? vue.etat : {};
  return { ...base, ...Object.fromEntries(suivis.filter((c) => Object.hasOwn(vus, c)).map((c) => [c, vus[c]])) };
}

/** The fields of a state in the order their author gave: the LIST `ordre` the deposit writes. An object comes out of the bridge of the app sorted. */
function enOrdre({ properties, ordre }: NonNullable<Manifeste['etat']>): [string, Record<string, unknown>][] {
  const rangs = Array.isArray(ordre) ? ordre : [];
  const rang = (champ: string): number => { const i = rangs.indexOf(champ); return i < 0 ? rangs.length : i; };
  return Object.entries(properties).sort(([a], [b]) => rang(a) - rang(b));
}

/**
 * The settings of a display, one a field of its state. What no key can set (a list, an object) is only read. `publiees` is what the
 * modules of the session publish (`usePublications`): a field may follow those of an episode under way, or of the scene.
 */
export function champsDe(p: PreparationJouee, fil: EtatFil, cle: string, vue: VueTable['vue'], publiees: readonly Publiee[] = []): ChampArtefact[] {
  const m = manifesteDe(p, cle);
  if (!m?.etat) return [];
  const range = de(fil.artefacts, cle);
  const etat = etatPourLeMj(m, range, vue);
  const compteurs = elements(p, 'compteur').filter((e) => e.donnees.aux_joueurs && e.donnees.pour === 'tous');
  const nomDeDonnee = (episode: string, donnee: string): string => `${de(fil.episodes, episode)?.titre ?? nomDeCle(episode)} (${nomDeCle(donnee)})`;
  const suivables = Object.entries(fil.episodes).filter(([, e]) => e.statut === 'en_cours' || (e.scene !== null && e.scene === fil.scene))
    .flatMap(([episode, e]) => publiees.filter((d) => d.module === e.module).map((d) => ({ ...d, episode })));
  return enOrdre(m.etat).map(([champ, schema]) => {
    const branche = de(range?.branches, champ);
    const nombre = schema.type === 'integer' || schema.type === 'number';
    const borne = (v: unknown, defaut: number): number => (typeof v === 'number' ? v : defaut);
    const forme: ChampArtefact['forme'] = Array.isArray(schema.enum) && schema.enum.length > 0 && schema.enum.every((v) => typeof v === 'string')
      ? { genre: 'choix', valeurs: schema.enum as string[] }
      : nombre ? { genre: 'nombre', min: borne(schema.minimum, 0), max: borne(schema.maximum, 999) }
        : schema.type === 'boolean' ? { genre: 'oui_non' }
          : schema.type === 'string' ? { genre: 'texte', max: borne(schema.maxLength, 500) } : { genre: 'lu' };
    return {
      champ, nom: nomDuChamp(champ, schema), valeur: etat[champ], reserve: m.reserve_mj?.includes(champ) === true, forme,
      suit: branche === undefined ? null : {
        branche,
        nom: 'compteur' in branche ? elements(p, 'compteur').find((e) => e.cle === branche.compteur)?.donnees.nom ?? nomDeCle(branche.compteur) : nomDeDonnee(branche.episode, branche.donnee),
      },
      sources: !m.branchables?.includes(champ) ? [] : [
        ...(nombre ? compteurs.map((e) => ({ branche: { compteur: e.cle }, nom: e.donnees.nom })) : []),
        ...suivables.filter((d) => convient(schema, d.schema)).map((d) => ({ branche: { episode: d.episode, donnee: d.donnee }, nom: nomDeDonnee(d.episode, d.donnee) })),
      ],
    };
  });
}
