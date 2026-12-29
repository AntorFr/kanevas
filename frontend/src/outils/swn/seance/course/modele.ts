// What the screen of a race works out from its state: the one key of the moment, the reminders, the actions post by post with what they
// roll, what is still to settle. Pure functions over the rules of the module (`course-regles.ts`): no figure of a rule is written here
// a second time, and nothing is decided. Whether a gesture passes is the module's to say; this file only says why a key is off.
import {
  ACTIONS_COURSE, BONUS_BOOST, CHOC_BOOST, CLES_ACTION, CRISES_COURSE, GENERALES_COURSE, MALUS_AVEUGLE, MALUS_ERUPTION, MALUS_VISE, PRIX_TIR, aTrait, arrivee, armesDispo, armesEnPanne,
  baseJet, bonusToucher, caCible, ciblesDe, contreCible, crisesDe, devant, estChasseur, fermeAction, fermePersonne, fermeTenezBon, fermeTir, fileCaisses, gainDe, general, jetsAttendus,
  modsDe, nomCrise, planDe, pointsDe, prendrait, repareDe, routeDe, seuilChoc, suivantDe, valeurAuPoste, valeurLibre,
  type ActionCourse, type ArmeCourse, type Concurrent, type EtatCourse, type JetCourse, type LectureCourse, type NumeroCrise, type PhaseCourse, type TirCourse,
} from '../../../../../../src/outils/swn/seance/course-regles';
import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import type { Carte, ElementCourse, Etape } from '../../../../../../src/outils/swn/seance/elements-course';
import type { Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { analyserDes } from '../../../../../../src/outils/swn/personnages/des';
import { TRAITS_ARME } from '../../../../../../src/outils/swn/regles/profil-combat';
import { NOMS_POSTES, signe } from '../entites/lecture';

/** A gesture of the race: the name of its command and its data; `pour` is who acts in the fiction. */
export interface GesteCourse { nom: string; donnees: Record<string, unknown>; pour?: string }
const g = (nom: string, donnees: Record<string, unknown> = {}, pour?: string | null): GesteCourse => ({ nom, donnees, ...(pour ? { pour } : {}) });

/** What the rules read, together: the reading of the session, the state, the race as prepared, the stage in play. */
export interface Course { l: LectureCourse; etat: EtatCourse; d: ElementCourse | null; e: Etape | null }

/** « La Mante » is « Mante » in a tight place. */
export const nomCourt = (nom: string): string => nom.replace(/^(La |Le |Les |L[’'])/, '');
export const court = (e: Etape): string => e.court ?? e.titre;
export const nomDe = ({ etat, d }: Pick<Course, 'etat' | 'd'>, cle: string): string => {
  if (cle === 'rocher') return 'Le rocher';
  if (cle === 'patrouille') return d?.patrouille?.nom ?? 'La patrouille';
  if (estChasseur(cle)) return `Chasseur ${cle.slice('chasseur-'.length)}`;
  return etat.v[cle]?.nom ?? d?.concurrents.find((c) => c.cle === cle)?.nom ?? cle;
};
export { deNom };
/** « au Colibri », « à La Mante », « aux Vigies »: a name after « à ». */
export const aNom = (nom: string): string => (/^Le /.test(nom) ? `au ${nom.slice(3)}` : /^Les /.test(nom) ? `aux ${nom.slice(4)}` : `à ${nom}`);
const liste = (l: readonly string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}`);
/** « 0 point », « 1 point », « 13 points ». */
export const enPoints = (n: number): string => `${n} point${n > 1 ? 's' : ''}`;
/** Where the room is counted: « 1 pt », « 5 pts ». */
export const enPts = (n: number): string => `${n} pt${Math.abs(n) > 1 ? 's' : ''}`;
export const carteDe = (d: ElementCourse | null, cle: string | null): Carte | null => d?.cartes.find((c) => c.cle === cle) ?? null;

// ───────────────────────────────────────────────────────────── the one key of the moment

/** What the head of the screen offers: the only plain key, or what is awaited from the table. */
export type Principal =
  | { t: 'touche'; quoi: 'engager' | 'partir' | 'caisses' | 'tour' | 'jets' | 'classement' | 'valider' | 'clore'; libelle: string; precision?: string; geste: GesteCourse | null }
  | { t: 'attend'; texte: string };

/** The name of the stage `n`, with its number. */
const versEtape = (d: ElementCourse, n: number): string => { const e = d.etapes[n - 1]!; return e.drapeaux.fin ? court(e) : `étape ${n}, ${court(e)}`; };

/**
 * The key that takes the race further (the `principal` of the reference screen): a function of the state alone, one step at a time,
 * and never one that skips what the table still owes. `clore` has no gesture of the race: closing is the core's.
 */
export function principal({ etat, d, e }: Course): Principal | null {
  if (!d) return { t: 'attend', texte: 'Cette course n’est plus dans la préparation' };
  switch (etat.phase) {
    case 'preparation': {
      const absents = d.concurrents.filter((c) => !Object.hasOwn(etat.v, c.cle));
      if (Object.keys(etat.v).length === 0) return { t: 'touche', quoi: 'engager', libelle: 'Engager les concurrents', geste: g('engager', { concurrents: absents.map((c) => c.cle) }) };
      const sans = Object.values(etat.v).filter((v) => v.initiative === null).map((v) => deNom(v.nom));
      return { t: 'touche', quoi: 'partir', libelle: `Partir : ${court(d.etapes[0]!)}`, geste: g('partir'), ...(sans.length > 0 ? { precision: `sans l’initiative ${liste(sans)}` } : {}) };
    }
    case 'caisses': {
      const file = fileCaisses(etat, e);
      if (file.length === 0) return tour({ etat, d, e });
      const premier = etat.v[file[0]!]!;
      return premier.joueurs ? { t: 'attend', texte: `Le dé ${deNom(premier.nom)}` } : { t: 'touche', quoi: 'caisses', libelle: 'Lancer les caisses', geste: g('caisses_lancer') };
    }
    case 'actions': return tour({ etat, d, e });
    case 'jets': {
      const attendus = jetsAttendus(etat);
      if (attendus.length === 0) return { t: 'touche', quoi: 'classement', libelle: 'Au classement', geste: g('phase', { vers: 'classement' }) };
      if (attendus.some((k) => !etat.v[k]!.joueurs)) return { t: 'touche', quoi: 'jets', libelle: 'Lancer les jets du MJ', geste: g('jets_lancer') };
      return { t: 'attend', texte: `Il manque ${liste(attendus.map((k) => nomCourt(etat.v[k]!.nom)))}` };
    }
    case 'classement': {
      if (!etat.valide) return jetsAttendus(etat).length > 0 ? { t: 'attend', texte: 'Il manque un jet de course' } : { t: 'touche', quoi: 'valider', libelle: 'Valider les points', geste: g('valider') };
      if (etat.etape < d.etapes.length) return { t: 'touche', quoi: 'partir', libelle: `Partir : ${versEtape(d, etat.etape + 1)}`, geste: g('partir') };
      return { t: 'touche', quoi: 'clore', libelle: 'Finir la course', geste: null };
    }
    case 'fin': return { t: 'touche', quoi: 'clore', libelle: 'Finir la course', geste: null };
  }
}
function tour({ etat, d, e }: Pick<Course, 'etat' | 'd' | 'e'>): Principal {
  const suivant = suivantDe(etat, e);
  return suivant === null
    ? { t: 'touche', quoi: 'jets', libelle: 'Aux jets de course', geste: g('jets_lancer') }
    : { t: 'touche', quoi: 'tour', libelle: `Tour suivant : ${nomCourt(nomDe({ etat, d }, suivant))}`, geste: g('suivant', { depuis_pas: etat.pas }) };
}

const NOMS_PHASES = { caisses: 'Caisses', actions: 'Actions', jets: 'Jets de course', classement: 'Classement' } as const;
export type PhaseMontree = keyof typeof NOMS_PHASES;
/** From where one may go to where, by hand: the passages of the module (`phase`). */
const PASSAGES: Partial<Record<PhaseCourse, readonly PhaseMontree[]>> = { caisses: ['actions'], actions: ['caisses', 'jets'], jets: ['actions', 'classement'], classement: ['jets'] };
/** The moments of a stage, and which ones can be reached from here. A stage without crates does not show them. */
export function phases({ etat, e }: Pick<Course, 'etat' | 'e'>): { valeur: PhaseMontree; libelle: string; desactive: boolean }[] {
  const ouvertes = etat.valide ? [] : PASSAGES[etat.phase] ?? [];
  return (Object.keys(NOMS_PHASES) as PhaseMontree[]).filter((p) => p !== 'caisses' || e?.drapeaux.caisses !== undefined)
    .map((p) => ({ valeur: p, libelle: NOMS_PHASES[p], desactive: p !== etat.phase && (!ouvertes.includes(p) || (p === 'classement' && jetsAttendus(etat).length > 0)) }));
}

/** The rules of the moment, a figure in each: `fort` is written in bold between `avant` and `apres`. */
export interface Rappel { avant: string; fort: string; apres?: string }
export function rappels({ etat, d, e }: Course): Rappel[] {
  if (!d || !e) return [];
  const { drapeaux: f } = e;
  const choc = e.routes.some((r) => r.choc !== undefined);
  const aveugle: Rappel[] = f.aveugle ? [{ avant: 'À l’aveugle :', fort: signe(MALUS_AVEUGLE), apres: 'au jet de course' }] : [];
  switch (etat.phase) {
    case 'caisses': return [{ avant: 'Une carte sur', fort: '5 ou 6' }, { avant: 'Caisses en vue :', fort: String(etat.caisses) }];
    case 'actions': return [
      ...(choc && e.obstacle !== undefined ? [{ avant: 'Booster : seuil du choc', fort: signe(CHOC_BOOST) }] : []),
      ...(f.depart ? [{ avant: 'Booster :', fort: '1d6', apres: 'par vaisseau doublé' }] : []),
      ...aveugle,
      ...(f.tirs ? [{ avant: 'Tirs :', fort: signe(f.tirs) }] : []),
      ...(f.eruption ? [{ avant: 'Comms :', fort: signe(MALUS_ERUPTION) }] : []),
      ...(f.rocher ? [{ avant: 'Un tir au but', fort: 'éclate le rocher' }] : []),
    ];
    case 'jets': return [...aveugle, ...(choc ? [{ avant: 'Un choc :', fort: '4d6', apres: 'moins l’armure' }] : [])];
    case 'classement': return [
      { avant: f.double ? 'Points doublés :' : 'Points :', fort: d.bareme.map((_, i) => gainDe(d, e, i + 1)).join(', ') },
      { avant: 'À 0 PV :', fort: `−${d.zero_pv.points}`, apres: `et repart à ${d.zero_pv.pv} PV` },
    ];
    default: return [];
  }
}

/** What may be announced now, in one touch: only what the players can already read of the race, never a roll nor a hit point. */
export function annoncesDe(c: Course): string[] {
  const { etat, e } = c;
  if (!e) return [];
  const actif = etat.phase === 'actions' && etat.actif !== null ? etat.v[etat.actif] : undefined;
  const [premier] = etat.phase === 'classement' ? arrivee(etat) : [];
  const [tete, suivant] = general(etat, e);
  const mene = tete !== undefined && suivant !== undefined && pointsDe(etat.v[tete]!, e) > pointsDe(etat.v[suivant]!, e);
  return [
    ...(etat.phase === 'fin' ? [] : [`Étape ${etat.etape} : ${e.titre}`]),
    ...(actif ? [`Au tour ${deNom(actif.nom)}`] : []),
    ...(premier === undefined ? [] : [`${etat.v[premier]!.nom} passe en tête`]),
    ...(mene ? [etat.phase === 'fin' ? `${etat.v[tete]!.nom} gagne la course` : `${etat.v[tete]!.nom} mène la course`] : []),
  ];
}

// ───────────────────────────────────────────────────────────── the actions, post by post

/** One action a post offers: the words of its key, and what a touch does. */
export interface ActionMontree {
  cle: string;
  nom: string;
  prix?: string;
  /** « 2d6 +4 ≥ 8, +2 au jet », or what it does. */
  jet?: string;
  /** Why it is closed; the key says it in place of the roll. */
  raison?: string;
  /** What the touch plays; with `cibler`, whom it is against is chosen first and laid under `contre`. */
  geste: GesteCourse;
  cibler?: true;
}
export interface PosteMontre { cle: Poste | 'general'; titre: string; actions: ActionMontree[] }

const bonusDit = (b: number | null): string => (b === null ? '' : ` ${signe(b)}`);
const NOMS_COURTS: Partial<Record<ActionCourse, string>> = { evasives: 'Évasives', boost: 'Booster', controle: 'Contrôle des dégâts', reparations: 'Réparations', surcharge: 'Surcharge', contremesures: 'Contre-mesures' };

function action(c: Course, cle: string, v: Concurrent, par: string | null, a: ActionCourse): ActionMontree {
  const def: { poste: Poste; prix: number; seuil?: number; oppose?: true } = ACTIONS_COURSE[a];
  const { bonus, niveau } = valeurAuPoste(c.l, v, par, def.poste);
  const eruption = c.e?.drapeaux.eruption && def.poste === 'comms' ? MALUS_ERUPTION : 0;
  const seuil = def.seuil === undefined ? undefined : def.seuil + (a === 'controle' ? v.controles : 0);
  const effet: Partial<Record<ActionCourse, string>> = {
    boost: `${signe(BONUS_BOOST)} au jet`, controle: `${signe(repareDe(v, niveau))} PV`, evasives: niveau > 0 ? `CA ${signe(niveau)}` : undefined, fantome: niveau > 0 ? `CA ${signe(niveau)}` : undefined,
    surcharge: niveau > 0 ? `−${niveau} PC` : undefined, contremesures: niveau > 0 ? `${signe(2 * niveau)} pour toucher` : undefined,
  };
  const ferme = fermeAction(c.l, c.etat, c.e, cle, a, par);
  return {
    cle: a, nom: NOMS_COURTS[a] ?? ACTIONS_COURSE[a].nom, ...(def.prix > 0 ? { prix: `${def.prix} PC` } : {}),
    jet: [`2d6${bonusDit(bonus === null ? null : bonus + eruption)}${seuil === undefined ? ' opposé' : ` ≥ ${seuil}`}`, effet[a]].filter(Boolean).join(', '),
    ...(ferme ? { raison: ferme.raison } : {}), geste: g('agir', { concurrent: cle, action: a }, par), ...(def.oppose ? { cibler: true as const } : {}),
  };
}
/** What a weapon has that matters when it fires. */
const qualites = (a: Pick<ArmeCourse, 'perforant' | 'traits'>): string[] =>
  [...(a.perforant > 0 ? [`perforant ${a.perforant}`] : []), ...(Object.keys(TRAITS_ARME) as (keyof typeof TRAITS_ARME)[]).filter((t) => t !== 'nuage' && aTrait(a, t)).map((t) => TRAITS_ARME[t].toLowerCase())];

function tirs(c: Course, cle: string, v: Concurrent, par: string | null): ActionMontree[] {
  const armes = armesDispo(v);
  const raison = (mode: keyof typeof PRIX_TIR) => { const f = fermeTir(c.l, v, par, mode); return f ? { raison: f.raison } : {}; };
  const plus = c.e?.drapeaux.tirs ?? 0;
  const jet = (a: ArmeCourse, mods: number): string => {
    const b = bonusToucher(c.l, v, par, a);
    return [`1d20${b === null ? (mods === 0 ? '' : ` ${signe(mods)}`) : ` ${signe(b + mods)}`}`, a.degats, ...qualites(a)].join(' · ');
  };
  if (armes.length === 0) return [{ cle: 'tir', nom: 'Tir', prix: `${PRIX_TIR.simple} PC`, ...raison('simple'), geste: g('tirer', { concurrent: cle, armes: [] }, par) }];
  return [
    ...armes.map((id): ActionMontree => ({ cle: `tir.${id}`, nom: v.armes[id]!.nom, prix: `${PRIX_TIR.simple} PC`, jet: jet(v.armes[id]!, plus), ...raison('simple'), geste: g('tirer', { concurrent: cle, armes: [id] }, par) })),
    ...armes.map((id): ActionMontree => ({ cle: `vise.${id}`, nom: `${v.armes[id]!.nom}, visé`, prix: `${PRIX_TIR.vise} PC`, jet: jet(v.armes[id]!, plus + MALUS_VISE), ...raison('vise'), geste: g('tirer', { concurrent: cle, armes: [id], vise: true }, par) })),
    ...(armes.length > 1 ? [{ cle: 'toutes', nom: 'Toutes les armes', prix: `${PRIX_TIR.toutes} PC`, jet: 'un jet par arme', ...raison('toutes'), geste: g('tirer', { concurrent: cle, armes: [], toutes: true }, par) }] : []),
  ];
}
function generales(c: Course, cle: string, v: Concurrent, par: string | null): ActionMontree[] {
  const f = fermePersonne(c.l, v, par, 'general');
  const ferme = f ? { raison: f.raison } : {};
  const { bonus, niveau } = valeurLibre(c.l, v, par);
  return [
    { cle: 'devoir', nom: 'Faire son devoir', prix: '+1 PC', jet: 'sans jet', ...ferme, geste: g('devoir', { concurrent: cle }, par) },
    { cle: 'depasser', nom: GENERALES_COURSE.depasser.nom, prix: `+${niveau + 1} PC`, jet: `2d6${bonusDit(bonus)} ≥ ${GENERALES_COURSE.depasser.seuil}, −1 PC si raté`, ...ferme, geste: g('depasser', { concurrent: cle }, par) },
    ...Object.entries(v.crises).map(([crise, x]): ActionMontree => ({
      cle: `crise.${crise}`, nom: `Gérer : ${nomCrise(x.crise).toLowerCase()}`, jet: `2d6${bonusDit(bonus)} ≥ ${GENERALES_COURSE.crise.seuil}`, ...ferme, geste: g('gerer_crise', { concurrent: cle, crise }, par),
    })),
  ];
}
function duPoste(c: Course, cle: string, v: Concurrent, par: string | null, poste: Poste): ActionMontree[] {
  if (poste === 'artillerie') return tirs(c, cle, v, par);
  if (poste === 'capitaine') {
    const f = fermePersonne(c.l, v, par, 'capitaine') ?? (v.manche.faits.some((x) => x.action === 'soutien') ? { raison: 'Déjà donné à cette étape.' } : null);
    return [{ cle: 'soutien', nom: 'Soutien', prix: '+2 PC', jet: 'sans jet', ...(f ? { raison: f.raison } : {}), geste: g('soutien', { concurrent: cle }, par) }];
  }
  return CLES_ACTION.filter((a) => ACTIONS_COURSE[a].poste === poste && (a !== 'capteurs' || c.e?.drapeaux.aveugle)).map((a) => action(c, cle, v, par, a));
}

/**
 * What someone aboard may do, post by post, then in place of the post. `par` is `null` for a crew taken as a whole (a ship of the GM):
 * every post but the captain's, which gives it nothing.
 */
export function postesDe(c: Course, cle: string, par: string | null): PosteMontre[] {
  const v = c.etat.v[cle]!;
  const postes: Poste[] = par === null ? ['artillerie', 'passerelle', 'ingenierie', 'comms'] : [...(v.equipage[par]?.postes ?? [])];
  return [
    ...postes.map((p) => ({ cle: p, titre: NOMS_POSTES[p], actions: duPoste(c, cle, v, par, p) })),
    { cle: 'general' as const, titre: 'Au lieu du poste', actions: generales(c, cle, v, par) },
  ];
}
/** Those aboard, those who hold a post first, in the order they came. */
export const equipiers = (v: Concurrent): string[] => { const l = Object.keys(v.equipage); return [...l.filter((k) => v.equipage[k]!.postes.length > 0), ...l.filter((k) => v.equipage[k]!.postes.length === 0)]; };

/** What the way of flying of a ship of the GM makes it do now, in words; `null`: it keeps its points, or has acted. */
export function conduite(c: Course, cle: string): { dit: string; jouable: boolean } | null {
  const v = c.etat.v[cle];
  if (!v || c.etat.phase !== 'actions' || c.etat.valide) return null;
  const plan = planDe(c.l, c.etat, c.e, cle);
  if (plan.length === 0) return null;
  const dits = plan.map((x) => (x.t === 'action' ? ACTIONS_COURSE[x.action].nom.toLowerCase() : x.t === 'crise' ? `gérer « ${nomCrise(v.crises[x.crise]?.crise ?? 1).toLowerCase()} »` : x.t === 'tir' ? `tirer, ${v.armes[x.arme]!.nom}` : 'un tir, au choix'));
  return { dit: dits.join(', puis '), jouable: plan.some((x) => x.t !== 'choix') };
}

// ───────────────────────────────────────────────────────────── what is still to settle

export type ARegler =
  | { t: 'jet'; nom: string; jet: JetCourse; manque: 'total' | 'contre' | 'arme' }
  | { t: 'tir'; nom: string; tir: TirCourse; manque: 'total' | 'degats' | 'cible' };

/** The rolls and the shots of the stage that wait for something, in the order they were made, and for what. */
export function aRegler({ etat }: Pick<Course, 'etat'>): ARegler[] {
  if (etat.valide) return [];
  return [
    ...Object.entries(etat.jets).filter(([, j]) => j.res === null).map(([nom, jet]): ARegler => ({ t: 'jet', nom, jet, manque: jet.total === null ? 'total' : jet.contre !== null && jet.total_contre === null ? 'contre' : 'arme' })),
    ...Object.entries(etat.tirs).filter(([, t]) => t.res === null).map(([nom, tir]): ARegler => ({ t: 'tir', nom, tir, manque: tir.total === null ? 'total' : tir.brut === null ? 'degats' : 'cible' })),
  ];
}
export const nomDuJet = (j: Pick<JetCourse, 'action'>): string => (Object.hasOwn(ACTIONS_COURSE, j.action) ? ACTIONS_COURSE[j.action as ActionCourse].nom : GENERALES_COURSE[j.action as 'depasser' | 'crise'].nom);

/** The totals a formula can give, from the least to the most; `null` when it does not read. */
export function etendue(formule: string, bonus = 0): [number, number] | null {
  const a = analyserDes(formule);
  return a && [Math.max(0, a.n + a.bonus + bonus), a.n * a.faces + a.bonus + bonus];
}

/** Whom a shot may be given to, with what it would take. The figures only: whether it hits is said by who touches. */
export function ciblesDuTir({ etat, d, e }: Course, tir: TirCourse): { cle: string; nom: string; ca: number | null; total: number | null; perdrait: number | null }[] {
  return ciblesDe(etat, e, tir.v, tir.vise).map((cle) => ({ cle, nom: nomDe({ etat, d }, cle), ca: caCible(etat, d, cle), total: contreCible(etat, tir, cle).total, perdrait: prendrait(etat, tir, cle) }));
}
/** The one a shot was most likely fired at: the prey of a fighter, else the ship in front. It is put first, never chosen. */
export function visee({ etat, e }: Pick<Course, 'etat' | 'e'>, tir: TirCourse): string | null {
  if (estChasseur(tir.v)) return etat.patrouille[tir.v]?.cible ?? null;
  return devant(etat, e, tir.v) ?? ciblesDe(etat, e, tir.v, tir.vise)[0] ?? null;
}

/** What a blow of this stage still allows: a crisis in its place, by the one of the stage or by « Tenez bon ! ». `prise`: one stands there already. */
export function recours({ l, etat }: Pick<Course, 'l' | 'etat'>, coup: string): { crise: boolean; tenezBon: boolean; prise: string | null } | null {
  const c = Object.hasOwn(etat.coups, coup) ? etat.coups[coup]! : null;
  const v = c ? etat.v[c.sur] : undefined;
  if (!c || !v || etat.valide) return null;
  if (c.crise !== null) return { crise: false, tenezBon: false, prise: c.crise };
  if (c.perdu === 0 && !(c.du && c.net > 0)) return null;
  const tenezBon = fermeTenezBon(l, v) === null;
  return !v.manche.crise_prise || tenezBon ? { crise: !v.manche.crise_prise, tenezBon, prise: null } : null;
}

// ───────────────────────────────────────────────────────────── the race rolls, the ranking

/** The race roll of a ship, before and after: what it is made with, what the stage adds, under which total it hits. */
export function jetDeCourse({ l, e }: Course, v: Concurrent): { base: number | null; mods: { de: string; n: number }[]; somme: number; seuil: number | null; route: string | null } {
  const mods = modsDe(v, e);
  const r = routeDe(v, e);
  return { base: baseJet(l, v), mods, somme: mods.reduce((a, x) => a + x.n, 0), seuil: seuilChoc(v, e), route: r === null || (e?.routes.length ?? 0) < 2 ? null : r.nom ?? r.cle };
}
export const modsDits = (mods: readonly { de: string; n: number }[]): string => mods.map((x) => `${signe(x.n)} ${x.de}`).join(' ');

export interface LigneClassement { cle: string; nom: string; place: number; jet: number | null; gain: number; avant: number; apres: number; perdu: number; du: number; bloque: boolean }
/**
 * The arrival of the stage, the first first. Before the points are counted, `apres` is what each would have; once they are, the state
 * says it and `avant` is worked back from it. What a stop at 0 hit points takes is counted by the module, when it validates.
 */
export function classement({ etat, d, e }: Course): LigneClassement[] {
  if (!d) return [];
  return arrivee(etat).map((cle, i) => {
    const v = etat.v[cle]!;
    const gain = gainDe(d, e, i + 1);
    const points = pointsDe(v, e);
    const coups = Object.values(etat.coups).filter((c) => c.sur === cle && c.crise === null);
    return {
      cle, nom: v.nom, place: i + 1, jet: v.jet?.total ?? null, gain, ...(etat.valide ? { avant: Math.max(0, points - gain), apres: points } : { avant: points, apres: points + gain }),
      perdu: coups.reduce((n, c) => n + c.perdu, 0), du: coups.filter((c) => c.du).reduce((n, c) => n + c.net, 0), bloque: v.jet === null && crisesDe(v, 2).length > 0,
    };
  });
}

/** What a ship is under, in a few words each: the labels of its card. `sens`: what helps, what harms. `oter`: takes it off, by hand. */
export interface EffetMontre { cle: string; nom: string; valeur?: string; texte?: string; sens: 'bon' | 'mauvais'; oter: GesteCourse }
export function effets({ etat, d }: Pick<Course, 'etat' | 'd'>, id: string): EffetMontre[] {
  const v = etat.v[id]!;
  const { manche: x } = v;
  const oter = (quoi: string, cle?: string) => ({ oter: g('oter', { concurrent: id, quoi, ...(cle === undefined ? {} : { cle }) }) });
  const bon = { sens: 'bon' as const };
  const mauvais = { sens: 'mauvais' as const };
  return [
    ...(x.boost === true ? [{ cle: 'boost', nom: 'Moteurs boostés', valeur: `${signe(BONUS_BOOST)} au jet`, ...bon, ...oter('boost') }] : []),
    ...(x.capteurs === true ? [{ cle: 'capteurs', nom: 'Capteurs lus', texte: 'Pas de malus à l’aveugle à cette étape.', ...bon, ...oter('capteurs') }] : []),
    ...(x.rocher ? [{ cle: 'rocher', nom: 'Rocher éclaté', texte: 'Pas de choc à cette étape.', ...bon, ...oter('rocher') }] : []),
    ...Object.entries(v.effets).map(([cle, f]) => ({
      cle, nom: f.nom, valeur: [f.ca !== 0 && `CA ${signe(f.ca)}`, f.jet !== 0 && `${signe(f.jet)} au jet`].filter(Boolean).join(', '),
      texte: f.duree === 'tour' ? 'Jusqu’à son prochain tour.' : 'Jusqu’à la fin de l’étape.', ...bon, ...oter('effet', cle),
    })),
    ...Object.entries(x.contre).map(([cle, n]) => ({ cle: `contre.${cle}`, nom: `Contre ${nomCourt(nomDe({ etat, d }, cle))}`, valeur: `${signe(n)} pour toucher`, ...bon, ...oter('contre', cle) })),
    ...Object.entries(v.crises).map(([cle, c]) => ({
      cle, nom: nomCrise(c.crise), texte: CRISES_COURSE[c.crise as NumeroCrise]?.effet, ...(c.arme === undefined ? {} : { valeur: v.armes[c.arme]?.nom }), ...mauvais, oter: g('crise_oter', { concurrent: id, crise: cle }),
    })),
    ...armesEnPanne(v).filter((a) => v.armes_touchees.includes(a)).map((a) => ({ cle: `arme.${a}`, nom: `${v.armes[a]!.nom} en panne`, ...mauvais, ...oter('arme', a) })),
    ...(v.malus > 0 ? [{ cle: 'malus', nom: 'Étape suivante', valeur: `−${v.malus} PC`, ...mauvais, ...oter('malus') }] : []),
  ];
}
/** What was done at this stage: taken off by hand, someone may act again. */
export const faits = (v: Concurrent, id: string): { cle: string; nom: string; par: string | null; oter: GesteCourse }[] => v.manche.faits.map((f) => ({
  cle: f.cle, par: f.par, nom: nomDuFait(f.action), oter: g('oter', { concurrent: id, quoi: 'fait', cle: f.cle }),
}));
const AUTRES_FAITS: Readonly<Record<string, string>> = { tir: 'Tir', soutien: 'Soutien', devoir: 'Faire son devoir', tenez_bon: 'Tenez bon !' };
const nomDuFait = (a: string): string => AUTRES_FAITS[a] ?? (Object.hasOwn(ACTIONS_COURSE, a) || Object.hasOwn(GENERALES_COURSE, a) ? nomDuJet({ action: a as JetCourse['action'] }) : a);
