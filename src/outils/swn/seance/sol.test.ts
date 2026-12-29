// The episode module of a fight on the ground, played by the REAL core, thread, characters and NPCs of the session on an
// invented encounter. The dice are given, one by one: a die too many or too few is a failure. Expectations are written by
// hand from the rules the owner decided (session model § 5.3, § 6.4, § 17).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { appliquerLot, lecture, recevoir, type Auteur, type Ecriture, type Resultat } from '../../table/seance/appliquer.js';
import { estLue } from '../../table/seance/compter.js';
import { verifierModuleSeance, type CommandeEnvoyee, type ElementLu, type Lecture, type ModuleSeance, type Proposition } from '../../table/seance/contrat.js';
import { preparationDuPaquet } from '../../table/seance/effets.js';
import type { Entree, PartPublique } from '../../table/seance/entree.js';
import { moduleFil } from '../../table/seance/fil.js';
import { assemblerRegles } from '../../table/seance/frontiere.js';
import { hasardSeme, Partie } from '../../table/seance/monde-noyau.js';
import { decideurSocle } from '../../table/seance/socle.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import type { Catalogue } from '../personnages/index.js';
import { schemaRencontre } from './elements-sol.js';
import { SEANCE_EXEMPLE } from './exemples/seance-exemple.js';
import { effortLibre, MESURES_PJ, modulePj, type AmorcePj, type EtatPj } from './pj.js';
import { pnj, profilEnJeu, type EtatPnj } from './pnj.js';
import {
  degatsExplosive, degatsMinimum, direSol, egalites, espacesARemettre, ordreDe, reglementApresReaction, relanceTouche, schemaDefense, schemaEtatSol, schemaVueSol, sol,
  type ContexteSol, type EtatSol, type VueJoueurSol, type VueSol,
} from './sol.js';
import type { Profil } from './types-profil.js';
import { MESURES_VAISSEAU, vaisseau } from './vaisseau.js';

// ── the invented world: two characters, a squad, a chief, creatures

const { catalogue: _n, version, ...natures } = JSON.parse(readFileSync('src/outils/swn/exemples/catalogue-essai-personnages.json', 'utf8'));
const CATALOGUE: Catalogue = {
  version,
  natures: {
    ...natures,
    techniques: [...natures.techniques, { cle: 'pas-de-cote', nom: 'Pas de côté', donnees: { discipline: 'resonance', niveau: 1, relance_defensive: true } }],
    equipement: [
      ...natures.equipement,
      { cle: 'grenade-eblouissante', nom: 'Grenade éblouissante', donnees: { categorie: 'divers', enc: 1, grenade: 'paralysante' } },
      { cle: 'pot-fumigene', nom: 'Pot fumigène', donnees: { categorie: 'divers', enc: 1, grenade: 'fumigene' } },
    ],
  },
};
const [MAELLE_DU_FICHIER] = JSON.parse(readFileSync('src/outils/swn/exemples/personnages-essai.json', 'utf8')).personnages;
const MAELLE: AmorcePj = {
  source: { outil: 'swn/personnages', cle: 'maelle-d-essai', id: 41, version: 3, version_jeu: 5, catalogue: '1.0', reglages: '1' },
  histoire: { ...MAELLE_DU_FICHIER.histoire, equipement: [...MAELLE_DU_FICHIER.histoire.equipement, { ligne: 6, id: 'grenade-eblouissante' }, { ligne: 7, id: 'pot-fumigene', qte: 2 }], ligne_suivante: 8 },
  xp: MAELLE_DU_FICHIER.xp, credits: MAELLE_DU_FICHIER.credits, libre: false, jeu: { ...MAELLE_DU_FICHIER.etat_jeu, lignes: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [n, { etat: 'pret' }])) },
};
const MARTA: AmorcePj = {
  source: { ...MAELLE.source, cle: 'marta-venn', id: 42 },
  histoire: {
    classe: 'medium', identite: { nom: 'Marta Venn' },
    creation: { methode: 'import', instantane: { niveau: 3, attributs: { FOR: 8, DEX: 12, CON: 14, INT: 10, SAG: 14, CHA: 10 }, competences: { resonance: 1, furtivite: 0 }, talents: [], techniques: ['contact-d-esprit', 'pas-de-cote'], pv_max: 11, ameliorations_attributs: 0, points_gardes: 0 } },
    equipement: [{ ligne: 1, id: 'besace' }],
  },
  xp: 6, credits: 40, libre: false, jeu: { pv_actuels: 11 },
};
const PROFILS: Record<string, { nom: string; donnees: Profil }> = {
  vigies: { nom: 'Vigies du quai', donnees: {
    v: 1, espece: 'humain', dv: 1, pv_fixe: 9, ca: 13, attaque: 2, bonus_degats: 2, moral: 8, competence: 1, sauvegarde: 15, escouade: { defaut: 3, max: 9 },
    actions: [
      { cle: 'fusil', nom: 'Fusil', t: 'arme', arme: 'fusil-d-essai' },
      { cle: 'rafale', nom: 'Rafale', t: 'arme', arme: 'fusil-d-essai', fois: 2 },
      { cle: 'huee', nom: 'Mêlée', t: 'naturelle', degats: { des: '1d4', par: 'membre_debout' }, par: 'escouade', avec_bonus: false },
    ],
    declencheurs: [{ cle: 'debandade', nom: 'Débandade', quand: { t: 'effectif_sous', fraction: 0.5 }, tactique: 'Ils décrochent.', change: { moral: 5 } }],
  } },
  halvene: { nom: 'Sœur Halvène', donnees: {
    v: 1, espece: 'humain', dv: 6, pv_fixe: 30, ca: 13, attaque: 5, bonus_degats: 1, moral: 10, competence: 2, sauvegarde: 12, sauvegardes: { mentale: 9 },
    ressources: [
      { cle: 'effort', nom: 'Effort', genre: 'effort', max: 4, recharge: 'scene' },
      { cle: 'voile', nom: 'Voile', genre: 'reserve', max: 8, depart: 4, absorbe: true, recharge: 'jamais' },
    ],
    actions: [
      { cle: 'stylet', nom: 'Stylet', t: 'arme', arme: 'stylet-d-essai' },
      { cle: 'onde-muette', nom: 'Onde muette', t: 'zone', degats: '2d6', avec_bonus: false, zone: { forme: 'rayon', taille_m: 5 }, sauvegarde: { type: 'mentale', reussie: 'moitie' }, couts: [{ ressource: 'effort', montant: 1, engagement: 'scene' }],
        effets: [{ t: 'etat', cle: 'assourdi', nom: 'Assourdi', duree: { rounds: 1, fin: 'fin_tour_cible' }, modificateurs: [{ sur: 'toucher', valeur: -2 }] }] },
      { cle: 'note-tenue', nom: 'Note tenue', t: 'pouvoir', moment: 'reaction', cible: 'soi', limite: { usages: 1, par: 'round' }, couts: [{ ressource: 'effort', montant: 1, engagement: 'maintenu' }], effets: [{ t: 'ressource', ressource: 'voile', delta: 4 }] },
      { cle: 'appel-des-rampants', nom: 'Appel des rampants', t: 'pouvoir', actif: false, cible: 'soi', limite: { usages: 1, par: 'combat' }, effets: [{ t: 'invocation', profil: 'rampants-de-cuve', nombre: '1d4' }] },
    ],
    declencheurs: [{ cle: 'a-decouvert', nom: 'À découvert', quand: { t: 'pv_sous', fraction: 0.5 }, une_fois: true, tactique: 'Elle recule vers les cuves.', active: ['appel-des-rampants'], retire: ['note-tenue'], change: { ca: 11, moral: 12 } }],
  } },
  'vermine-d-essai': { nom: 'Vermine', donnees: { v: 1, espece: 'creature', dv: 1, ca: 12, attaque: 1, sauvegarde: 15, actions: [{ cle: 'morsure', nom: 'Morsure', t: 'naturelle', degats: '1d4' }] } },
  'rampants-de-cuve': { nom: 'Rampants de cuve', donnees: {
    v: 1, espece: 'creature', base: 'vermine-d-essai', moral: 7, escouade: { defaut: 4, max: 9 },
    actions: [{ cle: 'submersion', nom: 'Submersion', t: 'naturelle', degats: { des: '1d4', par: 'membre_debout' }, par: 'escouade', avec_bonus: false, limite: { usages: 1, par: 'round' } }],
    declencheurs: [{ cle: 'debandade', nom: 'Débandade', quand: { t: 'effectif_sous', fraction: 0.5 }, tactique: 'Ils refluent.', change: { moral: 5 } }],
  } },
};
const CTX: ContexteSol = {
  personnages: { catalogue: CATALOGUE, reglages: { version: '1' } },
  catalogue: '4.2', profils: Object.fromEntries(Object.entries(PROFILS).map(([k, p]) => [k, { ...p, version: 1 }])),
  armes: { 'fusil-d-essai': { nom: 'Fusil', degats: '1d6', portee: '100/300' }, 'stylet-d-essai': { nom: 'Stylet', degats: '1d4', portee: null } },
};
const [MA, VENN, G, H] = ['pj.maelle', 'pj.marta', 'quai.vigies', 'pnj.halvene'] as const;
const E = 'episode:quai';
/** Marta wears no armour, and her dexterity of 12 gives nothing. */
const CA_VENN = 10;
const VIGIES = { cle: 'vigies', profil: 'vigies', nombre: 3, camp: 'ennemi', vue: 'silhouette', arme: 'fusil' } as const;
const HALVENE = { cle: 'halvene', pnj: 'halvene', camp: 'ennemi', vue: 'portrait' } as const;
const element = (cle: string, titre: string, ...lignes: object[]): ElementLu => ({ cle, genre: 'swn/rencontre', forme: 1, section: null, position: 1, donnees: schemaRencontre.parse({ titre, lignes }) });
const ELEMENTS = [
  element('quai', 'Le quai désert', VIGIES),
  element('chapelle', 'La chapelle noyée', HALVENE),
  element('vagues', 'Par vagues', VIGIES, { ...VIGIES, cle: 'renfort', nom: 'Renfort', entre_au_round: 2 }),
];
const FIL = moduleFil({ elements: ELEMENTS, scenes: [{ cle: 'port', titre: 'Le port', section: null }] });
const MODULES = [modulePj, pnj, sol] as unknown as ModuleSeance[];
const reglesAvec = (systeme: ContexteSol) => assemblerRegles({
  fil: FIL as unknown as ModuleSeance, socle: decideurSocle, element: (cle) => ELEMENTS.find((e) => e.cle === cle),
  outils: [{ modules: MODULES, mesures: MESURES_PJ.map(({ nom }) => ({ nom })), systeme, genresParticipant: [{ genre: 'swn/pj', module: 'swn/pj' }, { genre: 'swn/pnj', module: 'swn/pnj' }] }],
});
const REGLES = reglesAvec(CTX);
const venu = (cle: string, nom: string, amorce: AmorcePj) => ({ cle, genre: 'swn/pj', nom, portee: 'seance' as const, source: { outil: 'swn/personnages', cle: amorce.source.cle, id: amorce.source.id }, amorce });

type Tirs = [string, EtatSol['tirs'][string]][];
/** One evening, whose dice are given. */
class Quai extends Partie {
  readonly des: number[] = [];
  private readonly noms = hasardSeme(11);
  constructor(readonly espace = E, private readonly r = REGLES, marta = MARTA) {
    super(r);
    this.jouer(this.socle('ouvrir'), {}, { apport: [venu(MA, 'Maëlle', MAELLE), venu(VENN, 'Marta Venn', marta)] });
  }
  override essayer(c: object | object[], a: Partial<Auteur> = {}, p: Partial<Ecriture> = {}): Resultat {
    const reel = (): number => { const v = this.des.shift(); if (v === undefined) throw new Error('A die nobody gave.'); return v; };
    const r = super.essayer(c, a, { hasard: { reel, cle: () => this.noms.cle() }, ...p });
    if (!('refus' in r)) assert.deepEqual(this.des, [], 'every given die is rolled');
    this.des.length = 0;
    return r;
  }
  /** The next dice: `[faces, value, value…]`. */
  avec(...lots: [number, ...number[]][]): this { for (const [f, ...vs] of lots) this.des.push(...vs.map((v) => (v - 0.5) / f)); return this; }
  sol(nom: string, donnees: object = {}, plus: object = {}): string { return this.jouer({ sorte: `swn/sol:${nom}`, donnees, espace: this.espace, ...plus }); }
  non(nom: string, donnees: object = {}, plus: object = {}, auteur: Partial<Auteur> = {}): string { return this.refus({ sorte: `swn/sol:${nom}`, donnees, espace: this.espace, ...plus }, auteur); }
  /** What a player sends, for a character they hold: the episode is found by who it is for. */
  joueur(pour: string, nom: string, donnees: object): string { return this.jouer({ sorte: `swn/sol:${nom}`, donnees, pour: this.pid(pour) }, { role: 'joueur', tenus: [pour] }); }
  get s(): EtatSol { return this.etat<EtatSol>(this.espace); }
  get l() { return lecture(this.seance.etats, this.r, 'swn/sol') as Lecture<ContexteSol>; }
  pv(cle: string): number | number[] {
    const e = this.etat<EtatPj & EtatPnj>(`entite:${cle}`);
    return e.membres ? Object.values(e.membres).map((m) => m.pv) : e.jeu.pv_actuels;
  }
  /** What the evening took from, or gave to, a line of Maëlle. */
  stock(ligne: string): number { const s = this.etat<EtatPj>(`entite:${MA}`).stock[ligne]!; return 'delta' in s ? s.delta : s.qte; }
  effort(cle: string): number { return effortLibre(this.etat<EtatPj>(`entite:${cle}`)); }
  get tirs(): Tirs { return Object.entries(this.s.tirs); }
  get ouverts(): Tirs { return this.tirs.filter(([, t]) => t.regle === null); }
  get vue(): VueSol { return sol.vue(this.s, this.l) as VueSol; }
  pour(...tenus: string[]): VueJoueurSol { return sol.vuePour!(this.s, this.l, tenus) as VueJoueurSol; }
  propositions(debut = ''): Proposition[] { return sol.propositions!(this.l, this.espace).filter((p) => p.cle.startsWith(debut)); }
  accepter(p: Proposition): string { return this.jouer(p.commande as CommandeEnvoyee); }
  alias(cle: string): string { return this.etat<EtatFil>('fil').episodes[this.espace.slice(8)]!.alias[cle]!; }
  /** The public part of an entry, without its version and its name. */
  pub(id: string) { const p = this.ligne(id).public; return p && 'table' in p ? { table: p.table, ...(p.soi ? { soi: p.soi } : {}) } : null; }
  /** The sentence of an entry. */
  dit(id: string): string {
    const { dit } = this.ligne(id).entree;
    const noms = Object.fromEntries(Object.entries(this.etat<EtatFil>('fil').participants).map(([k, p]) => [k, p.nom]));
    return direSol(dit!, noms);
  }
  creer(cle = 'quai'): this { this.jouer(this.socle('episode_creer', { cle, module: 'swn/sol', element: cle.split('.')[0]! })); return this; }
}
/** The fight of the quay, begun: Maëlle 7, the squad 5, Marta 3. */
function combat(q = new Quai()): Quai {
  q.creer();
  q.sol('initiative', { qui: MA, de: 7 });
  q.sol('initiative', { qui: VENN, de: 3 });
  q.avec([8, 5]).sol('debuter');
  return q;
}
/** One shot of the squad, by its first member, that lands on someone. */
function touche(q: Quai, sur: string, toucher: number, degats: number): { tir: string; reglement: string; id: string } {
  q.avec([20, toucher], [6, degats]).sol('attaquer', { de: G, membres: ['m1'], arme: 'fusil' });
  const tir = q.ouverts.at(-1)![0];
  const id = q.sol('regler', { tir, sur: { qui: sur } });
  return { tir, id, reglement: q.s.tirs[tir]!.regle!.cle };
}

// ── the contract

test('le module tient son contrat, et son état passe son schéma du début à la fin', () => {
  assert.deepEqual(verifierModuleSeance(sol as unknown as ModuleSeance), []);
  const q = new Quai().creer();
  assert.deepEqual(schemaEtatSol.parse(q.s), q.s);
  const c = combat();
  touche(c, MA, 12, 3);
  assert.deepEqual(schemaEtatSol.parse(c.s), c.s);
  assert.ok('erreur' in sol.valider({ ...c.s, pv: 3 }, undefined as never));
});

test('la rencontre naît : les personnages de la séance, puis ses lignes ; personne n’a lancé', () => {
  const q = new Quai().creer();
  assert.deepEqual(Object.entries(q.s.lignes).map(([c, x]) => [c, x.vue, x.init]), [[MA, 'portrait', null], [VENN, 'portrait', null], [G, 'silhouette', null]]);
  assert.equal(q.s.lignes[G]!.arme, 'fusil');
  assert.deepEqual(q.pv(G), [9, 9, 9]);
  assert.equal(q.s.phase, 'preparation');
  assert.deepEqual(q.vue, { phase: 'preparation', round: 0, tour: null, liste: [] }, 'la table ne sait rien avant le début');
});

test('un combat improvisé naît avec les personnages seuls, et le MJ compose', () => {
  const q = new Quai('episode:e-x');
  q.jouer(q.socle('episode_creer', { cle: 'e-x', module: 'swn/sol', titre: 'Au débotté' }));
  assert.equal(q.non('debuter'), 'combat_incomplet');
  const id = q.sol('composer', { ajouter: [VIGIES] });
  assert.equal(q.dit(id), 'Au combat : Vigies du quai.');
  assert.deepEqual(q.pv('e-x.vigies'), [9, 9, 9]);
  q.avec([8, 4]).sol('debuter');
  assert.equal(q.s.courant, 'e-x.vigies');
  q.jouer(q.socle('annuler', { cible: q.seance.journal.filter(estLue).at(-1)!.entree.id }));
  q.annuler(id);
  assert.deepEqual(Object.keys(q.s.lignes), [MA, VENN]);
});

// ── the order and the turn

test('initiative : 1d8 pour un groupe, 1d8 et le bonus pour un personnage, tri, personnages devant à égalité', () => {
  const q = new Quai().creer();
  const id = q.avec([8, 5]).sol('initiative', { qui: MA, lancer: true });
  const [jet] = q.ligne(id).entree.jets!;
  assert.deepEqual([jet!.total! - jet!.bonus!, q.s.lignes[MA]!.init, q.s.lignes[MA]!.de], [5, jet!.total, 5]);
  assert.deepEqual(q.pub(id)!.table, { modele: 'swn.sol.initiative', donnees: { qui: q.pid(MA), total: jet!.total, jets: [{ famille: 'initiative', des: [{ faces: 8, valeur: 5, garde: true }], total: jet!.total, source: 'serveur', sujet: q.pid(MA) }] } });
  // The squad rolls at the start, without a bonus, and the table never sees it. Marta did not roll: she plays at 0.
  const debut = q.avec([8, 8]).sol('debuter');
  assert.deepEqual(q.s.lignes[G], { ...q.s.lignes[G], init: 8, de: 8 });
  assert.deepEqual(ordreDe(q.l, q.s), [G, MA, VENN]);
  assert.deepEqual(q.pub(debut), { table: { modele: 'swn.sol.debut', donnees: { round: 1 } } });
  assert.equal(q.dit(debut), 'Le combat commence. Round 1. Au tour de Vigies du quai.');
  // By hand: ±1, never under 1, and the die is forgotten.
  for (let i = 0; i < 2; i += 1) q.sol('initiative', { qui: VENN, plus: -1 });
  assert.deepEqual([q.s.lignes[VENN]!.init, q.s.lignes[VENN]!.de], [1, null]);
  // Same initiative: the characters play before the opponents.
  while (q.s.lignes[MA]!.init! < 8) q.sol('initiative', { qui: MA, plus: 1 });
  assert.deepEqual(ordreDe(q.l, q.s), [MA, G, VENN]);
  assert.deepEqual(egalites(q.l, q.s), [], 'un personnage et un groupe ne sont pas à égalité');
});

test('égalité : relance jusqu’à ce que chacun ait sa place, ou l’ordre du MJ', () => {
  const q = new Quai().creer();
  const init = (qui: string, total: number) => { q.sol('initiative', { qui, de: 1 }); while (q.s.lignes[qui]!.init! < total) q.sol('initiative', { qui, plus: 1 }); };
  init(MA, 5); init(VENN, 5);
  assert.deepEqual(egalites(q.l, q.s), [{ init: 5, cles: [MA, VENN], tranche: false }]);
  assert.equal(q.non('departager', { init: 4, relancer: true }), 'pas_d_egalite');
  assert.equal(q.non('departager', { init: 5, ordre: [MA, G] }), 'ordre_incomplet');
  const id = q.avec([8, 4, 4, 2, 6]).sol('departager', { init: 5, relancer: true });
  assert.deepEqual(ordreDe(q.l, q.s), [VENN, MA, G]);
  assert.equal(q.ligne(id).entree.jets!.length, 4);
  assert.ok(egalites(q.l, q.s)[0]!.tranche);
  q.annuler(id);
  q.sol('departager', { init: 5, ordre: [MA, VENN] });
  assert.deepEqual(ordreDe(q.l, q.s), [MA, VENN, G]);
});

test('le tour : on boucle au round suivant, et deux touches de suite ne sautent personne', () => {
  const q = combat();
  assert.equal(q.s.courant, MA);
  q.sol('suivant', { depuis_pas: 1 });
  assert.equal(q.non('suivant', { depuis_pas: 1 }), 'pas_change');
  assert.equal(q.s.courant, G);
  q.sol('suivant', { depuis_pas: 2 });
  q.sol('suivant', { depuis_pas: 3 });
  assert.deepEqual([q.s.round, q.s.courant, q.s.pas], [2, MA, 4], 'débuter puis trois tours : round 2, le même');
  const id = q.sol('donner_la_main', { a: VENN });
  assert.deepEqual([q.s.round, q.s.courant, q.s.pas], [2, VENN, 5]);
  q.annuler(id);
  assert.deepEqual([q.s.round, q.s.courant, q.s.pas], [2, MA, 4]);
});

test('un groupe sans personne debout est sauté ; un personnage à 0 PV reste dans l’ordre', () => {
  const q = combat();
  q.jouer({ sorte: 'swn/pj:pv', espace: `entite:${VENN}`, donnees: { delta: -20 } });
  for (const m of ['m1', 'm2', 'm3']) q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${G}`, donnees: { delta: -9, membre: m } });
  assert.deepEqual(ordreDe(q.l, q.s), [MA, VENN]);
  q.sol('suivant', { depuis_pas: 1 });
  assert.equal(q.s.courant, VENN);
  assert.deepEqual(q.propositions('finir').map((p) => p.commande.sorte), ['table/socle:episode_clore']);
});

test('celui qui joue tombe : la bande se vide de lui, et le tour reprend après sa place', () => {
  const q = combat();
  q.sol('suivant', { depuis_pas: 1 });
  for (const m of ['m1', 'm2', 'm3']) q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${G}`, donnees: { delta: -9, membre: m } });
  assert.equal(q.s.courant, G);
  assert.deepEqual(q.vue, { phase: 'cours', round: 1, tour: null, liste: [{ qui: q.pid(MA), a_nous: true }, { qui: q.pid(VENN), a_nous: true }] });
  q.sol('suivant', { depuis_pas: 2 });
  assert.deepEqual([q.s.courant, q.s.round], [VENN, 1]);
});

test('retirer celui qui joue quand il est le dernier change de round', () => {
  for (const geste of ['presence', 'composer'] as const) {
    const q = combat();
    q.sol('suivant', { depuis_pas: 1 });
    q.sol('suivant', { depuis_pas: 2 });
    assert.equal(q.s.courant, VENN);
    const id = geste === 'presence' ? q.sol('presence', { qui: VENN, present: false }) : q.sol('composer', { retirer: [VENN] });
    assert.deepEqual([q.s.courant, q.s.round], [MA, 2], geste);
    q.annuler(id);
    assert.deepEqual([q.s.courant, q.s.round, q.s.lignes[VENN]!.present], [VENN, 1, true]);
  }
});

// ── the shots of a squad

test('un dé par membre debout ; un tir se règle une fois ; l’app ne dit jamais « touché »', () => {
  const q = combat();
  q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${G}`, donnees: { delta: -9, membre: 'm2' } });
  const id = q.avec([20, 12], [6, 4], [20, 19], [6, 1]).sol('attaquer', { de: G, arme: 'fusil' });
  assert.deepEqual(q.tirs.map(([, t]) => [t.membre, t.toucher, t.naturel, t.degats, t.regle]), [['m1', 14, 12, 6, null], ['m3', 21, 19, 3, null]]);
  const { entree } = q.ligne(id);
  assert.equal(q.pub(id), null, 'la table ne voit pas les dés du MJ');
  assert.ok(entree.jets!.every((j) => j.seuil === undefined) && !JSON.stringify(entree).includes('touche"'));
  assert.deepEqual(q.pv(MA), 9, 'rien n’est appliqué');
  const [[a], [b]] = q.tirs as [Tirs[0], Tirs[0]];
  q.sol('regler', { tir: a, sur: { qui: MA } });
  assert.equal(q.pv(MA), 3);
  assert.equal(q.non('regler', { tir: a, sur: { qui: MA } }), 'deja_regle');
  // 21 to hit: nothing stops the GM from saying it missed.
  q.sol('regler', { tir: b, rate: true });
  assert.equal(q.pv(MA), 3);
  assert.equal(q.ouverts.length, 0);
});

test('20 naturel : les dés comptent double, jamais le bonus', () => {
  const q = combat();
  const id = q.avec([20, 20], [6, 5]).sol('attaquer', { de: G, membres: ['m1'], arme: 'fusil' });
  assert.deepEqual(q.tirs.map(([, t]) => [t.toucher, t.degats]), [[22, 12]]);
  assert.equal(q.ligne(id).entree.jets![1]!.formule, '1d6+2');
});

test('une arme qui tire deux fois fait deux tirs par membre ; une attaque de l’escouade n’en fait qu’un, un dé par membre', () => {
  const q = combat();
  q.avec([20, 5], [6, 1], [20, 6], [6, 2]).sol('attaquer', { de: G, membres: ['m2'], arme: 'rafale' });
  assert.deepEqual(q.tirs.map(([, t]) => [t.membre, t.toucher, t.degats]), [['m2', 7, 3], ['m2', 8, 4]]);
  q.avec([20, 10], [4, 1, 2, 3]).sol('attaquer', { de: G, arme: 'huee' });
  assert.deepEqual(q.tirs.slice(2).map(([, t]) => [t.membre, t.toucher, t.degats, t.formule]), [[null, 12, 6, '3d4']]);
});

test('escouade 9 / 9 / 9 et 30 dégâts : 0 / 9 / 9, neuf perdus, l’excès ne passe pas au suivant', () => {
  const q = combat();
  q.joueur(MA, 'tir_joueur', { toucher: 18, degats: 30 });
  const [tir] = q.ouverts[0]!;
  const id = q.sol('regler', { tir, sur: { qui: G } });
  assert.deepEqual(q.pv(G), [0, 9, 9]);
  const { entree } = q.ligne(id);
  assert.deepEqual(entree.mesures, [{ nom: 'swn.pv_perdus', valeur: 9, sujet: MA, cible: G, ecart: 0 }]);
  assert.deepEqual(q.pub(id), { table: { modele: 'swn.sol.touche', donnees: { de: q.pid(MA), sur: q.alias(G), a_terre: true } } });
  assert.equal(q.dit(id), 'Maëlle touche Vigies du quai n° 1 : 30 dégâts, 9 PV perdus, à terre.');
  q.annuler(id);
  assert.deepEqual([q.pv(G), q.s.tirs[tir]!.regle], [[9, 9, 9], null]);
});

test('un adversaire seul n’a pas de numéro dans le journal ; un membre d’escouade a le sien', () => {
  const q = new Quai('episode:chapelle').creer('chapelle');
  q.avec([8, 2]).sol('debuter');
  const dit = (nom: string, d: object): string => q.dit(q.sol(nom, d));
  q.avec([20, 12, ], [4, 3]).sol('attaquer', { de: H, arme: 'stylet' });
  assert.match(dit('regler', { tir: q.ouverts[0]![0], sur: { qui: MA } }), /^Sœur Halvène touche Maëlle : /);
  q.avec([20, 2], [4, 1]).sol('attaquer', { de: H, arme: 'stylet' });
  assert.equal(dit('regler', { tir: q.ouverts[0]![0], rate: true }), 'Sœur Halvène : manqué.');
  assert.match(dit('etat_poser', { sur: H, membre: 'm1', etat: 'sonne' }), /^Sœur Halvène : /);
  const v = combat();
  v.avec([20, 2], [6, 1]).sol('attaquer', { de: G, membres: ['m2'], arme: 'fusil' });
  assert.equal(v.dit(v.sol('regler', { tir: v.ouverts[0]![0], rate: true })), 'Vigies du quai n° 2 : manqué.');
});

test('le MJ choisit le membre et le montant ; un membre à terre ne se touche plus', () => {
  const q = combat();
  q.joueur(MA, 'tir_joueur', { toucher: 15 });
  const [tir] = q.ouverts[0]!;
  assert.equal(q.non('regler', { tir, sur: { qui: G } }), 'sans_degats');
  q.sol('regler', { tir, sur: { qui: G, membre: 'm3' }, degats: 4 });
  assert.deepEqual(q.pv(G), [9, 9, 5]);
  q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${G}`, donnees: { delta: -9, membre: 'm1' } });
  q.joueur(MA, 'tir_joueur', { degats: 3 });
  assert.equal(q.non('regler', { tir: q.ouverts[0]![0], sur: { qui: G, membre: 'm1' } }), 'membre_a_terre');
});

test('le chef est à part : l’escouade ne le protège pas et ne prend pas pour lui', () => {
  const q = combat();
  q.avec([8, 6]).sol('composer', { ajouter: [HALVENE] });
  q.joueur(MA, 'tir_joueur', { toucher: 15, degats: 9 });
  q.sol('regler', { tir: q.ouverts[0]![0], sur: { qui: H } });
  assert.deepEqual([q.pv(G), q.pv(H)], [[9, 9, 9], [25]], 'le voile prend 4, elle prend 5');
});

test('un garde sorti de son escouade quitte son compte, et se bat à côté d’elle', () => {
  const q = combat();
  const id = q.sol('detacher', { de: G, membre: 'm2' });
  const seul = `${G}.m2`;
  assert.deepEqual([q.pv(G), q.pv(seul)], [[9, 9], [9]]);
  assert.deepEqual([q.s.lignes[seul]!.init, q.s.lignes[seul]!.vue], [5, 'silhouette']);
  assert.ok(q.alias(seul));
  q.avec([20, 5], [6, 1], [20, 6], [6, 2]).sol('attaquer', { de: G, arme: 'fusil' });
  assert.deepEqual(q.tirs.map(([, t]) => t.membre), ['m1', 'm3']);
  q.annuler(q.seance.journal.filter(estLue).at(-1)!.entree.id);
  q.annuler(id);
  assert.deepEqual([q.pv(G), q.s.lignes[seul]], [[9, 9, 9], undefined]);
  // Kept by the core alone: the squad already counts without him, and the app proposes to write it.
  q.jouer(q.socle('participant_garder', { cle: G, membre: 'm1' }));
  q.joueur(MA, 'tir_joueur', { toucher: 15, degats: 9 });
  q.sol('regler', { tir: q.ouverts[0]![0], sur: { qui: G } });
  assert.deepEqual(q.pv(G), [9, 0, 9], 'le coup va au n° 2 : le n° 1 n’est plus de l’escouade');
  const [p] = q.propositions('detacher');
  q.accepter(p!);
  assert.deepEqual([q.pv(G), q.pv(`${G}.m1`), q.propositions('detacher')], [[0, 9], [9], []]);
});

// ── undoing (session model § 17)

test('F4 : annuler un coup au milieu : les suivants restent, rejoués sans lui ; l’état n’est jamais une soustraction', () => {
  const q = combat();
  const coup = (degats: number, membre: string): string => { q.joueur(MA, 'tir_joueur', { toucher: 15, degats }); return q.sol('regler', { tir: q.ouverts[0]![0], sur: { qui: G, membre } }); };
  const premier = coup(5, 'm1');
  coup(6, 'm1');
  assert.deepEqual(q.pv(G), [0, 9, 9]);
  const annulation = q.annuler(premier);
  assert.deepEqual(q.pv(G), [3, 9, 9], 'neuf moins six : pas cinq de plus');
  q.retablir(annulation);
  assert.deepEqual(q.pv(G), [0, 9, 9]);
});

test('F5 : « Changer » un règlement prend la place du premier ; annuler l’un ne rend pas les PV deux fois', () => {
  const q = combat();
  q.joueur(MA, 'tir_joueur', { toucher: 15, degats: 6 });
  const [tir] = q.ouverts[0]!;
  const premier = q.sol('regler', { tir, sur: { qui: G, membre: 'm1' } });
  const second = q.sol('regler', { tir, sur: { qui: G, membre: 'm2' }, degats: 4 }, { remplace: premier });
  assert.deepEqual([q.pv(G), q.s.tirs[tir]!.regle!.membre], [[9, 5, 9], 'm2']);
  const annulation = q.annuler(premier);
  assert.deepEqual([q.pv(G), q.s.tirs[tir]!.regle], [[9, 9, 9], null], 'celui qui avait pris sa place part avec lui, une seule fois');
  q.retablir(annulation);
  assert.deepEqual(q.pv(G), [9, 5, 9]);
  q.annuler(second);
  assert.deepEqual(q.pv(G), [3, 9, 9], 'le premier compte de nouveau');
  q.annuler(premier);
  assert.deepEqual([q.pv(G), q.s.tirs[tir]!.regle], [[9, 9, 9], null]);
});

test('F6 : « tour suivant » ne s’annule que s’il est le dernier geste ; un coup s’annule toujours', () => {
  const q = combat();
  const { id: coup } = touche(q, MA, 15, 1);
  const tour = q.sol('suivant', { depuis_pas: 1 });
  const vue = q.sol('vue', { qui: G, vue: 'cache' });
  assert.equal(q.refus(q.socle('annuler', { cible: tour })), 'pas_le_dernier');
  q.annuler(coup);
  assert.equal(q.pv(MA), 9);
  assert.equal(q.s.courant, G, 'le tour n’a pas bougé');
  q.annuler(vue);
  q.annuler(tour);
  assert.equal(q.s.courant, MA);
});

test('F9 : remettre au départ : les PNJ nommés d’office, pas les joueurs ; ce qui était annulé ne revient pas', () => {
  const q = new Quai('episode:chapelle').creer('chapelle');
  // Before the start: one blow that stands, one that was undone.
  q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${H}`, donnees: { delta: -6 } });
  q.annuler(q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${H}`, donnees: { delta: -10 } }));
  assert.equal(q.refus(q.socle('remettre', { espaces: [q.espace], repere: 'debut' })), 'repere_inconnu');
  q.avec([8, 2]).sol('debuter');
  const depart = q.s;
  q.joueur(MA, 'tir_joueur', { toucher: 20, degats: 20 });
  q.sol('regler', { tir: q.ouverts[0]![0], sur: { qui: H } });
  q.jouer({ sorte: 'swn/pj:pv', espace: `entite:${MA}`, donnees: { delta: -4 } });
  const cases = espacesARemettre(q.l, q.espace);
  assert.deepEqual(cases, [{ espace: q.espace, coche: true }, { espace: `entite:${MA}`, coche: false }, { espace: `entite:${VENN}`, coche: false }, { espace: `entite:${H}`, coche: true }]);
  assert.deepEqual(q.pv(H), [8]);
  q.jouer(q.socle('remettre', { espaces: cases.filter((c) => c.coche).map((c) => c.espace), repere: 'debut' }));
  assert.deepEqual(q.s, { ...depart, phase: 'preparation', round: 0, pas: 0, courant: null, lignes: { ...depart.lignes, [H]: { ...depart.lignes[H]!, init: null, de: null } } });
  assert.deepEqual([q.pv(H), q.pv(MA)], [[28], 5], 'le chef est debout, blessé d’avant ; la joueuse garde ses blessures');
});

test('un tir annulé emporte son règlement et sa réaction', () => {
  const q = combat();
  const tir = q.avec([20, 12], [6, 4]).sol('attaquer', { de: G, membres: ['m1'], arme: 'fusil' });
  const [nom] = q.ouverts[0]!;
  q.sol('regler', { tir: nom, sur: { qui: VENN } });
  q.avec([20, 3]).joueur(VENN, 'reaction', { tir: nom, reglement: q.s.tirs[nom]!.regle!.cle, reaction: 'pas-de-cote' });
  const effort = q.effort(VENN);
  q.annuler(tir);
  assert.deepEqual([q.tirs, q.pv(VENN), q.effort(VENN)], [[], 11, effort + 1]);
});

// ── the answer of a player

test('la relance : touche d’un personnage, un écart sur l’épisode, jamais « à la place de » ; le MJ règle de nouveau', () => {
  const q = combat();
  const { tir, reglement, id } = touche(q, VENN, 14, 4);
  assert.deepEqual([q.pv(VENN), q.effort(VENN)], [5, 4]);
  const [p] = q.propositions('reaction');
  assert.deepEqual(p!.commande, { sorte: 'swn/sol:reaction', forme: 1, espace: E, donnees: { tir, reglement, reaction: 'pas-de-cote' }, pour: VENN });
  assert.deepEqual(q.pour(VENN).reactions, [{ tir, reglement, qui: q.pid(VENN), reaction: 'pas-de-cote', nom: 'Pas de côté', effet: 'relance' }]);
  assert.deepEqual(q.pour(MA).reactions, []);
  const r = q.avec([20, 2]).joueur(VENN, 'reaction', { tir, reglement, reaction: 'pas-de-cote' });
  const { entree } = q.ligne(r);
  assert.equal(entree.remplace, undefined);
  assert.equal(entree.cause, id, 'fille du règlement : elle part avec lui');
  assert.deepEqual([entree.jets![0]!.total, entree.jets![0]!.seuil], [4, CA_VENN]);
  assert.deepEqual([q.pv(VENN), q.effort(VENN)], [5, 3], 'elle ne rend aucun PV elle-même');
  assert.deepEqual(q.pub(r), { table: { modele: 'swn.sol.reaction', donnees: { qui: q.pid(VENN), evite: true } } }, 'la table n’apprend ni le dé ni la CA');
  assert.deepEqual([q.propositions('reaction'), q.pour(VENN).reactions], [[], []], 'une fois par tir');
  assert.throws(() => q.joueur(VENN, 'reaction', { tir, reglement, reaction: 'pas-de-cote' }));
  // The GM settles again in place of the first settlement: no damage, and the Effort is still spent.
  const suite = reglementApresReaction(q.s, tir)!;
  assert.equal(suite.reglement, reglement);
  assert.deepEqual(q.ligne(id).entree.cles, [reglement], 'la page retrouve l’entrée par ce nom');
  const regle = q.sol('regler', suite.donnees, { remplace: id });
  assert.deepEqual([q.pv(VENN), q.effort(VENN), q.s.tirs[tir]!.regle!.res], [11, 3, 'rate']);
  assert.equal(q.dit(regle), 'Vigies du quai n° 1 : manqué (Pas de côté).');
  assert.equal(q.dit(r), `Marta Venn, Pas de côté : 4 contre CA ${CA_VENN}, manqué. Le tir est à régler de nouveau.`);
  // Undone, everything comes back to the first settlement and its answer.
  q.annuler(regle);
  assert.deepEqual([q.pv(VENN), q.effort(VENN), q.s.tirs[tir]!.regle!.cle], [5, 3, reglement]);
});

test('relance ratée : le coup fait ses dégâts minimums, un par dé et le bonus', () => {
  const q = combat();
  const { tir, reglement, id } = touche(q, VENN, 14, 4);
  q.avec([20, 20]).joueur(VENN, 'reaction', { tir, reglement, reaction: 'pas-de-cote' });
  assert.deepEqual(q.s.tirs[tir]!.regle!.reaction, { pouvoir: 'pas-de-cote', nom: 'Pas de côté', de: 20, total: 22, ca: CA_VENN, touche: true, degats: 3 });
  q.sol('regler', reglementApresReaction(q.s, tir)!.donnees, { remplace: id });
  assert.equal(q.pv(VENN), 8, 'onze moins trois');
  assert.deepEqual([relanceTouche(20, 5, 18), relanceTouche(1, 30, 10), relanceTouche(9, 15, 15), relanceTouche(9, 14, 15)], [true, false, true, false]);
  assert.deepEqual([degatsMinimum('1d6+2'), degatsMinimum('3d4'), degatsMinimum('1d4-2')], [3, 3, 0]);
});

test('sans Effort, sans pouvoir, sur un règlement changé : pas de relance ; ne pas relancer s’inscrit', () => {
  const q = combat();
  const { tir, reglement } = touche(q, MA, 14, 1);
  assert.deepEqual(q.propositions('reaction'), [], 'Maëlle n’a pas ce pouvoir');
  assert.equal(q.non('reaction', { tir, reglement, reaction: 'pas-de-cote' }, { pour: MA }), 'reaction_indisponible');
  const b = touche(q, VENN, 14, 1);
  assert.equal(q.non('reaction', { tir: b.tir, reglement, reaction: 'pas-de-cote' }, { pour: VENN }), 'reglement_change');
  q.jouer({ sorte: 'swn/pj:effort', espace: `entite:${VENN}`, donnees: { duree: 'jour', delta: q.effort(VENN) } });
  assert.deepEqual(q.propositions('reaction'), []);
  assert.equal(q.non('reaction', { tir: b.tir, reglement: b.reglement, reaction: 'pas-de-cote' }, { pour: VENN }), 'effort_insuffisant');
  q.joueur(VENN, 'sans_reaction', { tir: b.tir, reglement: b.reglement });
  assert.deepEqual(q.s.tirs[b.tir]!.regle!.reaction, { pouvoir: null });
  assert.equal(reglementApresReaction(q.s, b.tir), null);
});

/** The same fight with other marks in the catalogue: `techniques`, `talents`, `classes`, by key. Marta knows every technique and talent named. */
function avecDefenses(marques: { techniques?: Record<string, object>; talents?: Record<string, object>; classes?: Record<string, object> }): Quai {
  const { natures: n } = CATALOGUE;
  const ajouter = (o: Record<string, object> = {}, donnees: (d: object) => object) => Object.entries(o).map(([cle, d]) => ({ cle, nom: `Le ${cle}`, donnees: donnees(d) }));
  const catalogue: Catalogue = { version, natures: {
    ...n,
    techniques: [...n.techniques!, ...ajouter(marques.techniques, (d) => ({ discipline: 'resonance', niveau: 1, ...d }))],
    talents: [...n.talents!, ...ajouter(marques.talents, (d) => ({ type: 'combat', effets_calc: d }))],
    classes: n.classes!.map((c) => ({ ...c, donnees: { ...c.donnees, ...marques.classes?.[c.cle] } })),
  } };
  const { creation } = MARTA.histoire;
  const instantane = { ...creation!.instantane, techniques: Object.keys(marques.techniques ?? {}), talents: Object.keys(marques.talents ?? {}).map((id) => ({ id, niveau: 1 })) };
  return combat(new Quai(E, reglesAvec({ ...CTX, personnages: { ...CTX.personnages, catalogue } }), { ...MARTA, histoire: { ...MARTA.histoire, creation: { ...creation, instantane } } }));
}
const offertes = (q: Quai) => q.propositions('reaction').map((p) => p.commande.donnees.reaction);

test('annuler un coup : proposé à qui est touché, payé d’un Effort du jour, appliqué par le MJ, et tout se défait', () => {
  const q = avecDefenses({ techniques: { dome: { defense: { effet: 'annule', cout: { effort: 1, duree: 'jour' } } } } });
  const { tir, reglement, id } = touche(q, VENN, 14, 4);
  assert.equal(q.pv(VENN), 5);
  const [p] = q.propositions('reaction');
  assert.equal(direSol(p!.dit, { [VENN]: 'Marta Venn' }), 'Marta Venn peut annuler ce coup : Le dome (1 Effort du jour).');
  assert.deepEqual(q.pour(VENN).reactions, [{ tir, reglement, qui: q.pid(VENN), reaction: 'dome', nom: 'Le dome', effet: 'annule' }]);
  const r = q.joueur(VENN, 'reaction', { tir, reglement, reaction: 'dome' });
  assert.equal(q.ligne(r).entree.jets, undefined, 'aucun dé');
  assert.equal(q.dit(r), 'Marta Venn, Le dome : le coup est annulé. Le tir est à régler de nouveau.');
  assert.deepEqual(q.pub(r), { table: { modele: 'swn.sol.reaction', donnees: { qui: q.pid(VENN), evite: true } } });
  assert.deepEqual([q.pv(VENN), q.etat<EtatPj>(`entite:${VENN}`).jeu.effort_engage, offertes(q)], [5, { scene: 0, jour: 1 }, []], 'rien ne revient sans le MJ');
  const regle = q.sol('regler', reglementApresReaction(q.s, tir)!.donnees, { remplace: id });
  assert.deepEqual([q.pv(VENN), q.s.tirs[tir]!.regle!.res, q.etat<EtatPj>(`entite:${VENN}`).jeu.effort_engage], [11, 'rate', { scene: 0, jour: 1 }], 'l’Effort est payé une fois');
  assert.equal(q.dit(regle), 'Vigies du quai n° 1 : coup annulé (Le dome).');
  schemaEtatSol.parse(q.s);
  q.annuler(regle);
  assert.equal(q.pv(VENN), 5);
  q.annuler(r);
  assert.deepEqual([q.etat<EtatPj>(`entite:${VENN}`).jeu.effort_engage, offertes(q)], [{ scene: 0, jour: 0 }, ['dome']], 'de nouveau offerte');
});

test('une capacité de classe, sans Effort, une fois par scène : elle partage son compte avec « toucher quand même », et revient à la scène suivante', () => {
  const q = avecDefenses({ classes: { medium: { defense: { effet: 'annule', frequence: 'scene', usage: 'rate-touche', nom: 'Bonne étoile' } } } });
  const usages = () => q.etat<EtatPj>(`entite:${VENN}`).usages;
  const a = touche(q, VENN, 14, 1);
  assert.equal(direSol(q.propositions('reaction')[0]!.dit, { [VENN]: 'Marta Venn' }), 'Marta Venn peut annuler ce coup : Bonne étoile (une fois par scène).');
  const r = q.joueur(VENN, 'reaction', { tir: a.tir, reglement: a.reglement, reaction: 'medium' });
  assert.deepEqual([usages(), q.effort(VENN)], [{ 'rate-touche': { scene: null } }, 4]);
  const suite = q.seance.journal.find((l) => 'entree' in l && l.entree.cause === r && l.entree.sorte === 'swn/pj:usage');
  assert.equal(modulePj.dire((suite as { entree: { dit: never } }).entree.dit, { [VENN]: 'Marta Venn' }), 'Marta Venn : « Bonne étoile », utilisée pour cette scène.');
  const regle = q.sol('regler', reglementApresReaction(q.s, a.tir)!.donnees, { remplace: a.id });
  assert.deepEqual([usages(), q.pv(VENN)], [{ 'rate-touche': { scene: null } }, 11]);
  const b = touche(q, VENN, 14, 1);
  assert.deepEqual(offertes(q), [], 'une seule fois par scène');
  assert.equal(q.non('reaction', { tir: b.tir, reglement: b.reglement, reaction: 'medium' }, { pour: VENN }), 'capacite_utilisee');
  q.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'port', mise_en_place: 'rien' } });
  assert.deepEqual(offertes(q), ['medium'], 'une autre scène');
  q.annuler(regle);
  q.annuler(r);
  assert.deepEqual(usages(), {}, 'annulée, elle n’a pas servi');
  q.jouer({ sorte: 'swn/pj:usage', espace: `entite:${VENN}`, donnees: { capacite: 'rate-touche', fait: true } });
  assert.deepEqual(offertes(q), [], 'servie autrement, elle ne s’offre plus');
});

test('absorber : un nombre ou des dés, jamais plus que le coup ; ce qui reste s’applique', () => {
  const q = avecDefenses({ techniques: { mur: { defense: { effet: 'absorbe', absorbe: '1d6', cout: { effort: 1, duree: 'scene' } } } }, talents: { cuir: { defense: { effet: 'absorbe', absorbe: 20, frequence: 'scene' } } } });
  const a = touche(q, VENN, 14, 4);
  assert.deepEqual(offertes(q), ['mur', 'cuir'], 'techniques puis talents');
  const r = q.avec([6, 2]).joueur(VENN, 'reaction', { tir: a.tir, reglement: a.reglement, reaction: 'mur' });
  assert.equal(q.dit(r), 'Marta Venn, Le mur : 2 dégâts absorbés, reste 4. Le tir est à régler de nouveau.');
  assert.deepEqual(q.pub(r), { table: { modele: 'swn.sol.reaction', donnees: { qui: q.pid(VENN), evite: false, absorbe: true } } }, 'la table n’apprend aucun montant');
  q.sol('regler', reglementApresReaction(q.s, a.tir)!.donnees, { remplace: a.id });
  assert.deepEqual([q.pv(VENN), q.effort(VENN), q.s.tirs[a.tir]!.regle!.res], [7, 3, 'applique']);
  const b = touche(q, VENN, 14, 1);
  assert.equal(q.pv(VENN), 4);
  q.joueur(VENN, 'reaction', { tir: b.tir, reglement: b.reglement, reaction: 'cuir' });
  const regle = q.sol('regler', reglementApresReaction(q.s, b.tir)!.donnees, { remplace: b.id });
  assert.deepEqual([q.pv(VENN), q.s.tirs[b.tir]!.regle!.reaction], [7, { pouvoir: 'cuir', nom: 'Le cuir', effet: 'absorbe', absorbe: 3, touche: false, degats: 0, cout: { usage: 'cuir' } }]);
  assert.equal(q.dit(regle), 'Vigies du quai n° 1 : coup absorbé (Le cuir).');
});

test('la marque : une marque fausse n’offre rien et ne casse rien, l’ancienne vaut toujours, le niveau du talent compte', () => {
  const lu = (d: object): boolean => schemaDefense.safeParse(d).success;
  assert.deepEqual([
    lu({ effet: 'relance' }), lu({ effet: 'absorbe', absorbe: 5 }), lu({ effet: 'absorbe' }), lu({ effet: 'annule', absorbe: 5 }), lu({ effet: 'annule', usage: 'x' }), lu({ effet: 'annule', frequence: 'jour' }), lu({ effet: 'esquive' }),
  ], [true, true, false, false, false, false, false]);
  const q = avecDefenses({
    techniques: { faux: { defense: { effet: 'absorbe' } }, ancien: { relance_defensive: true }, neuf: { defense: { effet: 'relance', cout: { effort: 2, duree: 'jour' } } } },
    talents: { reflexe: { relance_defensive: true }, maitrise: { defense: { effet: 'annule', niveau_min: 2 } } },
  });
  const { tir, reglement, id } = touche(q, VENN, 14, 1);
  assert.deepEqual(offertes(q), ['ancien', 'neuf', 'reflexe']);
  q.avec([20, 2]).joueur(VENN, 'reaction', { tir, reglement, reaction: 'neuf' });
  q.sol('regler', reglementApresReaction(q.s, tir)!.donnees, { remplace: id });
  assert.deepEqual([q.pv(VENN), q.etat<EtatPj>(`entite:${VENN}`).jeu.effort_engage], [11, { scene: 0, jour: 2 }], 'son prix, pas celui d’une relance ordinaire');
});

test('un joueur ne règle rien, ne tire que pour les siens, et complète seulement son tir', () => {
  const q = combat();
  const id = q.joueur(MA, 'tir_joueur', { toucher: 17 });
  const [tir, t] = q.ouverts[0]!;
  assert.deepEqual([t.de, t.toucher, t.degats], [MA, 17, null]);
  assert.deepEqual(q.pub(id), { table: { modele: 'swn.sol.tir', donnees: { de: q.pid(MA), jets: [{ famille: 'combat', des: null, total: 17, source: 'table', sujet: q.pid(MA) }] } } });
  assert.deepEqual(q.pour(MA).tirs, [{ tir, qui: q.pid(MA), nom: null, toucher: false, degats: true }]);
  const refuse = (pour: string, nom: string, donnees: object) => assert.throws(() => q.joueur(pour, nom, donnees), /refuse/, nom);
  refuse(VENN, 'tir_completer', { tir, degats: 3 });
  refuse(MA, 'tir_completer', { tir, toucher: 20 });
  refuse(MA, 'regler', { tir, rate: true });
  refuse(MA, 'suivant', { depuis_pas: 1 });
  refuse(MA, 'initiative', { qui: q.pid(MA), lancer: true });
  const complete = q.joueur(MA, 'tir_completer', { tir, degats: 5 });
  assert.equal(q.ligne(complete).entree.cause, id);
  refuse(MA, 'tir_completer', { tir, degats: 9 });
  assert.equal(q.s.tirs[tir]!.degats, 5);
});

test('l’app lance pour le joueur avec l’arme de sa fiche ; un 20 naturel double les dés qu’elle lance', () => {
  const q = combat();
  q.avec([20, 20], [6, 4]).joueur(MA, 'tir_joueur', { arme: 'pistolet-d-essai', toucher: 'lancer', degats: 'lancer' });
  const [, t] = q.ouverts[0]!;
  const plus = Number(t.formule!.match(/[+-]\d+$/)?.[0] ?? 0);
  assert.deepEqual([t.toucher, t.naturel, t.degats], [20 + t.bonus!, 20, 8 + plus]);
  assert.equal(q.non('tir_joueur', { arme: 'canon' }, { pour: MA }), 'arme_inconnue');
  assert.equal(q.non('tir_joueur', { toucher: 'lancer' }, { pour: MA }), 'sans_jet_pour_toucher');
});

// ── falls, morale, states

test('à 0 PV : l’app propose « à terre », six rounds, et ne déclare jamais une mort ; relevé dès 1 PV', () => {
  const q = combat();
  q.jouer({ sorte: 'swn/pj:pv', espace: `entite:${MA}`, donnees: { delta: -20 } });
  const [p] = q.propositions('a_terre');
  assert.deepEqual(p!.commande.donnees, { sur: MA, etat: 'a_terre', fin: { round: 7 } });
  q.accepter(p!);
  assert.deepEqual(q.propositions('a_terre'), []);
  assert.deepEqual(q.vue.liste[0], { qui: q.pid(MA), a_nous: true, a_terre: true });
  while (q.s.round < 9) q.sol('suivant', { depuis_pas: q.s.pas });
  assert.equal(Object.keys(q.s.etats).length, 1, 'le compte est passé : rien n’est dit à la place du MJ');
  q.jouer({ sorte: 'swn/pj:pv', espace: `entite:${MA}`, donnees: { delta: 1 } });
  q.accepter(q.propositions('releve')[0]!);
  assert.deepEqual([q.s.etats, q.propositions()], [{}, []]);
});

test('moral : rappel à la première perte puis à la moitié, deux rounds, effacé si le coup est repris ou s’il est testé', () => {
  const q = combat();
  const abattre = (membre: string): string => { q.joueur(MA, 'tir_joueur', { toucher: 15, degats: 9 }); return q.sol('regler', { tir: q.ouverts[0]![0], sur: { qui: G, membre } }); };
  const seuils = () => q.propositions('moral').map((p) => p.dit.donnees.seuil);
  const un = abattre('m1');
  assert.deepEqual(seuils(), [1]);
  const reprise = q.annuler(un);
  assert.deepEqual(seuils(), []);
  q.retablir(reprise);
  // A runaway is no loss.
  q.jouer({ sorte: 'swn/pnj:fuite', espace: `entite:${G}`, donnees: { membre: 'm3', en_fuite: true } });
  assert.deepEqual(seuils(), [1]);
  q.jouer({ sorte: 'swn/pnj:fuite', espace: `entite:${G}`, donnees: { membre: 'm3', en_fuite: false } });
  const id = q.avec([6, 5, 5, 1, 2]).sol('test', { qui: G, genre: 'moral' });
  assert.deepEqual(seuils(), []);
  assert.equal(q.dit(id), 'Vigies du quai, moral : n° 2 : 10, n° 3 : 3 (seuil 8).');
  assert.equal(q.pub(id), null);
  assert.deepEqual(q.etat<EtatPnj>(`entite:${G}`).membres.m2!.fuite, false, 'l’app ne fait fuir personne');
  abattre('m2');
  assert.deepEqual(seuils(), [2]);
  for (let i = 0; i < 6; i += 1) q.sol('suivant', { depuis_pas: q.s.pas });
  assert.deepEqual([q.s.round, seuils()], [3, []]);
});

test('moral : jeté avant toute perte, il ne coûte pas le rappel ; chaque seuil est proposé une fois, même si un blessé se relève', () => {
  const q = combat();
  const pv = (membre: string, delta: number): string => q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${G}`, donnees: { membre, delta } });
  const seuils = () => q.propositions('moral').map((p) => p.dit.donnees.seuil);
  q.avec([6, 1, 1, 1, 1, 1, 1]).sol('test', { qui: G, genre: 'moral' });
  assert.deepEqual([q.s.moral, seuils()], [{}, []], 'à tout moment, sans effet sur la suite');
  pv('m1', -9);
  assert.deepEqual(seuils(), [1], 'une perte écrite à la main se rappelle tout de suite');
  q.avec([6, 1, 1, 1, 1]).sol('test', { qui: G, genre: 'moral' });
  pv('m1', 9);
  pv('m1', -9);
  assert.deepEqual(seuils(), [], 'la première perte, une fois');
  pv('m2', -9);
  assert.deepEqual(seuils(), [2], 'puis la moitié');
  q.avec([6, 6, 6]).sol('test', { qui: G, genre: 'moral' });
  assert.deepEqual([seuils(), q.etat<EtatPnj>(`entite:${G}`).membres.m3!.fuite], [[], false], 'raté, et personne ne fuit seul');
  pv('m2', 9);
  q.avec([6, 1, 1, 1, 1]).sol('test', { qui: G, genre: 'moral' });
  pv('m2', -9);
  assert.deepEqual(seuils(), [], 'la moitié, une fois aussi');
});

test('sauvegarde : un d20 par membre ; compétence : un seul jet ; un personnage lance depuis sa fiche', () => {
  const q = combat();
  const id = q.avec([20, 3, 15, 20]).sol('test', { qui: G, genre: 'evasion' });
  assert.equal(q.dit(id), 'Vigies du quai, sauvegarde d’évasion : n° 1 : 3, n° 2 : 15, n° 3 : 20 (seuil 15).');
  assert.equal(q.dit(q.avec([6, 2, 3]).sol('test', { qui: G, genre: 'competence' })), 'Vigies du quai, compétence : 6.');
  assert.equal(q.dit(q.sol('test', { qui: G, genre: 'moral', total: 7 })), 'Vigies du quai, moral : 7 (seuil 8).');
  assert.equal(q.non('test', { qui: MA, genre: 'physique' }), 'pas_un_pnj');
});

test('sonné : sauté par la salve du groupe, jusqu’à la fin de son prochain tour ; posé pendant son tour, il reste', () => {
  const q = combat();
  q.sol('etat_poser', { sur: G, membre: 'm2', etat: 'sonne' });
  q.sol('suivant', { depuis_pas: 1 });
  q.avec([20, 5], [6, 1], [20, 6], [6, 2]).sol('attaquer', { de: G, arme: 'fusil' });
  assert.deepEqual(q.tirs.map(([, t]) => t.membre), ['m1', 'm3']);
  // Stunned during its own turn: it keeps it past the end of this one.
  q.sol('etat_poser', { sur: G, membre: 'm1', etat: 'sonne' });
  const id = q.sol('suivant', { depuis_pas: 2 });
  assert.deepEqual(Object.values(q.s.etats).map((e) => e.membre), ['m1']);
  assert.equal(q.dit(id), 'Au tour de Marta Venn. Vigies du quai : fin de « Sonné ».');
  for (const pas of [3, 4, 5]) q.sol('suivant', { depuis_pas: pas });
  assert.deepEqual(q.s.etats, {});
  // One named by the GM shoots, stunned or not.
  q.sol('etat_poser', { sur: G, etat: 'sonne' });
  assert.equal(q.non('attaquer', { de: G, arme: 'fusil' }), 'tous_sonnes');
  q.avec([20, 5], [6, 1]).sol('attaquer', { de: G, membres: ['m1'], arme: 'fusil' });
});

test('un état jusqu’à un round finit quand ce round commence ; un nom libre se dit', () => {
  const q = combat();
  assert.equal(q.non('etat_poser', { sur: MA, etat: 'enlise' }), 'etat_sans_nom');
  const id = q.sol('etat_poser', { sur: MA, etat: 'enlise', nom: 'Enlisée', fin: { round: 2 } });
  assert.equal(q.dit(id), 'Maëlle : Enlisée, jusqu’au round 2.');
  q.sol('suivant', { depuis_pas: 1 });
  q.sol('suivant', { depuis_pas: 2 });
  assert.equal(Object.keys(q.s.etats).length, 1);
  q.sol('suivant', { depuis_pas: 3 });
  assert.deepEqual(q.s.etats, {});
  q.annuler(q.seance.journal.filter(estLue).at(-1)!.entree.id);
  assert.equal(Object.keys(q.s.etats).length, 1, 'annuler le tour rend l’état');
});

// ── grenades

test('grenade explosive : l’armure lourde prend sa part, la moitié s’arrondit en dessous, rien n’est choisi avant le MJ', () => {
  assert.deepEqual([degatsExplosive(7, 16), degatsExplosive(7, 14), degatsExplosive(1, 18)], [{ tout: 5, moitie: 2 }, { tout: 7, moitie: 3 }, { tout: 0, moitie: 0 }]);
  const q = combat();
  const lancee = q.joueur(MA, 'grenade_lancer', { ligne: '5', total: 12 });
  assert.equal(q.stock('5'), -1);
  assert.equal(q.ligne(lancee).entree.durables!.length, 1);
  const [nom, a] = Object.entries(q.s.attentes)[0]!;
  assert.ok(a.genre === 'grenade' && a.total === 12 && a.degats === null && a.cibles.length === 0);
  // Before the choice: the blast, who is in it, and the evasion of each opponent. The character rolls their own.
  const vise = q.avec([20, 4, 17], [6, 3, 4]).sol('grenade_cibles', { attente: nom, cibles: [{ qui: G, membre: 'm1' }, { qui: G, membre: 'm2' }, { qui: VENN }] });
  const b = q.s.attentes[nom]!;
  assert.ok(b.genre === 'grenade');
  assert.deepEqual([b.degats, b.cibles.map((c) => [c.membre, c.jet])], [7, [['m1', 4], ['m2', 17], [null, null]]]);
  assert.deepEqual(q.pour(VENN).sauvegardes, [{ attente: nom, qui: q.pid(VENN), sauvegarde: 'evasion' }]);
  assert.deepEqual([q.pv(G), q.pv(VENN), q.pub(vise)], [[9, 9, 9], 11, null]);
  const id = q.sol('grenade', { attente: nom, cibles: [{ qui: G, membre: 'm1', choix: 'tout' }, { qui: G, membre: 'm2', choix: 'moitie' }, { qui: VENN, choix: 'rien', total: 14 }] });
  assert.deepEqual([q.pv(G), q.pv(VENN), q.s.attentes], [[2, 6, 9], 11, {}]);
  assert.deepEqual(q.ligne(id).entree.mesures!.map((m) => [m.valeur, m.sujet, m.ecart]), [[7, MA, 0], [3, MA, 1]]);
  assert.deepEqual(q.pub(id), { table: { modele: 'swn.sol.zone', donnees: { de: q.pid(MA), touches: [q.alias(G)] } } });
  q.annuler(lancee);
  assert.deepEqual([q.pv(G), q.stock('5'), q.s.attentes], [[9, 9, 9], 0, {}], 'la grenade revient, et tout ce qu’elle a fait part');
});

test('grenade à côté : 1d10 mètres et une direction ; deux coups d’une même grenade se voient l’un l’autre', () => {
  const q = combat();
  q.joueur(MA, 'grenade_lancer', { ligne: '5' });
  const [nom] = Object.keys(q.s.attentes) as [string];
  const id = q.avec([10, 6], [8, 3]).sol('grenade_cibles', { attente: nom, a_cote: true });
  assert.equal(q.dit(id), 'Grenade d\'essai : 0 cible, à côté de 6 m (direction 3).');
  const tout = q.sol('grenade', { attente: nom, degats: 9, cibles: ['m1', 'm2', 'm3'].map((membre) => ({ qui: G, membre, choix: 'tout', total: 1 })) });
  assert.deepEqual(q.pv(G), [0, 0, 0]);
  assert.equal(q.ligne(tout).entree.jets!.length, 3);
  assert.deepEqual(q.propositions('moral'), [], 'plus personne debout : rien à tester');
});

test('grenade paralysante : pose « sonné », sans dégâts ; fumigène : trois rounds, comptés quand le tour revient à son lanceur', () => {
  const q = combat();
  q.joueur(MA, 'grenade_lancer', { ligne: '6' });
  const [nom] = Object.keys(q.s.attentes) as [string];
  q.avec([20, 8]).sol('grenade', { attente: nom, cibles: [{ qui: G, membre: 'm1', choix: 'sonne' }] });
  assert.deepEqual(Object.values(q.s.etats).map((e) => [e.etat, e.membre, e.de]), [['sonne', 'm1', MA]]);
  assert.deepEqual(q.pv(G), [9, 9, 9]);
  q.joueur(MA, 'grenade_lancer', { ligne: '7' });
  const [nuage] = Object.keys(q.s.nuages) as [string];
  assert.equal(q.s.nuages[nuage]!.rounds, 3);
  const tour = () => { for (let i = 0; i < 3; i += 1) q.sol('suivant', { depuis_pas: q.s.pas }); };
  tour();
  assert.equal(q.s.nuages[nuage]!.rounds, 2);
  q.sol('nuage', { nuage, delta: 1 });
  // Its thrower gone, a new round counts it down.
  q.sol('presence', { qui: MA, present: false });
  assert.equal(q.s.nuages[nuage]!.rounds, 3);
  q.sol('suivant', { depuis_pas: q.s.pas });
  q.sol('suivant', { depuis_pas: q.s.pas });
  assert.deepEqual([q.s.round, q.s.nuages[nuage]!.rounds], [3, 2]);
  q.sol('nuage', { nuage, delta: -5 });
  assert.deepEqual(q.s.nuages, {});
  assert.equal(q.non('grenade_lancer', { ligne: '1' }, { pour: VENN }), 'pas_une_grenade');
});

// ── a chief who has powers (session model § 6.4), from one end to the other

test('Sœur Halvène, jouée de bout en bout : voile, onde, réaction, déclencheur, appel des rampants, débandade', () => {
  const q = new Quai('episode:chapelle').creer('chapelle');
  q.sol('initiative', { qui: MA, de: 7 });
  q.sol('initiative', { qui: VENN, de: 3 });
  q.avec([8, 5]).sol('debuter');
  const h = () => q.etat<EtatPnj>(`entite:${H}`);
  const voile = () => h().ressources.voile!.reste;
  const effort = () => h().ressources.effort!;
  const tirer = (degats: number): string => { q.joueur(MA, 'tir_joueur', { toucher: 18, degats }); return q.sol('regler', { tir: q.ouverts[0]![0], sur: { qui: H } }); };
  assert.deepEqual([h().membres.m1!.pv, voile()], [30, 4]);

  // The veil takes the blow first.
  assert.equal(q.dit(tirer(6)), 'Maëlle touche Sœur Halvène : 6 dégâts, 2 PV perdus, 4 absorbés.');
  assert.deepEqual([h().membres.m1!.pv, voile()], [28, 0]);
  // Her reaction gives it back 4, once a round, for an Effort she keeps engaged.
  q.sol('action_pnj', { de: H, action: 'note-tenue' });
  assert.deepEqual([voile(), effort().reste, effort().engage!.maintenu], [4, 3, 1]);
  assert.match(q.non('action_pnj', { de: H, action: 'note-tenue' }), /./);
  assert.equal(q.propositions('declencher').length, 0);

  // Her wave: the dice, the cost, her targets; the characters roll their own save, the GM says what each one takes.
  q.sol('suivant', { depuis_pas: 1 });
  const onde = q.avec([6, 4, 5]).sol('action_pnj', { de: H, action: 'onde-muette', sur: [{ qui: MA }, { qui: VENN }] });
  assert.deepEqual([effort().reste, q.pub(onde)], [2, null]);
  const [nom, a] = Object.entries(q.s.attentes)[0]!;
  assert.ok(a.genre === 'action');
  assert.deepEqual([a.degats, a.sauvegarde, a.cibles.map((c) => [c.qui, c.jet])], [9, 'mentale', [[MA, null], [VENN, null]]]);
  assert.deepEqual([q.pv(MA), q.pv(VENN)], [9, 11]);
  q.sol('grenade', { attente: nom, cibles: [{ qui: MA, choix: 'moitie', total: 16 }, { qui: VENN, choix: 'tout', total: 4 }] });
  assert.deepEqual([q.pv(MA), q.pv(VENN)], [5, 2], 'une onde n’est pas une grenade : la moitié de neuf, neuf entiers');
  assert.deepEqual(Object.values(q.s.etats).map((e) => [e.sur, e.nom, e.modificateurs]), [[VENN, 'Assourdi', [{ sur: 'toucher', valeur: -2 }]]]);
  q.sol('suivant', { depuis_pas: 2 });
  q.sol('suivant', { depuis_pas: 3 });
  assert.deepEqual([q.s.etats, q.s.round, q.s.courant], [{}, 2, MA], 'assourdie jusqu’à la fin de son tour');

  // Half her hit points gone: the app proposes her second time, once.
  assert.match(q.non('action_pnj', { de: H, action: 'appel-des-rampants' }), /./);
  tirer(18);
  assert.equal(h().membres.m1!.pv, 14);
  const [d] = q.propositions('declencher');
  assert.equal(d!.dit.donnees.nom, 'À découvert');
  assert.equal(q.dit(q.accepter(d!)), 'Sœur Halvène : À découvert. Elle recule vers les cuves.');
  const p = profilEnJeu(h());
  assert.deepEqual([p.ca, p.moral], [11, 12]);
  assert.match(q.non('action_pnj', { de: H, action: 'note-tenue' }), /./, 'la réaction est retirée');
  assert.deepEqual(q.propositions('declencher'), []);

  // The call: 1d4 creatures wait, and the app proposes to bring them in; they roll at once.
  q.sol('suivant', { depuis_pas: 4 });
  q.avec([4, 4]).sol('action_pnj', { de: H, action: 'appel-des-rampants' });
  const [appel] = q.propositions('invoquer');
  assert.deepEqual([appel!.dit.donnees.nom, appel!.dit.donnees.nombre], ['Rampants de cuve', 4]);
  const venue = q.avec([8, 8]).accepter(appel!);
  const R = Object.keys(q.s.lignes).find((c) => c.startsWith('chapelle.rampants'))!;
  assert.deepEqual([q.pv(R), q.s.lignes[R]!.init, q.s.lignes[R]!.vue, q.s.attentes], [[5, 5, 5, 5], 8, 'portrait', {}]);
  assert.deepEqual(q.propositions('invoquer'), []);

  // One roll for the swarm, a die for each one standing.
  q.sol('donner_la_main', { a: R });
  q.avec([20, 11], [4, 1, 2, 3, 4]).sol('attaquer', { de: R, arme: 'submersion' });
  const [, t] = q.ouverts[0]!;
  assert.deepEqual([t.membre, t.toucher, t.degats], [null, 12, 10]);
  assert.match(q.non('attaquer', { de: R, arme: 'submersion' }), /./, 'une fois par round');
  q.sol('regler', { tir: q.ouverts[0]![0], rate: true });
  // Half of them down: rout and morale, both proposed.
  for (const membre of ['m1', 'm2', 'm3']) { q.joueur(MA, 'tir_joueur', { toucher: 15, degats: 5 }); q.sol('regler', { tir: q.ouverts[0]![0], sur: { qui: R, membre } }); }
  const [deb] = q.propositions(`declencher.${R}`);
  q.accepter(deb!);
  assert.equal(q.propositions(`moral.${R}`)[0]!.dit.donnees.seuil, 2);
  assert.equal(profilEnJeu(q.etat<EtatPnj>(`entite:${R}`)).moral, 5);

  // Undoing the call takes the creatures away with everything they did.
  q.annuler(venue);
  assert.equal(q.s.lignes[R], undefined);
  assert.equal(q.propositions('invoquer').length, 1);
  tirer(30);
  assert.deepEqual(h().membres.m1!.pv, 0);
  assert.equal(q.propositions('finir').length, 1);
  assert.deepEqual(schemaEtatSol.parse(q.s), q.s);
});

// ── who enters, and what the table sees

test('un renfort attend son round, entre d’un geste et lance tout de suite', () => {
  const q = new Quai('episode:vagues').creer('vagues');
  q.sol('initiative', { qui: MA, de: 8 });
  q.sol('initiative', { qui: VENN, de: 1 });
  q.avec([8, 5]).sol('debuter');
  assert.deepEqual([Object.keys(q.s.renforts), q.propositions('renfort')], [['renfort'], []]);
  while (q.s.round < 2) q.sol('suivant', { depuis_pas: q.s.pas });
  const [p] = q.propositions('renfort');
  assert.deepEqual(p!.dit.donnees, { nom: 'Renfort', round: 2 });
  const id = q.avec([8, 7]).accepter(p!);
  assert.deepEqual([q.pv('vagues.renfort'), q.s.lignes['vagues.renfort']!.init, q.s.renforts], [[9, 9, 9], 7, {}]);
  assert.ok(q.alias('vagues.renfort'));
  q.annuler(id);
  assert.deepEqual([q.s.lignes['vagues.renfort'], Object.keys(q.s.renforts)], [undefined, ['renfort']]);
});

test('deux escouades du même profil ont chacune leur nom', () => {
  const q = new Quai().creer();
  const id = q.sol('composer', { ajouter: [{ ...VIGIES, cle: 'autres' }] });
  assert.equal(q.dit(id), 'Au combat : Vigies du quai B.');
  q.sol('composer', { ajouter: [{ ...VIGIES, cle: 'c' }, { ...VIGIES, cle: 'd' }] });
  assert.deepEqual(Object.values(q.etat<EtatFil>('fil').participants).filter((p) => p.genre === 'swn/pnj').map((p) => p.nom), ['Vigies du quai', 'Vigies du quai B', 'Vigies du quai C', 'Vigies du quai D']);
});

test('effectif : réglable en préparation, un personnage qui ne participe pas ne joue pas', () => {
  const q = new Quai().creer();
  q.sol('effectif', { ligne: G, delta: 2 });
  assert.deepEqual(q.pv(G), [9, 9, 9, 9, 9]);
  q.sol('effectif', { ligne: G, delta: -4 });
  assert.deepEqual(q.pv(G), [9]);
  assert.equal(q.non('effectif', { ligne: G, delta: -1 }), 'effectif_impossible');
  q.sol('presence', { qui: VENN, present: false });
  q.sol('initiative', { qui: MA, de: 7 });
  q.avec([8, 2]).sol('debuter');
  assert.deepEqual(ordreDe(q.l, q.s), [MA, G]);
  assert.equal(q.non('effectif', { ligne: G, delta: 1 }), 'combat_commence');
  assert.deepEqual(sol.participants!(q.s), [MA, G]);
});

test('un combat rejoué a ses propres escouades, et retrouve le PNJ nommé avec ses blessures', () => {
  const q = new Quai('episode:chapelle').creer('chapelle');
  q.jouer({ sorte: 'swn/pnj:pv', espace: `entite:${H}`, donnees: { delta: -14 } });
  q.jouer(q.socle('episode_clore', { cle: 'chapelle' }));
  q.jouer(q.socle('episode_creer', { cle: 'chapelle.2', module: 'swn/sol', element: 'chapelle' }));
  assert.ok(q.etat<EtatSol>('episode:chapelle.2').lignes[H]);
  assert.deepEqual(q.pv(H), [20]);
  q.jouer(q.socle('episode_creer', { cle: 'quai', module: 'swn/sol', element: 'quai' }));
  q.jouer(q.socle('episode_clore', { cle: 'quai' }));
  q.jouer(q.socle('episode_creer', { cle: 'quai.2', module: 'swn/sol', element: 'quai' }));
  assert.ok(q.etat<EtatSol>('episode:quai.2').lignes['quai.2.vigies']);
});

test('la vue de la table : des noms tirés, l’ordre, le tour ; aucun chiffre, et un caché n’y est pas', () => {
  const q = combat();
  assert.deepEqual(q.vue, { phase: 'cours', round: 1, tour: 0, liste: [{ qui: q.pid(MA), a_nous: true }, { qui: q.alias(G) }, { qui: q.pid(VENN), a_nous: true }] });
  assert.deepEqual(schemaVueSol.parse(q.vue), q.vue);
  assert.deepEqual(sol.publie!.ordre!.lire(q.s, q.l), q.vue);
  q.sol('vue', { qui: G, vue: 'cache' });
  q.sol('suivant', { depuis_pas: 1 });
  assert.deepEqual(q.vue, { phase: 'cours', round: 1, tour: null, liste: [{ qui: q.pid(MA), a_nous: true }, { qui: q.pid(VENN), a_nous: true }] }, 'son tour ne se devine que par l’absence');
  // Its shots land without a word of who shot; a miss says nothing at all.
  const { id } = touche(q, MA, 15, 2);
  assert.deepEqual(q.pub(id), { table: { modele: 'swn.sol.touche', donnees: { de: null, sur: q.pid(MA) } }, soi: { [MA]: { modele: 'swn.sol.touche_soi', donnees: { de: null, sur: q.pid(MA), perdu: 4, reste: 5 } } } });
  q.avec([20, 5], [6, 1]).sol('attaquer', { de: G, membres: ['m1'], arme: 'fusil' });
  assert.equal(q.pub(q.sol('regler', { tir: q.ouverts[0]![0], rate: true })), null);
  assert.equal(direSol({ modele: 'swn.sol.touche', donnees: { de: null, sur: 'x' } }, { x: 'Maëlle' }), 'Quelqu’un touche Maëlle.');
});

// ── the example session

/**
 * The ground fight of the example session, played by the real core on the state the example has just before it, with its own dice
 * and its own names: what the example wrote by hand is what the module writes. The package carries no sheet to compute from, so
 * two characters receive one here: the shot of Dorian, the power of Mina.
 */
test('le combat au sol de la séance d’exemple, rejoué par le vrai module, donne les entrées qu’elle porte', () => {
  const { paquet, lignes, commandes, vues } = SEANCE_EXEMPLE;
  const fiche = (classe: string, competences: object, techniques: string[]) => ({
    classe, creation: { methode: 'import', instantane: { niveau: 3, attributs: { FOR: 10, DEX: 14, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences, talents: [], techniques, pv_max: 11, ameliorations_attributs: 0, points_gardes: 0 } },
  });
  const fiches: Record<string, object> = { 'entite:pj.dorian-hale': fiche('lame', { visee: 1 }, []), 'entite:pj.mina-ostrow': fiche('medium', { resonance: 1 }, ['ecran-reflexe']) };
  const catalogue: Catalogue = { version, natures: {
    ...natures,
    techniques: [...natures.techniques, { cle: 'ecran-reflexe', nom: 'Écran réflexe', donnees: { discipline: 'resonance', niveau: 1, relance_defensive: true } }],
    equipement: [...natures.equipement, { cle: 'fusil-d-assaut', nom: 'Fusil d’assaut', donnees: { categorie: 'arme_distance', degats: '1d12', attribut: 'DEX', competence: 'visee', enc: 2 } }],
  } };
  const regles = assemblerRegles({
    fil: moduleFil(preparationDuPaquet(paquet)) as unknown as ModuleSeance, socle: decideurSocle, element: (cle) => paquet.elements.find((e) => e.cle === cle),
    outils: [{
      modules: [modulePj, pnj, vaisseau, sol] as unknown as ModuleSeance[], mesures: [...MESURES_PJ, ...MESURES_VAISSEAU].map(({ nom }) => ({ nom })),
      systeme: { ...paquet.contributions['swn/seance'] as object, personnages: { catalogue, reglages: { version: '1' } } },
      genresParticipant: ['swn/pj', 'swn/pnj', 'swn/vaisseau'].map((genre) => ({ genre, module: genre })),
    }],
  });
  let seance: Quai['seance'] = { etats: {}, journal: [] };
  const journal = paquet.journal.entrees as { entree: Entree; public: PartPublique | null }[];
  const debut = journal.findIndex((l) => l.entree.sorte === 'table/socle:episode_creer');
  const fin = journal.findIndex((l) => l.entree.sorte === 'table/socle:episode_clore');
  const file = (n: number, l: (typeof journal)[number]): void => {
    const entree = structuredClone(l.entree);
    for (const e of entree.ecarts) if (e.g === 'valeur' && e.chemin === '' && fiches[e.espace]) Object.assign((e.apres as { histoire: object }).histoire, fiches[e.espace]);
    const r = recevoir(seance, regles, { bail: 'srv', n, texte: JSON.stringify(entree), public: l.public && JSON.stringify(l.public), recuLe: entree.le });
    assert.equal(r.refus, null, entree.id);
    seance = r.seance;
  };
  for (let i = 0; i < debut; i += 1) file(i + 1, journal[i]!);
  let joues = 0;
  for (let i = debut; i < fin;) {
    const { entree } = journal[i]!;
    if (entree.sorte !== 'table/socle:episode_creer' && !entree.sorte.startsWith('swn/')) { file(i + 1, journal[i]!); i += 1; continue; }
    let j = i + 1;
    while (journal[j]!.entree.sorte === 'table/socle:participant_ajouter') j += 1;
    const attendues = journal.slice(i, j);
    const des = attendues.flatMap((l) => (l.entree.jets ?? []).flatMap((x) => x.des ?? [])).map((d) => (d.valeur - 0.5) / d.faces);
    const noms = attendues.flatMap((l) => [...(l.entree.cles ?? []), ...(l.public ? [l.public.ref] : [])]);
    // As it is sent, WITHOUT its cause when the module finds it by the name the command cites.
    const { cause, ...envoyee } = commandes.flat().find((c) => c.sorte === entree.sorte && JSON.stringify(c.donnees) === JSON.stringify(entree.donnees) && c.pour === entree.acteur.pour)!;
    const suit = (sol.commandes[entree.sorte.split(':')[1]!] as { suit?: object } | undefined)?.suit !== undefined;
    const r = appliquerLot(seance, regles, { compte: entree.acteur.compte ?? null, role: 'mj', porte: 'ecran' }, [suit || cause === undefined ? envoyee : { ...envoyee, cause }], {
      plume: 'srv', dernierN: i, le: entree.le, hasard: { reel: () => des.shift()!, cle: () => noms.shift()! },
    });
    assert.ok(!('refus' in r), `${entree.id} ${entree.sorte} : ${JSON.stringify(r)}`);
    assert.deepEqual([des, noms], [[], []], entree.id);
    if (entree.sorte.startsWith('swn/sol:')) {
      assert.deepEqual(r.lignes.map((l) => ({ entree: l.entree, public: l.public })), attendues.map((l) => ({ entree: l.entree, public: l.public })), `${entree.id} ${entree.sorte}`);
      const lue = lignes[i] as { phrase: string; noms: Record<string, string> };
      assert.equal(direSol(r.lignes[0]!.entree.dit!, lue.noms), lue.phrase);
      joues += 1;
    } else assert.deepEqual(r.lignes.map((l) => l.entree.ecarts), attendues.map((l) => l.entree.ecarts), entree.id);
    seance = r.seance;
    i = j;
    if (entree.sorte === 'swn/sol:suivant' && entree.donnees.depuis_pas === 2) {
      const ordre = vues.combat!.calques.ordre as { donnees: unknown };
      assert.deepEqual(sol.vue(seance.etats[`episode:${entree.ou!.episode}`]!.etat as EtatSol, lecture(seance.etats, regles, 'swn/sol') as Lecture<ContexteSol>), ordre.donnees);
    }
  }
  assert.equal(joues, 17);
  const etat = seance.etats['episode:embuscade-au-relais']!.etat;
  assert.deepEqual(etat, paquet.etats['episode:embuscade-au-relais']!.etat);
  assert.deepEqual(schemaEtatSol.parse(etat), etat);
});
