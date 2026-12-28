// The store behind the bridge, against the examples both sides read (`src/outils/table/seance/exemples/pont/`): the messages the
// page posts are those of the examples word for word, and the refusals are the app's. The app here is the store in memory
// answering the messages of the local base.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { reglesEssai } from '../../../../../../src/outils/table/seance/monde-noyau';
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { schemaMessagePont, schemaSeancesReponse, type MessageDe, type MessagePont, type SeanceLocale } from './contrat';
import { VUE_ATTENTE, type Depot } from './depot';
import { depotMemoire, type DepotMemoire } from './depot-memoire';
import { LIGNES_PAR_LECTURE, accesVueApp, depotPont, pontDeLApp, type FenetreApp } from './depot-pont';
import { BAIL_COMMUN, essai, essaiCommun, mondeCommun, ouvrirAuNoyau, paquetCommun } from './essai-commun';
import { accesMoteur } from './moteur';
import { estErreurAcces } from './port';

const lire = <T,>(nom: string): T => JSON.parse(readFileSync(`src/outils/table/seance/exemples/pont/${nom}.json`, 'utf8')) as T;
const SEANCES = schemaSeancesReponse.parse(lire('reponses/seances')).seances;

interface App { fenetre: FenetreApp; postes: MessagePont[]; base: DepotMemoire; dire(evenement: unknown): void }

/** An app that holds one session: a window with its handler, over a store in memory. `avant` may answer in its place. */
function app(paquet: Paquet, bail: typeof S.bail, avant?: (m: MessagePont) => Promise<unknown> | undefined): App {
  const base = depotMemoire({ univers: 7, paquet, bail });
  const postes: MessagePont[] = [];
  let cree = false;
  const repondre = async (m: MessagePont): Promise<unknown> => {
    switch (m.type) {
      case 'lire_paquet': return { paquet: JSON.stringify(paquet) };
      case 'creer_partie': cree = true; return { version: base.contenu().partie.version };
      case 'lire_partie': {
        if (!cree && m.partie !== base.contenu().partie.cle) throw new Error('partie_inconnue');
        const { partie, etats } = base.contenu();
        return { partie, etats };
      }
      case 'lire_journal': {
        const { journal, partie } = base.contenu();
        return { entrees: journal.filter((l) => l.rang > m.apres_rang).slice(0, m.limite), dernier_rang: partie.dernier_rang };
      }
      case 'ecrire': { const { v: _v, type: _t, partie: _p, ...geste } = m; return base.ecrire(geste); }
      case 'joueurs': { const { v: _v, type: _t, ...vue } = m; await base.montrer(vue); return { branche: true }; }
      default: throw new Error('non_pris_en_charge');
    }
  };
  const fenetre: FenetreApp = { webkit: { messageHandlers: { kanevas: { async postMessage(brut) {
    const m = schemaMessagePont.parse(JSON.parse(JSON.stringify(brut)));
    postes.push(m);
    return JSON.parse(JSON.stringify(await (avant?.(m) ?? repondre(m)))) as unknown;
  } } } } };
  return { fenetre, postes, base, dire: (e) => fenetre.__kanevas!.recevoir(e) };
}
const seanceDe = (paquet: Paquet, bail: typeof S.bail, partie: string | null = null): SeanceLocale => ({ ...SEANCES[0]!, seance: paquet.seance.cle, empreinte: paquet.empreinte, bail: JSON.stringify(bail), partie });

test('hors de l’app il n’y a pas de pont ; dans l’app la page pose sa réception avant tout message', () => {
  assert.equal(pontDeLApp({}), null);
  const { fenetre } = app(S.paquet, S.bail);
  assert.ok(pontDeLApp(fenetre));
  assert.equal(typeof fenetre.__kanevas?.recevoir, 'function');
});

test('les messages postés sont ceux des exemples, mot pour mot, de la création de la partie au quatrième geste', async () => {
  const a = app(S.paquet, S.bail);
  const depot = depotPont(pontDeLApp(a.fenetre)!, { ...SEANCES[0]!, partie: null });
  const debut = await depot.lire();
  assert.deepEqual(a.postes, [lire('lire-paquet'), lire('creer-partie'), lire('lire-partie'), { ...lire<object>('lire-journal'), apres_rang: 0, limite: LIGNES_PAR_LECTURE }]);
  assert.deepEqual([debut.partie.version, debut.partie.dernier_rang, debut.journal.length, debut.bail.bail], [0, S.paquet.journal.dernier_rang, S.paquet.journal.dernier_rang, 'b3']);

  a.postes.length = 0;
  const messages = S.suite.gestes.map((g, i): MessageDe<'ecrire'> => (i === 3 ? lire('ecrire--repere') : i === 2 ? lire('ecrire') : {
    v: 1, type: 'ecrire', partie: '7.balise-muette-1.b3', version: i,
    entrees: g.lignes.map((l) => ({ rang: l.rang, n: l.n, id: l.id, entree: JSON.stringify(l.entree), public: l.public && JSON.stringify(l.public) })),
    etats: Object.fromEntries(Object.entries(g.etats).map(([e, d]) => [e, JSON.stringify(d)])),
  }));
  const reponses: unknown[] = [];
  for (const { v: _v, type: _t, partie: _p, ...geste } of messages) reponses.push(await depot.ecrire(geste));
  assert.deepEqual(a.postes, messages);
  assert.deepEqual(reponses.slice(2), [lire('reponses/ecrire'), lire('reponses/ecrire--repere')]);

  const lue = lire<{ partie: unknown; etats: Record<string, string> }>('reponses/lire-partie');
  const fin = await depot.lire();
  assert.deepEqual({ partie: fin.partie, etats: fin.etats }, lue);
  const rangs = lire<{ entrees: { rang: number }[] }>('reponses/lire-journal').entrees;
  assert.deepEqual(fin.journal.slice(S.paquet.journal.dernier_rang - 2), rangs);

  a.postes.length = 0;
  const { v: _v, type: _t, ...vue } = lire<MessageDe<'joueurs'>>('joueurs');
  await depot.montrer(vue);
  assert.deepEqual(a.postes, [lire('joueurs')]);
});

test('une partie déjà créée se lit sans être recréée, son journal par tranches de cinq cents', async () => {
  const monde = mondeCommun();
  const paquet = paquetCommun(ouvrirAuNoyau(monde).seance);
  const bail = { ...BAIL_COMMUN, depuis_rang: 1 };
  const a = app(paquet, bail);
  const vie = essai('essai/heros:vie', { delta: 0 }, { pour: 'j.antor' });
  const auteur = accesMoteur({ depot: a.base, hasard: monde.hasard, monter: () => ({ regles: monde.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }) });
  for (let i = 0; i < 6; i += 1) await auteur.commander(Array.from({ length: 100 }, () => vie));
  const depot = depotPont(pontDeLApp(a.fenetre)!, seanceDe(paquet, bail, '7.la-balise.b4'));
  const { journal } = await depot.lire();
  assert.deepEqual(journal, a.base.contenu().journal);
  assert.deepEqual(a.postes.map((m) => (m.type === 'lire_journal' ? `lire_journal après ${m.apres_rang}` : m.type)), ['lire_paquet', 'lire_partie', 'lire_journal après 0', 'lire_journal après 500']);
});

test('la suite commune jouée à travers le pont rend les états et les empreintes du noyau', () => essaiCommun((monde) => {
  const paquet = paquetCommun(ouvrirAuNoyau(monde).seance);
  const bail = { ...BAIL_COMMUN, depuis_rang: 1 };
  const a = app(paquet, bail);
  const acces = accesMoteur({
    depot: depotPont(pontDeLApp(a.fenetre)!, seanceDe(paquet, bail)), hasard: monde.hasard, maintenant: monde.maintenant,
    monter: () => ({ regles: monde.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }),
  });
  return {
    async jouer(commandes, attendus) {
      try { return await acces.commander(commandes, attendus ? { attendus } : {}); } catch (e) { if (estErreurAcces(e)) return { refus: e.refus?.code ?? e.code }; throw e; }
    },
    etats: () => acces.lireEtats(),
    sortes: async () => (await acces.lireJournal()).lignes.map((l) => ('illisible' in l ? 'illisible' : l.entree.sorte)),
  };
}));

/** The example session behind the bridge, its engine on the invented rules (enough to refuse and to read). */
async function surLePont(avant?: (m: MessagePont) => Promise<unknown> | undefined) {
  const monde = mondeCommun();
  const paquet = paquetCommun(ouvrirAuNoyau(monde).seance);
  const bail = { ...BAIL_COMMUN, depuis_rang: 1 };
  const a = app(paquet, bail, avant);
  const depot: Depot = depotPont(pontDeLApp(a.fenetre)!, seanceDe(paquet, bail));
  const acces = accesMoteur({ depot, hasard: monde.hasard, monter: () => ({ regles: reglesEssai(), vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }) });
  await acces.lireSeance();
  a.postes.length = 0;
  return { a, acces, depot, vie: () => acces.commander([essai('essai/heros:vie', { delta: -1 }, { pour: 'j.antor' })]) };
}
const code = async (p: Promise<unknown>): Promise<string> => { try { await p; } catch (e) { if (estErreurAcces(e)) return e.code; throw e; } return 'aucun'; };

test('chaque refus de l’app devient le code que les écrans connaissent', async () => {
  for (const [refus, attendu] of [['partie_verrouillee', 'partie_verrouillee'], ['partie_inconnue', 'introuvable'], ['echec', 'indisponible'], ['perimee', 'seance_perimee'], ['non_pris_en_charge', 'indisponible']] as const) {
    const { a, acces, vie } = await surLePont((m) => (m.type === 'ecrire' ? Promise.reject(new Error(refus)) : undefined));
    assert.equal(await code(vie()), attendu, refus);
    assert.equal(a.postes.filter((m) => m.type === 'ecrire').length, 1, 'a refusal is an answer: nothing is sent again');
    assert.equal(((await acces.lireEtats(['entite:j.antor']))['entite:j.antor']!.etat as { vie: number }).vie, 10);
  }
});

test('une réponse perdue : le même message repart une fois, et le geste n’est rangé qu’une fois', async () => {
  let perdues = 1;
  const { a, vie } = await surLePont((m) => {
    if (m.type !== 'ecrire' || perdues === 0) return undefined;
    perdues -= 1;
    const { v: _v, type: _t, partie: _p, ...geste } = m;
    return a.base.ecrire(geste).then(() => { throw new Error('The web view lost the answer.'); });
  });
  await vie();
  const ecrits = a.postes.filter((m) => m.type === 'ecrire');
  assert.equal(ecrits.length, 2);
  assert.deepEqual(ecrits[0], ecrits[1]);
  assert.deepEqual(a.base.contenu().journal.map((l) => l.id), ['srv.1', 'b4.1']);
});

test('un message mal formé ne part pas, une réponse d’une autre forme est refusée', async () => {
  const a = app(S.paquet, S.bail, (m) => (m.type === 'etat' ? Promise.resolve({ inattendu: true }) : undefined));
  const pont = pontDeLApp(a.fenetre)!;
  await assert.rejects(pont.envoyer('lire_journal', { v: 1, type: 'lire_journal', partie: '7.balise-muette-1.b3', apres_rang: 0, limite: 501 }), /^Error: message_invalide$/);
  assert.equal(a.postes.length, 0);
  await assert.rejects(pont.envoyer('etat', { v: 1, type: 'etat' }), /something else than its reply/);
});

test('une remontée se suit : la partie est relue à son premier pas et à sa fin, l’écran apprend le verrou', async () => {
  const { a, acces } = await surLePont();
  const attendre = () => new Promise<void>((ok) => { const arreter = acces.abonnerEtat(() => { arreter(); ok(); }); });
  const pas = { ...lire<object>('evenements/progression--remonter-fini'), fini: false, fait: 0, reponse: null };
  a.base.poserBail({ statut: 'fin_demandee' });
  let change = attendre();
  a.dire(pas);
  await change;
  assert.deepEqual(acces.etat(), { mode: 'local', aRemonter: 0, bail: 'fin_demandee' });
  a.dire(pas);
  a.base.poserBail({ statut: 'rendu' });
  change = attendre();
  a.dire(lire('evenements/progression--remonter-fini'));
  await change;
  assert.equal((await acces.lireSeance()).bail, null);
  // The events of the sound, the ones of another gesture and noise say nothing of the party.
  a.postes.length = 0;
  for (const e of [lire('evenements/son-fini'), lire('evenements/progression'), { v: 1, type: 'inconnu' }, null, 'bruit']) a.dire(e);
  assert.equal(a.postes.length, 0);
});

test('la vue des joueurs dans l’app : l’attente, puis chaque vue poussée, ses médias par jeton, sans aucun pont', async () => {
  const fenetre: FenetreApp = {};
  const acces = accesVueApp(fenetre);
  assert.deepEqual(await acces.lireVue(), { vue: VUE_ATTENTE });
  let vues = 0;
  acces.suivre(() => { vues += 1; });
  const { vue } = lire<{ vue: unknown }>('evenements/vue');
  fenetre.__kanevas!.recevoir(lire('evenements/vue'));
  fenetre.__kanevas!.recevoir({ v: 1, type: 'vue', vue: { secret: true } });
  assert.equal(vues, 1);
  assert.deepEqual(await acces.lireVue(), { vue });
  assert.equal(acces.adresseMedia('jlm3tvui0'), '/_app/medias/jlm3tvui0');
  assert.equal(acces.adresseArtefact('tableau-de-course', 'index.html'), '/_app/artefacts/tableau-de-course/index.html');
});
