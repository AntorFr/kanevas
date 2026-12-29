// What the screen of the space fight reads: the fights of the session, the figures of a ship, what each post may do, what waits for
// an answer. Pure. Every rule is `espace-regles.ts`, the one the server applies: nothing is computed twice here.
import type { Lecture } from '../../../../../../src/outils/table/seance/contrat';
import { cleEpisode } from '../../../../../../src/outils/table/seance/contrat';
import { deNom } from '../../../../../../src/outils/table/seance/nommer';
import { schemaElementEngagement, GENRE_ENGAGEMENT, type ElementEngagement } from '../../../../../../src/outils/swn/seance/elements-espace';
import { MODULE_ESPACE } from '../../../../../../src/outils/swn/seance/espace';
import {
  ACTIONS, CRISES, Combat, DIFFICULTE_CRISE, DIFFICULTE_DEPASSER, FUITE_MAX, MALUS_VISE, aNous, armesDe, auPoste, bonusContre, bonusDeTir, ca, campDe, conclure, cout, difficulte,
  estInstallation, fuite, horsJeu, meneParJoueurs, ordre, pcDepart, prendrait, refusAction, refusCrise, refusMembre, refusTenezBon, reparables, sansEffet, totalDe, toucherContre, valeurDAction, visables, vitesse, armure,
  type Action, type ActionJet, type ArmeAuCombat, type EtatEspace, type JetEspace, type NumeroCrise, type TirEspace,
} from '../../../../../../src/outils/swn/seance/espace-regles';
import type { ClasseVaisseau } from '../../../../../../src/outils/swn/seance/types-combat';
import { chiffres, equipageEnJeu, hors, nomSysteme, type EtatVaisseau, type Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { titreDonne } from '../../../../../../src/outils/table/seance/rangement';
import type { EpisodeFil } from '../../../../../../src/outils/table/seance/types-fil';
import type { SeanceJouee } from '../../../table/seance/donnees/port';
import type { CampTable } from '../../../table/seance/ui';
import { sceneDuCombat, type Adversaire, type Combat as CombatListe, type Montrable } from '../sol/lecture';
import { NOMS_CLASSES, NOMS_POSTES, VAISSEAU, ditDegats, ditQualites as qualites, etatDe, portraitDe, signe, vaisseauEnReserve, type Monde } from '../entites/lecture';

const possede = (o: object, cle: string): boolean => Object.hasOwn(o, cle);

/** The session as the rules read it, over the documents the page holds. */
export function lectureDe(m: Monde): Lecture<unknown> {
  return {
    etat: <T,>(espace: string) => (espace === 'fil' ? m.fil : possede(m.etats, espace) ? m.etats[espace]!.etat : undefined) as T | undefined,
    espaces: (prefixe) => Object.keys(m.etats).filter((e) => e.startsWith(prefixe)),
    element: (cle) => m.preparation.elements.find((e) => e.cle === cle),
    participant: (cle) => {
      const p = possede(m.fil.participants, cle) ? m.fil.participants[cle] : undefined;
      return p && { genre: p.genre, nom: p.nom, pid: p.pid, portee: p.portee };
    },
    systeme: m.ctx ?? {},
  };
}
/** The fight of an episode, ready for the rules; `null` while its document is not read. */
export function combatDe(m: Monde, cle: string): Combat | null {
  const lu = m.etats[`episode:${cle}`];
  return lu?.module === MODULE_ESPACE ? new Combat(lectureDe(m), lu.etat as EtatEspace) : null;
}

// ───────────────────────────────────────────────────────────── the fights

/** The name of a fighter: that of the thread, or of the installation. */
export const nomDe = (c: Combat, cle: string): string => c.e.vx[cle]?.fixe?.nom ?? c.l.participant(cle)?.nom ?? cle;

const nomLisible = (cle: string): string => cle.split('-').map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(' ');
/** Who a prepared fight will put there, but the players: a line of the same sheet and name twice is one face, counted. */
function prevus(m: Monde, d: ElementEngagement): Adversaire[] {
  const out: Adversaire[] = [];
  for (const { cle, source, nom, camp, portrait } of d.lignes) {
    const participant = 'participant' in source ? source.participant : 'combat' in source ? `vaisseau.${source.combat}` : null;
    const connu = participant === null ? undefined : m.fil.participants[participant];
    const reserve = 'combat' in source ? m.preparation.reserve.find((r) => r.genre === VAISSEAU && r.source === source.combat)?.nom : undefined;
    const dit = nom ?? connu?.nom ?? reserve ?? ('combat' in source ? nomLisible(source.combat) : 'Vaisseau');
    // The players' ship is theirs whatever the line says: it is in the session, with them aboard.
    if ((camp === 'joueurs') || (participant !== null && etatDe<EtatVaisseau>(m, VAISSEAU, participant)?.camp === 'joueurs')) continue;
    const pareil = out.find((x) => x.nom === dit && x.camp === camp);
    if (pareil) { pareil.nombre += 1; continue; }
    const image = m.preparation.fichiers?.find((f) => f.cle === portrait)?.media;
    out.push({ cle, nom: dit, camp, nombre: 1, media: image ?? (participant === null ? null : portraitDe(m, participant)) ?? ('combat' in source ? vaisseauEnReserve(m.preparation, source.combat) : null) });
  }
  return [...out, ...d.installations.map((i): Adversaire => ({ cle: i.cle, nom: i.nom, camp: i.camp, nombre: 1, media: null }))];
}

/**
 * Every space fight of the session, whatever its scene, as the list of the fights reads one. A prepared fight is one line, the last
 * time it was opened; another time still under way keeps its own.
 */
export function combatsEspace(m: Monde): CombatListe[] {
  const ouvert = ([cle, ep]: [string, EpisodeFil]): CombatListe => {
    const c = combatDe(m, cle);
    const cours = c?.e.phase === 'cours';
    return {
      genre: 'espace', cle, element: ep.element, episode: cle, titre: ep.titre, scene: sceneDuCombat(m, ep.scene), ici: ep.scene !== null && ep.scene === m.fil.scene,
      statut: ep.statut === 'fini' ? 'fini' : cours ? 'cours' : 'preparation', round: c?.e.round ?? 0, tour: c && cours && ep.statut !== 'fini' && c.e.courant !== null ? nomDe(c, c.e.courant) : null,
      adversaires: c ? ordre(c).filter((v) => campDe(c, v) !== 'joueurs').map((v) => ({ cle: v, nom: nomDe(c, v), camp: campDe(c, v), nombre: 1, media: portraitDe(m, v) })) : [],
    };
  };
  const episodes = Object.entries(m.fil.episodes).filter(([, e]) => e.module === MODULE_ESPACE);
  const vus = new Set<string>();
  const out: CombatListe[] = [];
  for (const e of m.preparation.elements.filter((x) => x.genre === GENRE_ENGAGEMENT).sort((a, b) => a.position - b.position)) {
    const siens = episodes.filter(([, ep]) => ep.element === e.cle).sort(([a], [b]) => rangDeReprise(b) - rangDeReprise(a));
    siens.forEach(([cle]) => vus.add(cle));
    if (siens.length > 0) { out.push(...siens.filter(([, ep], i) => i === 0 || ep.statut === 'en_cours').map(ouvert)); continue; }
    const d = schemaElementEngagement.safeParse(e.donnees);
    if (!d.success) continue;
    const scene = sceneDuCombat(m, m.preparation.scenes.find((s) => s.section !== null && s.section === e.section)?.cle);
    out.push({ genre: 'espace', cle: e.cle, element: e.cle, episode: null, titre: titreDonne(m.fil, e.cle) ?? d.data.titre, scene, ici: scene !== null && scene.cle === m.fil.scene, statut: 'prepare', round: 0, adversaires: prevus(m, d.data) });
  }
  return [...out, ...episodes.filter(([cle]) => !vus.has(cle)).map(ouvert)];
}
/** The number of a fight played anew: `<key>.2`. */
const rangDeReprise = (cle: string): number => Number(/\.(\d+)$/.exec(cle)?.[1] ?? 1);
/** The key of the episode a prepared fight opens: its own, or the first free one when it is played again. */
export function cleAOuvrir(m: Pick<Monde, 'fil'>, element: string, scenarios: SeanceJouee['scenarios']): string {
  const prefixe = scenarios.find((s) => s.prefixe !== '' && m.fil.scene?.startsWith(`${s.prefixe}.`))?.prefixe ?? '';
  const base = cleEpisode(prefixe, element);
  let cle = base;
  for (let n = 2; possede(m.fil.episodes, cle); n += 1) cle = `${base}.${n}`;
  return cle;
}

// ───────────────────────────────────────────────────────────── the ships

export interface Navire { cle: string; nom: string; etat: EtatVaisseau; portrait: string | null }
/** The ships of the session: the players', then the others. One taken out is not listed, nor one that only lived for a fight that is over. */
export function naviresDe(m: Monde): { nous: Navire[]; autres: Navire[] } {
  const tous = Object.entries(m.fil.participants).flatMap(([cle, p]): Navire[] => {
    if (p.retire || p.genre !== VAISSEAU || (p.episode !== null && m.fil.episodes[p.episode]?.statut === 'fini')) return [];
    const etat = etatDe<EtatVaisseau>(m, VAISSEAU, cle);
    return etat ? [{ cle, nom: p.nom, etat, portrait: portraitDe(m, cle) }] : [];
  });
  return { nous: tous.filter((n) => n.etat.camp === 'joueurs'), autres: tous.filter((n) => n.etat.camp !== 'joueurs') };
}
/** The fights of the session a ship is in, or will be: opened and not over, or prepared and never opened. */
export function combatsAvec(m: Monde, vaisseau: string): CombatListe[] {
  const combat = etatDe<EtatVaisseau>(m, VAISSEAU, vaisseau)?.source?.cle;
  return combatsEspace(m).filter((x) => {
    if (x.statut === 'fini') return false;
    if (x.episode !== null) return Object.hasOwn(combatDe(m, x.episode)?.e.vx ?? {}, vaisseau);
    const d = schemaElementEngagement.safeParse(m.preparation.elements.find((e) => e.cle === x.element)?.donnees);
    return d.success && d.data.lignes.some(({ source }) => ('participant' in source ? source.participant === vaisseau : 'combat' in source && source.combat === combat && vaisseau === `vaisseau.${combat}`));
  });
}

/** What a ship shows of itself now, effects and crises counted. `null`: it has none (an installation). */
export interface ChiffresCombat { pv: number | null; pv_max: number; ca: number | null; armure: number | null; vitesse: number | null; pc: number | null; pc_base: number; initiative: number | null }
export function chiffresCombat(c: Combat, cle: string): ChiffresCombat {
  const x = c.e.vx[cle]!;
  const n = c.navire(cle);
  if (n === null) return { pv: null, pv_max: 0, ca: null, armure: null, vitesse: null, pc: null, pc_base: 0, initiative: x.init };
  const f = chiffres(n);
  return { pv: f.pv, pv_max: f.pv_max, ca: ca(c, cle), armure: armure(c, cle), vitesse: f.vitesse === null ? null : vitesse(c, cle), pc: x.pc, pc_base: pcDepart(c, cle), initiative: x.init };
}
const SORTIES = { duree: 'Parti', fuite: 'A semé tout le monde', mj: 'Sorti du combat' } as const;
/** Why it is out of the fight, in a word; `null` while it is in play. */
export function ditHors(c: Combat, cle: string): string | null {
  const { sorti } = c.e.vx[cle]!;
  const n = c.navire(cle);
  const coque = n && hors(n);
  if (coque) return coque === 'detruit' ? 'Détruit' : 'Désemparé';
  return sorti === null ? (horsJeu(c, cle) ? 'Absent' : null) : SORTIES[sorti];
}
/** The side of a ship and the class of its hull, for the line under its name. */
export function sousNom(c: Combat, cle: string): string {
  const { init } = c.e.vx[cle]!;
  const n = c.navire(cle);
  const camp = { joueurs: null, ennemi: 'Ennemi', allie: 'Allié', neutre: 'Neutre' }[campDe(c, cle)];
  return [camp, n ? NOMS_CLASSES[n.combat.classe] : 'Installation', init === null ? null : `initiative ${init}`].filter(Boolean).join(' · ');
}

/** Two of the same side who play at the same initiative and were not put in order. */
export function egalites(c: Combat): { init: number; cles: string[] }[] {
  const groupes = new Map<string, string[]>();
  for (const v of ordre(c)) {
    const { init } = c.e.vx[v]!;
    if (init === null || c.e.egal[v]?.init === init) continue;
    const g = `${init}/${aNous(c, v)}`;
    groupes.set(g, [...(groupes.get(g) ?? []), v]);
  }
  return [...groupes.entries()].filter(([, cles]) => cles.length > 1).map(([g]) => {
    const init = Number(g.split('/')[0]);
    // The command puts EVERYONE of that initiative in order, whatever their side.
    return { init, cles: ordre(c).filter((v) => c.e.vx[v]!.init === init) };
  });
}

/** What the tablet turned to the players shows of the fight. A ship in silhouette has neither name nor picture; a hidden one is not there. */
export function montrableDe(m: Monde, c: Combat): Montrable {
  if (c.e.phase !== 'cours') return { titre: 'Lancez l’initiative !', round: null, qui: null, suite: [] };
  const camp = (v: string) => campDe(c, v);
  // Never the name of an opponent: the picture says what the players see of it.
  const visage = (v: string) => { const vu = c.e.vx[v]!.vue === 'portrait'; return { nom: vu && camp(v) === 'joueurs' ? nomDe(c, v) : null, media: vu ? portraitDe(m, v) : null }; };
  // An installation is never told to the players, as on their own screen.
  const la = ordre(c).filter((v) => !horsJeu(c, v) && !estInstallation(c, v) && c.e.vx[v]!.vue !== 'cache');
  const i = la.indexOf(c.e.courant ?? '');
  const qui = i < 0 ? null : visage(la[i]!);
  // The key of a ship names it: the row is keyed by rank.
  const suite = i < 0 ? la : [...la.slice(i + 1), ...la.slice(0, i)];
  const titre = qui === null ? 'À suivre' : camp(la[i]!) === 'joueurs' ? `Au tour ${deNom(qui.nom ?? 'quelqu’un')}` : camp(la[i]!) === 'allie' ? 'Un allié joue' : camp(la[i]!) === 'ennemi' ? 'Les adversaires jouent' : 'Quelqu’un joue';
  return { titre, round: c.e.round, qui, suite: suite.map((v, n) => ({ cle: String(n), ...visage(v) })) };
}

// ───────────────────────────────────────────────────────────── what may be done

/** The names and the effects in the words of this screen. */
export const NOMS_ACTIONS: Readonly<Record<Action | ActionJet, string>> = {
  evasives: 'Manœuvre d’évitement', fuir: 'Fuir', poursuivre: 'Poursuivre', tir: 'Tir unique', vise: 'Tir visé', toutes: 'Toutes les armes', booster: 'Booster les moteurs',
  controle: 'Contrôle des dégâts', reparations: 'Réparations d’urgence', surcharge: 'Surcharger ses systèmes', contremesures: 'Contre-mesures', fantome: 'Écho fantôme',
  soutien: 'Soutenir un poste', tenezbon: 'Tenez bon !', fournaise: 'Dans la fournaise', depasser: 'Se dépasser', crise: 'Gérer une crise', esquive: 'Esquiver',
};
/** What a crisis does, short. */
export const EFFETS_CRISES: Readonly<Record<NumeroCrise, string>> = {
  1: 'L’armure compte pour moitié.', 2: 'Au bout d’un round, une part de la cargaison est perdue.', 3: 'Au bout d’un round, quelqu’un de l’équipage est perdu.',
  4: 'Aucune action de passerelle.', 5: 'Au bout d’un round, plus de carburant pour repartir.', 6: 'Deux PC de moins à chaque tour.',
  7: 'Au bout d’un round, la coque prend des dégâts, sans armure.', 8: 'Un système au hasard est touché.', 9: 'Aucune arme ne tire.', 10: 'Au bout d’un round, un passager important est en danger.',
};
const pc = (n: number): string => `${n} PC`;

/** One key of a post. `raison`: why it is off. */
export interface Offre {
  action: Action;
  nom: string;
  prix?: string;
  jet?: string;
  raison?: string;
  /** What is chosen before it leaves: an opponent, a post. */
  choix?: 'adversaire' | 'poste';
}
/** What a member acts from, or the crew as a whole (`null`). */
const parDe = (c: Combat, v: string, poste: Poste): string | null => auPoste(c, v, poste);

function ditJet(c: Combat, v: string, action: Action): string {
  const def = ACTIONS[action];
  const val = valeurDAction(c, v, action as ActionJet);
  const bonus = !val.connu && meneParJoueurs(c, v) ? '' : ` ${signe(val.bonus)}`;
  switch (def.jet) {
    case 'simple': return `2d6${bonus} ≥ ${difficulte(c.e.vx[v]!, action)}`;
    case 'oppose': return `2d6${bonus} contre l’autre vaisseau`;
    case 'tous': return `2d6${bonus} contre chaque adversaire`;
    default: return '';
  }
}
/** The actions of a post, in order, each with its price, its roll or why it cannot be done now. */
export function offresDuPoste(c: Combat, v: string, poste: Poste): Offre[] {
  const x = c.e.vx[v]!;
  const par = parDe(c, v, poste);
  const occupe = refusMembre(x, par, poste);
  return (Object.keys(ACTIONS) as Action[]).filter((a) => ACTIONS[a].poste === poste && !['tir', 'vise', 'toutes', 'tenezbon'].includes(a)).map((action) => {
    const refus = refusAction(c, v, action) ?? occupe;
    const val = ACTIONS[action].jet === 'aucun' ? null : valeurDAction(c, v, action as ActionJet);
    const raison = refus?.raison ?? (val && sansEffet(val, action) ? 'Sans effet au niveau 0.' : undefined);
    const prix = cout(x, action);
    return {
      action, nom: NOMS_ACTIONS[action], ...(ACTIONS[action].jet === 'aucun' ? {} : { prix: pc(prix) }),
      ...(raison === undefined ? {} : { raison }),
      jet: action === 'soutien' ? '−2 PC sur sa prochaine action' : action === 'fournaise' ? 'Des PC, et une crise d’équipage' : ditJet(c, v, action),
      ...(ACTIONS[action].jet === 'oppose' ? { choix: 'adversaire' as const } : action === 'soutien' ? { choix: 'poste' as const } : {}),
    };
  });
}

/** One weapon, and the shots it offers. */
export interface OffreArme { arme: ArmeAuCombat; note: string; raison?: string; tir: Offre; vise?: Offre }
/** The qualities of a weapon in this fight; `esquive` is only an installation's. */
export const ditQualites = (a: ArmeAuCombat): string[] => [...qualites(a), ...(a.esquive === undefined ? [] : [`esquive à ${a.esquive}`])];
/** The weapons of a ship, with the bonus of who fires. */
export function offresArmes(c: Combat, v: string): { armes: OffreArme[]; toutes: Offre | null } {
  const x = c.e.vx[v]!;
  const fixe = estInstallation(c, v);
  const par = parDe(c, v, 'artillerie');
  const occupe = refusMembre(x, par, 'artillerie');
  const offre = (action: 'tir' | 'vise' | 'toutes', hs?: string): Offre => {
    const raison = hs ?? (refusAction(c, v, action) ?? occupe)?.raison;
    return { action, nom: NOMS_ACTIONS[action], ...(fixe ? {} : { prix: pc(cout(x, action)) }), ...(raison === undefined ? {} : { raison }) };
  };
  const armes = armesDe(c, v).map((arme): OffreArme => {
    const b = bonusDeTir(c, v, arme, par);
    const formule = ditDegats(arme.degats, b.degats);
    const hs = arme.etat === 'sain' ? undefined : arme.etat === 'detruit' ? 'Détruite' : 'Coupée';
    const esquive = arme.esquive !== undefined;
    return {
      arme, ...(hs ? { raison: hs } : {}), note: esquive ? `${formule}, à esquiver` : `1d20 ${signe(b.toucher)}, ${formule}`,
      tir: { ...offre('tir', hs), ...(esquive ? { nom: 'Tirer, à esquiver', choix: 'adversaire' as const } : { jet: `1d20 ${signe(b.toucher)}` }) },
      ...(esquive ? {} : { vise: { ...offre('vise', hs), jet: `1d20 ${signe(b.toucher + MALUS_VISE)}` } }),
    };
  });
  const pretes = armes.filter((a) => a.raison === undefined && a.arme.esquive === undefined);
  return { armes, toutes: pretes.length > 1 ? { ...offre('toutes'), jet: pretes.map((a) => a.arme.nom).join(', ') } : null };
}

/** Someone aboard the players' ship: their posts, and what they did this turn. */
export interface Membre { cle: string; nom: string; postes: Poste[]; fait: string | null }
export function membresDe(c: Combat, v: string): Membre[] {
  const n = c.navire(v);
  if (n === null || !meneParJoueurs(c, v)) return [];
  const { qui } = c.e.vx[v]!;
  return equipageEnJeu(n).map(({ participant, postes }) => ({ cle: participant, nom: c.l.participant(participant)?.nom ?? participant, postes, fait: qui[participant] ?? null }));
}
/** Who the card opens on: the first who has not acted and holds a post, else the first. */
export const premierMembre = (l: readonly Membre[]): string | null => (l.find((x) => x.fait === null && x.postes.length > 0) ?? l[0])?.cle ?? null;

/** What a member may do in place of their post. */
export interface OffreGenerale { cle: string; action: 'devoir' | 'depasser' | 'gerer'; crise?: string; nom: string; prix?: string; jet?: string; raison?: string }
export function offresGenerales(c: Combat, v: string, membre: string): OffreGenerale[] {
  const x = c.e.vx[v]!;
  const raison = refusMembre(x, membre, 'general')?.raison;
  const r = raison === undefined ? {} : { raison };
  return [
    ...Object.entries(x.crises).map(([crise, { k }]) => ({ cle: crise, action: 'gerer' as const, crise, nom: `Gérer : ${CRISES[k as NumeroCrise].nom.toLowerCase()}`, jet: `2d6 + attribut + compétence ≥ ${DIFFICULTE_CRISE}`, ...r })),
    { cle: 'devoir', action: 'devoir', nom: 'Faire son devoir', prix: '+1 PC', jet: 'Sans jet', ...r },
    { cle: 'depasser', action: 'depasser', nom: 'Se dépasser', jet: `2d6 ≥ ${DIFFICULTE_DEPASSER} : des PC ; raté : −1 PC`, ...r },
  ];
}

// ───────────────────────────────────────────────────────────── what weighs on a ship

/** A label on a ship: what it does, how long, and what takes it away. */
export interface Poids {
  cle: string;
  nom: string;
  valeur?: string;
  texte: string;
  duree?: string;
  genre: 'effet' | 'crise' | 'temps' | 'avance';
  /** The data of `effet_oter`, or the crisis of `crise_oter`. */
  oter?: { commande: 'effet_oter' | 'crise_oter'; donnees: Record<string, unknown> };
}
const FIN = 'Jusqu’à son prochain tour.';
export function poidsSur(c: Combat, v: string): Poids[] {
  const x = c.e.vx[v]!;
  const oter = (donnees: Record<string, unknown>): Poids['oter'] => ({ commande: 'effet_oter', donnees: { vaisseau: v, ...donnees } });
  return [
    ...Object.entries(x.crises).map(([nom, y]): Poids => {
      const { nom: dit, aigue } = CRISES[y.k as NumeroCrise];
      return {
        cle: nom, genre: 'crise', nom: dit, ...(aigue ? { valeur: 'aiguë' } : {}), texte: EFFETS_CRISES[y.k as NumeroCrise],
        duree: aigue ? `Frappe à la fin du round ${y.round + 1}, si personne ne la règle.` : 'Tant que personne ne la règle.', oter: { commande: 'crise_oter', donnees: { vaisseau: v, crise: nom } },
      };
    }),
    ...Object.entries(x.effets).map(([nom, f]): Poids => ({
      cle: nom, genre: 'effet', nom: f.genre === 'evasives' ? 'Évitement' : f.genre === 'fantome' ? 'Écho fantôme' : 'Moteurs boostés',
      valeur: f.ca !== undefined ? `CA ${signe(f.ca)}` : `vitesse ${signe(f.vitesse ?? 0)}`, texte: f.ca !== undefined ? `${signe(f.ca)} à la CA.` : `${signe(f.vitesse ?? 0)} à la vitesse.`, duree: FIN, oter: oter({ effet: nom }),
    })),
    ...(x.soutien ? [{ cle: 'soutien', genre: 'effet' as const, nom: 'Soutien', valeur: NOMS_POSTES[x.soutien], texte: 'La prochaine action de ce poste coûte 2 PC de moins.', duree: FIN, oter: oter({ soutien: true }) }] : []),
    ...(x.malus > 0 ? [{ cle: 'malus', genre: 'effet' as const, nom: 'Systèmes surchargés', valeur: `−${x.malus} PC`, texte: `Son prochain tour commence avec ${x.malus} PC de moins.`, duree: 'À son prochain tour.', oter: oter({ malus: true }) }] : []),
    ...Object.entries(x.contre).map(([k, n]): Poids => ({ cle: `contre.${k}`, genre: 'effet', nom: `Contre-mesures : ${nomDe(c, k)}`, valeur: signe(n), texte: `${signe(n)} pour toucher ${nomDe(c, k)}.`, duree: FIN, oter: oter({ contre: k }) })),
    ...Object.entries(x.fuite).filter(([k, n]) => n > 0 && possede(c.e.vx, k)).map(([k, n]): Poids => ({
      cle: `fuite.${k}`, genre: 'avance', nom: `Avance sur ${nomDe(c, k)}`, valeur: `${n} sur ${FUITE_MAX}`, texte: `À ${FUITE_MAX} sur chaque adversaire, il quitte le combat.`,
    })),
    ...(x.duree > 0 ? [{ cle: 'duree', genre: 'temps' as const, nom: 'Ne reste pas', valeur: `${x.duree} ${x.duree > 1 ? 'tours' : 'tour'}`, texte: 'Il quitte le combat quand ses tours sont écoulés.' }] : []),
  ];
}

// ───────────────────────────────────────────────────────────── what waits for an answer

/** What the GM still has to say of a roll or a shot. */
export type Attente =
  | { genre: 'jet'; nom: string; j: JetEspace; attend: 'total' | 'contre' | 'mj' | 'egalite' | 'systeme' | 'pret' }
  | { genre: 'tir'; nom: string; tir: TirEspace };
/** Everything that waits, the latest first. A roll to dodge waits by its shot once it is made. */
export function attentesDe(c: Combat): Attente[] {
  const jets = Object.entries(c.e.jets).filter(([, j]) => j.res === null && possede(c.e.vx, j.v)).map(([nom, j]): Attente => {
    const r = conclure(c, j);
    return { genre: 'jet', nom, j, attend: 'attend' in r ? r.attend : 'pret' };
  }).filter((a) => a.genre !== 'jet' || a.j.action !== 'esquive' || a.attend !== 'pret');
  const tirs = Object.entries(c.e.tirs).filter(([, t]) => t.regle === null && possede(c.e.vx, t.v)).map(([nom, tir]): Attente => ({ genre: 'tir', nom, tir }));
  const pas = (a: Attente): number => (a.genre === 'jet' ? a.j.pas : a.tir.pas);
  return [...jets, ...tirs].sort((a, b) => pas(b) - pas(a));
}
/** The side whose total is still missing, for a roll against one or against all: `null` is the one who acts. */
export function manquants(j: JetEspace): (string | null)[] {
  const vs = j.vs === null ? [] : Object.entries(j.vs).filter(([, x]) => totalDe(x) === null).map(([k]) => k);
  return [...(totalDe(j) === null ? [null] : []), ...(j.contre !== null && totalDe(j.contre) === null ? [j.contre.cle] : []), ...vs];
}
/** « 2d6 +3 », and what must be reached. */
export const formuleJet = (j: JetEspace): string => `2d6${j.bonus === 0 ? '' : ` ${signe(j.bonus)}`}${j.difficulte === null ? '' : ` ≥ ${j.difficulte}`}`;
/** The dice of its damage, `null` for a weapon whose damage nobody wrote: there is nothing to roll. */
export const formuleDegats = (t: TirEspace): string | null => (t.arme.degats.trim() === '' ? null : ditDegats(t.arme.degats, t.bonus_degats));

/** What a shot would take from a target with this total, armour and halving counted. */
export const prendraitAvec = (c: Combat, t: TirEspace, k: string, brut: number, flak: number | null): number => prendrait(c, { ...t, degats: brut, flak: t.flak && { ...t.flak, degats: flak } }, k) ?? 0;

/**
 * Whom a shot may be given to: everyone still there but who fires, its opponents first; never filtered by the distance. `classe` is that
 * of the hull (`null`: an installation), `traits` those of the weapon: a fighter is told apart, with what it changes to the shot.
 */
export interface CibleTir { cle: string; nom: string; camp: CampTable; classe: ClasseVaisseau | null; traits: readonly string[]; precision: string; hors: boolean }
export function ciblesDe(c: Combat, t: TirEspace | null, v: string): CibleTir[] {
  const ennemi = campDe(c, v) === 'ennemi';
  return ordre(c).filter((k) => k !== v && c.e.vx[k]!.sorti === null)
    .sort((a, b) => Number((campDe(c, a) === 'ennemi') === ennemi) - Number((campDe(c, b) === 'ennemi') === ennemi))
    .map((k) => {
      const f = chiffresCombat(c, k);
      const total = t && toucherContre(c, t, k);
      const change = t ? bonusContre(c, t, k) : 0;
      return {
        cle: k, nom: nomDe(c, k), camp: campDe(c, k), hors: horsJeu(c, k), classe: c.navire(k)?.combat.classe ?? null, traits: t?.arme.traits ?? [],
        precision: f.ca === null ? 'Installation' : `CA ${f.ca} · ${f.pv} PV · armure ${f.armure}${change === 0 || total == null ? '' : ` · toucher ${total}`}`,
      };
    });
}
/** Whom an opposed action may aim at: any ship still in play but itself. */
export const opposables = (c: Combat, v: string): CibleTir[] => ciblesDe(c, null, v).filter((x) => !estInstallation(c, x.cle) && !x.hors);

/** What a ship may take instead of a hit: `null` when it can, else why not. */
export const refusDeCrise = (c: Combat, v: string): { crise: string | null; tenezbon: string | null } =>
  ({ crise: refusCrise(c, v)?.raison ?? null, tenezbon: refusTenezBon(c, v)?.raison ?? null });

export { CRISES, FUITE_MAX, campDe, estInstallation, fuite, horsJeu, meneParJoueurs, nomSysteme, ordre, reparables, totalDe, visables };
export type { Action, Combat, EtatEspace, JetEspace, NumeroCrise, TirEspace };
