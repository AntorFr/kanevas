import assert from 'node:assert/strict';
import { test } from 'node:test';

import { schemaLigneReport, verifierModuleSeance, type ChoixReport, type ModuleSeance } from '../../table/seance/contrat.js';
import type { Ecart } from '../../table/seance/ecarts.js';
import type { Entree } from '../../table/seance/entree.js';
import { assemblerRegles, type DecideurSocle } from '../../table/seance/frontiere.js';
import { MODULES_ESSAI, Partie, reglesEssai } from '../../table/seance/monde-noyau.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import { COMBATS_RESOLUS_EXEMPLE, SEANCE_EXEMPLE } from './exemples/seance-exemple.js';
import type { CombatResolu } from './types-combat.js';
import {
  BORNES_COQUE, DURABLE_INTACT, MESURES_VAISSEAU, acteurs, appliquerReport, armesEnJeu, chiffres, direDurable, ecartSystemeTouche, ecartsAjustements, ecartsRafraichir,
  equipageEnJeu, hors, lignesReport, nomSysteme, schemaEtatVaisseau, systemesAViser, titulaire, vaisseau,
  type AmorceVaisseau, type DurableVaisseau, type EtatVaisseau,
} from './vaisseau.js';

/** A resolved combat sheet, invented: two identical weapons, a system whose key holds a slash, a drive of rating 2. */
const HERON: CombatResolu = {
  v: 1, origine: 'conception', conception: 'le-heron', classe: 'fregate', pv: 30, ca: 15, armure: 4, vitesse: 3, rang_moteur: 2,
  armes: [
    { id: 'canon-essai', cle: 'canon-essai', nom: 'Canon d’essai', degats: '2d6', perforant: 5, traits: [] },
    { id: 'canon-essai-2', cle: 'canon-essai', nom: 'Canon d’essai', degats: '2d6', perforant: 5, traits: [] },
  ],
  systemes: [{ id: 'baie/soin', nom: 'Baie de soin' }],
  equipage: { genre: 'joueurs' }, fiche: 'le-heron',
};
const MANTE = COMBATS_RESOLUS_EXEMPLE['la-mante']!;
const BUTOR = COMBATS_RESOLUS_EXEMPLE['le-butor']!;
const source = (cle: string, fiche: string | null = cle): AmorceVaisseau['source'] =>
  ({ outil: 'swn/seance', cle, fiche, id: fiche === null ? null : 7, version: 3, version_etat: null });

const V = 'vaisseau.le-heron';
const M = 'vaisseau.la-mante';
const B = 'vaisseau.le-butor';
const e = (cle: string): string => `entite:${cle}`;
/** Someone the ship may take aboard: this module reads the kind of a participant, never its state. */
const personne = (cle: 'swn/pj' | 'swn/pnj') => ({ ...MODULES_ESSAI.figurant, cle }) as ModuleSeance;
/** An episode that writes in the ships by the paths they open: the raw deltas it is given. */
const essaim = {
  ...MODULES_ESSAI.duel, cle: 'essai/duel',
  commandes: { ...MODULES_ESSAI.duel.commandes },
  decider: (_l, c) => ({ entrees: [{ sorte: c.sorte, forme: 1, regles: 1, donnees: c.donnees, annulable: 'toujours', ecarts: ecartsDuJour }] }),
} as ModuleSeance;
let ecartsDuJour: Ecart[] = [];

const regles = () => assemblerRegles({
  fil: MODULES_ESSAI.fil, socle: reglesEssai().socle as DecideurSocle,
  outils: [
    { modules: [vaisseau as unknown as ModuleSeance, personne('swn/pj'), personne('swn/pnj')], mesures: MESURES_VAISSEAU, systeme: null,
      genresParticipant: ['swn/vaisseau', 'swn/pj', 'swn/pnj'].map((genre) => ({ genre, module: genre })) },
    { modules: [essaim], mesures: [], systeme: null, genresParticipant: [] },
  ],
});

/** A session with three characters, a companion and three ships: the players', an enemy one, an improvised one. */
function seance(amorces: Partial<Record<string, Partial<AmorceVaisseau>>> = {}): Partie {
  const p = new Partie(regles());
  const navire = (cle: string, amorce: AmorceVaisseau) => ({ cle, genre: 'swn/vaisseau', nom: amorce.nom, portee: 'seance' as const, source: null, amorce: { ...amorce, ...amorces[cle] } });
  p.jouer(p.socle('ouvrir'), {}, { apport: [
    ...['ilse', 'dorian', 'mina'].map((k) => ({ cle: `pj.${k}`, genre: 'swn/pj', nom: k, portee: 'seance' as const, source: null, amorce: {} })),
    { cle: 'pnj.rhea', genre: 'swn/pnj', nom: 'Rhea', portee: 'seance' as const, source: null, amorce: {} },
    navire(V, { nom: 'Le Héron', combat: HERON, source: source('le-heron') }),
    navire(M, { nom: 'La Mante', combat: MANTE, source: source('la-mante') }),
    navire(B, { nom: 'Le Butor', combat: BUTOR, source: null }),
  ] });
  return p;
}
const lu = (p: Partie, cle = V): EtatVaisseau => p.etat<EtatVaisseau>(e(cle));
const geste = (nom: string, donnees: object = {}, cle = V) => ({ sorte: `swn/vaisseau:${nom}`, espace: e(cle), donnees });
const pose = (p: Partie, cle = V): Record<string, string | null> => ({ ...lu(p, cle).equipage.postes });

test('le module tient le contrat, et ses mesures sont celles qu\'il déclare', () => {
  assert.deepEqual(verifierModuleSeance(vaisseau as unknown as ModuleSeance), []);
  assert.deepEqual(vaisseau.chemins.filter((c) => c.chemin === '/coque/pv').map((c) => c.mj), [undefined], 'corriger n\'a pas de bornes : la coque passe par pv');
});

test('l\'amorce : la fiche de combat résolue est figée, coque pleine, tout en état, moteurs à leur rang, postes vides', () => {
  const p = seance();
  const h = lu(p);
  assert.deepEqual(h.combat, HERON);
  assert.deepEqual({ coque: h.coque, moteurs: h.moteurs, derive: h.derive, camp: h.camp }, { coque: { pv: 30 }, moteurs: { rang: 2 }, derive: { pv_max: 30, rang_max: 2 }, camp: 'joueurs' });
  assert.deepEqual(h.systemes, { 'canon-essai': { etat: 'sain' }, 'canon-essai-2': { etat: 'sain' }, 'baie/soin': { etat: 'sain' } });
  assert.deepEqual(h.equipage, { a_bord: {}, postes: {} });
  assert.deepEqual(Object.keys(h.reperes), ['/coque/pv', '/moteurs/rang', '/systemes/canon-essai/etat', '/systemes/canon-essai-2/etat', '/systemes/baie~1soin/etat']);
  assert.equal(lu(p, M).camp, 'ennemi');
  assert.equal(lu(p, M).derive.rang_max, 1, 'une coque saisie n\'a pas de rang connu');
  assert.deepEqual(lu(p, B).reperes, {}, 'sans fiche du lore, rien à comparer');
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(h)));
  assert.deepEqual(schemaEtatVaisseau.parse(JSON.parse(JSON.stringify(h))), h, 'l\'état passe par le JSON sans rien perdre');
});

test('l\'amorce : l\'état durable se retrouve, borné par la fiche, et une station n\'a pas de moteurs', () => {
  const etat: DurableVaisseau = { pv: 99, moteurs: 0, systemes: { 'canon-essai-2': 'detruit', disparu: 'desactive' } };
  const p = seance({ [V]: { etat }, [M]: { combat: { ...MANTE, vitesse: null }, etat: { ...DURABLE_INTACT, pv: 4, moteurs: 1 } } });
  assert.deepEqual([lu(p).coque.pv, lu(p).moteurs!.rang, lu(p).systemes['canon-essai-2']!.etat], [30, 0, 'detruit']);
  assert.equal(Object.hasOwn(lu(p).systemes, 'disparu'), false);
  assert.equal(chiffres(lu(p)).vitesse, 3);
  assert.deepEqual([lu(p, M).moteurs, lu(p, M).coque.pv, chiffres(lu(p, M)).vitesse], [null, 4, null]);
  assert.equal(p.refus(geste('systeme', { id: 'moteurs', etat: 'detruit' }, M)), 'sans_moteurs');
});

test('l\'amorce : les ajustements d\'une rencontre se posent à part, l\'équipage s\'assied', () => {
  const p = seance({
    [V]: { ajustements: { equipiers: [{ participant: 'pj.ilse', postes: ['passerelle', 'capitaine'], capitaine_stellaire: true }, { participant: 'pj.dorian', postes: ['artillerie', 'passerelle', 'vigie'] }] } },
    [M]: { ajustements: { pc: 6, bonus: { 'lance-a-ions': 7 }, initiative: 3 } },
  });
  assert.deepEqual(equipageEnJeu(lu(p)), [
    { participant: 'pj.ilse', postes: ['passerelle', 'capitaine'], capitaine_stellaire: true }, { participant: 'pj.dorian', postes: ['artillerie'], capitaine_stellaire: null },
  ]);
  assert.equal(acteurs(lu(p)), 2);
  const m = chiffres(lu(p, M));
  assert.deepEqual([m.pc, m.competence, m.initiative, armesEnJeu(lu(p, M))[0]!.bonus], [6, 2, 3, 7]);
  assert.deepEqual(lu(p, M).combat, MANTE, 'la fiche figée ne bouge pas');
});

test('une amorce qui n\'en est pas une est refusée, et rien n\'est ouvert', () => {
  assert.throws(() => seance({ [V]: { combat: { ...HERON, pv: 0 } } }), /Refused/);
  assert.throws(() => seance({ [V]: { inconnu: 1 } as never }), /Refused/);
});

test('la somme des mesures égale la différence d\'état de la coque, bornes, réglages et réparations compris', () => {
  const p = seance();
  const depart = lu(p).coque.pv;
  const suite = [
    geste('pv', { delta: -12 }), geste('pv', { delta: -50 }), geste('pv', { delta: 9 }), geste('regler', { pv_max: 5 }), geste('regler', { pv_max: 40 }), geste('pv', { delta: 100 }),
    geste('comme_au_depart'), geste('pv', { delta: -7 }), geste('reparer'), geste('pv', { delta: -3 }),
  ];
  const sommes: Record<string, number> = {};
  for (const c of suite) {
    const avant = lu(p).coque.pv;
    const { mesures = [], ecarts } = p.ligne(p.jouer(c)).entree;
    let bouge = 0;
    for (const m of mesures) {
      assert.equal(m.cible, V);
      assert.equal(ecarts[m.ecart!]!.chemin, '/coque/pv', 'la mesure compte l\'écart de la coque');
      sommes[m.nom] = (sommes[m.nom] ?? 0) + m.valeur;
      bouge += m.nom.endsWith('perdue') ? -m.valeur : m.valeur;
    }
    assert.equal(lu(p).coque.pv - avant, bouge, JSON.stringify(c));
  }
  assert.deepEqual(sommes, { 'swn.vaisseau.coque_perdue': 30 + 7 + 3, 'swn.vaisseau.coque_rendue': 9 + 35 + 7, 'swn.vaisseau.coque_reglee': -4 - 10 });
  assert.equal(depart - 40 + 51 - 14, lu(p).coque.pv);
});

test('changer l\'équipage à la table : prendre un poste le retire au précédent, en tenir deux, le quitter, débarquer', () => {
  const p = seance();
  p.jouer(geste('equipage', { membre: 'pj.ilse', poste: 'passerelle' }));
  p.jouer(geste('equipage', { membre: 'pj.dorian', poste: 'artillerie' }));
  p.jouer(geste('equipage', { membre: 'pj.dorian', poste: 'passerelle' }));
  assert.deepEqual(pose(p), { passerelle: 'pj.dorian', artillerie: 'pj.dorian' });
  assert.deepEqual(equipageEnJeu(lu(p)).map((m) => m.participant), ['pj.ilse', 'pj.dorian'], 'Ilse reste à bord, sans poste');
  assert.equal(acteurs(lu(p)), 1);
  p.jouer(geste('poste_liberer', { poste: 'artillerie' }));
  assert.equal(titulaire(lu(p), 'artillerie'), null);
  p.jouer(geste('equipage', { membre: 'pj.dorian', poste: null }));
  assert.deepEqual([pose(p), Object.keys(lu(p).equipage.a_bord).length], [{}, 2]);
  p.jouer(geste('stellaire', { membre: 'pj.ilse', capitaine_stellaire: true }));
  assert.equal(equipageEnJeu(lu(p))[0]!.capitaine_stellaire, true);
  p.jouer(geste('debarquer', { membre: 'pj.ilse' }));
  assert.deepEqual(vaisseau.participants!(lu(p)), ['pj.dorian'], 'qui est à bord tient le vaisseau');
  assert.deepEqual([
    p.refus(geste('debarquer', { membre: 'pj.ilse' })), p.refus(geste('stellaire', { membre: 'pj.ilse', capitaine_stellaire: null })), p.refus(geste('poste_liberer', { poste: 'comms' })),
    p.refus(geste('equipage', { membre: M, poste: 'comms' })), p.refus(geste('equipage', { membre: 'pj.personne', poste: 'comms' })),
  ], ['pas_a_bord', 'pas_a_bord', 'poste_libre', 'pas_un_equipier', 'participant_inconnu']);
});

test('un vaisseau pris par les personnages devient le leur ; quand le dernier en descend, il redevient ce qu\'il était', () => {
  const p = seance();
  assert.equal(p.refus(geste('equipage', { membre: 'pnj.rhea', poste: 'capitaine' }, M)), 'equipage_entier');
  p.jouer(geste('equipage', { membre: 'pj.ilse', poste: 'capitaine' }));
  p.jouer(geste('equipage', { membre: 'pj.ilse', poste: 'passerelle' }, M));
  assert.deepEqual([lu(p).equipage, lu(p).camp], [{ a_bord: {}, postes: {} }, 'joueurs'], 'elle a quitté son vaisseau, qui reste aux joueurs');
  assert.equal(lu(p, M).camp, 'joueurs');
  const m = chiffres(lu(p, M));
  assert.deepEqual([m.pc, m.competence, m.initiative, armesEnJeu(lu(p, M))[0]!.bonus], [null, null, null, null], 'les chiffres viennent de qui est à bord');
  p.jouer(geste('equipage', { membre: 'pnj.rhea', poste: 'capitaine' }, M));
  p.jouer(geste('equipage', { membre: 'pj.ilse', poste: 'comms' }));
  assert.equal(lu(p, M).camp, 'ennemi');
  assert.deepEqual(pose(p), { comms: 'pj.ilse' });
});

test('systèmes par identifiant : la seconde arme du même nom, un nom à barre oblique, les moteurs par leur rang', () => {
  const p = seance();
  p.jouer(geste('systeme', { id: 'canon-essai-2', etat: 'desactive' }));
  p.jouer(geste('systeme', { id: 'baie/soin', etat: 'detruit' }));
  p.jouer(geste('systeme', { id: 'moteurs', rang: 1 }));
  assert.deepEqual(lu(p).systemes, { 'canon-essai': { etat: 'sain' }, 'canon-essai-2': { etat: 'desactive' }, 'baie/soin': { etat: 'detruit' } });
  assert.deepEqual(chiffres(lu(p)).moteurs, { rang: 1, rang_max: 2 });
  assert.deepEqual(systemesAViser(lu(p)), ['canon-essai', 'canon-essai-2', 'moteurs']);
  p.jouer(geste('systeme', { id: 'moteurs', etat: 'detruit' }));
  assert.equal(lu(p).moteurs!.rang, -1);
  assert.deepEqual([
    p.refus(geste('systeme', { id: 'moteurs', rang: 3 })), p.refus(geste('systeme', { id: 'baie/soin', rang: 1 })), p.refus(geste('systeme', { id: 'inconnu', etat: 'sain' })), p.refus(geste('systeme', { id: 'moteurs' })),
  ], ['rang_trop_haut', 'rang_aux_moteurs', 'systeme_inconnu', 'etat_requis']);
  p.jouer(geste('reparer'));
  assert.deepEqual([new Set(Object.values(lu(p).systemes).map((s) => s.etat)), lu(p).moteurs!.rang], [new Set(['sain']), 2]);
});

test('régler, armes : la fiche figée ne bouge pas, et « comme au départ » rend ses chiffres et ses armes', () => {
  const p = seance();
  p.jouer(geste('regler', { ca: 19, armure: 9, pv_max: 36, pc_max: 7 }));
  assert.deepEqual([chiffres(lu(p)).ca, chiffres(lu(p)).armure, chiffres(lu(p)).pv, chiffres(lu(p)).pv_max, chiffres(lu(p)).pc], [19, 9, 30, 36, 7]);
  p.jouer(geste('regler', { ca: null }));
  assert.equal(chiffres(lu(p)).ca, 15);
  p.jouer(geste('arme', { id: 'canon-essai', garde: false }));
  p.jouer(geste('arme_poser', { nom: 'Harpon', degats: '1d8', bonus: 3 }));
  const harpon = armesEnJeu(lu(p)).find((a) => a.posee)!;
  assert.deepEqual([harpon.nom, harpon.bonus, harpon.etat, harpon.perforant], ['Harpon', 3, 'sain', 0]);
  p.jouer(geste('arme_poser', { id: harpon.id, nom: 'Grand harpon', degats: '2d8' }));
  assert.deepEqual(armesEnJeu(lu(p)).map((a) => [a.nom, a.gardee]), [['Canon d’essai', false], ['Canon d’essai', true], ['Grand harpon', true]]);
  assert.equal(systemesAViser(lu(p)).includes('canon-essai'), false);
  p.jouer(geste('systeme', { id: 'canon-essai-2', etat: 'detruit' }));
  p.jouer(geste('comme_au_depart'));
  assert.deepEqual([lu(p).reglages, lu(p).armes_posees, lu(p).armes_otees, lu(p).derive.pv_max], [{ bonus: {} }, {}, {}, 30]);
  assert.deepEqual([lu(p).systemes['canon-essai-2']!.etat, Object.keys(lu(p).systemes).length], ['detruit', 3], 'les blessures restent');
  assert.deepEqual(lu(p).combat, HERON);
  assert.deepEqual([
    p.refus(geste('regler', { bonus: { inconnue: 2 } })), p.refus(geste('regler')), p.refus(geste('arme', { id: harpon.id, garde: true })),
    p.refus(geste('arme_poser', { id: harpon.id, nom: 'x', degats: '1d4' })), p.refus(geste('pv', { delta: 0 })),
  ], ['arme_inconnue', 'rien_a_faire', 'arme_inconnue', 'arme_inconnue', 'rien_a_faire']);
  p.jouer(geste('regler', { competence: 3, bonus: { 'lance-a-ions': 9 } }, M));
  assert.equal(armesEnJeu(lu(p, M))[0]!.bonus, 9);
  p.jouer(geste('regler', { bonus: { 'lance-a-ions': null } }, M));
  assert.equal(armesEnJeu(lu(p, M))[0]!.bonus, 5);
  assert.equal(armesEnJeu(lu(p, B))[0]!.bonus, 3, 'sans bonus à la fiche : compétence + 2');
});

test('changer une arme de la fiche : elle garde sa place, son état et son bonus par clé, et « comme au départ » la rend', () => {
  const p = seance();
  p.jouer(geste('systeme', { id: 'canon-essai', etat: 'desactive' }));
  const avant = lu(p);
  const id = p.jouer(geste('arme_poser', { id: 'canon-essai', nom: 'Canon long', degats: '3d6', perforant: 8, traits: ['flak'], bonus: 4 }));
  const [une, deux] = armesEnJeu(lu(p));
  assert.deepEqual(une, { id: 'canon-essai', cle: 'canon-essai', nom: 'Canon long', degats: '3d6', perforant: 8, traits: ['flak'], etat: 'desactive', gardee: true, posee: false, changee: true, bonus: 4 });
  assert.deepEqual([deux!.nom, deux!.changee, deux!.bonus, armesEnJeu(lu(p)).length], ['Canon d’essai', false, 4, 2], 'deux armes de même clé partagent leur bonus');
  assert.deepEqual([nomSysteme(lu(p), 'canon-essai'), Object.keys(lu(p).systemes).length, lu(p).combat], ['Canon long', 3, HERON]);
  const rendue = p.jouer(geste('comme_au_depart'));
  assert.deepEqual([armesEnJeu(lu(p))[0]!.nom, armesEnJeu(lu(p))[0]!.bonus, lu(p).systemes['canon-essai']!.etat], ['Canon d’essai', null, 'desactive']);
  p.annuler(rendue);
  p.annuler(id);
  assert.deepEqual(lu(p), avant);
});

test('ce qui est changé des chiffres et des armes se propose au report, dit par une phrase qui suit ce qu’il en est devenu', () => {
  const p = seance({ [B]: { source: null } });
  const action = (c: object): Record<string, unknown> | null => {
    const d = p.ligne(p.jouer(c)).entree.durables;
    if (d === undefined) return null;
    assert.equal(d.length, 1);
    assert.ok(vaisseau.durables![d[0]!.action.type as string]!.schema.safeParse(d[0]!.action).success);
    return d[0]!.action;
  };
  const chiffre = action(geste('regler', { ca: 17, armure: 4, pv_max: 36, pc_max: 6 }))!;
  assert.deepEqual(chiffre, { type: 'regler_fiche', valeurs: { ca: 17, pv_max: 36 } }, 'ni ce qui est déjà à la fiche, ni un équipage de joueurs');
  assert.equal(direDurable(lu(p), chiffre), '« Le Héron » : CA 17, coque au plus 36. Modifier sa conception');
  p.jouer(geste('regler', { ca: 18 }));
  assert.equal(direDurable(lu(p), chiffre), '« Le Héron » : CA 17 (depuis : 18), coque au plus 36. Modifier sa conception');
  assert.equal(action(geste('regler', { ca: null })), null, 'revenir à la fiche ne lui demande rien');
  const mante = action(geste('regler', { competence: 3, bonus: { 'lance-a-ions': 7 } }, M))!;
  assert.equal(direDurable(lu(p, M), mante), '« La Mante » : compétence 3, Lance à ions +7 pour toucher. Modifier sa fiche de combat');
  const lance = action(geste('arme_poser', { id: 'lance-a-ions', nom: 'Lance lourde', degats: '4d6', perforant: 12, traits: ['peu_maniable'] }, M))!;
  assert.equal(direDurable(lu(p, M), lance), '« La Mante » : arme changée, Lance lourde (4d6, perforant 12, peu maniable). Modifier sa fiche de combat');
  const harpon = action(geste('arme_poser', { nom: 'Harpon', degats: '1d8' }, M))!;
  assert.equal(action(geste('arme', { id: harpon.id as string, garde: false }, M)), null, 'une arme posée à la table n’est pas à la fiche');
  assert.match(direDurable(lu(p, M), harpon), /arme en plus, Harpon \(1d8\), mise de côté depuis\./);
  const otee = action(geste('arme', { id: 'lance-a-ions', garde: false }, M))!;
  assert.match(direDurable(lu(p, M), otee), /arme en moins, Lance lourde\. /);
  p.jouer(geste('comme_au_depart', {}, M));
  assert.match(direDurable(lu(p, M), harpon), /retirée depuis/);
  assert.match(direDurable(lu(p, M), lance), /changée depuis/);
  assert.match(direDurable(lu(p, M), otee), /remise depuis/);
  assert.equal(action(geste('regler', { ca: 9 }, B)), null, 'un vaisseau improvisé n’a pas de fiche');
  const long = action(geste('arme_poser', { nom: 'x'.repeat(120), degats: '2d6', traits: ['peu_maniable'], bonus: 2 }, M))!;
  assert.ok(direDurable({ ...lu(p, M), nom: 'n'.repeat(200) }, long).length <= 200);
  assert.match(direDurable(lu(p, M), { type: 'change_de_mains', de: 'ennemi', vers: 'joueurs' }), /change de mains : aux joueurs/);
});

test('annuler, dans n\'importe quel ordre, puis rétablir : l\'état reste valable et retrouve ce qu\'il était', () => {
  const p = seance();
  const gestesJoues = [
    geste('regler', { pv_max: 50 }), geste('pv', { delta: 20 }), geste('arme_poser', { nom: 'Harpon', degats: '1d8' }), geste('equipage', { membre: 'pj.ilse', poste: 'passerelle' }),
    geste('equipage', { membre: 'pj.dorian', poste: 'passerelle' }), geste('arme_poser', { id: 'canon-essai', nom: 'Canon long', degats: '3d6', bonus: 2 }), geste('systeme', { id: 'moteurs', rang: 0 }),
    geste('equipage', { membre: 'pj.ilse', poste: 'capitaine' }, M), geste('regler', { pv_max: 44 }), geste('debarquer', { membre: 'pj.ilse' }, M), geste('reparer'), geste('comme_au_depart'),
  ];
  const depart = [lu(p), lu(p, M)];
  const ids = gestesJoues.map((g) => p.jouer(g));
  const fin = [lu(p), lu(p, M)];
  for (const ordre of [[...ids].reverse(), ids, [...ids].sort((a, b) => Number(a.split('.')[1]) % 5 - Number(b.split('.')[1]) % 5)]) {
    const annulees = ordre.map((id) => { const a = p.annuler(id); assert.ok(!('erreur' in vaisseau.valider(lu(p), null))); return a; });
    assert.deepEqual([lu(p), lu(p, M)], depart);
    for (const a of annulees.reverse()) p.retablir(a);
    assert.deepEqual([lu(p), lu(p, M)], fin);
  }
});

test('la part publique : la table sait que le vaisseau des joueurs est touché, l\'équipage de combien, jamais pour un autre vaisseau ni par une clé', () => {
  const p = seance();
  p.jouer(geste('equipage', { membre: 'pj.ilse', poste: 'passerelle' }));
  const publique = p.ligne(p.jouer(geste('pv', { delta: -6 }))).public as unknown as { table: unknown; soi: Record<string, unknown> };
  const qui = p.pid(V);
  assert.deepEqual(publique.table, { modele: 'swn.vaisseau.touche', donnees: { qui } });
  assert.deepEqual(publique.soi, { 'pj.ilse': { modele: 'swn.vaisseau.touche', donnees: { qui, points: 6, reste: 24, max: 30 } } });
  assert.equal(p.ligne(p.jouer(geste('pv', { delta: -6 }, M))).public, null);
  assert.equal(p.ligne(p.jouer(geste('regler', { ca: 3 }))).public, null);
  p.jouer(geste('pv', { delta: -99 }));
  assert.equal(p.ligne(p.jouer(geste('pv', { delta: -5 }))).public, null, 'rien n\'a bougé, rien à dire');
});

test('ce que voient les joueurs : la table le nom et la perte du leur, l\'équipage la fiche, sans aucune clé interne', () => {
  const p = seance();
  p.jouer(geste('equipage', { membre: 'pj.ilse', poste: 'passerelle' }));
  const fil = p.etat<EtatFil>('fil');
  const l = { etat: (s: string) => p.seance.etats[s]?.etat, espaces: () => [], element: () => undefined, participant: (c: string) => fil.participants[c], systeme: null } as never;
  assert.deepEqual(vaisseau.vue(lu(p), l), { nom: 'Le Héron', hors: null });
  assert.equal(vaisseau.vue(lu(p, M), l), null);
  assert.equal(vaisseau.vuePour!(lu(p), l, ['pj.mina']), null);
  const vue = vaisseau.vuePour!(lu(p), l, ['pj.ilse']) as { postes: object; pv: number };
  assert.deepEqual(vue.postes, { passerelle: p.pid('pj.ilse'), artillerie: null, ingenierie: null, comms: null, capitaine: null });
  assert.equal(vue.pv, 30);
  assert.doesNotMatch(JSON.stringify(vue), /pj\.|vaisseau\.|entite:/);
});

test('le camp et ce qui dure : changer de mains, garder un vaisseau improvisé, chacun une action durable déclarée', () => {
  const p = seance();
  const pris = p.ligne(p.jouer(geste('camp', { camp: 'joueurs', durable: true }, M))).entree;
  assert.deepEqual(pris.durables, [{ n: 1, participant: M, forme: 1, action: { type: 'change_de_mains', de: 'ennemi', vers: 'joueurs' } }]);
  assert.deepEqual([lu(p, M).camp, lu(p, M).camp_vide], ['joueurs', 'joueurs']);
  assert.equal(p.ligne(p.jouer(geste('camp', { camp: 'neutre' }, M))).entree.durables, undefined);
  assert.deepEqual(p.ligne(p.jouer(geste('garder', {}, B))).entree.durables![0]!.action, { type: 'creer_fiche', nom: 'Le Butor' });
  assert.equal(p.refus(geste('garder')), 'deja_une_fiche');
  assert.equal(p.refus(geste('camp', { camp: 'allie', durable: true }, B)), 'sans_fiche');
});

test('un joueur n\'a aucune commande de vaisseau', () => {
  const p = seance();
  assert.deepEqual(Object.values(vaisseau.commandes).filter((c) => c.joueur), []);
  p.refus({ sorte: 'swn/vaisseau:pv', donnees: { delta: 5 }, pour: p.pid('pj.ilse') }, { role: 'joueur', compte: 2 });
});

test('un épisode écrit par les chemins ouverts, coque bornée comprise ; ce qui n\'est pas ouvert est une faute', () => {
  const p = seance();
  p.jouer(p.socle('episode_creer', { cle: 'e1', module: 'essai/duel', titre: 'Accrochage' }));
  const tire = (ecarts: Ecart[]) => { ecartsDuJour = ecarts; return p.jouer({ sorte: 'essai/duel:suivant' }); };
  const h = lu(p);
  tire([{ espace: e(V), chemin: '/coque/pv', g: 'nombre', delta: -99, bornes: BORNES_COQUE }, ecartSystemeTouche(e(V), h, 'baie/soin')!, ecartSystemeTouche(e(V), h, 'moteurs')!]);
  assert.deepEqual([lu(p).coque.pv, lu(p).systemes['baie/soin']!.etat, lu(p).moteurs!.rang, hors(lu(p))], [0, 'desactive', 1, 'desempare']);
  tire([ecartSystemeTouche(e(V), lu(p), 'baie/soin')!]);
  assert.equal(ecartSystemeTouche(e(V), lu(p), 'baie/soin'), null, 'détruit, il n\'y a plus rien à toucher');
  tire(ecartsAjustements(e(M), { pc: 9, equipiers: [{ participant: 'pj.mina', postes: ['comms'] }] }));
  assert.deepEqual([lu(p, M).ajustements, titulaire(lu(p, M), 'comms')], [{ pc: 9, bonus: {} }, 'pj.mina']);
  assert.throws(() => tire([{ espace: e(V), chemin: '/combat', g: 'valeur', apres: MANTE }]), /ecart_interdit/);
  assert.throws(() => tire([{ espace: e(V), chemin: '/reglages/ca', g: 'valeur', apres: 1 }]), /ecart_interdit/);
  p.jouer(geste('pv', { delta: -99 }, B));
  assert.equal(hors(lu(p, B)), 'detruit', 'un chasseur est détruit, il ne dérive pas');
});

test('le MJ corrige à la main ce qui est ouvert, et pas la coque', () => {
  const p = seance();
  p.jouer(p.socle('corriger', { espace: e(V), chemin: '/systemes/canon-essai/etat', valeur: 'desactive' }));
  assert.equal(lu(p).systemes['canon-essai']!.etat, 'desactive');
  assert.throws(() => p.jouer(p.socle('corriger', { espace: e(V), chemin: '/coque/pv', delta: 500 })));
  assert.equal(lu(p).coque.pv, 30);
});

test('rafraîchir : la fiche relue pose ses maximums et ses systèmes, sans toucher aux blessures ni à ce que le MJ a réglé', () => {
  const p = seance();
  p.jouer(geste('pv', { delta: -10 }));
  p.jouer(geste('systeme', { id: 'canon-essai', etat: 'detruit' }));
  p.jouer(geste('regler', { ca: 20 }));
  const combat: CombatResolu = { ...HERON, pv: 18, rang_moteur: 3, armes: [HERON.armes[0]!, { ...HERON.armes[0]!, id: 'laser-essai', cle: 'laser-essai', nom: 'Laser d’essai' }], systemes: [] };
  const rafraichir = (c: CombatResolu) => p.jouer(p.socle('rafraichir', { participants: [V] }), {}, { apport: ecartsRafraichir(e(V), lu(p), { nom: 'Le Héron', combat: c, source: source('le-heron') }) });
  const id = rafraichir(combat);
  assert.deepEqual(lu(p).combat, combat);
  assert.deepEqual([lu(p).coque.pv, lu(p).derive, lu(p).moteurs, chiffres(lu(p)).ca], [18, { pv_max: 18, rang_max: 3 }, { rang: 3 }, 20]);
  assert.deepEqual(lu(p).systemes, { 'canon-essai': { etat: 'detruit' }, 'laser-essai': { etat: 'sain' } });
  p.annuler(id);
  assert.deepEqual([lu(p).coque.pv, lu(p).moteurs!.rang], [20, 2]);
  p.jouer(geste('regler', { pv_max: 40 }));
  rafraichir({ ...HERON, pv: 35, vitesse: null });
  assert.deepEqual([lu(p).derive, lu(p).moteurs], [{ pv_max: 40, rang_max: null }, null], 'un maximum réglé à la main reste');
  const neuf = seance();
  neuf.jouer(neuf.socle('rafraichir', { participants: [V] }), {}, { apport: ecartsRafraichir(e(V), lu(neuf), { nom: 'Le Héron', combat: { ...HERON, pv: 45 }, source: source('le-heron') }) });
  assert.deepEqual([lu(neuf).coque.pv, lu(neuf).derive.pv_max], [45, 45], 'un vaisseau intact le reste quand sa coque grandit');
});

// ---- The report.

const chemins = (l: { chemin: string; proposition: string }[]): Record<string, string> => Object.fromEntries(l.filter((x) => x.proposition !== 'rien').map((x) => [x.chemin, x.proposition]));
const choix = (...l: [string, 'seance' | 'fiche' | 'difference'][]): Extract<ChoixReport, { sorte: 'champ' }>[] => l.map(([chemin, c]) => ({ v: 1, sorte: 'champ', chemin, choix: c }));

test('le report : les quatre lignes du tableau, et la différence seulement pour un nombre', () => {
  const p = seance();
  assert.deepEqual(chemins(lignesReport(lu(p), DURABLE_INTACT)), {});
  p.jouer(geste('pv', { delta: -8 }));
  p.jouer(geste('systeme', { id: 'baie/soin', etat: 'detruit' }));
  const fiche: DurableVaisseau = { pv: 25, moteurs: 1, systemes: { 'baie/soin': 'desactive' } };
  const lignes = lignesReport(lu(p), fiche);
  for (const l of lignes) assert.ok(schemaLigneReport.safeParse(l).success, l.chemin);
  assert.deepEqual(chemins(lignes), { '/coque/pv': 'conflit', '/moteurs/rang': 'garder', '/systemes/baie~1soin/etat': 'conflit' });
  const [coque, , , , soin] = lignes;
  assert.deepEqual([coque!.seance, coque!.fiche, coque!.difference], [22, 25, 17]);
  assert.equal('difference' in soin!, false);
  assert.deepEqual(chemins(lignesReport(lu(p), DURABLE_INTACT)), { '/coque/pv': 'ecrire', '/systemes/baie~1soin/etat': 'ecrire' });
  assert.deepEqual(lignesReport(lu(p, B), DURABLE_INTACT), [], 'sans fiche du lore, aucune ligne');
});

for (const [pris, ecrit] of [['seance', 22], ['fiche', 25], ['difference', 17]] as const) {
  test(`le report : après le choix « ${pris} », le même conflit ne revient pas, et ce qui bouge ensuite se propose`, () => {
    const p = seance();
    p.jouer(geste('pv', { delta: -8 }));
    const fiche = { ...DURABLE_INTACT, pv: 25 };
    const r = appliquerReport(lu(p), e(V), fiche, choix(['/coque/pv', pris]));
    assert.ok('durable' in r);
    assert.equal(r.durable.pv, ecrit);
    p.jouer(p.socle('rafraichir', { participants: [V] }), {}, { apport: r.ecarts });
    assert.deepEqual(chemins(lignesReport(lu(p), r.durable)), {});
    p.jouer(geste('pv', { delta: -1 }));
    const suite = lignesReport(lu(p), r.durable)[0]!;
    assert.deepEqual([suite.proposition, suite.seance], ['ecrire', 21]);
  });
}

test('le report : un vaisseau remis à neuf redevient « intact », un choix qui ne veut rien dire est nommé', () => {
  const p = seance({ [V]: { etat: { pv: 3, moteurs: 0, systemes: { 'canon-essai': 'detruit' } } } });
  const fiche: DurableVaisseau = { pv: 3, moteurs: 0, systemes: { 'canon-essai': 'detruit', ancien: 'desactive' } };
  p.jouer(geste('reparer'));
  const r = appliquerReport(lu(p), e(V), fiche, choix(['/coque/pv', 'seance'], ['/moteurs/rang', 'seance'], ['/systemes/canon-essai/etat', 'seance']));
  assert.ok('durable' in r);
  assert.deepEqual(r.durable, { pv: null, moteurs: null, systemes: { ancien: 'desactive' } }, 'ce que la fiche figée ne connaît pas est laissé');
  assert.deepEqual(appliquerReport(lu(p), e(V), fiche, choix(['/reglages/ca', 'seance'])), { invalide: '/reglages/ca' });
  assert.deepEqual(appliquerReport(lu(p), e(V), fiche, choix(['/systemes/canon-essai/etat', 'difference'])), { invalide: '/systemes/canon-essai/etat' });
  assert.deepEqual(appliquerReport(lu(p, B), e(B), fiche, choix(['/coque/pv', 'seance'])), { invalide: '/coque/pv' });
});

test('les phrases du journal nomment le vaisseau et disent le geste, sans clé interne', () => {
  const p = seance();
  const noms = { [V]: 'Le Héron', [M]: 'La Mante', [B]: 'Le Butor', 'pj.ilse': 'Ilse', [p.pid(V)]: 'Le Héron' };
  const phrase = (c: object): string => vaisseau.dire(p.ligne(p.jouer(c)).entree.dit!, noms);
  assert.equal(phrase(geste('pv', { delta: -6 })), 'Le Héron : −6 PV de coque, 24 sur 30 (à la main).');
  assert.equal(phrase(geste('equipage', { membre: 'pj.ilse', poste: 'ingenierie' })), 'Le Héron : Ilse au poste ingénierie.');
  assert.equal(phrase(geste('systeme', { id: 'moteurs', rang: 1 })), 'Le Héron : moteurs rang 1 sur 2.');
  assert.equal(phrase(geste('regler', { ca: 18, vitesse: null })), 'Le Héron : CA 18, vitesse comme à la fiche (à la main).');
  const toutes = [
    geste('reparer'), geste('systeme', { id: 'baie/soin', etat: 'desactive' }), geste('stellaire', { membre: 'pj.ilse', capitaine_stellaire: true }),
    geste('poste_liberer', { poste: 'ingenierie' }), geste('equipage', { membre: 'pj.ilse', poste: null }), geste('debarquer', { membre: 'pj.ilse' }), geste('camp', { camp: 'allie' }, M), geste('regler', { bonus: { 'canon-essai': 4 } }),
    geste('arme', { id: 'canon-essai', garde: false }), geste('arme', { id: 'canon-essai', garde: true }), geste('arme_poser', { nom: 'Harpon', degats: '1d8' }), geste('arme_poser', { id: 'canon-essai', nom: 'Canon long', degats: '3d6' }), geste('comme_au_depart'), geste('garder', {}, B),
  ].map(phrase);
  for (const t of toutes) { assert.doesNotMatch(t, /undefined|null|changé\.|pj\.|vaisseau\./); assert.match(t, /^L[ea] (Héron|Mante|Butor) : .+\.$/); }
  const { table, soi } = p.ligne(p.jouer(geste('pv', { delta: -2 }))).public as unknown as { table: never; soi?: Record<string, never> };
  assert.equal(vaisseau.dire(table, noms), 'Le Héron : touché.');
  assert.equal(soi, undefined);
});

test('la séance d\'exemple : ses vaisseaux sont ceux du module, et son geste sur la coque est celui que le module décide', () => {
  const { etats, participants, reserve } = SEANCE_EXEMPLE.paquet;
  const navires = Object.entries(etats).filter(([, d]) => d.module === 'swn/vaisseau');
  assert.equal(navires.length, 2);
  for (const [espace, d] of navires) assert.deepEqual(vaisseau.valider(d.etat, null), { etat: d.etat }, espace);
  for (const r of reserve.filter((x) => x.genre === 'swn/vaisseau')) assert.ok(!('erreur' in vaisseau.valider(vaisseau.vide(r.amorce, null), null)), r.source);
  const entree = SEANCE_EXEMPLE.paquet.journal.entrees.map((x) => x.entree as Entree).find((x) => x.sorte === 'swn/vaisseau:pv')!;
  assert.ok(entree, 'le journal d\'exemple a un geste de coque');
  const espace = entree.ecarts[0]!.espace;
  const avant = structuredClone(etats[espace]!.etat) as EtatVaisseau;
  avant.coque.pv = 20;
  const l = {
    etat: (s: string) => (s === espace ? avant : undefined), espaces: () => [espace], element: () => undefined, systeme: null,
    participant: (cle: string) => participants.find((p) => p.cle === cle),
  } as never;
  const r = vaisseau.decider(l, { sorte: entree.sorte, forme: 1, donnees: entree.donnees, acteur: entree.acteur, ou: {}, espace }, { reel: () => 0, cle: () => '' });
  assert.ok('entrees' in r);
  const { ecarts, mesures, dit, annulable, regles: version } = r.entrees[0]!;
  assert.deepEqual({ ecarts, mesures, dit, annulable, regles: version }, { ecarts: entree.ecarts, mesures: entree.mesures, dit: entree.dit, annulable: entree.annulable, regles: entree.regles });
});
