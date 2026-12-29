// The race (`swn/course`, session model § 5.5), played through the real core and the real thread on an invented one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { verifierModuleSeance, type Hasard, type ModuleSeance } from '../../table/seance/contrat.js';
import type { ElementLu, OutilFil, PreparationFil } from '../../table/seance/effets.js';
import type { Jet } from '../../table/seance/entree.js';
import { hasardSeme, Partie } from '../../table/seance/monde-noyau.js';
import { reglesFil } from '../../table/seance/exemples/monde-fil.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import { construireVue } from '../../table/seance/vue.js';
import type { Catalogue } from '../personnages/index.js';
import { course, MESURES_COURSE, schemaVueCourse, type VueCourse } from './course.js';
import { arrivee, baseJet, degatsNets, egalites, general, prendrait, type ContexteCourse, type EtatCourse, type LectureCourse } from './course-regles.js';
import { genreCourse, schemaElementCourse, verifierElementCourse, type ElementCourse } from './elements-course.js';
import { COMBATS_RESOLUS_EXEMPLE, SEANCE_EXEMPLE } from './exemples/seance-exemple.js';
import { modulePj, type AmorcePj } from './pj.js';
import { pnj, type ContextePnj } from './pnj.js';
import type { Profil } from './types-profil.js';
import { vaisseau, type AmorceVaisseau } from './vaisseau.js';

const { catalogue: _nom, version, ...natures } = JSON.parse(readFileSync('src/outils/swn/exemples/catalogue-essai-personnages.json', 'utf8'));
const [MAELLE] = JSON.parse(readFileSync('src/outils/swn/exemples/personnages-essai.json', 'utf8')).personnages;
const VIGIE_PROFIL = { v: 1, espece: 'humain', dv: 1, pv_fixe: 4, ca: 12, attaque: 1, moral: 8, competence: 1, sauvegarde: 15, deplacement_m: 10, bonus_degats: 0, actions: [] };
const CTX: ContexteCourse & Partial<ContextePnj> = {
  profils: { vigie: { nom: 'Vigie', version: 1, donnees: VIGIE_PROFIL as unknown as Profil } }, armes: {},
  personnages: { catalogue: { version, natures } as Catalogue, reglages: { version: '1' } },
  vaisseaux: Object.fromEntries(Object.entries(COMBATS_RESOLUS_EXEMPLE).map(([cle, combat]) => [cle, { combat }])),
};

const COLIBRI = 'vaisseau.le-colibri';
const PILOTE = 'pj.maelle';
const VIGIE = 'pnj.teo';
const PASSE = 'la-passe';
const ESPACE = `episode:${PASSE}`;

/** An invented race with one stage for each thing a stage may change. */
const LA_PASSE: ElementCourse = {
  titre: 'La passe des Lanternes', bareme: [5, 3, 2, 1], zero_pv: { points: 2, pv: 5 },
  patrouille: { nom: 'La vigie', ca: 13, toucher: 4, arme: { nom: 'Canon de vigie', degats: '2d6' } },
  concurrents: [
    { cle: 'colibri', nom: 'Le Colibri', source: { participant: COLIBRI }, a_nous: true },
    { cle: 'mante', nom: 'La Mante', source: { combat: 'la-mante' }, bonus_course: 1, profil: 'champion' },
    { cle: 'butor', nom: 'Le Butor', source: { combat: 'le-butor' }, seul: true, profil: 'favori', route: 'dedans' },
    {
      cle: 'guepe', nom: 'La Guêpe', profil: 'brute', reparation: 1,
      source: { libre: {
        v: 1, equipage: { genre: 'pnj', pc: 5, competence: 1 },
        coque: { source: 'saisie', classe: 'fregate', pv: 18, ca: 13, armure: 4, vitesse: 3, armes: [{ cle: 'eventail', nom: 'Éventail', degats: '2d6', traits: ['flak'] }, { cle: 'harpon', nom: 'Harpon', degats: '2d8' }] },
      } },
    },
  ],
  etapes: [
    { cle: 'chauffe', titre: 'Tour de chauffe', drapeaux: { chauffe: true }, routes: [{ cle: 'large', bonus: 0 }] },
    { cle: 'depart', titre: 'Le départ', drapeaux: { depart: true, caisses: 3 }, routes: [{ cle: 'large', bonus: 0 }] },
    { cle: 'arche', titre: 'L’arche', obstacle: 'l’arche', drapeaux: { rocher: true }, routes: [{ cle: 'large', bonus: 0 }, { cle: 'dedans', bonus: 2, choc: 12 }] },
    { cle: 'nuee', titre: 'La nuée', drapeaux: { aveugle: true, patrouille: 'deux', tirs: -2 }, routes: [{ cle: 'large', bonus: 0 }] },
    { cle: 'soleil', titre: 'Le soleil', drapeaux: { eruption: true, double: true }, routes: [{ cle: 'large', bonus: 0 }] },
    { cle: 'arrivee', titre: 'L’arrivée', scene: 'le-relais-kestrel', drapeaux: { fin: true }, routes: [] },
  ],
  cartes: [
    { cle: 'poussee', nom: 'Poussée', texte: '+2 au jet de course de l’étape.', effet: { t: 'jet', n: 2 } },
    { cle: 'ecran', nom: 'Écran', texte: '+2 de CA.', effet: { t: 'ca', n: 2 } },
    { cle: 'reserve', nom: 'Réserve', texte: '+2 PC.', effet: { t: 'pc', n: 2 } },
    { cle: 'colmatage', nom: 'Colmatage', texte: 'Une réparation sans jet.', effet: { t: 'reparer' } },
    { cle: 'parasites', nom: 'Parasites', texte: 'Un concurrent perd 2 PC.', effet: { t: 'brouiller', n: 2 } },
    { cle: 'mine', nom: 'Mine', texte: '2d6 à celui de derrière.', effet: { t: 'mine', degats: '2d6' }, exemplaires: 1 },
  ],
};

const outil = (contexte: ContexteCourse = CTX): OutilFil => ({
  modules: [modulePj, pnj, vaisseau, course] as unknown as ModuleSeance[], systeme: contexte,
  mesures: MESURES_COURSE,
  genresParticipant: [{ genre: 'swn/pj', module: 'swn/pj', joueurs: true }, { genre: 'swn/pnj', module: 'swn/pnj' }, { genre: 'swn/vaisseau', module: 'swn/vaisseau' }],
  joueurs: ({ genre, etat }) => (genre === 'swn/vaisseau' ? (etat as { camp?: string } | undefined)?.camp === 'joueurs' : undefined),
});
const element = (donnees: unknown): ElementLu => ({ cle: PASSE, genre: 'swn/course', forme: 1, section: null, position: 0, donnees: donnees as Record<string, unknown> });
const scene = (cle: string) => ({ cle, position: 0, titre: cle, section: cle, html: '', sons: [], fichiers: [] });
const preparation = (donnees: unknown = LA_PASSE, contexte?: ContexteCourse): PreparationFil =>
  ({ elements: [element(donnees)], scenes: [scene('le-relais-kestrel')], outils: [outil(contexte)] } as unknown as PreparationFil);

const AMORCE_COLIBRI: AmorceVaisseau = {
  nom: 'Le Colibri', camp: 'joueurs', combat: COMBATS_RESOLUS_EXEMPLE['le-colibri']!, source: null,
  etat: { pv: 17, moteurs: null, systemes: {} },
  ajustements: { equipiers: [{ participant: PILOTE, postes: ['passerelle', 'capitaine'] }, { participant: VIGIE, postes: ['comms', 'artillerie', 'ingenierie'] }] },
};
const AMORCE_PILOTE: AmorcePj = {
  source: { outil: 'swn/personnages', cle: 'maelle-d-essai', id: 41, version: 3, version_jeu: 5, catalogue: '1.0', reglages: '1' },
  histoire: MAELLE.histoire, xp: MAELLE.xp, credits: MAELLE.credits, libre: false, jeu: MAELLE.etat_jeu,
};

/** One evening of race. The dice may be said in advance: `des(3, 6)` for the next two, then the seeded chance goes on. */
class Soiree extends Partie {
  prevus: number[] = [];
  readonly truque: Hasard = {
    reel: () => { const v = this.prevus.shift(); return v === undefined ? this.hasard.reel() : v; },
    cle: () => this.hasard.cle(),
  };
  constructor(readonly prep: PreparationFil = preparation(), graine = 7) {
    super(reglesFil(prep), graine);
    const sans = { source: null, portee: 'seance' as const };
    this.jouer(this.socle('ouvrir'), {}, { apport: [
      { cle: PILOTE, genre: 'swn/pj', nom: 'Maëlle', amorce: AMORCE_PILOTE, ...sans },
      { cle: VIGIE, genre: 'swn/pnj', nom: 'Teo', amorce: { profil: 'vigie', camp: 'allie' }, ...sans },
      { cle: COLIBRI, genre: 'swn/vaisseau', nom: 'Le Colibri', amorce: AMORCE_COLIBRI, ...sans },
    ] });
    this.jouer(this.socle('episode_creer', { cle: PASSE, module: 'swn/course', element: PASSE }));
  }
  /** The next dice, as [value, faces]. */
  des(...l: [number, number][]): this { this.prevus = l.map(([v, f]) => (v - 0.5) / f); return this; }
  /** Plays a gesture of the race; gives the id of its entry. */
  geste(nom: string, donnees: object = {}, pour?: string): string {
    const id = this.jouer({ sorte: `swn/course:${nom}`, espace: ESPACE, donnees, ...(pour ? { pour } : {}) }, {}, { hasard: this.truque });
    assert.deepEqual(this.prevus, [], `${nom} : tous les dés annoncés ont servi`);
    return id;
  }
  non(nom: string, donnees: object = {}, pour?: string): string { return this.refus({ sorte: `swn/course:${nom}`, espace: ESPACE, donnees, ...(pour ? { pour } : {}) }); }
  get c(): EtatCourse { return this.etat<EtatCourse>(ESPACE); }
  v(cle: string) { return this.c.v[cle]!; }
  /** The entry of a gesture and those that came with it, in order. */
  avec(id: string) {
    const rang = this.seance.journal.findIndex((l) => !('illisible' in l) && l.entree.id === id);
    return this.seance.journal.slice(rang).flatMap((l) => ('illisible' in l ? [] : [l]));
  }
  jets(id: string): Jet[] { return this.avec(id).flatMap((l) => l.entree.jets ?? []); }
  lecture(): LectureCourse {
    const { etats } = this.seance;
    const fil = this.etat<EtatFil>('fil');
    return { etat: (e: string) => etats[e]?.etat, espaces: () => Object.keys(etats), participant: (k: string) => fil.participants[k], element: (k: string) => (k === PASSE ? this.prep.elements[0] : undefined), systeme: CTX, le: '2030-01-10T20:00:00.000Z' } as unknown as LectureCourse;
  }
  /** Everyone engaged and the initiative settled: the order is the one of the element. */
  static prete(prep?: PreparationFil): Soiree {
    const s = new Soiree(prep);
    s.des([4, 8], [6, 8], [5, 8]).geste('engager', { concurrents: ['colibri', 'mante', 'butor', 'guepe'] });
    s.geste('initiative', { concurrent: 'colibri', de: 8 });
    for (const [cle, valeur] of [['colibri', 9], ['mante', 8], ['butor', 7], ['guepe', 6]] as const) s.geste('regler', { concurrent: cle, champ: 'initiative', valeur });
    return s;
  }
  /** At a stage of this number, the ones before being run on fixed dice; the order stays the one of the element. */
  static etape(n: number, prep?: PreparationFil): Soiree {
    const s = Soiree.prete(prep);
    for (let i = 1; i <= n; i += 1) {
      s.geste('partir');
      if (i < n) s.finir({ colibri: 16, mante: 15, butor: 14, guepe: 13 });
    }
    return s;
  }
  /** Every race roll at these totals, then the stage validated. */
  finir(totaux: Record<string, number>): void {
    if (this.c.phase === 'caisses') this.geste('phase', { vers: 'actions' });
    this.geste('phase', { vers: 'jets' });
    for (const [concurrent, total] of Object.entries(totaux)) this.geste('jeter', { concurrent, total });
    this.geste('valider');
  }
}
const unique = (o: Record<string, unknown>): string => { const k = Object.keys(o); assert.equal(k.length, 1, JSON.stringify(o)); return k[0]!; };
const copie = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

// ---- The contract.

test('le module tient le contrat, et ses mesures sont celles qu’il déclare', () => {
  assert.deepEqual(verifierModuleSeance(course as unknown as ModuleSeance), []);
  assert.deepEqual(course.chemins, [], 'corriger ne touche pas la course : elle a ses propres commandes');
  assert.equal(Object.hasOwn(course, 'durables'), false, 'elle ne propose rien à reporter');
});

test('l’élément : une course se lit, et chaque faute se dit en mots', () => {
  assert.equal(verifierElementCourse(LA_PASSE), null);
  assert.equal(genreCourse.schema.safeParse({ ...LA_PASSE, zero_pv: { points: -2, pv: 5 } }).success, false, 'la perte se dit en positif');
  const faute = (plus: Partial<ElementCourse>) => verifierElementCourse({ ...LA_PASSE, ...plus });
  const [un, deux] = LA_PASSE.concurrents;
  assert.match(faute({ concurrents: [un!, { ...deux!, cle: 'colibri' }] })!, /sert deux fois/);
  assert.match(faute({ concurrents: [{ ...un!, cle: 'rocher' }] })!, /réservée/);
  assert.match(faute({ patrouille: undefined })!, /pas de patrouille/);
  assert.match(faute({ cartes: [] })!, /pas de caisses sans cartes/);
  assert.match(faute({ etapes: [{ ...LA_PASSE.etapes[0]!, routes: [] }] })!, /au moins une route/);
  assert.match(faute({ etapes: [LA_PASSE.etapes[5]!, LA_PASSE.etapes[0]!] })!, /l’arrivée est la dernière/);
  assert.match(faute({ cartes: [{ ...LA_PASSE.cartes[0]!, effet: { t: 'mine', degats: 'beaucoup' } }] })!, /dégâts illisibles/);
});

// ---- Its birth, and what it copies.

test('la course naît sans concurrent ; engager copie les chiffres, et la coque du vaisseau de la séance telle qu’elle est', () => {
  const s = new Soiree();
  assert.deepEqual([s.c.phase, s.c.etape, s.c.v], ['preparation', 0, {}]);
  assert.deepEqual(s.c.pioche, { poussee: 2, ecran: 2, reserve: 2, colmatage: 2, parasites: 2, mine: 1 });
  s.geste('engager', { concurrents: ['colibri', 'mante'] });
  const { colibri, mante } = s.c.v;
  assert.deepEqual([colibri!.joueurs, colibri!.participant, colibri!.pv, colibri!.pv_max, colibri!.initiative, colibri!.bonus_course], [true, COLIBRI, 17, 20, null, 0]);
  assert.deepEqual(Object.keys(colibri!.equipage), [PILOTE, VIGIE]);
  assert.deepEqual([mante!.joueurs, mante!.participant, mante!.pv, mante!.competence, mante!.pc_tour, mante!.bonus_course], [false, null, 25, 2, 4, 1]);
  assert.equal(typeof mante!.initiative, 'number');
  assert.equal(s.non('engager', { concurrents: ['mante'] }), 'deja_engage');
  assert.equal(s.non('engager', { concurrents: ['personne'] }), 'concurrent_inconnu');
});

test('la base du jet de course : le poste de pilotage, la vitesse et le bonus de course, calculés à chaque fois', () => {
  const s = Soiree.prete();
  const l = s.lecture();
  assert.equal(baseJet(l, s.v('mante')), 2 + 3 + 1, 'le bonus de course s’ajoute à la base');
  assert.equal(baseJet(l, s.v('butor')), 1 + 5);
  const avant = baseJet(l, s.v('colibri'));
  assert.equal(typeof avant, 'number', 'la fiche du pilote dit sa part');
  s.geste('regler', { concurrent: 'mante', champ: 'bonus_course', valeur: 3 });
  assert.equal(baseJet(l, s.v('mante')), 8);
  s.geste('regler', { concurrent: 'mante', champ: 'vitesse', valeur: 2 });
  assert.equal(baseJet(l, s.v('mante')), 7);
});

test('le bonus de course compte au jet de course et à rien d’autre', () => {
  const s = Soiree.etape(1);
  s.geste('suivant', { depuis_pas: 0 });
  s.geste('suivant', { depuis_pas: 1 });
  assert.equal(s.c.actif, 'mante');
  const [action] = s.jets(s.des([3, 6], [4, 6]).geste('agir', { concurrent: 'mante', action: 'boost' }));
  assert.deepEqual([action!.bonus, action!.total], [2, 9]);
  s.geste('phase', { vers: 'jets' });
  const [jet] = s.jets(s.des([3, 6], [4, 6]).geste('jeter', { concurrent: 'mante' }));
  assert.deepEqual([jet!.formule, jet!.total], ['2d6+6', 13]);
  assert.deepEqual([s.v('mante').jet!.mods, s.v('mante').jet!.total], [2, 15], 'le boost s’ajoute après');
});

// ---- A whole race.

test('une course de bout en bout : chauffe, départ, obstacle, nuée, éruption, arrivée', () => {
  const s = Soiree.prete();
  const depart = copie(s.etat(`entite:${COLIBRI}`));

  // The warm-up: its points are counted apart, and settle the starting order.
  s.geste('partir');
  assert.deepEqual([s.c.phase, s.c.etape, s.v('mante').pc], ['actions', 1, 4]);
  s.des([1, 6], [1, 6], [6, 6], [6, 6], [2, 6], [2, 6]).geste('jets_lancer');
  assert.equal(s.c.phase, 'jets', 'on attend le jet des joueurs');
  assert.deepEqual([s.v('mante').jet!.total, s.v('butor').jet!.total, s.v('guepe').jet!.total], [8, 18, 8]);
  s.geste('jeter', { concurrent: 'colibri', total: 10 });
  assert.equal(s.c.phase, 'classement', 'le dernier jet fait le classement');
  assert.deepEqual(arrivee(s.c), ['butor', 'colibri', 'mante', 'guepe']);
  s.geste('valider');
  assert.deepEqual(Object.values(s.c.v).map((v) => [v.chauffe, v.points]), [[3, 0], [2, 0], [5, 0], [1, 0]]);

  // The start: the workshop first, the crates from the last to the first, a boosted ship that overtakes is hit.
  s.geste('partir');
  assert.equal(s.v('colibri').pv, 20, 'l’atelier rend la coque avant la première étape');
  assert.deepEqual(general(s.c, LA_PASSE.etapes[1]!), ['butor', 'colibri', 'mante', 'guepe']);
  s.des([2, 6], [3, 6]).geste('caisses_lancer');
  assert.deepEqual([s.v('guepe').manche.d6, s.v('mante').manche.d6, s.v('colibri').manche.d6], [2, 3, null]);
  s.des([1, 11], [4, 6]).geste('caisse', { concurrent: 'colibri', de: 5 });
  assert.deepEqual([s.v('colibri').carte, s.c.caisses, s.v('butor').manche.d6], ['colmatage', 2, 4], 'les cartes se rangent par clé : le premier dé est la première');
  assert.equal(s.c.pioche.colmatage, 1);
  s.geste('suivant', { depuis_pas: 0 });
  assert.equal(s.non('suivant', { depuis_pas: 0 }), 'pas_perime');
  s.geste('suivant', { depuis_pas: 1 });
  assert.equal(s.c.actif, 'colibri');
  s.geste('agir', { concurrent: 'colibri', action: 'boost' }, VIGIE);
  s.geste('total', { jet: unique(s.c.jets), total: 8 }, VIGIE);
  assert.equal(s.v('colibri').manche.boost, true);
  s.geste('phase', { vers: 'jets' });
  for (const [k, total] of [['butor', 9], ['mante', 8], ['guepe', 7]] as const) s.geste('jeter', { concurrent: k, total });
  s.des([6, 6]).geste('jeter', { concurrent: 'colibri', total: 12 });
  const du = s.c.coups[unique(s.c.coups)]!;
  assert.deepEqual([du.de, du.brut, du.net, du.perdu, du.du], ['depart', 6, 1, 0, true], 'un vaisseau doublé, un dé, moins l’armure ; il est dû à la validation');
  s.geste('valider');
  assert.deepEqual([s.v('colibri').points, s.v('colibri').pv], [5, 19]);

  // The arch: inside gives +2, and hits under 12.
  s.geste('partir');
  s.geste('route', { concurrent: 'colibri', route: 'dedans' });
  assert.equal(s.v('butor').route, 'dedans', 'chacun garde sa route quand l’étape l’a');
  s.des([1, 6], [1, 6], [1, 6], [1, 6], [3, 6], [3, 6], [3, 6], [3, 6], [6, 6], [6, 6]).geste('jets_lancer');
  assert.deepEqual([s.v('butor').jet!.total, s.v('butor').choc!.net, s.v('butor').pv], [10, 10, 2]);
  s.des([1, 6], [2, 6], [3, 6], [4, 6]).geste('jeter', { concurrent: 'colibri', total: 9 });
  assert.deepEqual([s.v('colibri').jet!.total, s.v('colibri').choc!.net, s.v('colibri').pv], [11, 5, 14]);
  s.geste('valider');

  // The cloud: everyone but the champion is blind, two fighters hunt the first two who are not.
  s.geste('partir');
  assert.deepEqual(Object.keys(s.c.patrouille), ['chasseur-1', 'chasseur-2']);
  assert.ok(!Object.values(s.c.patrouille).some((x) => x.cible === 'mante'));
  s.finir({ colibri: 14, mante: 13, butor: 12, guepe: 11 });
  s.geste('partir');
  assert.equal(Object.values(s.v('colibri').crises)[0]!.crise, 3, 'l’éruption dérègle les vaisseaux des joueurs');
  assert.equal(s.v('mante').pc, 2, 'et coûte 2 PC aux autres');
  const avant = s.v('colibri').points;
  s.finir({ colibri: 14, mante: 13, butor: 12, guepe: 11 });
  assert.equal(s.v('colibri').points - avant, 10, 'la dernière étape compte double');
  s.geste('partir');
  assert.deepEqual([s.c.phase, s.etat<EtatFil>('fil').scene], ['fin', 'le-relais-kestrel'], 'l’arrivée lance sa scène');
  assert.equal(s.non('partir'), 'derniere_etape');
  assert.deepEqual(s.etat(`entite:${COLIBRI}`), depart, 'le vaisseau de la séance n’a pas bougé');
});

test('rien ne sort de la course : aucun écart hors de son espace, aucune action durable, l’entité du vaisseau intacte', () => {
  const s = Soiree.etape(3);
  const vaisseauAvant = s.seance.etats[`entite:${COLIBRI}`];
  s.geste('coup', { concurrent: 'colibri', n: 9 });
  s.geste('coup', { concurrent: 'colibri', n: 40 });
  s.geste('crise', { concurrent: 'colibri', crise: 5 });
  s.finir({ mante: 20, butor: 19, guepe: 18, colibri: 17 });
  assert.deepEqual([s.v('colibri').pv, s.seance.etats[`entite:${COLIBRI}`]], [5, vaisseauAvant]);
  for (const l of s.seance.journal) {
    assert.ok(!('illisible' in l));
    if (!l.entree.sorte.startsWith('swn/course:')) continue;
    assert.deepEqual(l.entree.ecarts.filter((x) => x.espace !== ESPACE), [], l.entree.sorte);
    assert.equal(l.entree.durables, undefined, l.entree.sorte);
  }
});

test('à zéro PV, le vaisseau s’arrête à la validation : des points en moins sans passer sous zéro, et quelques PV', () => {
  const s = Soiree.etape(3);
  s.geste('regler', { concurrent: 'colibri', champ: 'points', valeur: 0 });
  s.geste('coup', { concurrent: 'colibri', n: 99 });
  assert.equal(s.v('colibri').pv, 0);
  s.finir({ mante: 20, butor: 19, guepe: 18, colibri: 17 });
  assert.deepEqual([s.v('colibri').points, s.v('colibri').pv], [0, 5], '1 point gagné, 2 perdus');
});

// ---- The ties.

test('les égalités d’initiative : proposées, départagées à la main ou aux dés, et oubliées quand l’initiative change', () => {
  const s = Soiree.prete();
  s.geste('regler', { concurrent: 'mante', champ: 'initiative', valeur: 9 });
  s.geste('regler', { concurrent: 'butor', champ: 'initiative', valeur: 9 });
  assert.deepEqual(egalites(s.c), [{ initiative: 9, concurrents: ['colibri', 'mante', 'butor'] }]);
  const propositions = course.propositions!(s.lecture(), ESPACE);
  assert.deepEqual(propositions.map((p) => p.commande.sorte), ['swn/course:departager']);
  assert.equal(general(s.c, null)[0], 'colibri', 'sans départage, les joueurs passent devant');
  assert.equal(s.non('departager', { initiative: 6 }), 'sans_egalite');
  assert.equal(s.non('departager', { initiative: 9, ordre: ['colibri', 'mante'] }), 'ordre_incomplet');
  s.geste('departager', { initiative: 9, ordre: ['butor', 'colibri', 'mante'] });
  assert.deepEqual(general(s.c, null), ['butor', 'colibri', 'mante', 'guepe']);
  assert.deepEqual(egalites(s.c), []);
  // By dice: Le Colibri and La Mante are even again, and roll again between them alone.
  s.des([3, 8], [3, 8], [7, 8], [2, 8], [5, 8]).geste('departager', { initiative: 9 });
  assert.deepEqual(general(s.c, null), ['butor', 'mante', 'colibri', 'guepe']);
  s.geste('regler', { concurrent: 'mante', champ: 'initiative', valeur: 6 });
  assert.deepEqual(egalites(s.c), [{ initiative: 6, concurrents: ['mante', 'guepe'] }], 'le rang d’une autre initiative ne vaut plus');
});

test('des jets de course égaux se rangent par l’initiative, et personne n’est arrivé deux fois à la même place', () => {
  const s = Soiree.etape(1);
  s.finir({ guepe: 12, butor: 12, mante: 12, colibri: 12 });
  assert.deepEqual(arrivee(s.c), ['colibri', 'mante', 'butor', 'guepe']);
  assert.deepEqual(Object.values(s.c.v).map((v) => v.chauffe), [5, 3, 2, 1]);
});

// ---- Undo, start again, make again.

test('« recommencer l’étape » est une remise : aucun écart, et l’état revient à celui d’avant le départ', () => {
  const s = Soiree.etape(2);
  s.finir({ colibri: 16, mante: 15, butor: 14, guepe: 13 });
  const avant = copie(s.c);
  const etape2 = s.seance.journal.length;
  s.geste('partir');
  s.geste('coup', { concurrent: 'mante', n: 12 });
  s.geste('phase', { vers: 'jets' });
  s.geste('jeter', { concurrent: 'colibri', total: 20 });
  const id = s.jouer(s.socle('remettre', { espaces: [ESPACE], repere: 'etape-3' }));
  assert.deepEqual(s.ligne(id).entree.ecarts, []);
  assert.deepEqual(s.c, avant);
  assert.ok(s.seance.journal.length > etape2, 'le journal garde ce qui a été joué');
  s.geste('partir');
  assert.deepEqual([s.c.etape, s.v('mante').pv], [3, 25]);
  s.annuler(s.geste('coup', { concurrent: 'mante', n: 3 }));
  assert.equal(s.v('mante').pv, 25);
});

test('un jet de course se refait seul : il rend les PV du choc, et le classement revient au dernier jet', () => {
  const s = Soiree.etape(3);
  s.geste('phase', { vers: 'jets' });
  s.des([6, 6], [6, 6], [6, 6], [6, 6]).geste('jeter', { concurrent: 'butor', total: 5 });
  assert.equal(s.v('butor').pv, 0);
  for (const [concurrent, total] of [['mante', 15], ['guepe', 14], ['colibri', 13]] as const) s.geste('jeter', { concurrent, total });
  assert.equal(s.c.phase, 'classement');
  assert.equal(s.non('jeter', { concurrent: 'butor', total: 12 }), 'jet_fait');
  const { nom } = s.v('butor').jet!;
  s.geste('refaire', { jet: nom });
  assert.deepEqual([s.c.phase, s.v('butor').jet, s.v('butor').pv, s.c.coups], ['jets', null, 12, {}]);
  s.des([6, 6], [6, 6], [6, 6], [6, 6]).geste('jeter', { concurrent: 'butor', total: 6 });
  s.geste('crise_a_la_place', { coup: unique(s.c.coups), crise: 1 });
  s.geste('refaire', { jet: s.v('butor').jet!.nom });
  assert.deepEqual([s.v('butor').crises, s.v('butor').manche.crise_prise, s.v('butor').pv], [{}, false, 12], 'la crise prise à la place du choc part avec lui');
  s.geste('jeter', { concurrent: 'butor', total: 14 });
  assert.deepEqual([s.c.phase, s.v('butor').jet!.total], ['classement', 16]);
  assert.equal(s.non('refaire', { jet: nom }), 'jet_inconnu');
});

test('annuler chaque geste, du dernier au premier, ramène l’état de départ, au bit près', () => {
  const s = Soiree.prete();
  const depart = copie(s.c);
  const ids: { id: string; avant: EtatCourse }[] = [];
  const joue = (nom: string, donnees: object = {}, pour?: string) => { const avant = copie(s.c); ids.push({ avant, id: s.geste(nom, donnees, pour) }); };
  joue('partir');
  joue('suivant', { depuis_pas: 0 });
  joue('agir', { concurrent: 'colibri', action: 'fantome' }, VIGIE);
  joue('total', { jet: unique(s.c.jets), total: 11 });
  joue('suivant', { depuis_pas: 1 });
  joue('conduire', { concurrent: 'mante' });
  joue('coup', { concurrent: 'butor', n: 4 });
  joue('crise_a_la_place', { coup: Object.keys(s.c.coups).find((k) => s.c.coups[k]!.sur === 'butor'), crise: 3 });
  joue('jets_lancer');
  joue('jeter', { concurrent: 'colibri', total: 12 });
  joue('valider');
  for (const { id, avant } of ids.reverse()) { s.annuler(id); assert.deepEqual(s.c, avant, s.ligne(id).entree.sorte); }
  assert.deepEqual(s.c, depart);
});

test('la somme des mesures égale la différence d’état : PV perdus et rendus, points de course', () => {
  const s = Soiree.etape(3);
  s.geste('coup', { concurrent: 'mante', n: 7 });
  s.geste('coup', { concurrent: 'mante', n: 90 });
  s.geste('regler', { concurrent: 'mante', champ: 'pv', valeur: 11 });
  s.geste('regler', { concurrent: 'mante', champ: 'pv_max', valeur: 9 });
  s.finir({ mante: 20, butor: 5, guepe: 18, colibri: 17 });
  const somme = (nom: string, sujet: string) => s.seance.journal.reduce((a, l) => a + ('illisible' in l ? 0 : (l.entree.mesures ?? []).filter((m) => m.nom === `swn.course.${nom}` && m.sujet === sujet).reduce((b, m) => b + m.valeur, 0)), 0);
  for (const [cle, depart] of [['mante', 25], ['butor', 12], ['guepe', 18], ['colibri', 17]] as const) {
    assert.equal(somme('pv_rendus', cle) - somme('pv_perdus', cle), s.v(cle).pv - depart, cle);
    assert.equal(somme('points', cle), s.v(cle).points, cle);
    assert.equal(somme('points_chauffe', cle), s.v(cle).chauffe, cle);
  }
});

// ---- The actions.

test('une action se paie avant le jet, se conclut seule, et « changer » la conclut autrement', () => {
  const s = Soiree.etape(1);
  s.geste('suivant', { depuis_pas: 0 });
  const pc = s.v('colibri').pc;
  const agir = s.geste('agir', { concurrent: 'colibri', action: 'fantome' }, VIGIE);
  assert.deepEqual([s.v('colibri').pc, s.c.jets[unique(s.c.jets)]!.res], [pc - 2, null], 'le total des joueurs est attendu');
  assert.equal(s.non('agir', { concurrent: 'colibri', action: 'fantome' }, VIGIE), 'deja_fait');
  assert.equal(s.non('agir', { concurrent: 'colibri', action: 'boost' }, VIGIE), 'a_deja_agi', 'un seul poste par étape');
  const jet = unique(s.c.jets);
  const [total, trancher] = s.avec(s.geste('total', { jet, total: 9 }));
  assert.deepEqual([total!.entree.cause, trancher!.entree.sorte], [agir, 'swn/course:trancher']);
  assert.equal(Object.values(s.v('colibri').effets)[0]!.ca, 1);
  s.jouer({ sorte: 'swn/course:trancher', espace: ESPACE, donnees: { jet, res: 'rate' }, remplace: trancher!.entree.id });
  assert.deepEqual([s.c.jets[jet]!.res, s.v('colibri').effets], ['rate', {}]);
  s.annuler(agir);
  assert.deepEqual([s.v('colibri').pc, s.c.jets, s.v('colibri').manche.faits], [pc, {}, []], 'annuler l’action emporte ce qui en découle');
});

test('un jet opposé : les joueurs l’emportent à égalité, en attaque comme en défense', () => {
  const s = Soiree.etape(1);
  s.geste('suivant', { depuis_pas: 0 });
  s.des([3, 6], [4, 6]).geste('agir', { concurrent: 'colibri', action: 'surcharge', contre: 'mante' }, VIGIE);
  const jet = unique(s.c.jets);
  assert.equal(s.c.jets[jet]!.total_contre, 9, 'l’équipage du MJ répond aussitôt');
  s.geste('total', { jet, total: 9 });
  assert.deepEqual([s.c.jets[jet]!.res, s.v('mante').pc], ['fait', 3], 'elle joue plus tard : ses PC tombent tout de suite');
  s.geste('suivant', { depuis_pas: 1 });
  s.des([3, 6], [4, 6]).geste('agir', { concurrent: 'mante', action: 'surcharge', contre: 'colibri' });
  const second = Object.keys(s.c.jets).find((k) => k !== jet)!;
  assert.deepEqual([s.c.jets[second]!.total, s.c.jets[second]!.total_contre], [9, null]);
  s.geste('total_contre', { jet: second, total: 9 });
  assert.equal(s.c.jets[second]!.res, 'rate');
});

test('un joueur joue pour son vaisseau quand la course l’attend, et rien d’autre', () => {
  const s = Soiree.etape(1);
  const joueur = (nom: string, donnees: object, pour = PILOTE) => {
    const r = s.essayer({ sorte: `swn/course:${nom}`, donnees, pour: s.pid(pour) }, { compte: 9, role: 'joueur', tenus: [pour] });
    return 'refus' in r ? r.refus.code : 'joué';
  };
  assert.notEqual(joueur('devoir', { concurrent: 'colibri' }), 'joué', 'ce n’est pas encore son tour');
  s.geste('suivant', { depuis_pas: 0 });
  assert.notEqual(joueur('devoir', { concurrent: 'mante' }), 'joué', 'pas le vaisseau d’un autre');
  assert.notEqual(joueur('coup', { concurrent: 'mante', n: 5 }), 'joué', 'pas un geste du MJ');
  assert.equal(joueur('devoir', { concurrent: 'colibri' }), 'joué');
  assert.equal(joueur('agir', { concurrent: 'colibri', action: 'boost' }), 'refuse', 'ce n’est pas son poste');
  assert.equal(joueur('agir', { concurrent: 'colibri', action: 'boost' }, VIGIE), 'joué');
  const [attendu] = (course.vuePour!(s.c, s.lecture(), [VIGIE]) as { attendus: { jet: string; seuil: number }[] }[])[0]!.attendus;
  assert.equal(attendu!.seuil, 8, 'il sait quel jet on attend de lui');
  assert.equal(joueur('total', { jet: attendu!.jet, total: 9 }), 'refuse', 'un autre que celui qui essaie');
  assert.equal(joueur('total', { jet: attendu!.jet, total: 9 }, VIGIE), 'joué');
  assert.equal(s.v('colibri').manche.boost, true);
  s.geste('phase', { vers: 'jets' });
  assert.notEqual(joueur('jeter', { concurrent: 'mante', total: 2 }), 'joué');
  assert.notEqual(joueur('jeter', { concurrent: 'colibri' }), 'joué', 'un joueur dit son total');
  assert.equal(joueur('jeter', { concurrent: 'colibri', total: 11 }), 'joué');
});

// ---- The shots, simulated.

test('le tir visé fait la moitié de ses dégâts, arrondie au supérieur, avant l’armure', () => {
  assert.equal(degatsNets(7, 0, 0, true), 4, '7 / 2 = 3,5, donc 4');
  assert.equal(degatsNets(16, 5, 0, true), 3);
  assert.equal(degatsNets(15, 0, 0, true), 8);
  assert.equal(degatsNets(7, 5, 0, false), 2);
  assert.equal(degatsNets(15, 15, 10, false), 10, 'le perforant n’ôte que de l’armure');
  assert.equal(degatsNets(3, 5, 0, true), 0);
  assert.equal(degatsNets(4, 5, 20, false), 4);

  const s = Soiree.etape(1);
  s.geste('suivant', { depuis_pas: 0 });
  s.geste('tirer', { concurrent: 'colibri', armes: ['canon-jumele'], vise: true }, VIGIE);
  const tir = unique(s.c.tirs);
  s.geste('tir_total', { tir, total: 20 });
  s.geste('tir_degats', { tir, total: 7 });
  assert.equal(s.c.tirs[tir]!.total, 16, 'viser coûte 4 au toucher');
  assert.equal(prendrait(s.c, s.c.tirs[tir]!, 'mante'), 4);
  s.geste('toucher', { tir, cible: 'mante' });
  assert.deepEqual([s.v('mante').pv, s.v('mante').armes_touchees], [21, ['lance-a-ions']], 'l’arme visée est en panne');
  assert.equal(s.non('toucher', { tir, cible: 'butor' }), 'tir_regle');
});

test('changer la cible d’un tir rend ses PV à la première, et l’annuler efface tout ce qui en découle', () => {
  const s = Soiree.etape(1);
  s.geste('suivant', { depuis_pas: 0 });
  const tirer = s.geste('tirer', { concurrent: 'colibri', armes: ['canon-jumele'] }, VIGIE);
  const tir = unique(s.c.tirs);
  s.geste('tir_total', { tir, total: 18 });
  s.geste('tir_degats', { tir, total: 9 });
  const touche = s.geste('toucher', { tir, cible: 'mante' });
  assert.equal(s.v('mante').pv, 25 - 9);
  s.jouer({ sorte: 'swn/course:toucher', espace: ESPACE, donnees: { tir, cible: 'butor' }, remplace: touche });
  assert.deepEqual([s.v('mante').pv, s.v('butor').pv, Object.keys(s.c.coups).length], [25, 12 - 9, 1]);
  s.annuler(tirer);
  assert.deepEqual([s.v('butor').pv, s.c.tirs, s.c.coups], [12, {}, {}]);
});

test('une arme à éclats lance deux fois, et garde le meilleur contre une petite cible seulement', () => {
  const s = Soiree.etape(1);
  for (let pas = 0; pas < 4; pas += 1) s.geste('suivant', { depuis_pas: pas });
  assert.equal(s.c.actif, 'guepe');
  s.des([5, 20], [18, 20], [1, 6], [2, 6], [6, 6], [6, 6]).geste('tirer', { concurrent: 'guepe', armes: ['eventail'] });
  const t = s.c.tirs[unique(s.c.tirs)]!;
  assert.equal(prendrait(s.c, t, 'butor'), 12 - 2, 'le Butor est un chasseur');
  assert.equal(prendrait(s.c, t, 'colibri'), 0, 'contre un grand vaisseau, le premier jet compte');
});

test('la patrouille tire, se fait abattre, et un rocher éclaté épargne le choc', () => {
  const s = Soiree.etape(4);
  assert.deepEqual(Object.values(s.c.patrouille).map((x) => x.cible), ['colibri', 'butor'], 'jamais le champion');
  s.geste('suivant', { depuis_pas: s.c.pas });
  s.geste('tirer', { concurrent: 'colibri', armes: ['canon-jumele'] }, VIGIE);
  const tir = unique(s.c.tirs);
  s.geste('tir_total', { tir, total: 17 });
  assert.equal(s.c.tirs[tir]!.total, 15, 'la nuée gêne chaque tir');
  s.geste('toucher', { tir, cible: 'chasseur-1' });
  assert.equal(s.c.patrouille['chasseur-1']!.etat, 'abattu');
  assert.equal(s.non('tir_chasseur', { chasseur: 'chasseur-1' }), 'chasseur_indisponible');
  s.des([15, 20], [6, 6], [5, 6]).geste('tir_chasseur', { chasseur: 'chasseur-2' });
  const sien = Object.keys(s.c.tirs).find((k) => k !== tir)!;
  assert.deepEqual([s.c.tirs[sien]!.total, s.c.tirs[sien]!.brut], [17, 11]);
  const [proposee] = course.propositions!(s.lecture(), ESPACE).filter((p) => p.cle.startsWith('tir.'));
  assert.deepEqual([proposee!.commande.sorte, proposee!.commande.donnees], ['swn/course:toucher', { tir: sien, cible: 'butor' }]);

  const r = Soiree.etape(3);
  r.geste('route', { concurrent: 'colibri', route: 'dedans' });
  r.geste('suivant', { depuis_pas: r.c.pas });
  r.geste('tirer', { concurrent: 'colibri', armes: ['canon-jumele'] }, VIGIE);
  r.geste('tir_total', { tir: unique(r.c.tirs), total: 16 });
  r.geste('toucher', { tir: unique(r.c.tirs), cible: 'rocher' });
  r.geste('phase', { vers: 'jets' });
  r.geste('jeter', { concurrent: 'colibri', total: 3 });
  assert.deepEqual([r.v('colibri').choc, r.v('colibri').jet!.seuil], [null, null]);
});

// ---- The crises.

test('une crise prend la place d’un coup : les PV reviennent, une fois par étape, une de plus par « Tenez bon ! »', () => {
  const s = Soiree.etape(3);
  for (const n of [6, 5, 4]) s.geste('coup', { concurrent: 'colibri', n });
  const [un, deux, trois] = Object.keys(s.c.coups);
  assert.equal(s.v('colibri').pv, 5);
  const crise = s.des([2, 6]).geste('crise_a_la_place', { coup: un });
  assert.deepEqual([s.v('colibri').pv, Object.values(s.v('colibri').crises).map((c) => c.crise)], [11, [2]], 'le dé dit la crise');
  assert.equal(s.non('crise_a_la_place', { coup: un, crise: 1 }), 'crise_deja_la');
  assert.equal(s.non('crise_a_la_place', { coup: deux, crise: 1 }), 'crise_deja_prise');
  s.geste('crise_a_la_place', { coup: deux, crise: 1, tenez_bon: true });
  assert.equal(s.v('colibri').pv, 16);
  assert.equal(s.non('crise_a_la_place', { coup: trois, crise: 1, tenez_bon: true }), 'deja_fait');
  const tenue = Object.entries(s.v('colibri').crises).find(([, c]) => c.crise === 1)![0];
  s.geste('sans_crise', { crise: tenue });
  assert.deepEqual([s.v('colibri').pv, s.v('colibri').manche.tenez_bon, s.v('colibri').manche.crise_prise], [11, false, true], 'ce qui l’avait permise revient, et rien d’autre');
  // Stuck engines: no race roll, last of the stage.
  s.geste('phase', { vers: 'jets' });
  assert.equal(s.non('jeter', { concurrent: 'colibri', total: 20 }), 'moteurs_bloques');
  for (const [concurrent, total] of [['mante', 9], ['butor', 13], ['guepe', 7]] as const) s.geste('jeter', { concurrent, total });
  assert.equal(arrivee(s.c).at(-1), 'colibri');
  assert.equal(s.c.phase, 'classement');
  s.annuler(crise);
  assert.equal(s.v('colibri').pv, 5);
});

test('une brèche non gérée coûte 2d10 à la fin de l’étape suivante, une panne d’arme se répare', () => {
  const s = Soiree.etape(3);
  s.geste('crise', { concurrent: 'mante', crise: 4 });
  s.geste('crise', { concurrent: 'mante', crise: 5 });
  assert.equal(s.non('tirer', { concurrent: 'mante', armes: ['lance-a-ions'] }), 'sans_arme');
  s.des([3, 6], [3, 6]).geste('agir', { concurrent: 'mante', action: 'reparations' });
  assert.deepEqual(Object.values(s.v('mante').crises).map((c) => c.crise), [4], 'la crise part avec la panne');
  s.finir({ mante: 20, butor: 19, guepe: 18, colibri: 17 });
  assert.equal(s.v('mante').pv, 25);
  s.geste('partir');
  s.geste('phase', { vers: 'jets' });
  for (const [concurrent, total] of [['mante', 20], ['butor', 19], ['guepe', 18], ['colibri', 17]] as const) s.geste('jeter', { concurrent, total });
  s.des([4, 10], [5, 10]).geste('valider');
  assert.deepEqual([s.v('mante').pv, s.v('mante').crises], [16, {}]);
});

// ---- What the GM leaves to the app.

test('conduire fait jouer un vaisseau du MJ selon son profil ; rien ne se fait sans le geste', () => {
  const s = Soiree.etape(1);
  s.geste('suivant', { depuis_pas: 0 });
  s.geste('suivant', { depuis_pas: 1 });
  const [p] = course.propositions!(s.lecture(), ESPACE);
  assert.deepEqual([p!.cle, p!.commande.sorte, p!.commande.donnees], ['conduite', 'swn/course:conduire', { concurrent: 'mante' }]);
  const avant = copie(s.c);
  const id = s.geste('conduire', { concurrent: 'mante' });
  assert.deepEqual(s.v('mante').manche.faits.map((f) => f.action), ['boost', 'tir'], 'le champion booste et tire');
  assert.equal(s.v('mante').pc, 0);
  assert.equal(s.non('conduire', { concurrent: 'mante' }), 'a_deja_agi');
  assert.equal(s.non('conduire', { concurrent: 'colibri' }), 'aux_joueurs');
  s.annuler(id);
  assert.deepEqual(s.c, avant, 'un seul retour défait tout son tour');
});

test('les cartes : chacune fait ce que dit son code, puis va à la défausse', () => {
  const s = Soiree.etape(3);
  const donner = (carte: string) => s.geste('carte_donner', { a: 'colibri', carte });
  s.geste('coup', { concurrent: 'colibri', n: 8 });
  donner('poussee');
  assert.equal(s.non('carte_donner', { a: 'colibri', carte: 'ecran' }), 'main_pleine');
  s.geste('carte_jouer', { concurrent: 'colibri' });
  assert.deepEqual([s.v('colibri').carte, s.c.defausse.poussee, Object.values(s.v('colibri').effets)[0]!.jet], [null, 1, 2]);
  donner('reserve');
  const { pc } = s.v('colibri');
  s.geste('carte_jouer', { concurrent: 'colibri' });
  assert.equal(s.v('colibri').pc, pc + 2);
  donner('parasites');
  assert.equal(s.non('carte_jouer', { concurrent: 'colibri' }), 'cible_attendue');
  s.geste('carte_jouer', { concurrent: 'colibri', cible: 'mante' });
  assert.equal(s.v('mante').pc, 2);
  donner('mine');
  s.des([6, 6], [6, 6]).geste('carte_jouer', { concurrent: 'colibri' });
  assert.equal(s.v('mante').pv, 25 - (12 - 5), 'la mine touche celui de derrière, moins l’armure');
  donner('colmatage');
  const { pv } = s.v('colibri');
  s.geste('carte_jouer', { concurrent: 'colibri' });
  assert.equal(s.v('colibri').pv, Math.min(20, pv + 3));
  const total = (t: Record<string, number>) => Object.values(t).reduce((a, b) => a + b, 0);
  assert.equal(total(s.c.pioche) + total(s.c.defausse) + Object.values(s.c.v).filter((v) => v.carte !== null).length, 11);
});

// ---- What the players see.

test('les joueurs voient l’étape et le classement, et rien des PV, des jets ni des clés de la séance', () => {
  const s = Soiree.etape(3);
  s.geste('coup', { concurrent: 'mante', n: 13 });
  s.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'episode', episode: PASSE } } });
  const { vue, fautes } = construireVue({ etats: s.seance.etats, regles: s.regles, preparation: s.prep });
  assert.deepEqual(fautes, []);
  const vu = (vue.vue as unknown as { donnees: VueCourse }).donnees;
  schemaVueCourse.parse(vu);
  assert.deepEqual([vu.etape, vu.sur, vu.titre, vu.phase, vu.arrivee], [3, 6, 'L’arche', 'actions', null]);
  assert.deepEqual(vu.classement.map((c) => [c.nom, c.a_nous, c.points]), [['Le Colibri', true, 5], ['La Mante', false, 3], ['Le Butor', false, 2], ['La Guêpe', false, 1]]);
  const texte = JSON.stringify(vue);
  for (const cle of [COLIBRI, PILOTE, VIGIE, '"pv', '"total"', '"pc"']) assert.ok(!texte.includes(cle), cle);
  assert.deepEqual(course.publie!.classement!.lire(s.c, s.lecture()), vu.classement.map(({ nom, points }) => ({ nom, points })));
  const [mien] = course.vuePour!(s.c, s.lecture(), [PILOTE]) as { cle: string; pv: number }[];
  assert.deepEqual([mien!.cle, mien!.pv], ['colibri', 17 + 3], 'un joueur lit la coque de son vaisseau');
  assert.equal(course.vuePour!(s.c, s.lecture(), ['pj.personne']), null);
});

test('les images de la course : celle de l’étape, sinon celle de sa scène ; le vaisseau de la séance, sinon sa fiche de combat ; et sa couleur ne change pas', () => {
  const donnees = { ...LA_PASSE, etapes: LA_PASSE.etapes.map((e) => (e.cle === 'arche' ? { ...e, image: 'arche-de-pierre' } : e)) };
  assert.equal(verifierElementCourse(donnees), null);
  const s = Soiree.etape(3, preparation(donnees));
  const images = () => course.images!(s.c, s.lecture());
  assert.deepEqual(images().fond, [{ fichier: 'arche-de-pierre' }, { scene: null }]);
  assert.deepEqual(images()['v.colibri'], [{ participant: COLIBRI }]);
  const mante = COMBATS_RESOLUS_EXEMPLE['la-mante']!;
  assert.deepEqual(images()['v.mante'], [...(mante.portrait ? [{ fichier: mante.portrait }] : []), ...(mante.fiche ? [{ fiche: mante.fiche }] : [])]);
  assert.ok(images()['v.mante']!.length > 0);
  assert.deepEqual(images()['v.guepe'], [], 'un vaisseau improvisé n’a pas d’image');
  assert.deepEqual(course.images!(s.c, { ...s.lecture(), element: () => undefined } as LectureCourse).fond, [{ scene: null }]);

  s.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'episode', episode: PASSE } } });
  const prep: PreparationFil = { ...s.prep, portrait: () => 'le-colibri', fichiers: { 'arche-de-pierre': { nom: 'L’arche' }, 'le-colibri': { nom: 'Le Colibri' } } };
  const { vue, medias, fautes } = construireVue({ etats: s.seance.etats, regles: s.regles, preparation: prep });
  assert.deepEqual(fautes, []);
  const { images: jetons, donnees: vu } = vue.vue as unknown as { images: Record<string, string>; donnees: VueCourse };
  assert.deepEqual(Object.fromEntries(Object.entries(jetons).map(([nom, j]) => [nom, medias[j]])), { fond: 'arche-de-pierre', 'v.colibri': 'le-colibri' });
  assert.deepEqual(Object.fromEntries(vu.classement.map((c) => [c.cle, c.couleur])), Object.fromEntries(Object.entries(s.c.v).map(([cle, v]) => [cle, v.ordre])));
  assert.equal(new Set(vu.classement.map((c) => c.couleur)).size, 4);
});

test('la carte ramassée n’est dite qu’à ceux du bord, et le choc d’un concurrent sans son compte', () => {
  const s = Soiree.etape(2);
  s.geste('regler', { concurrent: 'colibri', champ: 'chauffe', valeur: 0 });
  const id = s.des([1, 11], [1, 6], [1, 6], [1, 6]).geste('caisse', { concurrent: 'colibri', de: 6 });
  const { table, soi } = s.ligne(id).public as { table: { donnees: object }; soi: Record<string, { donnees: object }> };
  assert.deepEqual(table.donnees, { concurrent: 'colibri', ramassee: true });
  assert.deepEqual(Object.keys(soi), [COLIBRI]);
  assert.match(JSON.stringify(soi), /Colmatage/);
  for (const l of s.seance.journal) {
    if ('illisible' in l || !l.public || !('table' in l.public) || !l.public.table) continue;
    const texte = JSON.stringify(l.public.table);
    for (const cle of ['perdu', 'reste', 'total', COLIBRI, PILOTE]) assert.ok(!texte.includes(cle), `${l.entree.sorte} : ${texte}`);
  }
});

test('chaque phrase du journal se lit : un nom, jamais une clé ni « undefined »', () => {
  const s = Soiree.etape(4);
  s.geste('suivant', { depuis_pas: s.c.pas });
  s.geste('agir', { concurrent: 'colibri', action: 'capteurs' }, VIGIE);
  s.geste('total', { jet: unique(s.c.jets), total: 9 });
  s.geste('devoir', { concurrent: 'colibri' }, PILOTE);
  s.geste('coup', { concurrent: 'mante', n: 3 });
  s.geste('crise_a_la_place', { coup: unique(s.c.coups), crise: 5 });
  s.geste('oter', { concurrent: 'colibri', quoi: 'capteurs' });
  s.geste('jets_lancer');
  const noms = { [PILOTE]: 'Maëlle', [VIGIE]: 'Teo', [COLIBRI]: 'Le Colibri' };
  for (const l of s.seance.journal) {
    if ('illisible' in l || !l.entree.sorte.startsWith('swn/course:')) continue;
    assert.ok(l.entree.dit, l.entree.sorte);
    const phrase = course.dire(l.entree.dit, noms);
    assert.doesNotMatch(phrase, /undefined|null|NaN|\[object|La course change|pj\.|pnj\.|vaisseau\./, `${l.entree.sorte} : ${phrase}`);
  }
});

test('une course improvisée s’ouvre, dit qu’elle se prépare, et une préparation disparue ne bloque rien', () => {
  const s = new Soiree();
  s.jouer(s.socle('episode_creer', { cle: 'au-pied-leve', module: 'swn/course', titre: 'Au pied levé' }));
  assert.equal(s.refus({ sorte: 'swn/course:engager', espace: 'episode:au-pied-leve', donnees: { concurrents: ['mante'] } }), 'sans_element');
  assert.equal(s.refus({ sorte: 'swn/course:partir', espace: 'episode:au-pied-leve' }), 'sans_element');
  const seule = { ...s.lecture(), element: () => undefined } as LectureCourse;
  assert.doesNotThrow(() => schemaVueCourse.parse(course.vue(s.c, seule)));
  assert.deepEqual(course.propositions!(seule, ESPACE), []);
});

test('le sort au hasard : jouer n’importe quoi laisse toujours un état valide, et un refus ne change rien', () => {
  const alea = hasardSeme(2030);
  const un = <T>(l: readonly T[]): T => l[Math.floor(alea.reel() * l.length)]!;
  for (let partie = 0; partie < 6; partie += 1) {
    const s = Soiree.etape(1 + partie % 5);
    const joues: string[] = [];
    for (let i = 0; i < 120; i += 1) {
      const { c } = s;
      const concurrent = un(Object.keys(c.v));
      const autre = un(Object.keys(c.v));
      const jet = un([...Object.keys(c.jets), 'absent']);
      const tir = un([...Object.keys(c.tirs), 'absent']);
      const [nom, donnees] = un<[string, object]>([
        ['partir', {}], ['valider', {}], ['voir', { quoi: un(['etape', 'resultats']) }], ['jets_lancer', {}], ['caisses_lancer', {}], ['suivant', { depuis_pas: c.pas }], ['suivant', { depuis_pas: c.pas }],
        ['phase', { vers: un(['caisses', 'actions', 'jets', 'classement']) }], ['caisse', { concurrent, de: 6 }], ['carte_jouer', { concurrent, cible: autre }], ['carte_jouer', { concurrent }],
        ['agir', { concurrent, action: un(['evasives', 'boost', 'controle', 'reparations', 'fantome', 'capteurs']) }], ['agir', { concurrent, action: un(['surcharge', 'contremesures']), contre: autre }],
        ['depasser', { concurrent }], ['devoir', { concurrent }], ['soutien', { concurrent }], ['conduire', { concurrent }], ['total', { jet, total: 9 }], ['total_contre', { jet, total: 9 }],
        ['trancher', { jet, res: un(['fait', 'rate']) }], ['tirer', { concurrent, armes: [un([...Object.keys(c.v[concurrent]!.armes), 'x'])] }], ['tirer', { concurrent, armes: [], toutes: true }],
        ['tir_total', { tir, total: 18 }], ['tir_degats', { tir, total: 9 }], ['toucher', { tir, cible: autre }], ['rater', { tir }], ['tir_chasseur', { chasseur: 'chasseur-1' }],
        ['crise_a_la_place', { coup: un([...Object.keys(c.coups), 'absent']) }], ['sans_crise', { crise: un([...Object.keys(c.v[concurrent]!.crises), 'absent']) }], ['crise', { concurrent }],
        ['gerer_crise', { concurrent, crise: un([...Object.keys(c.v[concurrent]!.crises), 'absent']) }], ['coup', { concurrent, n: 5 }], ['jeter', { concurrent, total: 9 }], ['jeter', { concurrent, total: 12 }],
        ['refaire', { jet: c.v[concurrent]!.jet?.nom ?? 'absent' }], ['regler', { concurrent, champ: 'pv', valeur: 3 }], ['regler', { concurrent, champ: 'pv_max', valeur: un([4, 30]) }], ['route', { concurrent, route: 'dedans' }],
      ]);
      const avant = s.seance;
      // A fault of the module would throw here: only a refusal may stop a gesture.
      const r = s.essayer({ sorte: `swn/course:${nom}`, espace: ESPACE, donnees });
      if ('refus' in r) { assert.equal(s.seance, avant); continue; }
      assert.ok('etat' in course.valider(s.c), nom);
      const id = r.lignes[0]!.entree.id;
      if (i % 9 === 0) { s.annuler(id); assert.deepEqual(s.c, (avant.etats[ESPACE]!.etat), nom); }
      // An older gesture, undone out of order: refused in words, or a state that still holds.
      if (i % 7 === 0) {
        const vieux = un(joues);
        const defait = vieux === undefined ? null : s.essayer(s.socle('annuler', { cible: vieux }));
        if (defait && 'refus' in defait) assert.notEqual(defait.refus.code, 'etat_invalide', JSON.stringify(defait.refus));
        assert.ok('etat' in course.valider(s.c));
      }
      joues.push(id);
    }
  }
});

test('ce que l’écran des joueurs montre : l’étape ou les résultats, au choix du MJ ; le choix tombe à l’étape suivante, et se défait', () => {
  const s = Soiree.etape(1);
  const vue = () => schemaVueCourse.parse(course.vue(s.c, s.lecture()));
  assert.equal(s.non('voir', { quoi: 'resultats' }), 'sans_resultat');
  if (s.c.phase === 'caisses') s.geste('phase', { vers: 'actions' });
  s.geste('phase', { vers: 'jets' });
  for (const [concurrent, total] of Object.entries({ colibri: 16, mante: 15, butor: 14, guepe: 13 })) s.geste('jeter', { concurrent, total });
  assert.deepEqual([vue().montre, vue().arrivee?.length], [undefined, 4], 'sans choix, l’arrivée se montre');
  const id = s.geste('voir', { quoi: 'etape' });
  assert.deepEqual([vue().montre, vue().arrivee], ['etape', null]);
  s.annuler(id);
  assert.equal(vue().arrivee?.length, 4);
  s.geste('voir', { quoi: 'resultats' });
  assert.deepEqual([vue().montre, vue().arrivee?.length], ['resultats', 4]);
  s.geste('valider');
  s.geste('partir');
  assert.equal(Object.hasOwn(s.c, 'voir'), false);
  assert.equal(vue().montre, undefined);
});

test('la séance d’exemple porte une vraie course : son élément, son état et sa vue passent les formes du module', () => {
  const { paquet, vues, suite } = SEANCE_EXEMPLE;
  const e = paquet.elements.find((x) => x.genre === 'swn/course')!;
  assert.deepEqual(schemaElementCourse.parse(copie(e.donnees)), e.donnees);
  const { etat } = suite.etats[`episode:${e.cle}`]!;
  assert.deepEqual(course.valider(copie(etat)), { etat });
  const vue = schemaVueCourse.parse((vues.course!.vue as unknown as { donnees: unknown }).donnees);
  assert.deepEqual(vue.classement.map((c) => [c.nom, c.points]), [['La Mante', 5], ['Le Butor', 3], ['Le Colibri', 1]]);
  assert.equal((etat as EtatCourse).v.colibri!.pv, 14 - 9, 'la course part de la coque du moment, et la garde pour elle');
  assert.equal((suite.etats[`entite:${COLIBRI}`]!.etat as { coque: { pv: number } }).coque.pv, 14);
});
