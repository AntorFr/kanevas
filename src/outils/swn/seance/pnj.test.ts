// The entity module of an NPC, played by the real core of the session (`appliquer.ts`) in its small invented world: squad,
// reserves, hit dice, « as at the start », triggers, what an episode may write. Expectations are written by hand from the
// session model § 5.3, § 6.3, § 6.5.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verifierModuleSeance, type ModuleSeance } from '../../table/seance/contrat.js';
import type { Regles } from '../../table/seance/frontiere.js';
import { MODULES_ESSAI, Partie, reglesEssai } from '../../table/seance/monde-noyau.js';
import { SEANCE_EXEMPLE } from './exemples/seance-exemple.js';
import {
  champsReportables, cheminRepere, coup, debout, declencheursAtteints, direPnj, ecartsAction, ecartsDeclencheur, ecartsReglages,
  empechement, naissancePnj, pnj, profilEnJeu, schemaEtatPnj, type AmorcePnj, type ContextePnj, type EtatPnj,
} from './pnj.js';
import type { Profil } from './types-profil.js';

const GARDES: Profil = {
  v: 1, espece: 'humain', appartient: ['relais-kestrel'], dv: 1, ca: 13, attaque: 1, bonus_degats: 2, moral: 8, sauvegarde: 15, escouade: { defaut: 4, max: 8 },
  actions: [{ cle: 'fusil', nom: 'Fusil', t: 'arme', arme: 'fusil-d-essai' }, { cle: 'matraque', nom: 'Matraque', t: 'naturelle', degats: '1d4', toucher: 3 }],
  declencheurs: [{ cle: 'debandade', nom: 'Débandade', quand: { t: 'effectif_sous', fraction: 0.5 }, tactique: 'Ils décrochent.', change: { moral: 5 } }],
};
const RHEA: Profil = {
  v: 1, espece: 'humain', fiche: 'rhea-maddox', dv: 3, pv_fixe: 14, ca: 15, attaque: 5, sauvegarde: 13, moral: 10, tactique: 'Vise celui qui parle.',
  ressources: [
    { cle: 'ecran', nom: 'Écran', genre: 'reserve', max: 6, absorbe: true, recharge: 'combat' },
    { cle: 'effort', nom: 'Effort', genre: 'effort', max: 3 }, { cle: 'souffle', nom: 'Souffle', genre: 'usages', max: 2, recharge: 'scene' },
  ],
  actions: [
    { cle: 'pistolet', nom: 'Pistolet', t: 'arme', arme: 'pistolet-d-essai', fois: 2 },
    { cle: 'onde', nom: 'Onde', t: 'zone', degats: '2d6', zone: { forme: 'cone', taille_m: 5 }, couts: [{ ressource: 'effort', montant: 2, engagement: 'scene' }], recharge: { faces: 6, seuil: 5 } },
    { cle: 'ordre', nom: 'Ordre', t: 'pouvoir', cible: 'allies', effets: [{ t: 'texte', dit: 'Allez.' }], limite: { usages: 1, par: 'round' } },
    { cle: 'appel', nom: 'Appel', t: 'pouvoir', cible: 'soi', actif: false, effets: [{ t: 'texte', dit: 'À moi.' }] },
  ],
  declencheurs: [{ cle: 'aux-abois', nom: 'Aux abois', quand: { t: 'pv_sous', fraction: 0.5 }, tactique: 'Court au hangar.', active: ['appel'], retire: ['ordre'], change: { ca: 11 } }],
};
const CTX: ContextePnj = {
  catalogue: '4.2', profils: { gardes: { nom: 'Gardes du relais', version: 3, donnees: GARDES }, rhea: { nom: 'Rhea Maddox', version: 1, donnees: RHEA } },
  armes: { 'fusil-d-essai': { nom: 'Fusil d\'essai', degats: '1d10', portee: '100/300' }, 'pistolet-d-essai': { nom: 'Pistolet', degats: '1d6', portee: null } },
};

/** The rules of the invented world, with the NPC module beside them; `duel` replaces how the invented fight is born. */
function regles(duel: Partial<ModuleSeance> = {}): Regles {
  const r = reglesEssai({ duel });
  return {
    ...r, modules: new Map([...r.modules, ['swn/pnj', pnj as ModuleSeance]]), genres: new Map([...r.genres, ['swn/pnj', 'swn/pnj']]),
    mesures: new Map([...r.mesures, ['swn/pnj', new Set(['swn.pv_perdus', 'swn.pv_rendus'])]]),
    systeme: (m) => (m === 'swn/pnj' ? CTX : r.systeme(m)),
  };
}
const venu = (cle: string, amorce: AmorcePnj, nom = 'PNJ') => ({ cle, genre: 'swn/pnj', nom, portee: 'seance' as const, source: null, amorce });
const ESPACE_G = 'entite:c1.gardes';
const ESPACE_R = 'entite:pnj.rhea';
/** A session with a squad of four guards, and their chief, a participant apart. */
function partie(duel?: Partial<ModuleSeance>, amorceRhea: Partial<AmorcePnj> = {}): Partie {
  const p = new Partie(regles(duel));
  p.jouer(p.socle('ouvrir'), {}, { apport: [venu('c1.gardes', { profil: 'gardes', nom: 'Gardes A' }, 'Gardes A'), venu('pnj.rhea', { profil: 'rhea', ...amorceRhea }, 'Rhea Maddox')] });
  return p;
}
const cmd = (nom: string, donnees: object, espace = ESPACE_G) => ({ sorte: `swn/pnj:${nom}`, donnees, espace });
const pv = (p: Partie, espace = ESPACE_G) => Object.values(p.etat<EtatPnj>(espace).membres).map((m) => m.pv);

test('le module tient son contrat', () => {
  assert.deepEqual(verifierModuleSeance(pnj as ModuleSeance), []);
  assert.ok(MODULES_ESSAI.duel);
});

test('à l\'entrée : le profil est résolu et figé, l\'arme a ses dés, chaque membre a ses PV', () => {
  const e = partie().etat<EtatPnj>(ESPACE_G);
  assert.deepEqual(e.source, { profil: 'gardes', version: 3, catalogue: '4.2' });
  assert.deepEqual(e.membres, { m1: { pv: 5, fuite: false }, m2: { pv: 5, fuite: false }, m3: { pv: 5, fuite: false }, m4: { pv: 5, fuite: false } });
  assert.equal(e.derive.pv_max, 5);
  assert.equal(e.camp, 'ennemi');
  assert.equal(e.nom, 'Gardes A');
  assert.equal((e.profil.actions.fusil as { degats: string }).degats, '1d10');
  assert.deepEqual(e.reperes, {}, 'une escouade n\'a pas d\'état durable');
  assert.deepEqual(schemaEtatPnj.parse(e), e);
});

test('un coup va au premier debout, l\'excès est perdu, il ne passe pas au suivant', () => {
  const p = partie();
  const id = p.jouer(cmd('pv', { delta: -8 }));
  assert.deepEqual(pv(p), [0, 5, 5, 5]);
  assert.deepEqual(p.ligne(id).entree.mesures, [{ nom: 'swn.pv_perdus', valeur: 5, cible: 'c1.gardes', ecart: 0 }]);
  p.jouer(cmd('pv', { delta: -2 }));
  p.jouer(cmd('pv', { delta: -2 }));
  assert.deepEqual(pv(p), [0, 1, 5, 5]);
  p.jouer(cmd('pv', { delta: -9, membre: 'm4' }));
  assert.deepEqual(pv(p), [0, 1, 5, 0]);
  p.annuler(id);
  assert.deepEqual(pv(p), [5, 1, 5, 0]);
});

test('le chef est à part : un coup sur l\'escouade ne le touche pas', () => {
  const p = partie();
  for (let i = 0; i < 4; i++) p.jouer(cmd('pv', { delta: -20 }));
  assert.deepEqual([pv(p), pv(p, ESPACE_R)], [[0, 0, 0, 0], [14]]);
  assert.equal(p.refus(cmd('pv', { delta: -1 })), 'personne_debout');
});

test('un membre en fuite n\'est plus debout : ni touché le premier, ni soigné sans le nommer', () => {
  const p = partie();
  p.jouer(cmd('pv', { delta: -3 }));
  p.jouer(cmd('fuite', { membre: 'm1', en_fuite: true }));
  p.jouer(cmd('pv', { delta: -1 }));
  assert.deepEqual(pv(p), [2, 4, 5, 5]);
  p.jouer(cmd('pv', { delta: 9 }));
  assert.deepEqual(pv(p), [2, 5, 5, 5]);
  assert.equal(p.refus(cmd('pv', { delta: 1 })), 'rien_a_soigner');
  p.jouer(cmd('pv', { delta: 1, membre: 'm1' }));
  assert.deepEqual(pv(p), [3, 5, 5, 5]);
  p.jouer(cmd('fuite', { en_fuite: true }));
  assert.deepEqual(debout(p.etat<EtatPnj>(ESPACE_G)), []);
  p.jouer(cmd('fuite', { en_fuite: false }));
  assert.equal(debout(p.etat<EtatPnj>(ESPACE_G)).length, 4);
});

test('un soin va au premier blessé debout, puis au premier à terre', () => {
  const p = partie();
  p.jouer(cmd('pv', { delta: -5 }));
  p.jouer(cmd('pv', { delta: -2 }));
  p.jouer(cmd('pv', { delta: 9 }));
  assert.deepEqual(pv(p), [0, 5, 5, 5]);
  const id = p.jouer(cmd('pv', { delta: 9 }));
  assert.deepEqual(pv(p), [5, 5, 5, 5]);
  assert.deepEqual(p.ligne(id).entree.mesures, [{ nom: 'swn.pv_rendus', valeur: 5, cible: 'c1.gardes', ecart: 0 }]);
});

test('une réserve qui absorbe prend les dégâts avant les PV : deux écarts, et la mesure ne compte que les PV', () => {
  const p = partie();
  const id = p.jouer(cmd('pv', { delta: -9 }, ESPACE_R));
  const e = p.etat<EtatPnj>(ESPACE_R);
  assert.deepEqual([e.ressources.ecran!.reste, e.membres.m1!.pv], [0, 11]);
  const { ecarts, mesures } = p.ligne(id).entree;
  assert.deepEqual(ecarts.map((x) => x.chemin), ['/ressources/ecran/reste', '/membres/m1/pv']);
  assert.deepEqual(mesures, [{ nom: 'swn.pv_perdus', valeur: 3, cible: 'pnj.rhea', ecart: 1 }]);
  const q = partie();
  const seul = q.jouer(cmd('pv', { delta: -4 }, ESPACE_R));
  assert.deepEqual(q.ligne(seul).entree.mesures, []);
  assert.deepEqual([q.etat<EtatPnj>(ESPACE_R).ressources.ecran!.reste, pv(q, ESPACE_R)[0]], [2, 14]);
});

test('changer les DV déplace le maximum : 4 sur 14 à 3 DV donne 8 sur 18 à 4 DV, un blessé garde 1 PV, un mort reste mort', () => {
  const p = partie();
  p.jouer(cmd('ressource', { cle: 'ecran', delta: -6 }, ESPACE_R));
  p.jouer(cmd('pv', { delta: -10 }, ESPACE_R));
  p.jouer(cmd('regler', { dv: 4 }, ESPACE_R));
  const e = p.etat<EtatPnj>(ESPACE_R);
  assert.deepEqual([e.membres.m1!.pv, e.derive.pv_max, profilEnJeu(e).dv], [8, 18, 4]);
  p.jouer(cmd('regler', { dv: 1 }, ESPACE_R));
  assert.deepEqual([pv(p, ESPACE_R)[0], p.etat<EtatPnj>(ESPACE_R).derive.pv_max], [1, 5]);
  p.jouer(cmd('pv', { delta: -5 }));
  p.jouer(cmd('regler', { dv: 2 }));
  assert.deepEqual(pv(p), [0, 9, 9, 9]);
});

test('comme au départ : CA, armes, objets, DV et bonus reviennent, pas les PV perdus ; annuler rend les réglages', () => {
  const p = partie();
  p.jouer(cmd('pv', { delta: -7 }));
  p.jouer(cmd('regler', { ca: 16, dv: 2, bonus_degats: 4, toucher: 6, moral: null, competence: 3 }));
  p.jouer(cmd('arme', { cle: 'fusil', arme: null }));
  p.jouer(cmd('arme', { cle: 'lance', arme: { nom: 'Lance', degats: '2d8' } }));
  p.jouer(cmd('objet', { cle: 'badge', objet: { nom: 'Badge', qte: 2 } }));
  const regle = p.etat<EtatPnj>(ESPACE_G);
  const jeu = profilEnJeu(regle);
  assert.deepEqual([jeu.ca, jeu.dv, jeu.bonus_degats, jeu.attaque, jeu.moral, jeu.competence], [16, 2, 4, 6, null, 3]);
  assert.deepEqual(jeu.actions.map((a) => a.cle), ['matraque', 'lance']);
  assert.deepEqual(pv(p), [0, 9, 9, 9]);
  const id = p.jouer(cmd('comme_au_depart', {}));
  const e = p.etat<EtatPnj>(ESPACE_G);
  assert.deepEqual([e.reglages, e.armes, e.objets, e.derive.pv_max, pv(p)], [{}, {}, {}, 5, [0, 5, 5, 5]]);
  assert.deepEqual(profilEnJeu(e).actions.map((a) => a.cle), ['fusil', 'matraque']);
  p.annuler(id);
  assert.deepEqual(p.etat<EtatPnj>(ESPACE_G), regle);
});

test('une arme donnée garde ses propres dés : le bonus du combattant n\'y est pas additionné', () => {
  const p = partie();
  p.jouer(cmd('arme', { cle: 'fusil', arme: { nom: 'Vieux fusil', degats: '1d8+1', fois: 2 } }));
  p.jouer(cmd('arme', { cle: 'lance', arme: { nom: 'Lance', degats: '2d8', toucher: 4 } }));
  const jeu = profilEnJeu(p.etat<EtatPnj>(ESPACE_G));
  assert.deepEqual(jeu.actions.map((a) => [a.cle, a.nom, 'degats' in a ? a.degats : null, 'fois' in a ? a.fois : null, 'toucher' in a ? a.toucher : null]), [
    ['fusil', 'Vieux fusil', '1d8+1', 2, null], ['matraque', 'Matraque', '1d4', 1, 3], ['lance', 'Lance', '2d8', 1, 4],
  ]);
  assert.equal(jeu.bonus_degats, 2);
  p.jouer(cmd('arme', { cle: 'lance', arme: null }));
  assert.equal('lance' in p.etat<EtatPnj>(ESPACE_G).armes, false);
  assert.equal(p.refus(cmd('arme', { cle: 'lance', arme: null })), 'arme_inconnue');
  assert.equal(p.refus(cmd('arme', { cle: 'onde', arme: null }, ESPACE_R)), 'pas_une_arme');
  assert.equal(p.refus(cmd('objet', { cle: 'rien', objet: null })), 'objet_inconnu');
});

test('l\'Effort s\'engage et revient d\'où il est ; ce qui est dépensé au-delà est refusé', () => {
  const p = partie();
  const effort = () => p.etat<EtatPnj>(ESPACE_R).ressources.effort;
  p.jouer(cmd('ressource', { cle: 'effort', delta: -2, engagement: 'scene' }, ESPACE_R));
  p.jouer(cmd('ressource', { cle: 'effort', delta: -1, engagement: 'jour' }, ESPACE_R));
  assert.deepEqual(effort(), { reste: 0, max: 3, engage: { maintenu: 0, scene: 2, jour: 1 } });
  assert.equal(p.refus(cmd('ressource', { cle: 'effort', delta: -1 }, ESPACE_R)), 'ressource_insuffisante');
  p.jouer(cmd('ressource', { cle: 'effort', delta: 5, engagement: 'scene' }, ESPACE_R));
  assert.deepEqual(effort(), { reste: 2, max: 3, engage: { maintenu: 0, scene: 0, jour: 1 } });
  assert.equal(p.refus(cmd('ressource', { cle: 'effort', delta: 1 }, ESPACE_R)), 'ressource_pleine');
  assert.equal(p.refus(cmd('ressource', { cle: 'ecran', delta: -1, engagement: 'scene' }, ESPACE_R)), 'engagement_sans_effort');
  assert.equal(p.refus(cmd('ressource', { cle: 'mana', delta: -1 }, ESPACE_R)), 'ressource_inconnue');
});

test('après un changement de scène, rendre l\'Effort de la scène est proposé, jamais fait seul', () => {
  const lire = (e: EtatPnj, scene: string) => ({
    etat: (x: string) => (x === 'fil' ? { scene } : e), espaces: () => [], element: () => undefined, participant: () => undefined, systeme: CTX,
  }) as never;
  const r = naissancePnj({ profil: 'rhea' }, CTX);
  assert.ok('etat' in r);
  const e = { ...r.etat, scene_effort: 'quai', ressources: { ...r.etat.ressources, effort: { reste: 0, max: 3, engage: { maintenu: 1, scene: 2, jour: 0 } }, souffle: { reste: 1, max: 2 } } };
  assert.deepEqual(pnj.propositions!(lire(e, 'quai'), ESPACE_R), []);
  const p = pnj.propositions!(lire(e, 'hangar'), ESPACE_R);
  assert.deepEqual(p.map((x) => x.commande), [
    { sorte: 'swn/pnj:ressource', forme: 1, espace: ESPACE_R, donnees: { cle: 'effort', delta: 2, engagement: 'scene' } },
    { sorte: 'swn/pnj:ressource', forme: 1, espace: ESPACE_R, donnees: { cle: 'souffle', delta: 1 } },
  ]);
  for (const x of p) pnj.commandes.ressource!.schema.parse(x.commande.donnees);
});

test('les actions durables : rejoint, mort, une fiche pour un improvisé seulement', () => {
  const p = partie();
  p.jouer(p.socle('participant_ajouter', { ...venu('pnj.inconnu', { profil: { v: 1, espece: 'humain', base: 'gardes', ca: 11 }, nombre: 1, nom: 'Un docker', camp: 'neutre' }), nom: 'Un docker' }));
  const e = p.etat<EtatPnj>('entite:pnj.inconnu');
  assert.deepEqual([e.source, e.profil.ca, e.profil.dv, e.camp, Object.keys(e.membres).length], [null, 11, 1, 'neutre', 1]);
  const durable = (id: string) => p.ligne(id).entree.durables;
  assert.deepEqual(durable(p.jouer(cmd('durable', { action: 'creer_fiche', cle: 'docker', nom: 'Le docker' }, 'entite:pnj.inconnu'))),
    [{ n: 1, participant: 'pnj.inconnu', forme: 1, action: { type: 'creer_fiche', cle: 'docker', nom: 'Le docker' } }]);
  assert.deepEqual(durable(p.jouer(cmd('durable', { action: 'mort', membre: 'm2' }))), [{ n: 1, participant: 'c1.gardes', forme: 1, action: { type: 'mort', membre: 'm2' } }]);
  assert.deepEqual(durable(p.jouer(cmd('durable', { action: 'rejoint' }, ESPACE_R))), [{ n: 1, participant: 'pnj.rhea', forme: 1, action: { type: 'rejoint' } }]);
  assert.equal(p.refus(cmd('durable', { action: 'creer_fiche', cle: 'x', nom: 'X' })), 'deja_un_profil');
  for (const d of [{ action: 'creer_fiche' }, { action: 'rejoint', cle: 'x' }, { action: 'rejoint', membre: 'm1' }]) assert.equal(pnj.commandes.durable!.schema.safeParse(d).success, false);
});

test('un membre gardé hors de son escouade naît seul, avec ce qu\'il lui reste, sans rien prendre aux autres', () => {
  const p = partie();
  p.jouer(cmd('pv', { membre: 'm3', delta: -2 }));
  p.jouer(cmd('objet', { cle: 'badge', objet: { nom: 'Badge', qte: 1 } }));
  p.jouer(cmd('regler', { ca: 11 }));
  const escouade = p.etat<EtatPnj>(ESPACE_G);
  const e = pnj.vide({ membre: 'm3', escouade: 'c1.gardes', etat: escouade }, CTX);
  assert.ok('etat' in pnj.valider(e));
  assert.deepEqual([e.nom, e.membres, e.objets, e.reperes, e.source], ['Gardes A (m3)', { m1: { pv: 3, fuite: false } }, {}, {}, null]);
  assert.equal(profilEnJeu(e).ca, 11, 'ce qui était réglé pour l\'escouade vaut pour lui');
  assert.deepEqual(p.etat<EtatPnj>(ESPACE_G), escouade);
  const absent = pnj.valider(pnj.vide({ membre: 'm9', escouade: 'c1.gardes', etat: escouade }, CTX));
  assert.ok('erreur' in absent && /m9/.test(absent.erreur.raison));
});

test('un départ sans profil connu, ou qui ne se résout pas, refuse l\'entrée avec sa raison', () => {
  const p = partie();
  const entrer = (amorce: AmorcePnj) => p.essayer(p.socle('participant_ajouter', venu('pnj.x', amorce)));
  const r = entrer({ profil: 'personne' });
  assert.ok('refus' in r && r.refus.code === 'etat_invalide' && /« personne »/.test(r.refus.raison));
  const s = entrer({ profil: { v: 1, espece: 'humain' } });
  assert.ok('refus' in s && /dv : requis/.test(s.refus.raison));
});

test('l\'état durable : un PNJ nommé revient blessé, avec ses deux repères par champ', () => {
  const p = partie(undefined, { durable: { pv: 6, ressources: { ecran: 2, disparue: 1 }, objets: { cle: { nom: 'Clé du hangar', qte: 1 } } } });
  const e = p.etat<EtatPnj>(ESPACE_R);
  assert.deepEqual([e.membres.m1!.pv, e.ressources.ecran!.reste, e.ressources.effort!.reste], [6, 2, 3]);
  assert.deepEqual(Object.keys(e.reperes).sort(), champsReportables(e).sort());
  assert.deepEqual(e.reperes['/membres/m1/pv'], { seance: 6, fiche: 6 });
  assert.equal(cheminRepere('/membres/m1/pv'), '/reperes/~1membres~1m1~1pv');
  p.jouer(cmd('objet', { cle: 'cle', objet: null }, ESPACE_R));
  p.jouer(cmd('comme_au_depart', {}, ESPACE_R));
  assert.deepEqual(p.etat<EtatPnj>(ESPACE_R).objets, { cle: { nom: 'Clé du hangar', qte: 1 } });
});

test('le catalogue peut changer après l\'entrée : la séance garde son profil', () => {
  const p = partie();
  const avant = structuredClone(p.etat<EtatPnj>(ESPACE_G).profil);
  (p.regles as { systeme: unknown }).systeme = () => ({});
  p.jouer(cmd('pv', { delta: -1 }));
  assert.deepEqual(p.etat<EtatPnj>(ESPACE_G).profil, avant);
});

test('un déclencheur atteint se propose ; joué, il change les chiffres, la tactique et les actions, puis les réglages du MJ gagnent', () => {
  const p = partie();
  const g = () => p.etat<EtatPnj>(ESPACE_G);
  p.jouer(cmd('pv', { delta: -9 }));
  assert.deepEqual(declencheursAtteints(g()), []);
  p.jouer(cmd('fuite', { membre: 'm2', en_fuite: true }));
  assert.deepEqual(declencheursAtteints(g()), ['debandade'], 'deux debout sur quatre : à la moitié');
  let r = p.etat<EtatPnj>(ESPACE_R);
  assert.deepEqual(profilEnJeu(r).actions.map((a) => a.cle), ['pistolet', 'onde', 'ordre']);
  p.jouer(cmd('pv', { delta: -13 }, ESPACE_R));
  r = p.etat<EtatPnj>(ESPACE_R);
  assert.deepEqual(declencheursAtteints(r), ['aux-abois'], '7 PV sur 14');
  const ecarts = ecartsDeclencheur(r, 'pnj.rhea', 'aux-abois', { round: 2, episode: 'c1' });
  assert.deepEqual(ecarts, [{ espace: ESPACE_R, chemin: '/declenches/aux-abois', g: 'valeur', apres: { ordre: 1, round: 2, episode: 'c1' } }]);
  const joue: EtatPnj = { ...r, declenches: { 'aux-abois': { ordre: 1, round: 2, episode: 'c1' } } };
  assert.deepEqual(declencheursAtteints(joue), []);
  const jeu = profilEnJeu(joue);
  assert.deepEqual([jeu.ca, jeu.tactique, jeu.actions.map((a) => a.cle)], [11, 'Court au hangar.', ['pistolet', 'onde', 'appel']]);
  assert.equal(profilEnJeu({ ...joue, reglages: { ca: 14 } }).ca, 14);
});

test('une action coûte, attend sa recharge, et une limite repart avec le round', () => {
  const r = naissancePnj({ profil: 'rhea' }, CTX);
  assert.ok('etat' in r);
  const e = r.etat;
  const ou = { round: 1, episode: 'c1', scene: 'quai' };
  assert.equal(empechement(e, 'onde', ou), null);
  assert.deepEqual(ecartsAction(e, 'pnj.rhea', 'onde', ou), [
    { espace: ESPACE_R, chemin: '/ressources/effort/reste', g: 'nombre', delta: -2, bornes: [0, { chemin: '/ressources/effort/max' }] },
    { espace: ESPACE_R, chemin: '/ressources/effort/engage/scene', g: 'nombre', delta: 2, bornes: [0, { chemin: '/ressources/effort/max' }] },
    { espace: ESPACE_R, chemin: '/scene_effort', g: 'valeur', apres: 'quai' },
    { espace: ESPACE_R, chemin: '/usages/onde', g: 'valeur', apres: { n: 1, ...ou, recharge: true } },
  ]);
  assert.equal(empechement({ ...e, usages: { onde: { n: 1, recharge: true } } }, 'onde', ou)?.code, 'action_en_recharge');
  assert.equal(empechement({ ...e, ressources: { ...e.ressources, effort: { reste: 1, max: 3, engage: { maintenu: 0, scene: 2, jour: 0 } } } }, 'onde', ou)?.code, 'ressource_insuffisante');
  assert.equal(empechement(e, 'appel', ou)?.code, 'action_indisponible');
  const servi = { ...e, usages: { ordre: { n: 1, ...ou } } };
  assert.equal(empechement(servi, 'ordre', ou)?.code, 'action_epuisee');
  assert.equal(empechement(servi, 'ordre', { ...ou, round: 2 }), null);
  assert.equal(empechement(servi, 'ordre', { ...ou, episode: 'c2' }), null);
});

test('un épisode règle un PNJ déjà dans la séance, et le touche, par les chemins que le module ouvre ; annuler sa création rend tout', () => {
  const p = partie({
    naitre: (l) => {
      const e = l.etat<EtatPnj>(ESPACE_R)!;
      const c = coup(e, 'pnj.rhea', 7)!;
      return {
        etat: { tour: 0, main: null, coups: {}, lignes: { 'pnj.rhea': 'portrait' } } as never, titre: 'Le hangar', participants: [], deja: ['pnj.rhea'],
        ecarts: [...ecartsReglages(e, 'pnj.rhea', { dv: 4, ca: 17, tactique: 'Attend.' }), ...c.ecarts,
          ...ecartsDeclencheur(e, 'pnj.rhea', 'aux-abois', { episode: 'quai' }), ...ecartsAction(e, 'pnj.rhea', 'onde', { episode: 'quai', scene: 's' })],
      };
    },
  });
  const avant = p.etat<EtatPnj>(ESPACE_R);
  const id = p.jouer(p.socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' }));
  const e = p.etat<EtatPnj>(ESPACE_R);
  assert.deepEqual([e.membres.m1!.pv, e.derive.pv_max, e.ressources.ecran!.reste, profilEnJeu(e).ca, profilEnJeu(e).tactique], [17, 18, 0, 17, 'Attend.']);
  p.annuler(id);
  assert.deepEqual(p.etat<EtatPnj>(ESPACE_R), avant);
});

test('le MJ corrige un champ à la main, PV compris', () => {
  const p = partie();
  p.jouer(p.socle('corriger', { espace: ESPACE_G, chemin: '/membres/m2/pv', delta: -3 }));
  p.jouer(p.socle('corriger', { espace: ESPACE_G, chemin: '/nom', valeur: 'Gardes du quai' }));
  assert.deepEqual([pv(p), p.etat<EtatPnj>(ESPACE_G).nom], [[5, 2, 5, 5], 'Gardes du quai']);
});

test('les phrases du journal nomment qui, sans rien inventer pour un inconnu', () => {
  const p = partie();
  const dire = (id: string, noms = { 'c1.gardes': 'Gardes A', 'pnj.rhea': 'Rhea' }) => direPnj(p.ligne(id).entree.dit!, noms);
  assert.equal(dire(p.jouer(cmd('pv', { delta: -8 }))), 'Gardes A : 5 PV perdus, hors de combat.');
  assert.equal(dire(p.jouer(cmd('pv', { delta: -7 }, ESPACE_R))), 'Rhea : 1 PV perdu, 6 absorbés.');
  assert.equal(dire(p.jouer(cmd('fuite', { membre: 'm2', en_fuite: true }))), 'Gardes A : 1 membre en fuite.');
  assert.equal(dire(p.jouer(cmd('regler', { ca: 12, moral: null }))), 'Gardes A : CA 12, moral jamais testé.');
  assert.equal(dire(p.jouer(cmd('camp', { camp: 'allie' })), {} as never), 'Le PNJ est avec l\'équipage.');
  const id = p.jouer(cmd('camp', { camp: 'neutre' }));
  assert.equal(p.ligne(id).public ?? null, null, 'rien d\'un PNJ ne part aux joueurs');
});

test('la séance d\'exemple porte la forme de l\'état et ce que le module décide', () => {
  const { paquet } = SEANCE_EXEMPLE;
  const docs = Object.entries(paquet.etats).filter(([, d]) => d.module === 'swn/pnj');
  assert.equal(docs.length, 2);
  for (const [espace, d] of docs) for (const etat of [d.depart, d.etat]) assert.deepEqual(schemaEtatPnj.parse(etat), etat, espace);
  const lignes = paquet.journal.entrees.filter((l) => l.entree.sorte.startsWith('swn/pnj:'));
  assert.deepEqual(lignes.map((l) => l.entree.sorte), ['swn/pnj:pv', 'swn/pnj:fuite']);
  for (const { entree } of lignes) {
    const { espace } = entree.ecarts[0]!;
    // What stood before each: Rhea was untouched, one of the guards had fallen.
    const avant = structuredClone(paquet.etats[espace]!.depart) as EtatPnj;
    if (entree.sorte === 'swn/pnj:fuite') avant.membres.m1!.pv = 0;
    const d = pnj.decider({ etat: () => avant } as never, { ...entree, espace } as never, null as never);
    assert.ok('entrees' in d, entree.sorte);
    const [e] = d.entrees;
    assert.deepEqual({ ecarts: e!.ecarts, dit: e!.dit, mesures: e!.mesures }, { ecarts: entree.ecarts, dit: entree.dit, mesures: entree.mesures });
    const ligne = SEANCE_EXEMPLE.lignes.find((l) => !('illisible' in l) && l.entree.id === entree.id) as { phrase: string; noms: Record<string, string> };
    assert.equal(pnj.dire(entree.dit!, ligne.noms), ligne.phrase);
  }
});
