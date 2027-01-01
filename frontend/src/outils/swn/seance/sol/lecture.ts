// What the screen of the fight on the ground reads of a session: the fights, who is in one, in which order, what waits for the GM.
// Pure. The rules are those of the module (`src/outils/swn/seance/sol.ts`): this file asks them, it decides nothing.
import type { CommandeEnvoyee, Lecture, Proposition } from '../../../../../../src/outils/table/seance/contrat';
import { GENRE_RENCONTRE, type LigneRencontre, type Rencontre } from '../../../../../../src/outils/swn/seance/elements-sol';
import type { Fiche } from '../../../../../../src/outils/swn/personnages/types';
import { CAPACITES, type EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import { MOTIF_DES_PROFIL } from '../../../../../../src/outils/swn/seance/types-profil';
import { debout, empechement, membresDe, profilEnJeu, type EtatPnj } from '../../../../../../src/outils/swn/seance/pnj';
import {
  CLE_SOL, defenseUtilisee, defensesDe, estPj, ordreDe, peutJouer, pnjEnCombat, quiSuit, reglementApresReaction, sol, tousDansLOrdre, type ContexteSol, type Defense, type EtatSol, type Tir,
} from '../../../../../../src/outils/swn/seance/sol';
import type { VueParticipant } from '../../../../../../src/outils/table/seance/entree';
import type { Jet } from '../../../../../../src/outils/table/seance/entree';
import { titreDonne } from '../../../../../../src/outils/table/seance/rangement';
import type { PreparationJouee } from '../../../table/seance/donnees/port';
import { estDite, type Journal, type LigneDite } from '../../../table/seance/journal/lecture';
import type { CampTable } from '../../../table/seance/ui';
import { PJ, etatDe, ficheDe, inventaire, nomDeCle, portraitDe, signe, type Monde } from '../entites/lecture';

/** The names of the profiles of NPC, by key. Empty while they are not read: a profile is then named by its key. */
export type Profils = Readonly<Record<string, { nom: string; resume?: string }>>;
export type LectureSol = Lecture<ContexteSol>;

const de = <T>(o: Readonly<Record<string, T>> | undefined, cle: string): T | undefined => (o && Object.hasOwn(o, cle) ? o[cle] : undefined);
export const espaceDe = (episode: string): string => `episode:${episode}`;
const SANS_CATALOGUE = { personnages: { catalogue: { version: '', natures: {} }, reglages: {} } } as unknown as ContexteSol;

/** The reading the functions of the module ask, on what the page holds. */
export function lectureDe(m: Monde, profils: Profils = {}): LectureSol {
  return {
    etat: <T>(espace: string) => (espace === 'fil' ? m.fil : de(m.etats, espace)?.etat) as T | undefined,
    espaces: (prefixe) => Object.keys(m.etats).filter((e) => e.startsWith(prefixe)),
    element: () => undefined,
    participant: (cle) => de(m.fil.participants, cle),
    systeme: { ...(m.ctx ?? SANS_CATALOGUE), profils: profils as unknown as ContexteSol['profils'] },
  } as LectureSol;
}
export const etatSol = (m: Monde, episode: string): EtatSol | null => {
  const lu = de(m.etats, espaceDe(episode));
  return lu?.module === CLE_SOL ? (lu.etat as EtatSol) : null;
};
export const nomDe = (m: Pick<Monde, 'fil'>, cle: string): string => de(m.fil.participants, cle)?.nom ?? nomDeCle(cle.split('.').at(-1)!);

// ───────────────────────────────────────────────────────────── the pictures

const plat = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** A picture of the preparation: the file of that key, else one that bears that name. */
function image(p: PreparationJouee, cle: string | undefined, nom: string): string | null {
  const f = [...p.scenes.flatMap((s) => s.fichiers), ...(p.fichiers ?? [])];
  return (f.find((x) => x.cle === cle) ?? f.find((x) => plat(x.nom) === plat(nom)))?.media ?? null;
}

// ───────────────────────────────────────────────────────────── the fights

export type StatutCombat = 'prepare' | 'preparation' | 'cours' | 'fini';
export interface Adversaire { cle: string; nom: string; media: string | null; camp: CampTable; nombre: number }
/** One fight of the list, on the ground or between ships: prepared for the session, or opened (its episode). */
export interface Combat {
  genre: 'sol' | 'espace';
  /** Unique in the list. */
  cle: string;
  /** The element of preparation it is born of; `null` for an improvised one. */
  element: string | null;
  /** The episode, once opened. */
  episode: string | null;
  titre: string;
  /** The scene it belongs to, and its rank from 1. */
  scene: { cle: string; rang: number; titre: string } | null;
  /** That scene is the one in play. */
  ici: boolean;
  statut: StatutCombat;
  round: number;
  /** Who plays now, when the list says it. */
  tour?: string | null;
  adversaires: Adversaire[];
}

/** What is under way first, then the scene in play, then the other scenes in their order. */
export function ranger(l: readonly Combat[]): Combat[] {
  const enCours = (c: Combat): number => (c.statut === 'cours' ? 0 : c.ici ? 1 : 2);
  return l.map((c, i) => ({ c, i })).sort((a, b) => enCours(a.c) - enCours(b.c) || (a.c.ici && b.c.ici ? RANG_STATUT[a.c.statut] - RANG_STATUT[b.c.statut] : 0) || (a.c.scene?.rang ?? 99) - (b.c.scene?.rang ?? 99) || a.i - b.i).map((x) => x.c);
}
const RANG_STATUT: Record<StatutCombat, number> = { cours: 0, preparation: 1, prepare: 2, fini: 3 };
/** The scene a fight belongs to, with its rank. */
export function sceneDuCombat({ preparation: { scenes } }: Pick<Monde, 'preparation'>, cle: string | null | undefined): Combat['scene'] {
  const i = scenes.findIndex((s) => s.cle === cle);
  return i < 0 ? null : { cle: scenes[i]!.cle, rang: i + 1, titre: scenes[i]!.titre };
}
/** The number of a fight played anew: `<key>.2`. */
const reprise = (cle: string, element: string): number => (cle === element ? 1 : Number(cle.slice(element.length + 1)) || 0);

/**
 * Every fight on the ground of the session: what is under way first, then the scene in play, then the other scenes in their order.
 * A prepared fight is one line, the last time it was opened; another time still under way keeps its own.
 */
export function combatsDe(m: Monde, profils: Profils = {}): Combat[] {
  const { scenes, elements } = m.preparation;
  const sceneDe = (cle: string | null | undefined): Combat['scene'] => sceneDuCombat(m, cle);
  const l = lectureDe(m, profils);
  const ouvert = (episode: string): Combat => {
    const e = m.fil.episodes[episode]!;
    const etat = etatSol(m, episode);
    return {
      genre: 'sol', cle: episode, element: e.element, episode, titre: e.titre, scene: sceneDe(e.scene), ici: e.scene !== null && e.scene === m.fil.scene,
      statut: e.statut === 'fini' ? 'fini' : etat?.phase === 'cours' ? 'cours' : 'preparation', round: etat?.round ?? 0,
      adversaires: etat ? tousDansLOrdre(l, etat).filter((c) => !estPj(l, c)).map((c) => { const x = combattantDe(m, l, etat, c); return { cle: c, nom: x.nom, media: x.media, camp: x.camp, nombre: x.effectif }; }) : [],
    };
  };
  const episodes = Object.entries(m.fil.episodes).filter(([, e]) => e.module === CLE_SOL).map(([cle]) => cle);
  const out: Combat[] = [];
  const vus = new Set<string>();
  for (const x of elements.filter((e) => e.genre === GENRE_RENCONTRE).sort((a, b) => a.position - b.position)) {
    const siens = episodes.filter((c) => m.fil.episodes[c]!.element === x.cle).sort((a, b) => reprise(b, x.cle) - reprise(a, x.cle));
    siens.forEach((c) => vus.add(c));
    if (siens.length > 0) { out.push(...siens.filter((c, i) => i === 0 || m.fil.episodes[c]!.statut === 'en_cours').map(ouvert)); continue; }
    const d = x.donnees as unknown as Rencontre;
    const scene = sceneDe(scenes.find((s) => s.section !== null && s.section === x.section)?.cle);
    out.push({
      genre: 'sol', cle: x.cle, element: x.cle, episode: null, titre: titreDonne(m.fil, x.cle) ?? d.titre, scene, ici: scene !== null && scene.cle === m.fil.scene, statut: 'prepare', round: 0,
      adversaires: d.lignes.map((y) => { const nom = nomDeLigne(y, profils); return { cle: y.cle, nom, media: image(m.preparation, y.portrait, nom), camp: y.camp, nombre: y.nombre ?? 1 }; }),
    });
  }
  out.push(...episodes.filter((c) => !vus.has(c)).map(ouvert));
  return ranger(out);
}
export const nomDeLigne = (x: LigneRencontre, profils: Profils): string => x.nom ?? de(profils, (x.pnj ?? x.profil)!)?.nom ?? nomDeCle((x.pnj ?? x.profil)!);

/** The key of a line for a profile: what a line accepts, from what a profile is called. */
export const cleDeLigne = (profil: string): string => profil.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 40) || 'groupe';

/** The command that opens a prepared fight, and the key of its episode: its own the first time, `<key>.2` played anew. */
export function ouvrirRencontre(m: Monde, element: string): { episode: string; commande: CommandeEnvoyee } {
  let episode = element;
  for (let n = 2; Object.hasOwn(m.fil.episodes, episode) || Object.hasOwn(m.etats, espaceDe(episode)); n += 1) episode = `${element}.${n}`;
  return { episode, commande: { sorte: 'table/socle:episode_creer', forme: 1, donnees: { cle: episode, module: CLE_SOL, element } } };
}
/** The command that opens a fight nobody prepared: the characters are in it, the GM brings the others. */
export function improviser(m: Pick<Monde, 'fil'>, titre: string, hasard: () => number = Math.random): { episode: string; commande: CommandeEnvoyee } {
  let episode: string;
  do episode = `e-${Math.floor(hasard() * 36 ** 6).toString(36).padStart(6, '0')}`; while (Object.hasOwn(m.fil.episodes, episode));
  return { episode, commande: { sorte: 'table/socle:episode_creer', forme: 1, donnees: { cle: episode, module: CLE_SOL, titre, ...(m.fil.scene === null ? {} : { scene: m.fil.scene }) } } };
}

// ───────────────────────────────────────────────────────────── who is in it

export interface Membre { cle: string; numero: number; pv: number; fuite: boolean }
/** Someone of the fight, or a squad: ONE of them, whatever its number. The figures are the GM's. */
export interface Combattant {
  cle: string;
  nom: string;
  pj: boolean;
  camp: CampTable;
  media: string | null;
  /** `null`: the sheet cannot be computed. */
  ca: number | null;
  /** What is left; for a squad, all who stand together. */
  pv: number;
  pvMax: number;
  membres: Membre[];
  debout: number;
  effectif: number;
  /** At 0, or nobody standing. */
  hors: boolean;
  vue: VueParticipant;
  init: number | null;
  /** « dé 5, +1 », « 1d8 +1 » before it is rolled, « réglée à la main ». */
  initDite: string;
  /** What their sheet adds to the die. */
  initBonus: number;
}
export function combattantDe(m: Monde, l: LectureSol, etat: EtatSol, cle: string): Combattant {
  const ligne = de(etat.lignes, cle);
  const nom = nomDe(m, cle);
  const commun = { cle, nom, media: (ligne?.portrait === undefined ? null : image(m.preparation, ligne.portrait, nom)) ?? portraitDe(m, cle), vue: ligne?.vue ?? 'cache' as const, init: ligne?.init ?? null };
  const dire = (bonus: number): string => {
    if (commun.init === null) return `1d8${bonus === 0 ? '' : ` ${signe(bonus)}`}`;
    return ligne!.de === null ? 'réglée à la main' : `dé ${ligne!.de}${commun.init === ligne!.de ? '' : `, ${signe(commun.init - ligne!.de)}`}`;
  };
  if (estPj(l, cle)) {
    const pj = etatDe<EtatPj>(m, PJ, cle);
    const fiche = pj ? ficheDe(pj, m.ctx) : null;
    const pv = pj?.jeu.pv_actuels ?? 0;
    return { ...commun, pj: true, camp: 'joueurs', ca: fiche ? Number(fiche.ca) : null, pv, pvMax: pj?.derive.pv_max ?? 0, membres: [], debout: pv > 0 ? 1 : 0, effectif: 1, hors: pv === 0, initDite: dire(Number(fiche?.initiative) || 0), initBonus: Number(fiche?.initiative) || 0 };
  }
  const e = pnjEnCombat(l, cle);
  if (!e) return { ...commun, pj: false, camp: 'neutre', ca: null, pv: 0, pvMax: 0, membres: [], debout: 0, effectif: 0, hors: true, initDite: dire(0), initBonus: 0 };
  const membres = membresDe(e).map((k) => ({ cle: k, numero: Number(k.slice(1)), ...e.membres[k]! }));
  const la = debout(e);
  return {
    ...commun, pj: false, camp: e.camp, ca: profilEnJeu(e).ca, pv: la.reduce((s, k) => s + e.membres[k]!.pv, 0), pvMax: e.derive.pv_max, membres, debout: la.length, effectif: membres.length, hors: la.length === 0, initDite: dire(0), initBonus: 0,
  };
}

/**
 * The order as the band draws it: from the one who plays to the end of the round, then those of the next round; at the end, the groups
 * that take no turn any more. A character at 0 stays in their place.
 */
export function bandeDe(l: LectureSol, etat: EtatSol): { ceRound: string[]; prochain: string[]; vaincus: string[] } {
  const tous = tousDansLOrdre(l, etat);
  const i = Math.max(0, etat.courant === null ? 0 : tous.indexOf(etat.courant));
  const joue = (c: string): boolean => c === etat.courant || peutJouer(l, etat, c);
  return { ceRound: tous.slice(i).filter(joue), prochain: tous.slice(0, i).filter(joue), vaincus: tous.filter((c) => !joue(c)) };
}
/** Who plays after the one whose turn it is. */
export const suivantDe = (l: LectureSol, etat: EtatSol): string | null => quiSuit(l, etat, etat.courant)?.a ?? null;

const ORDRE_CIBLES: Record<'ennemi' | 'autres', readonly CampTable[]> = { ennemi: ['joueurs', 'allie', 'neutre', 'ennemi'], autres: ['ennemi', 'neutre', 'allie', 'joueurs'] };
/** Whom a shot may be given to: everyone, whatever the app thinks of it; the other side first, the shooter's own group last. */
export function ciblesDe(tous: readonly Combattant[], tireur: string): Combattant[] {
  const ordre = ORDRE_CIBLES[tous.find((c) => c.cle === tireur)?.camp === 'ennemi' ? 'ennemi' : 'autres'];
  return tous.map((c, i) => ({ c, i })).sort((a, b) => Number(a.c.cle === tireur) - Number(b.c.cle === tireur) || ordre.indexOf(a.c.camp) - ordre.indexOf(b.c.camp) || a.i - b.i).map((x) => x.c);
}

// ───────────────────────────────────────────────────────────── what waits for the GM

export interface TirARegler { cle: string; tir: Tir }
/** The shots to settle, those of one group with one weapon together, the latest round first. */
export function tirsARegler(etat: EtatSol): { cle: string; de: string; nom: string | null; tirs: TirARegler[] }[] {
  const groupes = new Map<string, { cle: string; de: string; nom: string | null; round: number; tirs: TirARegler[] }>();
  for (const [cle, tir] of Object.entries(etat.tirs)) {
    if (tir.regle !== null) continue;
    const g = `${tir.de} ${tir.arme} ${tir.round}`;
    const x = groupes.get(g) ?? { cle: g, de: tir.de, nom: tir.nom, round: tir.round, tirs: [] };
    x.tirs.push({ cle, tir });
    groupes.set(g, x);
  }
  const numero = (t: Tir): number => Number(t.membre?.slice(1) ?? 0);
  for (const g of groupes.values()) g.tirs.sort((a, b) => numero(a.tir) - numero(b.tir) || a.cle.localeCompare(b.cle));
  return [...groupes.values()].sort((a, b) => b.round - a.round);
}

/** The proposals of the module, read of the state. A catalogue that does not say everything hides them, it never breaks the screen. */
export function propositionsDe(l: LectureSol, episode: string): Proposition[] {
  try { return sol.propositions!(l, espaceDe(episode)); } catch { return []; }
}
/** What a character may answer a blow with, all of one blow together: declining says no to all of them. */
export interface ReponseOfferte { cle: string; nom: string; effet: Defense['effet']; prix: string; absorbe: number | string | null; commande: CommandeEnvoyee }
export function reponsesDe(etat: EtatSol, proposees: readonly Proposition[]): { tir: string; reglement: string; qui: string; de: string; degats: number; offertes: ReponseOfferte[] }[] {
  const coups = new Map<string, ReturnType<typeof reponsesDe>[number]>();
  for (const { commande, dit } of proposees) {
    const { tir, reglement, reaction } = commande.donnees as { tir: string; reglement: string; reaction: string };
    const t = commande.sorte === `${CLE_SOL}:reaction` ? etat.tirs[tir] : undefined;
    if (!t?.regle?.sur) continue;
    const { nom, effet, prix, absorbe } = dit.donnees as unknown as Pick<ReponseOfferte, 'nom' | 'effet' | 'prix'> & { absorbe?: number | string };
    const x = coups.get(tir) ?? { tir, reglement, qui: t.regle.sur, de: t.de, degats: t.regle.degats, offertes: [] };
    x.offertes.push({ cle: reaction, nom, effet, prix, absorbe: absorbe ?? null, commande });
    coups.set(tir, x);
  }
  return [...coups.values()];
}

/** The line that settled a shot under that name: what « Changer » takes the place of. */
export function ligneDuReglement(j: Pick<Journal, 'lignes'>, reglement: string): LigneDite | null {
  for (let i = j.lignes.length - 1; i >= 0; i -= 1) {
    const l = j.lignes[i]!;
    if (estDite(l) && l.compte && l.entree.sorte === `${CLE_SOL}:regler` && (l.entree.cles ?? []).includes(reglement)) return l;
  }
  return null;
}
/** The settlements a character answered and that the GM has not settled anew: what they lost is still lost. */
export const aRegleDeNouveau = (etat: EtatSol): { tir: string; reglement: string; donnees: Record<string, unknown> }[] =>
  Object.keys(etat.tirs).sort().flatMap((tir) => { const r = reglementApresReaction(etat, tir); return r && !dejaRepris(etat, tir) ? [{ tir, ...r }] : []; });
/** The settlement made anew carries the answer and what it did: it either missed, or took the least damage. */
const dejaRepris = (etat: EtatSol, tir: string): boolean => {
  const r = etat.tirs[tir]!.regle!;
  if (r.reaction === null || r.reaction.pouvoir === null) return false;
  return r.reaction.touche ? r.res === 'applique' && r.degats === r.reaction.degats : r.res === 'rate';
};
/** The entry that closed this fight: reopening it is undoing that one. */
export function ligneDeCloture(j: Pick<Journal, 'lignes'>, episode: string): LigneDite | null {
  for (let i = j.lignes.length - 1; i >= 0; i -= 1) {
    const l = j.lignes[i]!;
    if (estDite(l) && l.compte && l.entree.sorte === 'table/socle:episode_clore' && l.entree.donnees.cle === episode) return l;
  }
  return null;
}
/** Who rolled a morale that counts, in this round, with their totals; `null` for any other line. */
export function moralDuJournal(l: LigneDite): { qui: string; jets: { membre: string | null; total: number }[] } | null {
  const { sorte, donnees, jets, dit } = l.entree;
  if (!l.compte || sorte !== `${CLE_SOL}:test` || donnees.genre !== 'moral' || typeof donnees.qui !== 'string') return null;
  const r = dit?.donnees.resultats as { membre?: string; total: number }[] | undefined;
  return { qui: donnees.qui, jets: (r ?? (jets ?? []).flatMap((x: Jet) => (typeof x.total === 'number' ? [{ total: x.total }] : []))).map((x) => ({ membre: 'membre' in x ? (x.membre as string | undefined) ?? null : null, total: x.total })) };
}

// ───────────────────────────────────────────────────────────── the tablet turned to the players

/** What may be read by anyone while the tablet is turned to the players. NOTHING else: no figure, and never the name of an opponent. */
export interface Montrable {
  titre: string;
  round: number | null;
  qui: { nom: string | null; media: string | null } | null;
  suite: { cle: string; nom: string | null; media: string | null }[];
}
export function montrableDe(m: Monde, l: LectureSol, etat: EtatSol): Montrable {
  if (etat.phase === 'preparation') return { titre: 'Lancez l’initiative !', round: null, qui: null, suite: [] };
  const visage = (cle: string) => {
    const x = combattantDe(m, l, etat, cle);
    return { x, vu: x.vue !== 'cache', nom: x.pj && x.vue === 'portrait' ? x.nom : null, media: x.vue === 'portrait' ? x.media : null };
  };
  const courant = etat.courant === null ? null : visage(etat.courant);
  const montre = courant?.vu ? courant : null;
  const { ceRound, prochain } = bandeDe(l, etat);
  const suite = [...ceRound, ...prochain].filter((c) => c !== etat.courant && ordreDe(l, etat).includes(c)).map((cle) => ({ cle, v: visage(cle) }))
    // The key of someone names them: the row is keyed by rank.
    .filter(({ v }) => v.vu).map(({ v }, i) => ({ cle: String(i), nom: v.nom, media: v.media }));
  const titre = !montre ? 'À suivre' : montre.x.pj ? `C’est à ${montre.nom ?? 'quelqu’un'}` : montre.x.camp === 'allie' ? 'Un allié joue' : montre.x.camp === 'ennemi' ? 'Les adversaires jouent' : 'Quelqu’un joue';
  return { titre, round: etat.round, qui: montre ? { nom: montre.nom, media: montre.media } : null, suite };
}

// ───────────────────────────────────────────────────────────── what each one may do

/** The shot of a sheet: its name in the state, its figures, and `prete` when it is within reach. */
export interface ArmeDuPj { nom: string; toucher: number | null; degats: string; note: string | null; prete: boolean }
export function armesDuPj(m: Pick<Monde, 'ctx'>, fiche: Fiche): ArmeDuPj[] {
  return (fiche.armes as unknown as { id: string; nom: string; toucher: number | null; degats: string; etat: string; choc: string | null }[]).filter((a) => !grenadeDuCatalogue(m, a.id)).map((a) => ({
    nom: a.nom, toucher: a.toucher, degats: a.degats, prete: a.etat !== 'range', note: [a.choc && `choc ${a.choc}`, a.etat === 'range' && 'dans le sac'].filter(Boolean).join(', ') || null,
  }));
}
/** Whether an object is thrown, not shot: the catalogue marks it, or says a weapon needs no roll to hit (the rule of the module, which keeps it to itself). */
function grenadeDuCatalogue(m: Pick<Monde, 'ctx'>, id: string | null): { degats: string | null } | null {
  const d = (m.ctx?.personnages.catalogue.natures.equipement ?? []).find((x) => x.cle === id)?.donnees as Record<string, unknown> | undefined;
  if (!d || !(d.grenade === 'explosive' || d.grenade === 'paralysante' || d.grenade === 'fumigene' || (d.sans_jet === true && typeof d.degats === 'string'))) return null;
  return { degats: typeof d.degats === 'string' ? d.degats : null };
}
/** What one may put in the hands of an NPC: the weapons of the catalogue whose damage is dice, without what is thrown. */
export const armesAuCatalogue = (m: Pick<Monde, 'ctx'>): { cle: string; nom: string; degats: string }[] =>
  (m.ctx?.personnages.catalogue.natures.equipement ?? []).flatMap((x) => {
    const { degats } = x.donnees as { degats?: unknown };
    return typeof degats === 'string' && MOTIF_DES_PROFIL.test(degats) && !grenadeDuCatalogue(m, x.cle) ? [{ cle: x.cle, nom: x.nom, degats }] : [];
  }).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
/** A formula written with keys: « 2d8+3 ». */
export const degatsEcrits = ({ nombre, faces, bonus }: { nombre: number; faces: number; bonus: number }): string => `${nombre}d${faces}${bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : bonus}`;
/** A key for something written at the table, that nothing there has yet. */
export function cleLibre(nom: string, prises: readonly string[]): string {
  const base = cleDeLigne(nom.normalize('NFD').replace(/\p{M}/gu, '')).replace(/-+$/, '');
  let cle = base;
  for (let n = 2; prises.includes(cle); n += 1) cle = `${base}-${n}`;
  return cle;
}
/** The grenades a character has at hand. */
export const grenadesDuPj = (m: Monde, etat: EtatPj): { ligne: string; nom: string; qte: number; degats: string | null }[] =>
  inventaire(etat, m.ctx).pret.flatMap((o) => { const g = o.qte < 1 ? null : grenadeDuCatalogue(m, o.id); return g ? [{ ligne: o.ligne, nom: o.nom, qte: o.qte, ...g }] : []; });
const EN_DEFENSE = { relance: () => 'Touché ? Le tir se relance.', annule: () => 'Touché ? Le coup est annulé.', absorbe: (n: Defense['absorbe']) => `Touché ? ${n} de dégâts en moins.` };
/**
 * What a character may do once per scene, and whether it was done in this one: what their class gives, then what answers a blow.
 * Two abilities that share one use are one line.
 */
export function capacitesDuPj(m: Monde, etat: EtatPj, fiche: { classe?: { codes?: object | null } | null; partielles?: unknown }): { cle: string; nom: string; texte: string; utilisee: boolean }[] {
  const codes = [fiche.classe, ...((fiche.partielles ?? []) as (typeof fiche.classe)[])].flatMap((c) => Object.keys(c?.codes ?? {}));
  const out = CAPACITES.filter((c) => codes.includes(c.code)).map(({ cle, nom, texte }) => ({ cle, nom, texte }));
  for (const d of m.ctx ? defensesDe(etat, m.ctx) : []) {
    const cle = d.cout.usage;
    if (cle === undefined) continue;
    const texte = EN_DEFENSE[d.effet](d.absorbe);
    const la = out.find((c) => c.cle === cle);
    if (la) la.texte += ` ${texte}`; else out.push({ cle, nom: d.nom, texte });
  }
  return out.map((c) => ({ ...c, utilisee: defenseUtilisee(etat, { cout: { usage: c.cle } }, m.fil.scene) }));
}

type Quantite = string | { des: string; par: string } | null | undefined;
const PAR: Record<string, string> = { membre_debout: 'debout', point_depense: 'point dépensé', cible: 'cible' };
const quantite = (f: Quantite): string => (!f ? '–' : typeof f === 'string' ? f : `${f.des} par ${PAR[f.par] ?? f.par}`).replace(/-/g, '−');
/** What a group may do now: its shots, then the rest. `raison`: why it cannot. */
export function actionsDe(e: EtatPnj, ou: { round: number; episode: string; scene: string | null }): { cle: string; nom: string; attaque: boolean; toucher: string; degats: string; texte: string | null; raison: string | null }[] {
  const p = profilEnJeu(e);
  return p.actions.map((a) => {
    const serie = a.t === 'serie';
    const attaque = a.t === 'arme' || a.t === 'naturelle' || (serie && a.serie.every((k) => p.actions.some((x) => x.cle === k && (x.t === 'arme' || x.t === 'naturelle'))));
    const x = a as { toucher?: number; degats?: Quantite; fois?: number; avec_bonus?: boolean; texte?: string; effets?: readonly { t: string; dit?: string }[] };
    const plus = attaque && !serie && p.bonus_degats > 0 && x.avec_bonus !== false ? `+${p.bonus_degats}` : '';
    return {
      cle: a.cle, nom: `${a.nom}${(x.fois ?? 1) > 1 ? ` × ${x.fois}` : ''}`, attaque, toucher: attaque && !serie ? signe(x.toucher ?? p.attaque) : '–', degats: x.degats ? `${quantite(x.degats)}${plus}` : '–',
      texte: x.texte ?? ((x.effets ?? []).flatMap((f) => (f.dit ? [f.dit] : [])).join(' ') || null),
      raison: empechement(e, a.cle, { round: ou.round, episode: ou.episode, ...(ou.scene === null ? {} : { scene: ou.scene }) })?.raison ?? null,
    };
  });
}

/** The round each line of the journal was played in, by its entry; a line of no fight under way is absent. Undone turns do not count. */
export function roundsDuJournal(j: Pick<Journal, 'lignes'>, episode: string): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  let round = 0;
  for (const l of j.lignes) {
    if (!estDite(l)) continue;
    const { sorte, ou, dit, id } = l.entree;
    if (l.compte && ou?.episode === episode) {
      if (sorte === `${CLE_SOL}:debuter`) round = 1;
      // Whatever passes the turn says to whom, and the round when one begins.
      else if (typeof dit?.donnees.a === 'string' && typeof dit.donnees.round === 'number') round = dit.donnees.round;
    }
    if (round > 0) out.set(id, round);
    if (l.compte && sorte === 'table/socle:episode_clore' && l.entree.donnees.cle === episode) round = 0;
  }
  return out;
}

/** A character of the fight with their computed sheet, `null` when nothing can compute it. */
export const ficheDuPj = (m: Monde, cle: string) => { const pj = etatDe<EtatPj>(m, PJ, cle); return pj ? { etat: pj, fiche: ficheDe(pj, m.ctx) } : null; };
