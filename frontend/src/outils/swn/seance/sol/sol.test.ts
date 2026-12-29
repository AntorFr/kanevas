// The fights on the ground as the screen reads and plays them: the example session, its real module, the real engine of the page. Every
// gesture goes through the commands the screen builds, and the journal it sends them by. The dice are given by the test.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { egalites, espacesARemettre, tousDansLOrdre } from '../../../../../../src/outils/swn/seance/sol';
import type { CommandeEnvoyee, Hasard } from '../../../../../../src/outils/table/seance/contrat';
import { journalDe } from '../../../table/seance/journal/tenue';
import { CONTEXTE_ESSAI } from '../entites/essai-entites';
import type { Monde } from '../entites/lecture';
import { surEntite } from '../entites/gestes';
import { CONTEXTE_REPONSE, avecContexte, jouerSol } from './essai-sol';
import { gestesDe, surSocle, surSol } from './gestes';
import {
  aRegleDeNouveau, actionsDe, armesAuCatalogue, cleDeLigne, cleLibre, degatsEcrits, armesDuPj, bandeDe, capacitesDuPj, ciblesDe, combatsDe, combattantDe, espaceDe, etatSol, ficheDuPj, grenadesDuPj, improviser, lectureDe, ligneDeCloture, ligneDuReglement, montrableDe,
  moralDuJournal, ouvrirRencontre, propositionsDe, reponsesDe, roundsDuJournal, suivantDe, tirsARegler, type Profils,
} from './lecture';
import { combatEnCours, combatsRetires, tousLesCombats } from './liste-combats';
import { profilsLus } from './profils';
import { pnjEnCombat } from '../../../../../../src/outils/swn/seance/sol';

const PROFILS: Profils = { 'gardes-du-relais': { nom: 'Gardes du relais' }, 'rhea-maddox': { nom: 'Rhea Maddox' } };
const [ILSE, DORIAN, MINA, TEO] = ['pj.ilse-varn', 'pj.dorian-hale', 'pj.mina-ostrow', 'pj.teo-brandt'] as const;
const RHEA = 'pnj.rhea-maddox';

/** The dice of a test: those it queues, in order, then the middle of each die. */
function des() {
  const file: number[] = [];
  let n = 0;
  const hasard: Hasard = { reel: () => file.shift() ?? 0.5, cle: () => `essai${String(n += 1).padStart(11, '0')}` };
  return { hasard, donner: (...jets: [valeur: number, faces: number][]) => { file.push(...jets.map(([v, f]) => (v - 0.5) / f)); }, vide: () => file.length === 0 };
}
/** The session, its scene « relais » in play, and what the screen reads of it after each gesture. */
async function table(reponse = false, ctx = reponse ? CONTEXTE_REPONSE : CONTEXTE_ESSAI) {
  const d = des();
  const { acces, depot } = jouerSol(S.paquet, S.bail, { hasard: d.hasard, ...(ctx === CONTEXTE_ESSAI ? {} : { retoucher: avecContexte(ctx) }) });
  const tenue = journalDe(acces);
  const arreter = tenue.abonner(() => {});
  const g = gestesDe(tenue);
  const preparation = await acces.lirePreparation();
  const monde = async (): Promise<Monde> => ({ fil: (await acces.lireFil()).etat, preparation, etats: await acces.lireEtats(), ctx });
  const jouer = async (...c: CommandeEnvoyee[]): Promise<Monde> => {
    const ok = await g.faire(...c);
    const b = tenue.lire().bandeau;
    assert.ok(ok, `refused: ${JSON.stringify(c)} ${b?.genre === 'echec' ? JSON.stringify(b) : ''}`);
    return monde();
  };
  await jouer({ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'relais', mise_en_place: 'tout' } });
  return { acces, depot, tenue, g, d, monde, jouer, arreter };
}
type Table = Awaited<ReturnType<typeof table>>;
const lire = (m: Monde, episode: string) => { const etat = etatSol(m, episode)!; const l = lectureDe(m, PROFILS); return { etat, l, qui: (cle: string) => combattantDe(m, l, etat, cle) }; };

/** The fight of the relay, opened from the list and prepared: Ilse 7, Dorian 5, Mina 5, Teo stays out. */
async function preparer(t: Table) {
  const { episode, commande } = ouvrirRencontre(await t.monde(), 'embuscade-au-relais');
  let m = await t.jouer(commande);
  const gardes = Object.keys(etatSol(m, episode)!.lignes).find((c) => c.includes('garde'))!;
  const s = (nom: string, donnees = {}, plus = {}) => surSol(episode, nom, donnees, plus);
  await t.jouer(s('presence', { qui: TEO, present: false }));
  await t.jouer(s('initiative', { qui: ILSE, de: 6 }));
  await t.jouer(s('initiative', { qui: DORIAN, de: 4 }));
  m = await t.jouer(s('initiative', { qui: MINA, de: 5 }));
  return { episode, gardes, s, m };
}
async function debuter(t: Table) {
  const p = await preparer(t);
  t.d.donner([3, 8], [2, 8]);
  const m = await t.jouer(p.s('debuter'));
  return { ...p, m };
}

test('la liste : les rencontres de la scène en cours d’abord, avec qui est en face, et celle qui est finie se rejoue sous une clé neuve', async () => {
  const t = await table();
  const m = await t.monde();
  const [premier] = combatsDe(m, PROFILS);
  assert.deepEqual([premier!.element, premier!.ici, premier!.statut, premier!.scene?.cle], ['embuscade-au-relais', true, 'fini', 'relais']);
  assert.deepEqual(premier!.adversaires.map((a) => [a.nom, a.nombre, a.camp]).sort(), [['Gardes du relais', 4, 'ennemi'], ['Rhea Maddox', 1, 'ennemi']]);
  const { episode } = await preparer(t);
  assert.equal(episode, 'embuscade-au-relais.2');
  const apres = combatsDe(await t.monde(), PROFILS);
  assert.deepEqual([apres.filter((c) => c.element === 'embuscade-au-relais').length, apres[0]!.episode, apres[0]!.statut], [1, episode, 'preparation'], 'one line, the last time it was opened');
  t.arreter();
});

test('renommer et retirer un combat : la liste suit, « Nouveau combat » le rend, et chaque geste se défait par le bandeau', async () => {
  const t = await table();
  const CLE = 'embuscade-au-relais';
  const ranger = (nom: 'episode_renommer' | 'episode_retirer', donnees: object): CommandeEnvoyee => ({ sorte: `table/fil:${nom}`, forme: 1, donnees: { cle: CLE, ...donnees } });
  const { rangement: _, ...ancien } = (await t.monde()).fil;
  assert.equal(_, undefined, 'the example was opened before the list could be tidied: the first gesture lays its place');
  assert.ok(ancien);
  let m = await t.jouer(ranger('episode_renommer', { titre: 'La souricière' }));
  assert.equal(tousLesCombats(m, PROFILS).find((c) => c.element === CLE)!.titre, 'La souricière');
  m = await t.jouer(ouvrirRencontre(m, CLE).commande);
  assert.equal(tousLesCombats(m, PROFILS).find((c) => c.element === CLE)!.titre, 'La souricière', 'played anew, it keeps the name given');
  const combien = tousLesCombats(m, PROFILS).length;
  m = await t.jouer(ranger('episode_retirer', { retire: true }));
  assert.equal(tousLesCombats(m, PROFILS).length, combien - 1);
  assert.deepEqual(combatsRetires(m, PROFILS).map((c) => c.titre), ['La souricière']);
  assert.equal(combatEnCours(tousLesCombats(m, PROFILS)), null);
  const b = t.tenue.lire().bandeau;
  assert.ok(b?.genre === 'fait');
  assert.equal(await t.tenue.annuler(b.visee.id), true);
  m = await t.monde();
  assert.deepEqual([tousLesCombats(m, PROFILS).length, combatsRetires(m, PROFILS)], [combien, []]);
  t.arreter();
});

test('jamais ouverte, une rencontre se lit dans la préparation, avec les noms des profils ; l’élément seul suffit à l’ouvrir', async () => {
  const t = await table();
  const m = await t.monde();
  const neuf: Monde = { ...m, fil: { ...m.fil, episodes: {} }, etats: {} };
  const [x] = combatsDe(neuf, PROFILS);
  assert.deepEqual([x!.statut, x!.episode, x!.adversaires.map((a) => a.nom)], ['prepare', null, ['Gardes du relais', 'Rhea Maddox']]);
  assert.equal(ouvrirRencontre(neuf, 'embuscade-au-relais').episode, 'embuscade-au-relais');
  assert.deepEqual(combatsDe(neuf)[0]!.adversaires.map((a) => a.nom), ['Gardes du relais', 'Rhea Maddox'], 'without the catalogue, a key reads as a name');
  t.arreter();
});

test('un combat improvisé : un nom, la scène en cours, les personnages y sont ; on y fait entrer un groupe d’un profil, puis on le règle et on le retire', async () => {
  const t = await table();
  const { episode, commande } = improviser(await t.monde(), 'Dans la coursive', () => 0.25);
  assert.match(episode, /^e-[0-9a-z]{6}$/);
  let m = await t.jouer(commande);
  assert.deepEqual([m.fil.episodes[episode]!.scene, Object.keys(etatSol(m, episode)!.lignes).length], ['relais', 4]);
  assert.equal(cleDeLigne('Gardes_du relais'), 'gardes-du-relais');
  m = await t.jouer(surSol(episode, 'composer', { ajouter: [{ cle: cleDeLigne('gardes-du-relais'), profil: 'gardes-du-relais', camp: 'ennemi', vue: 'cache', nombre: 3 }] }));
  const { etat } = lire(m, episode);
  const groupe = Object.keys(etat.lignes).find((c) => !c.startsWith('pj.'))!;
  assert.equal(lire(m, episode).qui(groupe).effectif, 3, 'one line, three members');
  m = await t.jouer(surSol(episode, 'effectif', { ligne: groupe, delta: 2 }));
  assert.equal(lire(m, episode).qui(groupe).effectif, 5);
  m = await t.jouer(surEntite('swn/pnj', 'camp', groupe, { camp: 'allie' }), surSol(episode, 'vue', { qui: groupe, vue: 'silhouette' }));
  assert.deepEqual([lire(m, episode).qui(groupe).camp, lire(m, episode).qui(groupe).vue], ['allie', 'silhouette']);
  m = await t.jouer(surSol(episode, 'presence', { qui: groupe, present: false }));
  assert.ok(!tousDansLOrdre(lectureDe(m), etatSol(m, episode)!).includes(groupe));
  t.arreter();
});

test('les initiatives : le bonus s’ajoute au dé, une égalité se départage à la main, et l’ordre se lit en bande', async () => {
  const t = await table();
  const { episode, gardes, s, m } = await preparer(t);
  const { l, etat, qui } = lire(m, episode);
  assert.equal(qui(ILSE).init, 6 + qui(ILSE).initBonus);
  assert.match(qui(DORIAN).initDite, /^dé 4/);
  assert.equal(qui(gardes).initDite, '1d8');
  const [tie] = egalites(l, etat);
  assert.deepEqual([...tie!.cles].sort(), [DORIAN, MINA], 'Dorian 4 +1 and Mina 5 +0');
  const apres = await t.jouer(s('departager', { init: tie!.init, ordre: [MINA, DORIAN] }));
  assert.ok(egalites(lectureDe(apres), etatSol(apres, episode)!)[0]!.tranche);
  t.d.donner([8, 8], [1, 8]);
  const debut = await t.jouer(s('debuter'));
  const b = bandeDe(lectureDe(debut), etatSol(debut, episode)!);
  assert.deepEqual([b.ceRound.filter((c) => c.startsWith('pj.')), b.prochain, b.vaincus], [[ILSE, MINA, DORIAN], [], []]);
  t.arreter();
});

test('le tour passe par sa touche seule : la bande tourne, un groupe à terre n’a plus de tour, et deux touches ne sautent personne', async () => {
  const t = await table();
  const { episode, gardes, s, m } = await debuter(t);
  const { etat, l } = lire(m, episode);
  assert.equal(etat.courant, ILSE);
  const apres = suivantDe(l, etat)!;
  const [a, b] = await Promise.all([t.g.faire(s('suivant', { depuis_pas: etat.pas })), t.g.faire(s('suivant', { depuis_pas: etat.pas }))]);
  assert.deepEqual([a, b], [true, false], 'the same gesture on its way is dropped');
  let suite = await t.monde();
  assert.equal(etatSol(suite, episode)!.courant, apres);
  assert.deepEqual(bandeDe(lectureDe(suite), etatSol(suite, episode)!).prochain, [ILSE]);
  suite = await t.jouer(...['m1', 'm2', 'm3', 'm4'].map((membre) => surEntite('swn/pnj', 'pv', gardes, { membre, delta: -99 })));
  const lu = lire(suite, episode);
  assert.ok(lu.qui(gardes).hors);
  assert.deepEqual(bandeDe(lu.l, lu.etat).vaincus, [gardes]);
  suite = await t.jouer(s('donner_la_main', { a: ILSE }));
  assert.equal(etatSol(suite, episode)!.courant, ILSE);
  t.arreter();
});

test('l’attaque d’une escouade : un seul jeton, un dé par membre debout, le 20 naturel double les dés ; rien ne s’applique avant le MJ', async () => {
  const t = await table();
  const { episode, gardes, s } = await debuter(t);
  await t.jouer(surEntite('swn/pnj', 'pv', gardes, { membre: 'm1', delta: -99 }));
  t.d.donner([20, 20], [4, 10], [7, 20], [3, 10], [12, 20], [9, 10]);
  let m = await t.jouer(s('attaquer', { de: gardes, arme: 'fusil' }));
  const [groupe] = tirsARegler(etatSol(m, episode)!);
  assert.deepEqual(groupe!.tirs.map((x) => [x.tir.membre, x.tir.naturel]), [['m2', 20], ['m3', 7], ['m4', 12]]);
  assert.equal(groupe!.tirs[1]!.tir.degats! < groupe!.tirs[0]!.tir.degats!, true);
  const avant = lire(m, episode).qui(DORIAN).pv;
  assert.equal(avant, (await t.monde()).etats[`entite:${DORIAN}`] ? lire(await t.monde(), episode).qui(DORIAN).pv : -1, 'nobody lost anything');
  const [un, deux] = groupe!.tirs;
  m = await t.jouer(s('regler', { tir: un!.cle, sur: { qui: DORIAN } }));
  assert.equal(lire(m, episode).qui(DORIAN).pv, Math.max(0, avant - un!.tir.degats!));
  // « Changer »: the same shot goes to someone else, and the first one gets everything back.
  const reglement = etatSol(m, episode)!.tirs[un!.cle]!.regle!.cle;
  const ligne = ligneDuReglement(t.tenue.lire().journal, reglement)!;
  m = await t.jouer(s('regler', { tir: un!.cle, rate: true }, { remplace: ligne.entree.id }));
  assert.equal(lire(m, episode).qui(DORIAN).pv, avant);
  m = await t.jouer(s('regler', { tir: deux!.cle, rate: true }));
  assert.equal(tirsARegler(etatSol(m, episode)!)[0]!.tirs.length, 1);
  t.arreter();
});

test('le tir d’un joueur : l’arme ouvre le tir, le montant et la cible se disent dans l’ordre qu’on veut, le premier debout encaisse, l’excès est perdu', async () => {
  const t = await table();
  const { episode, gardes, s, m } = await debuter(t);
  const { fiche, etat } = ficheDuPj(m, DORIAN)!;
  const arme = armesDuPj(m, fiche!)[0]!;
  assert.equal(arme.prete, true);
  assert.deepEqual(capacitesDuPj(m, etat, fiche!).map((c) => c.cle), ['rate-touche']);
  let apres = await t.jouer(s('tir_joueur', { arme: arme.nom }, { pour: DORIAN }));
  const { cle: tir, tir: ouvert } = tirsARegler(etatSol(apres, episode)!)[0]!.tirs[0]!;
  assert.deepEqual([ouvert.toucher, ouvert.degats], [null, null], 'the dice are the player’s');
  const { qui } = lire(apres, episode);
  const pv = qui(gardes).membres[0]!.pv;
  apres = await t.jouer(s('regler', { tir, sur: { qui: gardes }, degats: pv + 5 }));
  const apresCoup = lire(apres, episode).qui(gardes);
  assert.deepEqual([apresCoup.membres[0]!.pv, apresCoup.membres[1]!.pv, apresCoup.debout], [0, pv, 3]);
  // Two rolls of the app in one gesture: the damage, then who takes it.
  apres = await t.jouer(s('tir_joueur', { arme: arme.nom }, { pour: DORIAN }));
  const autre = tirsARegler(etatSol(apres, episode)!)[0]!.tirs[0]!.cle;
  await t.jouer(s('tir_completer', { tir: autre, toucher: 'lancer' }));
  apres = await t.jouer(s('tir_completer', { tir: autre, degats: 'lancer' }), s('regler', { tir: autre, sur: { qui: RHEA } }));
  assert.equal(etatSol(apres, episode)!.tirs[autre]!.regle!.sur, RHEA);
  const tous = tousDansLOrdre(lectureDe(apres), etatSol(apres, episode)!).map(lire(apres, episode).qui);
  assert.equal(ciblesDe(tous, DORIAN)[0]!.camp, 'ennemi');
  assert.equal(ciblesDe(tous, gardes).at(-1)!.cle, gardes, 'one’s own group last, never out of reach');
  assert.ok(tous.every((x) => !x.cle.startsWith('vaisseau.')), 'never a ship');
  t.arreter();
});

test('les PV à la main, des soins, une fuite, et tout se défait d’un geste', async () => {
  const t = await table();
  const { episode, gardes } = await debuter(t);
  let m = await t.jouer(surEntite('swn/pj', 'pv', ILSE, { delta: -5 }));
  const bas = lire(m, episode).qui(ILSE).pv;
  m = await t.jouer(surEntite('swn/pj', 'pv', ILSE, { delta: 2 }));
  assert.equal(lire(m, episode).qui(ILSE).pv, bas + 2);
  m = await t.jouer(surEntite('swn/pnj', 'fuite', gardes, { membre: 'm2', en_fuite: true }));
  assert.equal(lire(m, episode).qui(gardes).debout, 3);
  const b = t.tenue.lire().bandeau;
  assert.ok(b && b.genre !== 'echec', 'the shell offers to take it back');
  await t.tenue.annuler(b.visee.id!);
  assert.equal(lire(await t.monde(), episode).qui(gardes).debout, 4);
  t.arreter();
});

test('une grenade : on la lance, on dit qui est dedans, l’app jette les sauvegardes des adversaires, le MJ choisit pour chacun', async () => {
  const t = await table();
  const { episode, gardes, s, m } = await debuter(t);
  const [g] = grenadesDuPj(m, ficheDuPj(m, DORIAN)!.etat);
  assert.equal(g!.qte, 2);
  let apres = await t.jouer(s('grenade_lancer', { ligne: g!.ligne, total: 'lancer' }, { pour: DORIAN }));
  assert.equal(grenadesDuPj(apres, ficheDuPj(apres, DORIAN)!.etat)[0]!.qte, 1);
  const attente = Object.keys(etatSol(apres, episode)!.attentes)[0]!;
  await t.jouer(s('grenade_cibles', { attente, a_cote: true }));
  apres = await t.jouer(s('grenade_cibles', { attente, cibles: [{ qui: gardes, membre: 'm1' }, { qui: gardes, membre: 'm2' }, { qui: ILSE }] }));
  const zone = etatSol(apres, episode)!.attentes[attente]!;
  assert.ok(zone.genre === 'grenade' && zone.a_cote && zone.degats !== null);
  assert.deepEqual(zone.cibles.map((c) => c.jet === null), [false, false, true], 'the character rolls at the table');
  assert.equal(lire(apres, episode).qui(gardes).debout, 4, 'nothing is applied yet');
  const avant = lire(apres, episode).qui(ILSE).pv;
  apres = await t.jouer(s('grenade_cibles', { attente, degats: 12 }), s('grenade', { attente, cibles: [{ qui: gardes, membre: 'm1', choix: 'tout' }, { qui: gardes, membre: 'm2', choix: 'rien' }, { qui: ILSE, choix: 'moitie' }] }));
  assert.deepEqual([lire(apres, episode).qui(gardes).debout, avant - lire(apres, episode).qui(ILSE).pv], [3, 6]);
  assert.deepEqual(etatSol(apres, episode)!.attentes, {});
  t.arreter();
});

test('sonné, à couvert, en feu : posés et retirés ; à 0 PV la blessure mortelle est proposée, jamais posée seule', async () => {
  const t = await table();
  const { episode, s } = await debuter(t);
  let m = await t.jouer(s('etat_poser', { sur: MINA, etat: 'sonne' }));
  const nom = Object.keys(etatSol(m, episode)!.etats)[0]!;
  m = await t.jouer(s('etat_retirer', { etat: nom }));
  assert.deepEqual(etatSol(m, episode)!.etats, {});
  m = await t.jouer(surEntite('swn/pj', 'pv', MINA, { delta: -99 }));
  assert.deepEqual(etatSol(m, episode)!.etats, {}, 'the app proposes');
  const p = propositionsDe(lectureDe(m, PROFILS), episode).find((x) => x.cle === `a_terre.${MINA}`)!;
  m = await t.jouer(p.commande);
  assert.equal(Object.values(etatSol(m, episode)!.etats)[0]!.etat, 'a_terre');
  assert.ok(bandeDe(lectureDe(m), etatSol(m, episode)!).ceRound.includes(MINA), 'a character at 0 keeps their place');
  t.arreter();
});

test('le moral : rappelé à la première perte, jeté pour chacun, et « il fuit » est une touche', async () => {
  const t = await table();
  const { episode, gardes } = await debuter(t);
  let m = await t.jouer(surEntite('swn/pnj', 'pv', gardes, { membre: 'm1', delta: -99 }));
  const rappel = propositionsDe(lectureDe(m, PROFILS), episode).find((x) => x.cle === `moral.${gardes}`)!;
  assert.ok(rappel, 'the reminder is there');
  t.d.donner([6, 6], [6, 6], [1, 6], [1, 6], [2, 6], [2, 6]);
  m = await t.jouer(rappel.commande);
  const j = t.tenue.lire().journal;
  const ligne = j.lignes.at(-1)!;
  assert.ok(!('illisible' in ligne));
  assert.deepEqual(moralDuJournal(ligne)!.jets, [{ membre: 'm2', total: 12 }, { membre: 'm3', total: 2 }, { membre: 'm4', total: 4 }]);
  assert.equal(lire(m, episode).qui(gardes).debout, 3, 'nobody runs by themselves');
  assert.equal(roundsDuJournal(j, episode).get(ligne.entree.id), 1);
  t.arreter();
});

test('un renfort prévu : il attend son round, puis il est proposé ; une touche le fait entrer', async () => {
  const t = await table();
  const { episode, s } = await debuter(t);
  let m = await t.jouer(s('composer', { ajouter: [{ cle: 'releve', nom: 'Relève', profil: 'gardes-du-relais', camp: 'ennemi', vue: 'cache', nombre: 2, entre_au_round: 2 }] }));
  const proposee = () => propositionsDe(lectureDe(m, PROFILS), episode).find((x) => x.cle === 'renfort.releve');
  assert.deepEqual([Object.keys(etatSol(m, episode)!.renforts), proposee()], [['releve'], undefined]);
  while (etatSol(m, episode)!.round < 2) m = await t.jouer(s('suivant', { depuis_pas: etatSol(m, episode)!.pas }));
  assert.equal(Object.keys(etatSol(m, episode)!.lignes).some((c) => c.includes('releve')), false, 'nobody enters by themselves');
  m = await t.jouer(proposee()!.commande);
  const cle = Object.keys(etatSol(m, episode)!.lignes).find((c) => c.includes('releve'))!;
  assert.deepEqual([lire(m, episode).qui(cle).effectif, lire(m, episode).qui(cle).init !== null], [2, true]);
  t.arreter();
});

test('la fumée : lancée, elle ne demande pas de cible, ses rounds se règlent à la main, et le round qui passe la ronge', async () => {
  const ctx = structuredClone(CONTEXTE_ESSAI);
  const grenade = Object.values(ctx.personnages.catalogue.natures).flat().find((x) => x.cle === 'grenade')!;
  const { degats: _degats, ...sans } = grenade.donnees as Record<string, unknown>;
  grenade.donnees = { ...sans, grenade: 'fumigene' } as never;
  const t = await table(false, ctx);
  const { episode, s, m: depart } = await debuter(t);
  let m = await t.jouer(s('grenade_lancer', { ligne: grenadesDuPj(depart, ficheDuPj(depart, DORIAN)!.etat)[0]!.ligne, total: 'lancer' }, { pour: DORIAN }));
  assert.deepEqual(etatSol(m, episode)!.attentes, {});
  const [nuage, avant] = Object.entries(etatSol(m, episode)!.nuages)[0]!;
  m = await t.jouer(s('nuage', { nuage, delta: 2 }));
  assert.equal(etatSol(m, episode)!.nuages[nuage]!.rounds, avant.rounds + 2);
  while (etatSol(m, episode)!.round < 2) m = await t.jouer(s('suivant', { depuis_pas: etatSol(m, episode)!.pas }));
  assert.equal(etatSol(m, episode)!.nuages[nuage]!.rounds, avant.rounds + 1);
  t.arreter();
});

test('un membre qu’on garde à part quitte l’escouade : proposé, puis une touche le retire du compte', async () => {
  const t = await table();
  const { episode, gardes } = await debuter(t);
  let m = await t.jouer(surSocle('participant_garder', { cle: gardes, membre: 'm2' }));
  const p = propositionsDe(lectureDe(m, PROFILS), episode).find((x) => x.cle === `detacher.${gardes}.m2`)!;
  assert.ok(p, 'the screen offers it');
  m = await t.jouer(p.commande);
  assert.equal(lire(m, episode).qui(gardes).effectif, 3);
  t.arreter();
});

test('sauvegarde et compétence d’un groupe : un dé par membre debout, ou le seul qu’on touche', async () => {
  const t = await table();
  const { gardes, s } = await debuter(t);
  const resultats = () => { const l = t.tenue.lire().journal.lignes.at(-1)!; assert.ok(!('illisible' in l)); return (l.entree.jets ?? []).length; };
  await t.jouer(s('test', { qui: gardes, genre: 'evasion' }));
  assert.equal(resultats(), 4);
  await t.jouer(s('test', { qui: gardes, genre: 'evasion', membre: 'm3' }));
  assert.equal(resultats(), 1);
  await t.jouer(s('test', { qui: gardes, genre: 'competence' }));
  assert.equal(resultats(), 1, 'the squad rolls its skill once');
  t.arreter();
});

test('une arme écrite à la main : sa formule, et une clé que rien ne porte encore', () => {
  assert.deepEqual([{ nombre: 2, faces: 8, bonus: 3 }, { nombre: 1, faces: 6, bonus: 0 }, { nombre: 1, faces: 4, bonus: -1 }].map(degatsEcrits), ['2d8+3', '1d6', '1d4-1']);
  assert.deepEqual([cleLibre('Épée longue !', []), cleLibre('Épée longue', ['epee-longue', 'epee-longue-2']), cleLibre('???', [])], ['epee-longue', 'epee-longue-3', 'groupe']);
  assert.ok(armesAuCatalogue({ ctx: CONTEXTE_ESSAI }).length > 0);
  assert.ok(armesAuCatalogue({ ctx: CONTEXTE_ESSAI }).every((a) => a.cle !== 'grenade'), 'what is thrown is not a weapon to hold');
});

test('ce qu’un groupe sait faire : ses tirs, ses actions, et pourquoi une action est épuisée', async () => {
  const t = await table();
  const { episode, gardes, s, m } = await debuter(t);
  const ou = { round: 1, episode, scene: 'relais' };
  const de = (x: Monde, cle: string) => actionsDe(pnjEnCombat(lectureDe(x), cle)!, ou);
  assert.deepEqual(de(m, gardes).map((a) => [a.cle, a.attaque, a.toucher]), [['fusil', true, '+1'], ['matraque', true, '+1']]);
  assert.deepEqual(de(m, RHEA).map((a) => [a.nom, a.attaque, a.raison]), [['Pistolet court × 2', true, null], ['Ordre bref', false, null]]);
  const apres = await t.jouer(s('action_pnj', { de: RHEA, action: 'ordre' }));
  assert.match(de(apres, RHEA)[1]!.raison!, /déjà servi/);
  await t.jouer(surEntite('swn/pnj', 'comme_au_depart', RHEA, {}));
  t.arreter();
});

test('remettre le combat au départ : les rounds et les adversaires reviennent, les personnages gardent leurs blessures', async () => {
  const t = await table();
  const { episode, gardes, s } = await debuter(t);
  await t.jouer(surEntite('swn/pnj', 'pv', gardes, { membre: 'm1', delta: -99 }), surEntite('swn/pj', 'pv', ILSE, { delta: -4 }));
  let m = await t.monde();
  const blessee = lire(m, episode).qui(ILSE).pv;
  m = await t.jouer(s('suivant', { depuis_pas: etatSol(m, episode)!.pas }));
  const offerts = espacesARemettre(lectureDe(m), espaceDe(episode));
  assert.deepEqual(offerts.filter((x) => x.espace.startsWith('entite:pj.')).map((x) => x.coche), [false, false, false, false].slice(0, offerts.filter((x) => x.espace.startsWith('entite:pj.')).length));
  m = await t.jouer(surSocle('remettre', { espaces: offerts.filter((x) => x.coche).map((x) => x.espace), repere: 'debut' }));
  const lu = lire(m, episode);
  assert.deepEqual([lu.etat.phase, lu.etat.round, lu.qui(gardes).debout, lu.qui(ILSE).pv, lu.qui(ILSE).init !== null], ['preparation', 0, 4, blessee, true]);
  t.arreter();
});

test('finir, puis rouvrir où il s’était arrêté : la clôture seule est défaite', async () => {
  const t = await table();
  const { episode, s, m } = await debuter(t);
  await t.jouer(s('suivant', { depuis_pas: etatSol(m, episode)!.pas }));
  const courant = etatSol(await t.monde(), episode)!.courant;
  let apres = await t.jouer(surSocle('episode_clore', { cle: episode }));
  assert.equal(combatsDe(apres, PROFILS).find((c) => c.episode === episode)!.statut, 'fini');
  apres = await t.jouer(surSocle('annuler', { cible: ligneDeCloture(t.tenue.lire().journal, episode)!.entree.id }));
  assert.deepEqual([apres.fil.episodes[episode]!.statut, etatSol(apres, episode)!.courant], ['en_cours', courant]);
  t.arreter();
});

test('la tablette tournée : aucun chiffre, aucun nom d’adversaire, et qui est caché n’existe pas', async () => {
  const t = await table();
  const { episode, gardes, s } = await debuter(t);
  await t.jouer(s('vue', { qui: RHEA, vue: 'cache' }));
  let m = await t.jouer(s('donner_la_main', { a: gardes }));
  const dit = (x: Monde) => montrableDe(x, lectureDe(x, PROFILS), etatSol(x, episode)!);
  assert.deepEqual([dit(m).titre, dit(m).qui], ['Les adversaires jouent', { nom: null, media: null }]);
  assert.doesNotMatch(JSON.stringify(dit(m)), /Gardes|Rhea|pnj\.|embuscade|pv|"ca"/i);
  assert.equal(dit(m).suite.length, 3, 'the three characters, not the one who is hidden');
  m = await t.jouer(s('donner_la_main', { a: RHEA }));
  assert.deepEqual([dit(m).titre, dit(m).qui], ['À suivre', null]);
  m = await t.jouer(s('donner_la_main', { a: ILSE }));
  assert.equal(dit(m).titre, 'C’est à Ilse Varn');
  t.arreter();
});

test('la réponse d’un personnage : proposée, jouée ou refusée ; ce qu’elle change s’applique d’une touche, à la place du premier règlement', async () => {
  for (const { relance, rate } of [{ relance: 2, rate: true }, { relance: 20, rate: false }]) {
    const t = await table(true);
    const { episode, gardes, s } = await debuter(t);
    t.d.donner([19, 20], [6, 10]);
    let m = await t.jouer(s('attaquer', { de: gardes, membres: ['m1'], arme: 'fusil' }));
    const tir = tirsARegler(etatSol(m, episode)!)[0]!.tirs[0]!.cle;
    const avant = lire(m, episode).qui(MINA).pv;
    m = await t.jouer(s('regler', { tir, sur: { qui: MINA } }));
    assert.equal(lire(m, episode).qui(MINA).pv, avant - 6);
    const p = propositionsDe(lectureDe(m, PROFILS), episode).find((x) => x.cle.startsWith('reaction.'))!;
    assert.deepEqual([p.commande.pour, p.commande.donnees.tir], [MINA, tir]);
    t.d.donner([relance, 20]);
    m = await t.jouer(p.commande);
    assert.equal(lire(m, episode).qui(MINA).pv, avant - 6, 'nothing moves until the GM applies it');
    const [a] = aRegleDeNouveau(etatSol(m, episode)!);
    const ligne = ligneDuReglement(t.tenue.lire().journal, a!.reglement)!;
    m = await t.jouer(s('regler', a!.donnees, { remplace: ligne.entree.id }));
    assert.equal(lire(m, episode).qui(MINA).pv, rate ? avant : avant - 1, 'missed, or the least a shot does');
    assert.deepEqual(aRegleDeNouveau(etatSol(m, episode)!), [], 'asked once');
    t.arreter();
  }
});

test('ce qu’un personnage peut répondre à un coup se lit d’un bloc ; une capacité de classe se paie d’un usage, que sa carte montre', async () => {
  const t = await table(true);
  const { episode, gardes, s } = await debuter(t);
  const toucher = async (qui: string): Promise<{ m: Monde; tir: string }> => {
    t.d.donner([19, 20], [6, 10]);
    const m = await t.jouer(s('attaquer', { de: gardes, membres: ['m1'], arme: 'fusil' }));
    const tir = tirsARegler(etatSol(m, episode)!)[0]!.tirs[0]!.cle;
    return { m: await t.jouer(s('regler', { tir, sur: { qui } })), tir };
  };
  const offertes = (m: Monde) => reponsesDe(etatSol(m, episode)!, propositionsDe(lectureDe(m, PROFILS), episode));
  const carte = (m: Monde) => { const { etat, fiche } = ficheDuPj(m, DORIAN)!; return capacitesDuPj(m, etat, fiche!); };
  const mina = await toucher(MINA);
  assert.deepEqual(offertes(mina.m).map((x) => [x.tir, x.qui, x.degats, x.offertes.map((o) => [o.nom, o.effet, o.prix, o.absorbe])]),
    [[mina.tir, MINA, 6, [['Écho', 'relance', '1 Effort de la scène', null], ['Nappe de calme', 'absorbe', '1 Effort du jour', '1d6']]]]);
  let m = await t.jouer(s('sans_reaction', { tir: mina.tir, reglement: offertes(mina.m)[0]!.reglement }, { pour: MINA }));
  assert.deepEqual(offertes(m), [], 'un seul non pour les deux');
  const avant = lire(m, episode).qui(DORIAN).pv;
  const dorian = await toucher(DORIAN);
  assert.deepEqual(carte(dorian.m), [{ cle: 'rate-touche', nom: 'Toucher quand même', texte: 'Ratée ? L’attaque touche. Touché ? Le coup est annulé.', utilisee: false }]);
  m = await t.jouer(offertes(dorian.m)[0]!.offertes[0]!.commande);
  const [a] = aRegleDeNouveau(etatSol(m, episode)!);
  m = await t.jouer(s('regler', a!.donnees, { remplace: ligneDuReglement(t.tenue.lire().journal, a!.reglement)!.entree.id }));
  assert.deepEqual([lire(m, episode).qui(DORIAN).pv, carte(m)[0]!.utilisee, aRegleDeNouveau(etatSol(m, episode)!)], [avant, true, []]);
  assert.deepEqual(offertes((await toucher(DORIAN)).m), [], 'une fois par scène');
  t.arreter();
});

test('les profils : ceux du paquet, ou une page du catalogue du site sans les masqués ni les retirés', () => {
  assert.deepEqual(profilsLus({ source: 'paquet', part: { profils: { a: { nom: 'A', version: 1 } } } }), { profils: { a: { nom: 'A' } }, suivant: null });
  assert.deepEqual(profilsLus({ source: 'site', part: { elements: [{ cle: 'a', nom: 'A', resume: 'x' }, { cle: 'b', nom: 'B', masque: true }, { cle: 'c', nom: 'C', origine: 'retire' }], suivant: 'z' } }), { profils: { a: { nom: 'A', resume: 'x' } }, suivant: 'z' });
});
