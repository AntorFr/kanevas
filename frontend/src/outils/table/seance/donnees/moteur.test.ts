// The engine of the page on the store in memory (session model § 5.1, § 11.3): the same series of gestures as the core gives the
// same states and the same prints; the example session is played to its end; and what the engine adds around the core.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { recevoir } from '../../../../../../src/outils/table/seance/appliquer';
import type { DecideurSocle } from '../../../../../../src/outils/table/seance/frontiere';
import { empreinte } from '../../../../../../src/outils/table/seance/empreinte';
import { MODULES_ESSAI, reglesEssai } from '../../../../../../src/outils/table/seance/monde-noyau';
import { schemaEtatPaquet, schemaPaquet } from '../../../../../../src/outils/table/seance/paquet';
import { schemaLigneJournal, schemaLotReponse } from '../../../../../../src/outils/table/seance/portes';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { VUE_ATTENTE, type Depot, type GesteARanger } from './depot';
import { depotMemoire, type DepotMemoire } from './depot-memoire';
import { BAIL_COMMUN, essai, essaiCommun, mondeCommun, ouvrirAuNoyau, paquetCommun, socle, type MondeCommun, type Monter } from './essai-commun';
import { GESTES_PAR_REPERE, accesMoteur, type Jeu } from './moteur';
import { estErreurAcces, type AccesSeance, type Changement } from './port';

/** The session of the invented world, taken away just after its opening; `autour` wraps the store the engine writes to. */
function ouverte(d: { monde?: MondeCommun; jeu?: Partial<Jeu>; autour?: (depot: DepotMemoire) => Depot; regles?: Jeu['regles'] } = {}): { acces: AccesSeance; depot: DepotMemoire; changements: Changement[] } {
  const monde = d.monde ?? mondeCommun();
  const { seance } = ouvrirAuNoyau(monde);
  const depot = depotMemoire({ univers: 7, paquet: paquetCommun(seance), bail: { ...BAIL_COMMUN, depuis_rang: 1 } });
  const acces = accesMoteur({
    depot: d.autour?.(depot) ?? depot, hasard: monde.hasard, maintenant: monde.maintenant,
    monter: () => ({ regles: d.regles ?? monde.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }), ...d.jeu }),
  });
  const changements: Changement[] = [];
  acces.suivre((c) => changements.push(c));
  return { acces, depot, changements };
}
const vie = (delta: number, qui = 'j.antor') => essai('essai/heros:vie', { delta }, { pour: qui });
/** The failure a promise ends with: its code, and the code of the refusal of play when it is one. */
const echec = async (p: Promise<unknown>): Promise<string> => {
  try { await p; } catch (e) { if (estErreurAcces(e)) return e.refus ? `${e.code}:${e.refus.code}` : e.code; throw e; }
  throw new Error('Expected a failure.');
};
const vieDe = async (a: AccesSeance, qui = 'j.antor'): Promise<number> => ((await a.lireEtats([`entite:${qui}`]))[`entite:${qui}`]!.etat as { vie: number }).vie;

const parLeMoteur: Monter = (monde) => {
  const { acces } = ouverte({ monde });
  return {
    async jouer(commandes, attendus) {
      try { return await acces.commander(commandes, attendus ? { attendus } : {}); } catch (e) {
        if (estErreurAcces(e)) return { refus: e.refus?.code ?? e.code };
        throw e;
      }
    },
    etats: () => acces.lireEtats(),
    sortes: async () => (await acces.lireJournal()).lignes.map((l) => ('illisible' in l ? 'illisible' : l.entree.sorte)),
  };
};

test('la suite commune jouée par la page sur le dépôt en mémoire rend les états et les empreintes du noyau', () => essaiCommun(parLeMoteur));

test('ce qui est rangé se relit, se replie et remonte : une seconde page et le serveur retrouvent les mêmes états', async () => {
  const monde = mondeCommun();
  const { acces, depot } = ouverte({ monde });
  await acces.commander([socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' })]);
  const coup = (await acces.commander([essai('essai/duel:frapper')])).entrees[0]!.entree;
  await acces.commander([essai('essai/duel:regler', { coup: `c-${coup.cles![0]!}`, sur: 'j.antor' })]);
  const r = await acces.commander([vie(-1), vie(-1)]);
  assert.ok(schemaLotReponse.safeParse(r).success);
  await acces.commander([socle('annuler', { cible: r.entrees[0]!.entree.id })]);
  const etats = await acces.lireEtats();

  const seconde = accesMoteur({ depot, monter: () => ({ regles: monde.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }) });
  assert.deepEqual(await seconde.lireEtats(), etats);
  assert.deepEqual(await seconde.lireJournal(), await acces.lireJournal());

  // As the server receives it: the texts, one entry at a time, on the session it had kept.
  let { seance } = ouvrirAuNoyau(mondeCommun());
  for (const e of depot.aRemonter()) {
    const recu = recevoir(seance, monde.regles, { bail: 'b4', n: e.n, texte: e.entree, public: e.public, recuLe: '2030-01-10T08:00:00.000Z' });
    assert.equal(recu.refus, null);
    seance = recu.seance;
  }
  for (const [espace, d] of Object.entries(etats)) assert.equal(empreinte(seance.etats[espace]!.etat), empreinte(d.etat), espace);
  for (const texte of Object.values(depot.contenu().etats)) assert.ok(schemaEtatPaquet.safeParse(JSON.parse(texte)).success);
});

test('les écrans apprennent un geste une fois qu’il est rangé, et relisent ce qui est rangé', async () => {
  const { acces, depot, changements } = ouverte();
  const avant = acces.etat();
  assert.equal(acces.etat(), avant, 'the same object while nothing changed');
  const vus: number[] = [];
  acces.suivre(() => { vus.push(depot.contenu().partie.version); });
  let etats = 0;
  acces.abonnerEtat(() => { etats += 1; });
  await acces.commander([vie(-3)]);
  assert.deepEqual(changements, [{ versions: { 'entite:j.antor': 2 }, seance: false, preparation: false }]);
  assert.deepEqual(vus, [1]);
  assert.equal(await vieDe(acces), 7);
  assert.deepEqual(acces.etat(), { mode: 'local', aRemonter: 1, bail: 'actif' });
  assert.equal(etats, 1);
});

test('deux gestes lancés ensemble se jouent l’un après l’autre, chacun sur ce que l’autre a laissé', async () => {
  const { acces, depot } = ouverte();
  const [a, b] = await Promise.all([acces.commander([vie(-1)]), acces.commander([vie(-2)])]);
  assert.deepEqual([a.entrees[0]!.entree.id, b.entrees[0]!.entree.id], ['b4.1', 'b4.2']);
  assert.deepEqual([a.versions, b.versions], [{ 'entite:j.antor': 2 }, { 'entite:j.antor': 3 }]);
  assert.equal(await vieDe(acces), 7);
  assert.equal(depot.contenu().partie.version, 2);
});

test('un refus ne range rien, ne signale rien, et la suite se joue', async () => {
  const { acces, depot, changements } = ouverte();
  await acces.lireSeance();
  const avant = depot.contenu();
  assert.equal(await echec(acces.commander([vie(-1), essai('essai/heros:boire', { objet: 'potion' }, { pour: 'j.antor' })])), 'refuse:objet_absent');
  assert.equal(await echec(acces.commander([vie(-1)], { attendus: { 'entite:j.antor': 9 } })), 'seance_perimee');
  assert.equal(await echec(acces.commander([vie(-1)], { attendus: { 'episode:absent': 1 } })), 'seance_perimee');
  assert.equal(await echec(acces.commander([essai('essai/heros:vie', { delta: 'trois' }, { pour: 'j.antor' })])), 'invalide');
  assert.equal(await echec(acces.commander([])), 'invalide');
  assert.equal(await echec(acces.commander(Array.from({ length: 101 }, () => vie(-1)))), 'invalide');
  assert.equal(await echec(acces.commander([socle('rafraichir', { participants: ['j.antor'] })])), 'refuse:en_ligne_seulement');
  assert.equal(await echec(acces.commander([socle('geste', { commandes: [socle('reporter', { participant: 'j.antor', choix: [] })] })])), 'refuse:en_ligne_seulement');
  assert.deepEqual(depot.contenu(), avant);
  assert.deepEqual(changements, []);
  await acces.commander([vie(-1)]);
  assert.equal(await vieDe(acces), 9);
});

test('un module fautif est une panne du code : rien n’est rangé, et la séance continue', async () => {
  const regles = reglesEssai({ heros: { decider: (l, c, h) => { if (c.sorte.endsWith(':boire')) h.reel(); return MODULES_ESSAI.heros.decider(l, c, h); } } });
  const { acces, depot } = ouverte({ regles });
  assert.equal(await echec(acces.commander([essai('essai/heros:boire', { objet: 'gourde' }, { pour: 'j.antor' })])), 'indisponible');
  assert.equal(depot.contenu().partie.version, 0);
  await acces.commander([vie(-1)]);
});

test('un dépôt en panne ne laisse rien à l’écran ; une réponse perdue n’est pas rejouée', async () => {
  let panne: 'avant' | 'apres' | null = null;
  const { acces, depot, changements } = ouverte({ autour: (vrai) => ({ ...vrai, async ecrire(g: GesteARanger) {
    if (panne === 'avant') throw new Error('echec');
    const r = await vrai.ecrire(g);
    if (panne === 'apres') throw new Error('The page lost the answer.');
    return r;
  } }) });
  panne = 'avant';
  assert.equal(await echec(acces.commander([vie(-1)])), 'indisponible');
  assert.equal(await vieDe(acces), 10);
  assert.deepEqual(changements, []);
  panne = 'apres';
  const r = await acces.commander([vie(-1)]);
  assert.deepEqual(r.versions, { 'entite:j.antor': 2 });
  assert.equal(await vieDe(acces), 9);
  panne = null;
  await acces.commander([vie(-1)]);
  assert.deepEqual(depot.contenu().journal.map((l) => l.id), ['srv.1', 'b4.1', 'b4.2']);
});

test('la partie écrite ailleurs entre-temps : le geste est périmé, l’écran relit, le suivant passe', async () => {
  const { acces, depot, changements } = ouverte();
  await acces.lireSeance();
  const autre = accesMoteur({ depot, monter: () => ({ regles: reglesEssai(), vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }) });
  await autre.commander([vie(-4)]);
  assert.equal(await echec(acces.commander([vie(-1)])), 'seance_perimee');
  assert.equal(changements.length, 1);
  assert.equal(changements[0]!.versions['entite:j.antor'], 2);
  assert.equal(await vieDe(acces), 6);
  await acces.commander([vie(-1)]);
  assert.equal(await vieDe(acces), 5);
});

test('la fin de la remontée verrouille la partie : l’état le dit, le geste est refusé, la lecture reste ouverte', async () => {
  const { acces, depot, changements } = ouverte();
  await acces.commander([vie(-1), vie(-1)]);
  const change = () => new Promise<void>((ok) => { const arreter = acces.abonnerEtat(() => { arreter(); ok(); }); });
  let suite = change();
  depot.poserBail({ rangRemonte: 3 });
  await suite;
  assert.deepEqual(acces.etat(), { mode: 'local', aRemonter: 0, bail: 'actif' });
  suite = change();
  depot.poserBail({ statut: 'fin_demandee' });
  await suite;
  assert.equal(await echec(acces.commander([vie(-1)])), 'partie_verrouillee');
  assert.equal((await acces.lireSeance()).bail?.bail, 'b4');
  suite = change();
  depot.poserBail({ statut: 'rendu' });
  await suite;
  assert.equal((await acces.lireSeance()).bail, null);
  assert.equal(await vieDe(acces), 8);
  assert.equal(changements.filter((c) => c.seance).length, 2);
});

test('une séance close ne se joue plus, se rouvre, et annuler la clôture la rouvre aussi', async () => {
  const decideur: DecideurSocle = { decider: (_l, c) => ({ entrees: [{ sorte: c.sorte, forme: 1, regles: 1, donnees: c.donnees, ecarts: [], annulable: 'toujours' }] }) };
  const { acces, changements } = ouverte({ regles: reglesEssai({ socle: decideur }) });
  const statut = async () => (await acces.lireSeance()).entete.statut;
  assert.equal(await echec(acces.commander([socle('rouvrir')])), 'refuse:seance_non_close');
  const { entrees } = await acces.commander([socle('clore')]);
  assert.equal(await statut(), 'close');
  assert.equal(changements.at(-1)!.seance, true);
  assert.equal(await echec(acces.commander([vie(-1)])), 'refuse:seance_close');
  await acces.commander([socle('rouvrir'), vie(-1)]);
  assert.equal(await statut(), 'ouverte');
  assert.equal(await echec(acces.commander([socle('clore'), vie(-1)])), 'refuse:seance_close');
  assert.equal(entrees[0]!.entree.acteur.porte, 'app');
});

test('les empreintes des états partent un geste sur vingt, celles d’après ce geste', async () => {
  const { acces, depot } = ouverte();
  for (let i = 1; i < GESTES_PAR_REPERE; i += 1) await acces.commander([vie(i % 2 === 0 ? 1 : -1)]);
  assert.deepEqual(depot.contenu().reperes, []);
  await acces.commander([vie(-1), vie(-1)]);
  const [repere, ...autres] = depot.contenu().reperes;
  assert.deepEqual(autres, []);
  assert.equal(repere!.apres_n, 21);
  const etats = await acces.lireEtats();
  assert.deepEqual(JSON.parse(repere!.empreintes), Object.fromEntries(Object.entries(etats).map(([e, d]) => [e, empreinte(d.etat)])));
});

test('le journal se lit par pages, par rang, et par soirée, sorte ou épisode', async () => {
  const { acces } = ouverte();
  await acces.commander([socle('soiree_ouvrir')]);
  await acces.commander([socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' })]);
  await acces.commander([essai('essai/duel:debuter')]);
  for (let i = 0; i < 2; i += 1) await acces.commander(Array.from({ length: 100 }, () => vie(1)));
  const page = await acces.lireJournal();
  assert.equal(page.lignes.length, 200);
  assert.equal(page.suite, 200);
  assert.ok(page.lignes.every((l) => schemaLigneJournal.safeParse(l).success));
  const fin = await acces.lireJournal({ apres: page.suite! });
  assert.deepEqual([fin.lignes[0]!.rang, fin.suite], [201, null]);
  const rangs = async (d: Parameters<AccesSeance['lireJournal']>[0]) => (await acces.lireJournal(d)).lignes.map((l) => l.rang);
  assert.deepEqual(await rangs({ episode: 'quai' }), [3, 4, 5]);
  assert.deepEqual(await rangs({ sorte: 'table/socle:soiree_ouvrir' }), [2]);
  assert.deepEqual((await rangs({ soiree: 1 })).slice(0, 2), [2, 3]);
  assert.deepEqual(await rangs({ scene: 'nulle-part' }), []);
});

test('une ligne du journal dit si elle compte, sinon pourquoi, nomme ceux qu’elle cite, et se dit avec les mots reçus', async () => {
  const { acces } = ouverte({ jeu: { phrase: (e, noms) => { if (e.sorte.endsWith(':boire')) throw new Error('no words'); return e.sorte.endsWith(':vie') ? `${noms['j.lise']} perd du souffle.` : null; } } });
  const { entrees } = await acces.commander([vie(-1, 'j.lise')]);
  await acces.commander([essai('essai/heros:boire', { objet: 'gourde' }, { pour: 'j.antor' })]);
  await acces.commander([socle('annuler', { cible: entrees[0]!.entree.id })]);
  const lignes = (await acces.lireJournal({ apres: 1 })).lignes.map((l) => ('illisible' in l ? l : { compte: l.compte, pourquoi: l.pourquoi, noms: l.noms, phrase: l.phrase }));
  assert.deepEqual(lignes, [
    { compte: false, pourquoi: 'annulee', noms: { 'j.lise': 'Lise' }, phrase: 'Lise perd du souffle.' },
    { compte: true, pourquoi: null, noms: { 'j.antor': 'Antor' }, phrase: 'essai/heros:boire' },
    { compte: true, pourquoi: null, noms: {}, phrase: 'table/socle:annuler' },
  ]);
});

test('une entrée du paquet illisible ou jamais pliée garde sa place, et ne compte toujours pas à la relecture du dépôt', async () => {
  const monde = mondeCommun();
  const { seance } = ouvrirAuNoyau(monde);
  const paquet = paquetCommun(seance);
  const mere = paquet.journal.entrees[0]!.entree as { le: string };
  const perte = { v: 1, id: 'b3.1', le: mere.le, sorte: 'essai/heros:vie', forme: 1, regles: 1, donnees: { delta: -4 }, acteur: { role: 'mj', porte: 'app' }, annulable: 'toujours', ecarts: [{ espace: 'entite:j.antor', chemin: '/vie', g: 'nombre', delta: -4 }] };
  paquet.journal = { dernier_rang: 3, entrees: [...paquet.journal.entrees, { rang: 2, entree: 'du bruit', public: null, sorte: 'table/socle:illisible' }, { rang: 3, entree: perte, public: null, pliee: false }] };
  assert.ok(schemaPaquet.safeParse(paquet).success);
  const depot = depotMemoire({ univers: 7, paquet, bail: { ...BAIL_COMMUN, depuis_rang: 3 } });
  const acces = accesMoteur({ depot, hasard: monde.hasard, monter: () => ({ regles: monde.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }) });
  await acces.commander([vie(-1)]);
  const [illisible, perdue, jouee] = (await acces.lireJournal({ apres: 1 })).lignes;
  assert.ok(schemaLigneJournal.safeParse(illisible).success);
  assert.deepEqual(illisible, { rang: 2, illisible: true, entree: 'du bruit', refus: '', recu_le: BAIL_COMMUN.pris_le });
  assert.deepEqual([perdue!.rang, 'compte' in perdue! && perdue.compte], [3, false]);
  assert.equal(jouee!.rang, 4);
  // A command that folds the space again from its base: the lost entry stays out.
  await acces.commander([socle('annuler', { cible: 'b4.1' })]);
  assert.equal(await vieDe(acces), 10);
  assert.deepEqual((await acces.lireJournal({ sorte: 'table/socle:illisible' })).lignes.map((l) => l.rang), [2]);
});

test('les joueurs reçoivent la vue à l’ouverture puis quand elle change, avec les empreintes de ses médias, et rien d’autre', async () => {
  const jetons = { portrait: 'a'.repeat(64) };
  const vue: Jeu['vue'] = (etats) => {
    const notes = Object.keys((etats.fil!.etat as EtatFil).notes).length;
    return { vue: { ...VUE_ATTENTE, calme: notes > 0 }, medias: notes > 0 ? jetons : {} };
  };
  const envois: boolean[] = [];
  let sourd = false;
  const { acces, depot } = ouverte({ jeu: { vue }, autour: (vrai) => ({ ...vrai, async montrer(v) { if (sourd) throw new Error('echec'); envois.push(v.vue.calme); return vrai.montrer(v); } }) });
  await acces.lireSeance();
  await acces.commander([vie(-1)]);
  assert.deepEqual(envois, [false], 'a hidden gesture sends nothing');
  sourd = true;
  await acces.commander([essai('table/fil:noter', { texte: 'Un mot.' })]);
  sourd = false;
  await acces.commander([vie(-1)]);
  assert.deepEqual(envois, [false, true], 'a screen that did not take the view is offered it again');
  assert.deepEqual(depot.montree(), { vue: { ...VUE_ATTENTE, calme: true }, medias: jetons, artefacts: {} });
  assert.equal(acces.adresseMediaVue('portrait'), `/_app/medias/${'a'.repeat(64)}`);
  const joueurs = depot.accesVue();
  assert.equal((await joueurs.lireVue()).vue.calme, true);
  assert.equal(joueurs.adresseMedia('portrait'), `/_app/medias/${'a'.repeat(64)}`);
  assert.equal((await acces.lireVue()).vue.calme, true);
});

test('une lecture qui échoue se retente ; un accès fermé ne dit plus rien', async () => {
  let essais = 0;
  const { acces, depot, changements } = ouverte({ autour: (vrai) => ({ ...vrai, lire: async () => { essais += 1; if (essais === 1) throw new Error('echec'); return vrai.lire(); } }) });
  assert.equal(await echec(acces.lireSeance()), 'indisponible');
  assert.equal((await acces.lireSeance()).entete.titre, 'La balise muette');
  acces.fermer();
  depot.poserBail({ statut: 'rompu' });
  await acces.lireSeance();
  assert.deepEqual(changements, []);
  assert.deepEqual(acces.etat(), { mode: 'local', aRemonter: 0, bail: 'actif' });
});
