// The sound output of the app, against the examples both sides read (`src/outils/table/seance/exemples/pont/`): the messages
// the page posts are those of the examples word for word, the state is the app's answer, and a refusal of the app that is a
// refusal of sound reads as the output of a browser says it. The app here is a window whose handler answers the examples.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { schemaMessagePont, type MessagePont } from './contrat';
import { pontDeLApp, type FenetreApp } from './depot-pont';
import { accesAvecEcho, ecouterGestes } from './echo';
import type { AccesSeance, ResultatCommandes } from './port';
import { sortieDeLAcces, sortieSonPont } from './sortie-son';

const lire = <T,>(nom: string): T => JSON.parse(readFileSync(`src/outils/table/seance/exemples/pont/${nom}.json`, 'utf8')) as T;
const ETAT = lire<{ sons: { id: string }[]; volumes: Record<string, number>; interrompu: boolean }>('reponses/son-etat');
/** Lets the promises under way settle. */
const laisser = async (): Promise<void> => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };

/** An app that plays what it is told: every message is held to the contract, and `son/etat` answers what `etat` holds. */
function app(refus: Partial<Record<string, string>> = {}) {
  const postes: MessagePont[] = [];
  const monde = { etat: ETAT as unknown };
  const fenetre: FenetreApp = { webkit: { messageHandlers: { kanevas: { async postMessage(brut) {
    const m = schemaMessagePont.parse(JSON.parse(JSON.stringify(brut)));
    postes.push(m);
    if (m.type !== 'son') throw new Error('non_pris_en_charge');
    const r = refus[m.ordre];
    if (r) throw new Error(r);
    return JSON.parse(JSON.stringify(m.ordre === 'etat' ? monde.etat : lire(`reponses/son-${m.ordre.replace('_', '-')}`))) as unknown;
  } } } } };
  const pont = pontDeLApp(fenetre)!;
  return { pont, postes, monde, dire: (e: unknown) => fenetre.__kanevas!.recevoir(e), ordres: () => postes.filter((m) => m.type === 'son' && m.ordre !== 'etat') };
}

test('chaque ordre de la sortie est le message de l’exemple, mot pour mot, et l’état est la réponse de l’app', async () => {
  const a = app();
  const sortie = sortieSonPont(a.pont);
  // Before anything is ordered the app is asked what it already plays: the sound outlives the page.
  await sortie.pret;
  assert.deepEqual(a.postes, [lire('son-etat')]);
  assert.deepEqual(sortie.etat().sons, [{ id: 'moteurs', nom: 'Moteurs', lecture: 'fond', boucle: true, gainDb: -9.5, statut: 'joue' }]);
  assert.deepEqual([sortie.etat().volumes, sortie.etat().bloque, sortie.etat().interrompu], [ETAT.volumes, false, false]);

  const media = lire<{ media: string }>('son-demarrer').media;
  await sortie.demarrer({ id: 'moteurs', media, nom: 'Moteurs', lecture: 'fond', boucle: true, gainDb: -9.5, fonduS: 1.5 });
  await sortie.arreter('moteurs', 0.5);
  await sortie.reglerGain('moteurs', -13.5, 0.25);
  await sortie.toutCouper(0.75);
  await sortie.toutCouper(0, ['musique', 'fond']);
  await sortie.reglerVolume('musique', 0.5);
  assert.deepEqual(a.ordres(), ['son-demarrer', 'son-arreter', 'son-gain', 'son-tout-couper', 'son-tout-couper--lectures', 'son-volume'].map((n) => lire(n)));
  // After each order the app is asked again: the state is never a guess of the page.
  assert.equal(a.postes.filter((m) => m.type === 'son' && m.ordre === 'etat').length, 7);
  await sortie.activer();
  assert.equal(a.postes.length, 13, 'nothing to lift in the app');
});

test('ce que l’app dit d’elle-même est entendu : son état, un son fini, une reprise', async () => {
  const a = app();
  const sortie = sortieSonPont(a.pont);
  await sortie.pret;
  let vus = 0;
  const arreter = sortie.abonner(() => { vus += 1; });
  a.dire(lire('evenements/son-etat'));
  assert.deepEqual([sortie.etat().interrompu, vus], [true, 1]);
  const stable = sortie.etat();
  assert.equal(sortie.etat(), stable, 'the same object while nothing changed');
  // A sound ended by itself, the app came back: it is asked what plays.
  a.monde.etat = { ...ETAT, sons: [] };
  a.dire(lire('evenements/son-fini'));
  await laisser();
  assert.deepEqual([sortie.etat().sons, sortie.etat().interrompu], [[], false]);
  a.monde.etat = ETAT;
  a.dire(lire('evenements/reprise'));
  await laisser();
  assert.equal(sortie.etat().sons.length, 1);
  arreter();
  const avant = vus;
  a.dire(lire('evenements/son-etat'));
  assert.equal(vus, avant);
});

test('un son que l’appareil n’a pas ou ne décode pas est refusé comme le dit la sortie d’un navigateur ; une autre panne passe telle quelle', async () => {
  for (const code of ['media_absent', 'son_illisible']) {
    const sortie = sortieSonPont(app({ demarrer: code }).pont);
    await assert.rejects(sortie.demarrer({ id: 'moteurs', media: '0'.repeat(64), nom: 'Moteurs', lecture: 'fond', boucle: true, gainDb: 0, fonduS: 0 }), (e) => e instanceof Error && e.message === code);
  }
  const a = app({ arreter: 'non_pris_en_charge', etat: 'non_pris_en_charge' });
  const sortie = sortieSonPont(a.pont);
  // The state that does not read keeps what was held, and the output is ready all the same.
  await sortie.pret;
  assert.deepEqual(sortie.etat().sons, []);
  await assert.rejects(sortie.arreter('moteurs', 0), (e) => e instanceof Error && e.message === 'non_pris_en_charge');
});

test('hors de l’app, chaque séance ouverte a son lecteur du navigateur, coupé avec l’écran', () => {
  const acces = { adresseMedia: (ref: string) => `/medias/${ref}` } as unknown as AccesSeance;
  const un = sortieDeLAcces(acces);
  assert.equal(un.survit, false);
  assert.equal(sortieDeLAcces(acces).sortie, un.sortie, 'one output per access');
  assert.notEqual(sortieDeLAcces({ ...acces }).sortie, un.sortie);
  assert.deepEqual(un.sortie.etat().sons, []);
});

test('l’écho : ce qu’un geste de cette page a écrit est dit une fois à qui écoute ; un échec ne dit rien', async () => {
  const ecrit = { entrees: [], versions: {} } as unknown as ResultatCommandes;
  let panne = false;
  const nu = { commander: async () => { if (panne) throw new Error('boum'); return ecrit; }, lireFil: async () => 'fil' } as unknown as AccesSeance;
  const acces = accesAvecEcho(nu);
  const entendus: ResultatCommandes[] = [];
  const arreter = ecouterGestes(acces, (r) => entendus.push(r));
  assert.equal(await acces.commander([]), ecrit);
  assert.deepEqual(entendus, [ecrit]);
  assert.equal(await (acces.lireFil as unknown as () => Promise<string>)(), 'fil', 'everything else is the access itself');
  panne = true;
  await assert.rejects(acces.commander([]));
  assert.equal(entendus.length, 1);
  panne = false;
  arreter();
  await acces.commander([]);
  assert.equal(entendus.length, 1);
  // An access laid without echo is never heard, and listening to it costs nothing.
  ecouterGestes(nu, (r) => entendus.push(r))();
  await nu.commander([]);
  assert.equal(entendus.length, 1);
});
