// The entity `swn/pj` (session model § 4.1, § 4.4, § 5.1, § 5.3), played through the core on an invented character.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { z } from 'zod';

import { lecture, recevoir, type Seance } from '../../table/seance/appliquer.js';
import { compter, entreeCompte, estLue, mesureCompte } from '../../table/seance/compter.js';
import { refParticipant, verifierModuleSeance, type Commande, type Hasard, type ModuleSeance } from '../../table/seance/contrat.js';
import { jetComplet } from '../../table/seance/dire.js';
import type { Ecart } from '../../table/seance/ecarts.js';
import type { Entree, PartPublique } from '../../table/seance/entree.js';
import { assemblerRegles, FauteModule, type DecideurSocle } from '../../table/seance/frontiere.js';
import { compterHasard, hasardRejoue } from '../../table/seance/hasard.js';
import { hasardSeme, MODULES_ESSAI, Partie } from '../../table/seance/monde-noyau.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import { calculer, testCompetence, type Catalogue } from '../personnages/index.js';
import { SEANCE_EXEMPLE } from './exemples/seance-exemple.js';
import {
  BORNES_PV, durableConsommer, ecartsRafraichir, ecartStock, effortLibre, ficheDeSeance, inventaireDe, LIEUX, MESURES_PJ, modulePj, resteDe, schemaAmorcePj, schemaEtatPj,
  type AmorcePj, type ContextePj, type EtatPj, type VuePj,
} from './pj.js';

const { catalogue: _nom, version, ...natures } = JSON.parse(readFileSync('src/outils/swn/exemples/catalogue-essai-personnages.json', 'utf8'));
const CATALOGUE: Catalogue = { version, natures };
const CTX: ContextePj = { personnages: { catalogue: CATALOGUE, reglages: { version: '1' } } };
const [MAELLE_DU_FICHIER] = JSON.parse(readFileSync('src/outils/swn/exemples/personnages-essai.json', 'utf8')).personnages;

/** Maëlle: a fighter, level 2, 9 hit points left and 6 charges in her pistol; one grenade line of three. */
const MAELLE: AmorcePj = {
  source: { outil: 'swn/personnages', cle: 'maelle-d-essai', id: 41, version: 3, version_jeu: 5, catalogue: '1.0', reglages: '1' },
  histoire: MAELLE_DU_FICHIER.histoire, xp: MAELLE_DU_FICHIER.xp, credits: MAELLE_DU_FICHIER.credits, libre: false, jeu: MAELLE_DU_FICHIER.etat_jeu,
};
/** Marta Venn: a psychic of level 1 who has Effort, and the talent that throws three dice. */
const MARTA: AmorcePj = {
  source: { ...MAELLE.source, cle: 'marta-venn', id: 42 },
  histoire: {
    classe: 'medium', identite: { nom: 'Marta Venn' },
    creation: { methode: 'import', instantane: { niveau: 3, attributs: { FOR: 8, DEX: 12, CON: 14, INT: 10, SAG: 14, CHA: 10 }, competences: { resonance: 1, furtivite: 0 }, talents: [], techniques: ['contact-d-esprit'], pv_max: 11, ameliorations_attributs: 0, points_gardes: 0 } },
    equipement: [{ ligne: 1, id: 'besace' }],
  },
  xp: 6, credits: 40, libre: false, jeu: { tension: 2, effort_engage: { jour: 1 } },
};
const PJ = 'pj.maelle';
const PSY = 'pj.marta';
const E = `entite:${PJ}`;
const E_PSY = `entite:${PSY}`;

// ── a trial world: the module, a thread that knows how to change scene, an episode and another entity that write in it

type Ecriture = { qui: string; chemin: string; g: 'nombre' | 'valeur'; v: unknown };
const ecrivain = (cle: string, role: 'episode' | 'entite'): ModuleSeance => ({
  cle, role, regles: 1, forme: 1, chemins: [],
  commandes: { ecrire: { forme: 1, schema: z.strictObject({ qui: refParticipant(), chemin: z.string(), g: z.enum(['nombre', 'valeur']), v: z.unknown() }) } },
  vide: () => ({}), valider: (etat) => ({ etat }), migrer: (etat) => etat, vue: () => null, dire: (d) => d.modele,
  naitre: () => ({ etat: {}, titre: null, participants: [], deja: [] }),
  decider: (_l, c) => {
    const d = c.donnees as unknown as Ecriture;
    const ecart: Ecart = d.g === 'nombre'
      ? { espace: `entite:${d.qui}`, chemin: d.chemin, g: 'nombre', delta: d.v as number, bornes: d.chemin === '/jeu/pv_actuels' ? BORNES_PV : [0, null] }
      : { espace: `entite:${d.qui}`, chemin: d.chemin, g: 'valeur', apres: d.v };
    return { entrees: [{ sorte: c.sorte, forme: 1, regles: 1, donnees: c.donnees, ecarts: [ecart], annulable: 'toujours' }] };
  },
});
const fil: ModuleSeance = {
  ...MODULES_ESSAI.fil,
  commandes: { ...MODULES_ESSAI.fil.commandes, lancer: { forme: 1, schema: z.strictObject({ scene: z.string() }) } },
  decider: (l, c, h) => (c.sorte === 'table/fil:lancer'
    ? { entrees: [{ sorte: c.sorte, forme: 1, regles: 1, donnees: c.donnees, ecarts: [{ espace: 'fil', chemin: '/scene', g: 'valeur', apres: c.donnees.scene }], annulable: 'toujours' }] }
    : MODULES_ESSAI.fil.decider(l, c, h)),
};
const socle: DecideurSocle = {
  decider: (l, c, hasard) => {
    const nom = c.sorte.split(':')[1];
    const base = { sorte: c.sorte, forme: 1, regles: 1, donnees: c.donnees };
    if (nom === 'ouvrir') return { entrees: [{ ...base, annulable: 'jamais', ecarts: [...l.naissanceFil({ sel: hasard.cle() }), ...(l.apport as Parameters<typeof l.naissance>[0][]).flatMap((p) => l.naissance(p, hasard))] }] };
    if (nom === 'rafraichir') return { entrees: [{ ...base, annulable: 'toujours', ecarts: l.apport as Ecart[] }] };
    return { refus: { code: 'commande_inconnue', raison: 'Pas dans ce monde d\'essai.' } };
  },
};
const REGLES = assemblerRegles({
  fil, socle, element: () => undefined,
  outils: [{
    modules: [modulePj as unknown as ModuleSeance, ecrivain('essai/duel', 'episode'), ecrivain('essai/tiers', 'entite')],
    mesures: MESURES_PJ.map(({ nom }) => ({ nom })), systeme: CTX,
    genresParticipant: [{ genre: 'swn/pj', module: 'swn/pj' }, { genre: 'essai/tiers', module: 'essai/tiers' }],
  }],
});
const participant = (cle: string, nom: string, amorce: AmorcePj) => ({ cle, genre: 'swn/pj', nom, portee: 'seance' as const, source: { outil: 'swn/personnages', cle: amorce.source.cle, id: amorce.source.id }, amorce });

function partie(graine = 7): Partie {
  const p = new Partie(REGLES, graine);
  p.jouer(p.socle('ouvrir'), {}, { apport: [
    participant(PJ, 'Maëlle', MAELLE), participant(PSY, 'Marta Venn', MARTA),
    { cle: 'tiers.antor', genre: 'essai/tiers', nom: 'Antor Gram', portee: 'seance', source: null, amorce: {} },
  ] });
  p.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'quai' } });
  return p;
}
const pj = (nom: string, donnees: object, espace = E) => ({ sorte: `swn/pj:${nom}`, donnees, espace });
const etatDe = (p: Partie, espace = E): EtatPj => p.etat<EtatPj>(espace);
const entreeDe = (p: Partie, id: string): Entree => p.ligne(id).entree;
const seances = Object.keys as (o: object) => string[];
const nouvelle = (p: Partie): string => seances(etatDe(p).stock).filter((n) => n.startsWith('s-')).at(-1)!;

// ── the module and its start

test('le module tient le contrat et le socle l\'accepte', () => {
  assert.deepEqual(verifierModuleSeance(modulePj as unknown as ModuleSeance), []);
  assert.deepEqual(LIEUX, ['pret', 'range', 'bord']);
});

test('l\'amorce d\'un personnage inventé rend l\'état attendu, chaque défaut écrit', () => {
  const etat = modulePj.vide(MAELLE, CTX);
  // By hand: 7 hit points at level 1, then 3 + 4 on two dice plus 2 of the talent; the pistol keeps its 6 charges out of 10.
  assert.deepEqual({ ...etat, histoire: null }, {
    source: MAELLE.source, histoire: null, xp: 7, credits: 120, libre: false,
    derive: {
      pv_max: calculer({ ...MAELLE.histoire, xp: 7, credits: 120 }, CATALOGUE).fiche.pv.max, effort_max: 0, tension_max: 11, credits_plancher: -120,
      charges: { 1: 10 }, stock: { 1: { plancher: -1 }, 2: { plancher: -1 }, 3: { plancher: -1 }, 4: { plancher: -1 }, 5: { plancher: -3 } },
    },
    jeu: {
      pv_actuels: 9, tension: 0, effort_engage: { scene: 0, jour: 0 },
      lignes: { 1: { etat: 'pret', charges_restantes: 6 }, 2: { etat: 'pret' }, 3: { etat: 'pret' }, 4: { etat: 'pret' }, 5: { etat: 'pret' } },
    },
    scene_effort: null,
    stock: { 1: { delta: 0 }, 2: { delta: 0 }, 3: { delta: 0 }, 4: { delta: 0 }, 5: { delta: 0 } },
    credits_delta: 0, usages: {},
    reperes: {
      '/jeu/pv_actuels': { seance: 9, fiche: 9 }, '/jeu/tension': { seance: 0, fiche: 0 },
      '/jeu/effort_engage/scene': { seance: 0, fiche: 0 }, '/jeu/effort_engage/jour': { seance: 0, fiche: 0 },
      '/jeu/lignes/1/etat': { seance: 'pret', fiche: 'pret' }, '/jeu/lignes/1/charges_restantes': { seance: 6, fiche: 6 },
      '/jeu/lignes/2/etat': { seance: 'pret', fiche: 'pret' }, '/jeu/lignes/3/etat': { seance: 'pret', fiche: 'pret' },
      '/jeu/lignes/4/etat': { seance: 'pret', fiche: 'pret' }, '/jeu/lignes/5/etat': { seance: 'pret', fiche: 'pret' },
    },
  });
  assert.equal(schemaEtatPj.safeParse(etat).success, true);
  const psy = modulePj.vide(MARTA, CTX);
  assert.deepEqual([psy.derive.pv_max, psy.jeu.pv_actuels, psy.jeu.tension, psy.jeu.effort_engage], [11, 11, 2, { scene: 0, jour: 1 }]);
  assert.ok(psy.derive.effort_max >= 3, 'une psychique a de l\'Effort');
});

test('la fiche en séance est recalculée par l\'outil : à l\'amorce, c\'est la sienne', () => {
  for (const a of [MAELLE, MARTA]) {
    const attendue = calculer({ ...a.histoire, xp: a.xp, credits: a.credits, libre: false }, CATALOGUE, CTX.personnages.reglages, a.jeu).fiche;
    assert.deepEqual(ficheDeSeance(modulePj.vide(a, CTX), CTX), attendue);
  }
});

test('un contexte sans catalogue, une amorce d\'une autre forme : une erreur qui le dit, jamais une fiche de zéros', () => {
  assert.throws(() => modulePj.vide(MAELLE, {} as ContextePj), /no resolved catalogue/);
  assert.throws(() => modulePj.vide({ ...MAELLE, surprise: 1 }, CTX));
});

test('la progression retirée du catalogue après l\'ouverture : aucun jet inventé, le refus le dit ; le total lancé à la table s\'inscrit', () => {
  const p = partie();
  const { progression, ...reste } = CATALOGUE.natures;
  assert.ok(progression);
  CTX.personnages.catalogue = { version, natures: reste };
  try {
    assert.throws(() => modulePj.vide(MAELLE, CTX), /La progression n'est pas au catalogue/);
    for (const donnees of [{ genre: 'attribut', attribut: 'FOR' }, { genre: 'sauvegarde', sauvegarde: 'evasion' }, { genre: 'initiative' }]) {
      assert.equal(p.refus(pj('jet', donnees)), 'fiche_non_calculee');
    }
    const e = entreeDe(p, p.jouer(pj('jet', { genre: 'initiative', total: 5 })));
    assert.deepEqual([e.jets![0]!.total, e.jets![0]!.source], [5, 'table']);
  } finally { CTX.personnages.catalogue = CATALOGUE; }
  p.jouer(pj('jet', { genre: 'initiative' }));
});

test('valider : la forme est stricte, un maximum dépassé ne bloque pas', () => {
  const etat = modulePj.vide(MAELLE, CTX);
  assert.ok('etat' in modulePj.valider({ ...etat, jeu: { ...etat.jeu, pv_actuels: 99 } }, CTX));
  const r = modulePj.valider({ ...etat, jeu: { ...etat.jeu, pv_actuels: -1 } }, CTX);
  assert.equal('erreur' in r && r.erreur.chemin, '/jeu/pv_actuels');
  assert.ok('erreur' in modulePj.valider({ ...etat, invente: true }, CTX));
});

// ── hit points, strain, Effort

test('PV : borné, la phrase et la mesure disent ce qui est réellement perdu, la table ne lit pas de chiffre', () => {
  const p = partie();
  const id = p.jouer(pj('pv', { delta: -14 }));
  assert.equal(etatDe(p).jeu.pv_actuels, 0);
  const e = entreeDe(p, id);
  assert.equal((e.ecarts[0] as { delta: number }).delta, -14, 'l\'écart garde ce qui est demandé');
  assert.deepEqual(e.mesures, [{ nom: 'swn.pv_perdus', valeur: 9, cible: PJ, ecart: 0 }]);
  const pub = p.ligne(id).public as unknown as { table: unknown; soi: Record<string, unknown> };
  assert.deepEqual(pub.table, { modele: 'swn.pj.touche', donnees: { qui: p.pid(PJ) } });
  assert.deepEqual(pub.soi, { [PJ]: { modele: 'swn.pj.pv', donnees: { delta: -9, reste: 0 } } });
  assert.equal(modulePj.dire(e.dit!, { [PJ]: 'Maëlle' }), 'Maëlle : −9 PV (−14 demandés), reste 0.');
  const soin = p.jouer(pj('pv', { delta: 4 }));
  assert.equal((p.ligne(soin).public as { table: unknown }).table, null, 'un soin ne se dit pas à la table');
  assert.deepEqual(entreeDe(p, soin).mesures, [{ nom: 'swn.pv_rendus', valeur: 4, cible: PJ, ecart: 0 }]);
  p.annuler(id);
  assert.equal(etatDe(p).jeu.pv_actuels, etatDe(p).derive.pv_max < 13 ? etatDe(p).derive.pv_max : 13, 'annuler le coup laisse le soin');
});

test('la somme des mesures égale la différence d\'état, dans une partie tirée au sort', () => {
  for (const graine of [3, 11, 29]) {
    const p = partie(graine);
    const h = hasardSeme(graine);
    const de = (n: number) => Math.floor(h.reel() * n);
    const depart = { [E]: etatDe(p), [E_PSY]: etatDe(p, E_PSY) };
    let joues = 0;
    for (let i = 0; i < 120; i += 1) {
      const espace = de(2) === 0 ? E : E_PSY;
      const delta = de(15) - 7;
      const c = delta === 0 ? pj('effort_rendre', { duree: de(2) ? 'scene' : 'jour' }, espace)
        : de(2) === 0 ? pj('pv', { delta }, espace) : pj('effort', { duree: de(2) ? 'scene' : 'jour', delta: Math.sign(delta) }, espace);
      if (!('refus' in p.essayer(c))) joues += 1;
    }
    assert.ok(joues > 60, 'la partie a eu lieu');
    const compte = compter(p.seance.journal);
    const somme = (nom: string, cle: string) => p.seance.journal.filter(estLue)
      .flatMap((l) => (l.entree.mesures ?? []).filter((m) => m.nom === nom && m.cible === cle && mesureCompte(compte, l, m)))
      .reduce((s, m) => s + m.valeur, 0);
    for (const [espace, avant] of Object.entries(depart)) {
      const cle = espace.slice('entite:'.length);
      const apres = etatDe(p, espace);
      const engage = (e: EtatPj) => e.jeu.effort_engage.scene + e.jeu.effort_engage.jour;
      assert.equal(somme('swn.pv_rendus', cle) - somme('swn.pv_perdus', cle), apres.jeu.pv_actuels - avant.jeu.pv_actuels);
      assert.equal(somme('swn.effort_engage', cle) - somme('swn.effort_rendu', cle), engage(apres) - engage(avant));
      assert.ok(engage(apres) <= apres.derive.effort_max);
    }
  }
});

test('la tension reste entre zéro et son maximum', () => {
  const p = partie();
  p.jouer(pj('tension', { delta: 50 }));
  assert.equal(etatDe(p).jeu.tension, 11);
  p.jouer(pj('tension', { delta: -50 }));
  assert.equal(etatDe(p).jeu.tension, 0);
});

test('Effort : la somme ne dépasse pas le maximum, la scène est retenue, et le rendre est proposé quand elle change', () => {
  const p = partie();
  const max = etatDe(p, E_PSY).derive.effort_max;
  assert.equal(effortLibre(etatDe(p, E_PSY)), max - 1);
  assert.equal(p.refus(pj('effort', { duree: 'scene', delta: max }, E_PSY)), 'effort_insuffisant');
  assert.equal(p.refus(pj('effort', { duree: 'jour', delta: -2 }, E_PSY)), 'effort_non_engage');
  assert.equal(p.refus(pj('effort', { duree: 'scene', delta: 1 })), 'effort_insuffisant', 'Maëlle n\'en a pas');
  const id = p.jouer(pj('effort', { duree: 'scene', delta: 1 }, E_PSY));
  assert.equal(modulePj.dire(entreeDe(p, id).dit!, { [PSY]: 'Marta Venn' }), 'Marta Venn engage 1 point d’Effort pour la scène.');
  assert.equal(etatDe(p, E_PSY).scene_effort, 'quai');
  const lecture = { etat: (e: string) => p.etat(e), espaces: () => [], element: () => undefined, participant: () => undefined, systeme: CTX } as never;
  assert.deepEqual(modulePj.propositions!(lecture, E_PSY), [], 'dans la même scène, rien');
  p.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'relais' } });
  const [prop, ...reste] = modulePj.propositions!(lecture, E_PSY);
  assert.equal(reste.length, 0);
  assert.equal(etatDe(p, E_PSY).jeu.effort_engage.scene, 1, 'rien n\'est rendu tout seul');
  p.jouer(prop!.commande);
  assert.deepEqual([etatDe(p, E_PSY).jeu.effort_engage, etatDe(p, E_PSY).scene_effort], [{ scene: 0, jour: 1 }, null]);
  assert.deepEqual(modulePj.propositions!(lecture, E_PSY), []);
  assert.equal(p.refus(pj('effort_rendre', { duree: 'scene' }, E_PSY)), 'effort_non_engage');
});

test('une capacité une fois par scène', () => {
  const p = partie();
  p.jouer(pj('usage', { capacite: 'touche-automatique', fait: true }));
  assert.equal(p.refus(pj('usage', { capacite: 'touche-automatique', fait: true })), 'usage_deja_fait');
  p.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'relais' } });
  p.jouer(pj('usage', { capacite: 'touche-automatique', fait: true }));
  assert.deepEqual(etatDe(p).usages, { 'touche-automatique': { scene: 'relais' } });
  p.jouer(pj('usage', { capacite: 'touche-automatique', fait: false }));
  assert.deepEqual(etatDe(p).usages, {});
  assert.equal(p.refus(pj('usage', { capacite: 'touche-automatique', fait: false })), 'usage_pas_fait');
});

test('au journal, une capacité se nomme par son nom, jamais par sa clé', () => {
  const p = partie();
  const dite = (donnees: Record<string, unknown>) => { const { entree } = p.ligne(p.jouer(pj('usage', donnees))); return modulePj.dire(entree.dit!, { [PJ]: 'Maëlle' }); };
  assert.equal(dite({ capacite: 'rate-touche', nom: 'Bonne étoile', fait: true }), 'Maëlle : « Bonne étoile », utilisée pour cette scène.');
  assert.equal(dite({ capacite: 'rate-touche', fait: false }), 'Maëlle : « Toucher quand même », de nouveau disponible.', 'celle d\'une classe se nomme sans qu\'on le dise');
  assert.equal(dite({ capacite: 'sans-nom', fait: true }), 'Maëlle : capacité utilisée pour cette scène.', 'faute de nom, la clé ne se dit pas');
  // An entry filed before the name was kept says it too.
  assert.equal(modulePj.dire({ modele: 'swn.pj.usage', donnees: { capacite: 'relance-competence', fait: true } }, {}), '« Relancer une compétence », utilisée pour cette scène.');
});

// ── the inventory in three places

const noms = (e: EtatPj) => Object.fromEntries(Object.entries(inventaireDe(e, CTX)).map(([l, o]) => [l, o.map((x) => `${x.nom} ×${x.qte}`)]));

test('déplacer : la fiche suit (CA, armes, charge), et une partie d\'une ligne devient une ligne de séance', () => {
  const p = partie();
  const ca = ficheDeSeance(etatDe(p), CTX).ca;
  const id = p.jouer(pj('objet_deplacer', { ligne: '3', vers: 'bord' }));
  assert.equal(entreeDe(p, id).durables, undefined, 'la place d\'une ligne de la fiche se compare au report');
  assert.ok(ficheDeSeance(etatDe(p), CTX).ca < ca, 'la cuirasse à bord ne protège plus');
  p.jouer(pj('objet_deplacer', { ligne: '1', vers: 'bord' }));
  assert.ok(!ficheDeSeance(etatDe(p), CTX).armes.some((a: { id: string }) => a.id === 'pistolet-d-essai'), 'une arme à bord quitte les armes');
  const coupe = p.jouer(pj('objet_deplacer', { ligne: '5', vers: 'range', n: 2 }));
  const s = nouvelle(p);
  assert.deepEqual(etatDe(p).stock[s], { id: 'grenade-d-essai', qte: 2, lieu: 'range' });
  assert.deepEqual(entreeDe(p, coupe).durables![0]!.action, { type: 'deplacer', ligne: 5, vers: 'range', n: 2, nouvelle: s });
  assert.deepEqual([resteDe(etatDe(p), '5'), resteDe(etatDe(p), s)], [1, 2]);
  assert.deepEqual(noms(etatDe(p)), { pret: ['Lame d\'essai ×1', 'Targe d\'essai ×1', 'Grenade d\'essai ×1'], range: ['Grenade d\'essai ×2'], bord: ['Pistolet d\'essai ×1', 'Cuirasse d\'essai ×1'] });
  p.jouer(pj('objet_deplacer', { ligne: s, vers: 'bord', n: 9 }));
  assert.equal((etatDe(p).stock[s] as { lieu: string }).lieu, 'bord', 'plus que ce qu\'il y a : toute la ligne');
  assert.equal(p.refus(pj('objet_deplacer', { ligne: s, vers: 'bord' })), 'deja_la');
  assert.equal(p.refus(pj('objet_deplacer', { ligne: '12', vers: 'bord' })), 'ligne_inconnue');
});

test('quantités : une différence à la fiche, jamais sous zéro, et l\'action durable qui va avec', () => {
  const p = partie();
  const id = p.jouer(pj('objet_quantite', { ligne: '5', delta: -3 }));
  assert.deepEqual(etatDe(p).stock['5'], { delta: -3 });
  assert.deepEqual(entreeDe(p, id).durables, [{ n: 1, participant: PJ, forme: 1, action: { type: 'consommer', ligne: 5, n: 3 } }]);
  assert.equal(p.refus(pj('objet_quantite', { ligne: '5', delta: -1 })), 'stock_insuffisant');
  assert.equal(p.refus(pj('objet_deplacer', { ligne: '5', vers: 'bord' })), 'stock_insuffisant');
  const grise = inventaireDe(etatDe(p), CTX).pret.find((o) => o.ligne === '5');
  assert.equal(grise?.qte, 0, 'une ligne de la fiche reste, à zéro');
  assert.ok(!ficheDeSeance(etatDe(p), CTX).armes.some((a: { id: string }) => a.id === 'grenade-d-essai'), 'elle ne se lance plus');
  const plus = p.jouer(pj('objet_quantite', { ligne: '5', delta: 2 }));
  assert.deepEqual(entreeDe(p, plus).durables![0]!.action, { type: 'ajouter', ligne: 5, id: 'grenade-d-essai', qte: 2, lieu: 'pret' });
  assert.equal(resteDe(etatDe(p), '5'), 2);
});

test('ajouter et retirer : un objet du catalogue ou un nom libre, une ligne née en séance', () => {
  const p = partie();
  const id = p.jouer(pj('objet_ajouter', { id: 'pistolet-d-essai', qte: 1, lieu: 'pret' }));
  const pistolet = nouvelle(p);
  assert.equal(pistolet, `s-${entreeDe(p, id).cles![0]}`);
  assert.deepEqual(etatDe(p).jeu.lignes[pistolet], { charges_restantes: 10 });
  p.jouer(pj('charges', { ligne: pistolet, delta: -4 }));
  assert.deepEqual(inventaireDe(etatDe(p), CTX).pret.at(-1), { ligne: pistolet, id: 'pistolet-d-essai', nom: 'Pistolet d\'essai', qte: 1, lieu: 'pret', de_seance: true, charges: { restantes: 6, max: 10 } });
  assert.equal(ficheDeSeance(etatDe(p), CTX).armes.filter((a: { id: string }) => a.id === 'pistolet-d-essai').length, 2, 'l\'arme trouvée est dans les armes');
  p.jouer(pj('objet_ajouter', { nom: 'Clé de la grille', qte: 1, lieu: 'range' }));
  const cle = seances(etatDe(p).stock).find((n) => (etatDe(p).stock[n] as { nom?: string }).nom === 'Clé de la grille')!;
  assert.deepEqual(noms(etatDe(p)).range, ['Clé de la grille ×1']);
  p.jouer(pj('objet_quantite', { ligne: cle, delta: -1 }));
  assert.deepEqual(noms(etatDe(p)).range, [], 'une ligne de séance épuisée s\'en va');
  p.jouer(pj('objet_retirer', { ligne: pistolet }));
  assert.ok(!(pistolet in etatDe(p).stock) && !(pistolet in etatDe(p).jeu.lignes) && !(pistolet in etatDe(p).derive.charges));
  const retire = p.jouer(pj('objet_retirer', { ligne: '5' }));
  assert.deepEqual([resteDe(etatDe(p), '5'), entreeDe(p, retire).durables![0]!.action], [0, { type: 'retirer', ligne: 5 }]);
  p.annuler(retire);
  assert.equal(resteDe(etatDe(p), '5'), 3);
  assert.equal(p.refus(pj('objet_ajouter', { id: 'objet-inconnu', qte: 1, lieu: 'pret' })), 'objet_inconnu');
  assert.ok('refus' in p.essayer(pj('objet_ajouter', { id: 'besace', nom: 'Besace', qte: 1, lieu: 'pret' })), 'un nom ou une clé, jamais les deux');
});

test('charges et crédits', () => {
  const p = partie();
  p.jouer(pj('charges', { ligne: '1', delta: -9 }));
  assert.equal(etatDe(p).jeu.lignes['1']!.charges_restantes, 0);
  p.jouer(pj('charges', { ligne: '1', delta: 99 }));
  assert.equal(etatDe(p).jeu.lignes['1']!.charges_restantes, 10);
  assert.equal(p.refus(pj('charges', { ligne: '2', delta: -1 })), 'sans_charges');
  const id = p.jouer(pj('credits', { delta: -100 }));
  assert.deepEqual([etatDe(p).credits, etatDe(p).credits_delta, ficheDeSeance(etatDe(p), CTX).credits], [120, -100, 20]);
  assert.deepEqual(entreeDe(p, id).durables![0]!.action, { type: 'credits', delta: -100 });
  assert.equal(p.refus(pj('credits', { delta: -21 })), 'credits_insuffisants');
});

// ── the rolls of the sheet

test('un jet de la fiche : chaque dé inscrit avec ses faces, aucun écart, le total de l\'outil', () => {
  const p = partie();
  const jet = (donnees: object, auteur = {}) => { const id = p.jouer(pj('jet', donnees), auteur); return entreeDe(p, id); };
  const e = jet({ genre: 'competence', competence: 'visee', attribut: 'DEX' });
  assert.deepEqual(e.ecarts, []);
  const [j] = e.jets!;
  assert.ok(j!.des!.length >= 2 && j!.des!.every((d) => d.faces === 6));
  assert.equal(j!.total, j!.des!.filter((d) => d.garde).reduce((s, d) => s + d.valeur, 0) + j!.bonus!);
  assert.deepEqual([j!.source, j!.sujet, j!.famille], ['serveur', PJ, 'competence']);
  assert.equal(jet({ genre: 'competence', competence: 'visee' }, { porte: 'app' }).jets![0]!.source, 'app');
  assert.equal(jet({ genre: 'competence' }).jets![0]!.bonus, -1, 'une compétence non apprise vaut −1');
  const mod = ficheDeSeance(etatDe(p), CTX).mods.FOR as number;
  const [avec, sans] = [jet({ genre: 'competence', competence: 'visee', attribut: 'FOR' }), jet({ genre: 'competence', competence: 'visee' })];
  assert.equal(avec.jets![0]!.bonus! - sans.jets![0]!.bonus!, mod, 'sans caractéristique, sa part reste à ajouter');
  assert.equal(jet({ genre: 'attribut', attribut: 'FOR' }).jets![0]!.bonus, mod);
  const sauv = jet({ genre: 'sauvegarde', sauvegarde: 'evasion' }).jets![0]!;
  assert.deepEqual([sauv.des!.length, sauv.des![0]!.faces, sauv.seuil], [1, 20, ficheDeSeance(etatDe(p), CTX).sauvegardes.evasion]);
  assert.equal(jet({ genre: 'initiative' }).jets![0]!.des![0]!.faces, 8);
  const tir = jet({ genre: 'attaque', arme: 'pistolet-d-essai' }).jets!;
  assert.deepEqual(tir.map((x) => [x.cle, x.des![0]!.faces]), [['toucher', 20], ['degats', 6]]);
  const arme = ficheDeSeance(etatDe(p), CTX).armes.find((a: { id: string }) => a.id === 'pistolet-d-essai');
  assert.equal(tir[0]!.bonus, arme.toucher, 'le toucher est celui de la fiche');
  assert.deepEqual(jet({ genre: 'attaque', arme: 'grenade-d-essai' }).jets!.map((x) => x.cle), ['degats'], 'une grenade n\'a pas de jet pour toucher');
});

test('un jet dit à la table n\'a pas de dés, et rien ne s\'y ajoute', () => {
  const p = partie();
  const e = entreeDe(p, p.jouer(pj('jet', { genre: 'competence', competence: 'visee', attribut: 'DEX', total: 11 })));
  assert.deepEqual([e.jets![0]!.source, e.jets![0]!.des, e.jets![0]!.total], ['table', null, 11]);
  assert.equal(modulePj.dire(e.dit!, { [PJ]: 'Maëlle' }), 'Maëlle : jet de Visée, 11.');
  for (const [d, code] of [
    [{ genre: 'competence', competence: 'inventee' }, 'competence_inconnue'], [{ genre: 'attribut' }, 'attribut_manquant'], [{ genre: 'attribut', attribut: 'XYZ' }, 'attribut_inconnu'],
    [{ genre: 'sauvegarde' }, 'sauvegarde_inconnue'], [{ genre: 'attaque', arme: 'canon' }, 'arme_inconnue'],
  ] as const) assert.equal(p.refus(pj('jet', d)), code);
});

test('le jet d\'un joueur se lit à la table, celui du MJ pour un personnage reste au MJ', () => {
  const p = partie();
  const joueur = { role: 'joueur' as const, compte: 2, tenus: [PJ] };
  const id = p.jouer({ sorte: 'swn/pj:jet', donnees: { genre: 'sauvegarde', sauvegarde: 'mentale' }, pour: p.pid(PJ) }, joueur);
  const { table } = p.ligne(id).public as unknown as { table: { modele: string; donnees: { qui: string; jets: object[] } } };
  assert.equal(table.donnees.qui, p.pid(PJ));
  assert.ok(!('seuil' in table.donnees.jets[0]!), 'ni seuil ni bonus');
  assert.equal(p.ligne(p.jouer(pj('jet', { genre: 'initiative' }))).public, null);
});

test('l\'attribut choisi après les dés corrige le total du jet au journal, sans toucher à la fiche', () => {
  const p = partie();
  const e = entreeDe(p, p.jouer(pj('jet', { genre: 'competence', competence: 'visee' })));
  assert.equal(e.cles!.length, 1, 'un jet sans caractéristique tire le nom qui le retrouvera');
  const avant = etatDe(p);
  const id = p.jouer(pj('jet_completer', { jet: e.cles![0], attribut: 'FOR' }));
  const f = entreeDe(p, id);
  const fiche = ficheDeSeance(etatDe(p), CTX);
  assert.deepEqual([f.cause, f.ecarts, f.jets![0]!.bonus, etatDe(p)], [e.id, [], fiche.mods.FOR, avant]);
  assert.equal(modulePj.dire(f.dit!, { [PJ]: 'Maëlle' }), 'Maëlle : FOR compté dans le jet, +1.');
  // The same dice, with the attribute named before: the same total, and the share of the skill is still told.
  const complet = jetComplet(e.jets![0]!, f.jets!);
  const { bonus, total } = testCompetence(fiche, 'visee', 'FOR', [], () => 0);
  assert.equal(complet.bonus, bonus.reduce((s, b) => s + b.valeur, 0));
  assert.equal(complet.total! - e.jets![0]!.des!.filter((d) => d.garde).reduce((s, d) => s + d.valeur, 0), total - 2);
  assert.deepEqual([complet.sys!.competence, complet.sys!.attribut, complet.sys!.bonus], ['visee', 'FOR', e.jets![0]!.sys!.bonus]);

  // Changing one's mind replaces the first choice; undoing the roll takes both.
  const autre = p.jouer({ ...pj('jet_completer', { jet: e.cles![0], attribut: 'CHA' }), remplace: id });
  const comptes = () => p.seance.journal.filter(estLue).filter((l) => l.entree.sorte === 'swn/pj:jet_completer' && entreeCompte(compter(p.seance.journal), l)).map((l) => l.entree.id);
  assert.deepEqual([comptes(), entreeDe(p, autre).jets![0]!.bonus], [[autre], fiche.mods.CHA]);
  p.annuler(e.id);
  assert.deepEqual(comptes(), []);
  assert.equal(p.refus(pj('jet_completer', { jet: e.cles![0], attribut: 'FOR' })), 'jet_inconnu');
});

test('un jet qui a déjà sa caractéristique, ou dont le total est dit, n\'en attend pas d\'autre', () => {
  const p = partie();
  for (const d of [{ genre: 'competence', competence: 'visee', attribut: 'DEX' }, { genre: 'competence', competence: 'visee', total: 9 }, { genre: 'initiative' }]) {
    assert.equal(entreeDe(p, p.jouer(pj('jet', d))).cles, undefined);
  }
  assert.equal(p.refus(pj('jet_completer', { jet: 'k7f2qd9a', attribut: 'DEX' })), 'jet_inconnu');
  const [nom] = entreeDe(p, p.jouer(pj('jet', { genre: 'competence' }))).cles!;
  for (const attribut of ['XYZ', 'toString']) assert.equal(p.refus(pj('jet_completer', { jet: nom, attribut })), 'attribut_inconnu');
});

// ── who may write

test('un joueur ne joue que pour un personnage qu\'il tient, et seulement ses commandes', () => {
  const p = partie();
  const joueur = { role: 'joueur' as const, compte: 2, tenus: [PJ] };
  const pour = (cle: string, nom: string, donnees: object) => ({ sorte: `swn/pj:${nom}`, donnees, pour: p.pid(cle) });
  p.jouer(pour(PJ, 'pv', { delta: -2 }), joueur);
  assert.equal(etatDe(p).jeu.pv_actuels, 7);
  assert.equal(p.refus(pour(PSY, 'pv', { delta: -2 }), joueur), 'refuse');
  assert.equal(p.refus(pour(PJ, 'credits', { delta: 500 }), joueur), 'refuse');
  assert.equal(p.refus(pour(PJ, 'objet_ajouter', { nom: 'Trésor', qte: 1, lieu: 'pret' }), joueur), 'refuse');
  assert.deepEqual(Object.entries(modulePj.commandes).filter(([, d]) => !d.joueur).map(([k]) => k), ['objet_ajouter', 'objet_retirer', 'credits', 'jet_completer']);
  const c = (espace: string, qui?: string) => ({ espace, acteur: { role: 'joueur', porte: 'ecran', ...(qui ? { pour: qui } : {}) } }) as unknown as Commande;
  const verifier = (x: Commande) => modulePj.verifierJoueur!({} as never, x, [PJ]);
  assert.deepEqual([verifier(c(E, PJ)), verifier(c(E_PSY, PJ)), verifier(c(E_PSY, PSY)), verifier(c(E))], [true, false, false, false]);
});

test('les chemins sont ouverts au rôle « épisode » et à lui seul', () => {
  assert.deepEqual(modulePj.chemins.map((c) => [c.chemin, c.g, c.mj ?? false]), [
    ['/jeu/pv_actuels', 'nombre', true], ['/jeu/effort_engage/scene', 'nombre', true], ['/jeu/effort_engage/jour', 'nombre', true], ['/jeu/tension', 'nombre', true],
    ['/jeu/lignes/*/charges_restantes', 'nombre', true], ['/stock/*/delta', 'nombre', true], ['/stock/*/qte', 'nombre', true], ['/scene_effort', 'valeur', false],
  ]);
  assert.ok(modulePj.chemins.every((c) => c.par === 'episode'));
  const p = partie();
  p.jouer(p.socle('episode_creer', { cle: 'rixe', module: 'essai/duel', titre: 'Rixe' }));
  p.jouer(pj('objet_ajouter', { nom: 'Fiole', qte: 3, lieu: 'pret' }));
  const s = nouvelle(p);
  const ecrire = (qui: string, chemin: string, v: unknown, g = 'nombre', module = 'essai/duel', espace = 'episode:rixe') => ({ sorte: `${module}:ecrire`, espace, donnees: { qui, chemin, g, v } });
  const ouverts: [string, unknown, string?][] = [
    ['/jeu/pv_actuels', -4], ['/jeu/effort_engage/scene', 1], ['/jeu/effort_engage/jour', 1], ['/jeu/tension', 1],
    ['/jeu/lignes/1/charges_restantes', -1], ['/stock/5/delta', 1], [`/stock/${s}/qte`, -1], ['/scene_effort', 'quai', 'valeur'],
  ];
  for (const [chemin, v, g] of ouverts) {
    p.jouer(ecrire(PJ, chemin, v, g));
    assert.throws(() => p.essayer(ecrire(PJ, chemin, v, g, 'essai/tiers', 'entite:tiers.antor')), (e) => e instanceof FauteModule && e.code === 'ecart_interdit', chemin);
  }
  assert.equal(etatDe(p).jeu.pv_actuels, 5);
  for (const [chemin, v, g] of [['/credits_delta', 5], ['/xp', 1], ['/derive/pv_max', 1], ['/usages/x', { scene: null }, 'valeur'], [`/stock/${s}`, null, 'valeur']] as [string, unknown, string?][]) {
    assert.throws(() => p.essayer(ecrire(PJ, chemin, v, g)), (e) => e instanceof FauteModule && e.code === 'ecart_interdit', chemin);
  }
  // The game master corrects by hand what is open to them, and nothing else.
  p.jouer(p.socle('corriger', { espace: E, chemin: '/jeu/pv_actuels', delta: 2 }));
  assert.equal(etatDe(p).jeu.pv_actuels, 7);
  assert.ok('refus' in p.essayer(p.socle('corriger', { espace: E, chemin: '/xp', delta: 2 })));
});

test('ce qu\'un combat prend au stock : l\'écart et l\'action durable sont donnés par le module', () => {
  assert.deepEqual(ecartStock(E, '5', -1), { espace: E, chemin: '/stock/5/delta', g: 'nombre', delta: -1, bornes: [{ chemin: '/derive/stock/5/plancher' }, null] });
  assert.deepEqual(ecartStock(E, 's-k2m9x4ap', -1), { espace: E, chemin: '/stock/s-k2m9x4ap/qte', g: 'nombre', delta: -1, bornes: [0, null] });
  const d = durableConsommer(E, 's-k2m9x4ap', 1);
  assert.deepEqual(d, { n: 1, participant: PJ, forme: 1, action: { type: 'consommer', ligne: 's-k2m9x4ap', n: 1 } });
  assert.equal(modulePj.durables!.consommer!.schema.safeParse(d.action).success, true);
});

// ── the sheet read again

test('rafraîchir : l\'histoire, les bornes et les lignes neuves arrivent, ce que la séance a changé reste', () => {
  const p = partie();
  p.jouer(pj('pv', { delta: -4 }));
  p.jouer(pj('objet_quantite', { ligne: '5', delta: -1 }));
  p.jouer(pj('objet_deplacer', { ligne: '2', vers: 'bord' }));
  p.jouer(pj('objet_ajouter', { id: 'pistolet-d-essai', qte: 1, lieu: 'range' }));
  const s = nouvelle(p);
  assert.deepEqual(ecartsRafraichir(E, etatDe(p), MAELLE, CTX), [], 'rien n\'a bougé à la fiche : aucun écart');
  // Between two evenings: two grenades more, a satchel, thirty credits, and hit points changed on the sheet.
  const equipement = [...MAELLE.histoire.equipement!.map((l) => (l.ligne === 5 ? { ...l, qte: 5 } : l)), { ligne: 6, id: 'besace' }];
  const fraiche: AmorcePj = { ...MAELLE, source: { ...MAELLE.source, version: 4, version_jeu: 6 }, histoire: { ...MAELLE.histoire, equipement, ligne_suivante: 7 }, credits: 150, jeu: { pv_actuels: 3 } };
  const id = p.jouer(p.socle('rafraichir', { participants: [PJ] }), {}, { apport: ecartsRafraichir(E, etatDe(p), fraiche, CTX) });
  const e = etatDe(p);
  assert.deepEqual([e.jeu.pv_actuels, resteDe(e, '5'), e.credits, e.jeu.lignes['2']!.etat, e.source.version], [5, 4, 150, 'bord', 4]);
  assert.deepEqual([e.stock['6'], e.jeu.lignes['6'], e.derive.stock['6'], e.reperes['/jeu/lignes/6/etat']], [{ delta: 0 }, { etat: e.jeu.lignes['6']!.etat }, { plancher: -1 }, { seance: e.jeu.lignes['6']!.etat, fiche: e.jeu.lignes['6']!.etat }]);
  assert.deepEqual([e.derive.charges[s], e.reperes['/jeu/pv_actuels']], [10, { seance: 9, fiche: 9 }], 'la ligne de séance garde ses charges, les repères ne bougent qu\'au report');
  p.jouer(pj('objet_quantite', { ligne: '6', delta: -1 }));
  p.annuler(id);
  assert.deepEqual([etatDe(p).credits, resteDe(etatDe(p), '5')], [120, 2], 'annuler rend la fiche d\'avant');
});

test('un maximum de PV abaissé par la fiche ne bloque ni le rafraîchissement ni la suite', () => {
  const p = partie();
  p.jouer(pj('pv', { delta: 99 }));
  const haut = etatDe(p).jeu.pv_actuels;
  const fraiche: AmorcePj = { ...MAELLE, xp: 0, histoire: { ...MAELLE.histoire, niveaux: [] } };
  p.jouer(p.socle('rafraichir', { participants: [PJ] }), {}, { apport: ecartsRafraichir(E, etatDe(p), fraiche, CTX) });
  assert.deepEqual([etatDe(p).jeu.pv_actuels, etatDe(p).derive.pv_max], [haut, 7]);
  p.jouer(pj('pv', { delta: -1 }));
  assert.equal(etatDe(p).jeu.pv_actuels, 7, 'le premier geste ramène sous le maximum');
});

// ── what is shown

test('le joueur voit le sien, en séance ; la table ne voit rien de l\'entité', () => {
  const p = partie();
  p.jouer(pj('pv', { delta: -4 }));
  p.jouer(pj('usage', { capacite: 'touche-automatique', fait: true }));
  p.jouer(pj('objet_deplacer', { ligne: '4', vers: 'bord' }));
  const lecture = { etat: (e: string) => p.etat(e), espaces: () => [], element: () => undefined, participant: (k: string) => ({ genre: 'swn/pj', nom: k === PJ ? 'Maëlle' : 'Marta Venn', pid: p.pid(k), portee: 'seance' }), systeme: CTX } as never;
  assert.equal(modulePj.vue(etatDe(p), lecture), null);
  assert.equal(modulePj.vuePour!(etatDe(p), lecture, [PSY]), null, 'pas celui d\'un autre');
  const v = modulePj.vuePour!(etatDe(p), lecture, [PSY, PJ]) as VuePj;
  assert.deepEqual([v.nom, v.pv.actuels, v.ca, v.credits, v.usages], ['Maëlle', 5, ficheDeSeance(etatDe(p), CTX).ca, 120, ['touche-automatique']]);
  assert.deepEqual(v.inventaire.bord.map((o) => o.nom), ['Targe d\'essai']);
  assert.ok(!JSON.stringify(v).includes(PJ) && !JSON.stringify(v).includes('notes'), 'ni clé de participant, ni note de l\'identité');
});

test('chaque phrase se dit, avec ou sans nom, sans trou ni nom de code', () => {
  const p = partie();
  const ids = [
    p.jouer(pj('pv', { delta: -1 })), p.jouer(pj('tension', { delta: 1 })), p.jouer(pj('effort', { duree: 'jour', delta: 1 }, E_PSY)), p.jouer(pj('effort_rendre', { duree: 'jour' }, E_PSY)),
    p.jouer(pj('usage', { capacite: 'maitrise', fait: true })), p.jouer(pj('charges', { ligne: '1', delta: -1 })), p.jouer(pj('objet_deplacer', { ligne: '5', vers: 'range', n: 1 })),
    p.jouer(pj('objet_quantite', { ligne: '5', delta: -1 })), p.jouer(pj('objet_ajouter', { nom: 'Fiole', qte: 2, lieu: 'pret' })), p.jouer(pj('objet_retirer', { ligne: '5' })),
    p.jouer(pj('credits', { delta: 30 })), ...['competence', 'initiative'].map((genre) => p.jouer(pj('jet', { genre }))),
    p.jouer(pj('jet', { genre: 'attaque', arme: 'pistolet-d-essai' })), p.jouer(pj('jet', { genre: 'sauvegarde', sauvegarde: 'physique' })), p.jouer(pj('jet', { genre: 'attribut', attribut: 'DEX' })),
  ];
  const nom = p.ligne(p.jouer(pj('jet', { genre: 'competence', competence: 'visee' }))).entree.cles![0];
  ids.push(p.jouer(pj('jet_completer', { jet: nom, attribut: 'SAG' })));
  for (const id of ids) {
    const l = p.ligne(id);
    const pub = l.public as { table: { modele: string; donnees: Record<string, unknown> } | null; soi?: Record<string, { modele: string; donnees: Record<string, unknown> }> } | null;
    const phrases = [modulePj.dire(l.entree.dit!, { [PJ]: 'Maëlle', [PSY]: 'Marta Venn' }), ...[pub?.table, ...Object.values(pub?.soi ?? {})].flatMap((x) => (x ? [modulePj.dire(x, {})] : []))];
    for (const t of phrases) {
      assert.match(t, /^[A-ZÉÀ−+0-9].*\.$/u, t);
      assert.doesNotMatch(t, /undefined|null|NaN|swn\.|pj\.|\[object/, t);
    }
    assert.match(phrases[0]!, /^(Maëlle|Marta Venn)/);
  }
});

// ── the same on another device, and in the example session

test('ce que l\'app a joué se relit tel quel, et le hasard inscrit redonne les mêmes dés', () => {
  const p = partie();
  const avant: Seance = p.seance;
  const id = p.jouer(pj('objet_deplacer', { ligne: '5', vers: 'bord', n: 1 }), { porte: 'app' }, { plume: 'b1', dernierN: 0 });
  const r = recevoir(avant, REGLES, { bail: 'b1', n: 1, texte: JSON.stringify(entreeDe(p, id)), public: null, recuLe: '2030-01-10T00:00:00.000Z' });
  assert.deepEqual([r.refus, r.repli], [null, null]);
  assert.deepEqual(r.seance.etats[E]!.etat, etatDe(p));
  for (const c of [pj('objet_deplacer', { ligne: '5', vers: 'bord', n: 1 }), pj('jet', { genre: 'attaque', arme: 'pistolet-d-essai' }), pj('jet', { genre: 'competence', competence: 'visee', attribut: 'DEX' }), pj('jet', { genre: 'competence', competence: 'visee' })]) {
    const lu = lecture(p.seance.etats, REGLES, 'swn/pj') as never;
    const commande: Commande = { ...c, forme: 1, donnees: c.donnees as Record<string, unknown>, acteur: { role: 'mj', porte: 'app' }, ou: {} };
    const decide = (h: Hasard) => { const x = modulePj.decider(lu, commande, h); assert.ok('entrees' in x); return x.entrees; };
    const compte = compterHasard(hasardSeme(5));
    const joue = decide(compte.hasard);
    assert.deepEqual(decide(hasardRejoue(joue.map((e, i) => ({ ...(e.jets ? { jets: e.jets } : {}), ...(i === 0 ? { cles: compte.noms() } : {}) })))), joue);
  }
});

test('la séance d\'exemple porte la forme de l\'état et ce que le module décide', () => {
  const { paquet, suite } = SEANCE_EXEMPLE;
  const entites = Object.entries(paquet.etats).filter(([, d]) => d.module === 'swn/pj');
  assert.ok(entites.length >= 4);
  for (const [espace, d] of entites) assert.equal(schemaEtatPj.safeParse(d.etat).error, undefined, espace);
  const deplies = paquet.reserve.filter((r) => r.genre === 'swn/pj');
  assert.ok(deplies.length > 0);
  for (const r of deplies) assert.equal(schemaAmorcePj.safeParse(r.amorce).error, undefined, r.source);

  // The two entries of a character the example writes by hand are what the module decides on the same states.
  const ecrites = [
    ...paquet.journal.entrees.map((l) => ({ entree: l.entree as Entree, public: l.public })),
    ...suite.remontee.entrees.map((l) => ({ entree: JSON.parse(l.entree) as Entree, public: JSON.parse(l.public ?? 'null') as PartPublique | null })),
  ].filter((l) => l.entree.sorte.startsWith('swn/pj:'));
  assert.deepEqual(ecrites.map((l) => l.entree.sorte), ['swn/pj:effort', 'swn/pj:pv']);
  for (const { entree, public: pub } of ecrites) {
    const espace = entree.ecarts[0]!.espace;
    const lu = {
      etat: (e: string) => (e === 'fil' ? { scene: entree.ou!.scene ?? null } : entree.sorte === 'swn/pj:effort' ? paquet.etats[e]!.depart : paquet.etats[e]!.etat),
      participant: () => ({ pid: (paquet.etats.fil!.etat as EtatFil).participants[espace.slice('entite:'.length)]!.pid }), systeme: CTX,
    };
    const r = modulePj.decider(lu as never, { sorte: entree.sorte, forme: 1, donnees: entree.donnees, acteur: entree.acteur, ou: entree.ou ?? {}, espace }, hasardSeme(1));
    assert.ok('entrees' in r);
    const [e] = r.entrees;
    assert.deepEqual({ ecarts: e!.ecarts, mesures: e!.mesures, dit: e!.dit }, { ecarts: entree.ecarts, mesures: entree.mesures, dit: entree.dit });
    assert.deepEqual({ table: e!.public!.table, soi: e!.public!.soi }, { table: (pub as { table: unknown }).table, soi: (pub as { soi: unknown }).soi });
  }
});
