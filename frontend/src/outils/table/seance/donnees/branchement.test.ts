// The two realisations of the access as the game screen opens them: who answers on the site and in the app, for whom, and
// what the screen is told while the real access is on its way.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { ErreurApi } from '../../../../api';
import { accesDeLApp, accesDiffere, accesDuSite } from './branchement';
import { schemaMessagePont, schemaSeancesReponse, type MessagePont, type SeanceLocale } from './contrat';
import { depotMemoire } from './depot-memoire';
import { pontDeLApp, type FenetreApp } from './depot-pont';
import type { Reseau } from './http';
import { ErreurAcces, type AccesSeance, type Changement, type EtatAcces } from './port';

const CLE = S.paquet.seance.cle;
const JEU = `/api/univers/7/outils/table/seance/seances/${CLE}`;
const code = async (p: Promise<unknown>): Promise<string> => { try { await p; } catch (e) { return (e as { code: string }).code; } return 'aucun'; };

/** A server that answers by « METHOD address » and keeps what it was asked. */
function serveur(reponses: Record<string, unknown>): { reseau: Reseau; demandes: string[] } {
  const demandes: string[] = [];
  return {
    demandes,
    reseau: {
      async appeler<T>(methode: string, chemin: string): Promise<T> {
        demandes.push(`${methode} ${chemin}`);
        if (!Object.hasOwn(reponses, `${methode} ${chemin}`)) throw new ErreurApi(404, 'Page introuvable.');
        return JSON.parse(JSON.stringify(reponses[`${methode} ${chemin}`])) as T;
      },
    },
  };
}
const SEANCE_LUE = { role: 'mj', seance: { ...S.paquet.seance, ouverte_le: '2027-03-06T19:00:00.000Z', close_le: null, bail: null }, scenarios: S.paquet.scenarios, modules: S.paquet.modules };

test('sur le site, l’adresse nomme l’univers par son numéro ou par sa clé : la séance est demandée sous son numéro', async () => {
  for (const nomme of ['7', 'les-confins']) {
    const s = serveur({ [`GET /api/univers/${nomme}`]: { id: 7, cle: 'les-confins', nom: 'Les Confins', role: 'mj' }, [`GET ${JEU}/jeu`]: SEANCE_LUE });
    const acces = accesDuSite({ univers: nomme, seance: CLE }, s.reseau);
    assert.deepEqual(acces.etat(), { mode: 'serveur', connexion: 'connexion' });
    const lue = await acces.lireSeance();
    assert.deepEqual([lue.univers, lue.role, lue.entete.cle], [7, 'mj', CLE]);
    assert.deepEqual(s.demandes, [`GET /api/univers/${nomme}`, `GET ${JEU}/jeu`]);
    assert.equal(acces.adresseMediaVue('jlm3tvui0'), `${JEU}/vue/medias/jlm3tvui0`);
    acces.fermer();
  }
});

test('un joueur n’ouvre pas l’écran de jeu : « introuvable », et la séance n’est jamais demandée', async () => {
  const s = serveur({ 'GET /api/univers/7': { id: 7, nom: 'Les Confins', role: 'joueur' }, [`GET ${JEU}/jeu`]: { ...SEANCE_LUE, role: 'joueur' } });
  const acces = accesDuSite({ univers: '7', seance: CLE }, s.reseau);
  assert.deepEqual([await code(acces.lireSeance()), await code(acces.lirePreparation()), await code(acces.lireFil())], ['introuvable', 'introuvable', 'introuvable']);
  assert.deepEqual(s.demandes, ['GET /api/univers/7']);
  // An universe this reader does not see is the same answer.
  const ailleurs = serveur({});
  assert.equal(await code(accesDuSite({ univers: 'nulle-part', seance: CLE }, ailleurs.reseau).lireSeance()), 'introuvable');
});

/** An access that notes what it is asked and can signal. */
function faux(): { acces: AccesSeance; signaler(c: Changement): void; changer(e: EtatAcces): void; vus: string[] } {
  const vus: string[] = [];
  const suiveurs = new Set<(c: Changement) => void>();
  const abonnes = new Set<() => void>();
  let etat: EtatAcces = { mode: 'serveur', connexion: 'ouverte' };
  const acces = {
    lireSeance: async () => { vus.push('lireSeance'); return { univers: 7 }; },
    suivre: (f: (c: Changement) => void) => { suiveurs.add(f); return () => void suiveurs.delete(f); },
    abonnerEtat: (f: () => void) => { abonnes.add(f); return () => void abonnes.delete(f); },
    etat: () => etat,
    adresseMedia: (ref: string) => `/medias/${ref}`,
    fermer: () => { vus.push('fermer'); },
  } as unknown as AccesSeance;
  return { acces, vus, signaler: (c) => { for (const f of [...suiveurs]) f(c); }, changer: (e) => { etat = e; for (const f of [...abonnes]) f(); } };
}

test('l’accès remis tout de suite attend le vrai : qui suit avant l’ouverture est prévenu ensuite, l’état d’attente cède la place', async () => {
  const f = faux();
  let ouvrir!: (a: AccesSeance) => void;
  const attente: EtatAcces = { mode: 'serveur', connexion: 'connexion' };
  const acces = accesDiffere(new Promise<AccesSeance>((r) => { ouvrir = r; }), attente);
  const recus: Changement[] = [];
  let etats = 0;
  const arreter = acces.suivre((c) => recus.push(c));
  acces.abonnerEtat(() => { etats += 1; });
  assert.equal(acces.etat(), attente);
  assert.throws(() => acces.adresseMedia('plan'), { name: 'ErreurAcces', code: 'indisponible' });
  const lecture = acces.lireSeance();
  ouvrir(f.acces);
  assert.deepEqual(await lecture, { univers: 7 });
  assert.deepEqual([acces.etat(), etats], [{ mode: 'serveur', connexion: 'ouverte' }, 1]);
  assert.equal(acces.adresseMedia('plan'), '/medias/plan');

  const changement: Changement = { seance: true, preparation: false, versions: { fil: 4 } };
  f.signaler(changement);
  f.changer({ mode: 'serveur', connexion: 'perdue' });
  // Following later is relayed too, and the real access is followed once.
  const tard: Changement[] = [];
  acces.suivre((c) => tard.push(c));
  f.signaler(changement);
  assert.deepEqual([recus.length, tard.length], [2, 1]);
  recus.pop();
  assert.deepEqual([recus, etats, acces.etat()], [[changement], 2, { mode: 'serveur', connexion: 'perdue' }]);
  arreter();
  f.signaler(changement);
  assert.equal(recus.length, 1);
  acces.fermer();
  acces.fermer();
  assert.deepEqual(f.vus, ['lireSeance', 'fermer']);
});

test('fermé avant d’être ouvert, l’accès ferme le vrai dès qu’il arrive ; un échec de l’ouverture est celui de chaque lecture', async () => {
  const f = faux();
  let ouvrir!: (a: AccesSeance) => void;
  const acces = accesDiffere(new Promise<AccesSeance>((r) => { ouvrir = r; }), { mode: 'local', aRemonter: 0, bail: 'actif' });
  const lecture = code(acces.lireSeance());
  acces.fermer();
  ouvrir(f.acces);
  assert.equal(await lecture, 'indisponible');
  assert.deepEqual(f.vus, ['fermer']);

  const perdu = accesDiffere(Promise.reject(new ErreurAcces('introuvable', 'nothing here')), { mode: 'local', aRemonter: 0, bail: 'actif' });
  assert.deepEqual([await code(perdu.lireSeance()), await code(perdu.lireJournal())], ['introuvable', 'introuvable']);
  const casse = accesDiffere(Promise.reject(new TypeError('x')), { mode: 'local', aRemonter: 0, bail: 'actif' });
  assert.equal(await code(casse.lireFil()), 'indisponible');
});

test('l’écran de jeu ouvre ces deux réalisations : celle du site, celle de l’app', async () => {
  const { REALISATIONS } = await import('./contexte');
  assert.deepEqual([REALISATIONS.site, REALISATIONS.app], [accesDuSite, accesDeLApp]);
});

// ───────────────────────────────────────────────────────────── in the app

const SEANCES = schemaSeancesReponse.parse(JSON.parse(readFileSync('src/outils/table/seance/exemples/pont/reponses/seances.json', 'utf8'))).seances;
const ligne = (plus: Partial<SeanceLocale> = {}): SeanceLocale => ({ ...SEANCES[0]!, univers: S.univers, seance: CLE, empreinte: S.paquet.empreinte, bail: JSON.stringify(S.bail), partie: null, ...plus });

/** An app that holds these sessions, over a store in memory for the example one. */
function app(seances: SeanceLocale[]): { fenetre: FenetreApp; postes: MessagePont['type'][] } {
  const base = depotMemoire({ univers: S.univers, paquet: S.paquet, bail: S.bail });
  const postes: MessagePont['type'][] = [];
  const repondre = async (m: MessagePont): Promise<unknown> => {
    switch (m.type) {
      case 'seances': return { seances };
      case 'lire_paquet': return { paquet: JSON.stringify(S.paquet) };
      case 'creer_partie': return { version: base.contenu().partie.version };
      case 'lire_partie': { const { partie, etats } = base.contenu(); return { partie, etats }; }
      case 'lire_journal': { const { journal, partie } = base.contenu(); return { entrees: journal.filter((l) => l.rang > m.apres_rang).slice(0, m.limite), dernier_rang: partie.dernier_rang }; }
      default: throw new Error('non_pris_en_charge');
    }
  };
  const fenetre: FenetreApp = { webkit: { messageHandlers: { kanevas: { async postMessage(brut) {
    const m = schemaMessagePont.parse(JSON.parse(JSON.stringify(brut)));
    postes.push(m.type);
    return JSON.parse(JSON.stringify(await repondre(m))) as unknown;
  } } } } };
  return { fenetre, postes };
}

test('dans l’app, la séance est celle de l’appareil que l’adresse nomme : la page la joue sur la base locale, avec le jeu du paquet', async () => {
  const a = app([ligne({ seance: 'une-autre' }), ligne()]);
  const acces = accesDeLApp({ univers: String(S.univers), seance: CLE }, pontDeLApp(a.fenetre));
  assert.deepEqual(acces.etat(), { mode: 'local', aRemonter: 0, bail: 'actif' });
  const lue = await acces.lireSeance();
  assert.deepEqual([lue.univers, lue.role, lue.entete.cle], [S.univers, 'mj', CLE]);
  assert.deepEqual(a.postes.slice(0, 3), ['seances', 'lire_paquet', 'creer_partie']);
  // The journal of the evening is worded by the game mounted from the package: the sentence is the core's.
  const { lignes } = await acces.lireJournal();
  assert.equal((lignes[0] as { phrase: string }).phrase, 'La séance est ouverte : 5 participants.');
  acces.fermer();
});

test('dans l’app, ce que l’appareil ne tient pas est « introuvable » ; hors de l’app, il n’y a pas d’accès local', async () => {
  const a = app([ligne()]);
  const pont = pontDeLApp(a.fenetre);
  const ouvrir = (univers: string, seance: string) => code(accesDeLApp({ univers, seance }, pont).lireSeance());
  assert.equal(await ouvrir(String(S.univers), 'inconnue'), 'introuvable');
  assert.equal(await ouvrir(String(S.univers + 1), CLE), 'introuvable');
  // The device knows a universe by its id alone: a key in the address names nothing here.
  assert.equal(await ouvrir('les-confins', CLE), 'introuvable');
  // Only downloaded: no lease, so no party to play.
  const descendue = app([ligne({ bail: null })]);
  assert.equal(await code(accesDeLApp({ univers: String(S.univers), seance: CLE }, pontDeLApp(descendue.fenetre)).lireSeance()), 'introuvable');
  assert.equal(await code(accesDeLApp({ univers: String(S.univers), seance: CLE }, null).lireSeance()), 'indisponible');
});

test('dans l’app, la partie en cours est celle qui a un bail : un paquet descendu depuis ne la cache pas', async () => {
  const cle = `${S.univers}.${CLE}.${S.bail.bail}`;
  const a = app([ligne({ empreinte: 'd'.repeat(32), bail: null }), ligne({ partie: cle })]);
  const acces = accesDeLApp({ univers: String(S.univers), seance: CLE }, pontDeLApp(a.fenetre));
  assert.equal((await acces.lireSeance()).entete.cle, CLE);
  assert.ok(!a.postes.includes('creer_partie'), 'the party is read, never made again');
  acces.fermer();
});
