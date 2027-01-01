// The provider of the game screen (`contexte.tsx`): the store that holds one session, tried alone on a fake access, and the
// choice of the realisation from the tag of the app. The hooks are tried where they are drawn (`coquille/coquille.test.ts`).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createServer } from 'vite';

import { ErreurAcces, type AccesSeance, type Changement } from './port';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { tenirSeance, tenueFixe, ouvrirAcces, porteDeLApp } = (await vite.ssrLoadModule('./contexte.tsx')) as typeof import('./contexte');
test.after(() => vite.close());

/** A fake access: it counts its reads, answers what `monde` holds, and lets the test signal and fail at will. */
function faux() {
  const monde = { seance: 1, preparation: 1, fil: 1, panne: null as ErreurAcces | null };
  const lectures = { seance: 0, preparation: 0, fil: 0 };
  let signaler: ((c: Changement) => void) | null = null;
  let ferme = 0;
  const lire = <T>(quoi: keyof typeof lectures, valeur: () => T) => async (): Promise<T> => {
    lectures[quoi] += 1;
    if (monde.panne) throw monde.panne;
    return valeur();
  };
  const acces = {
    lireSeance: lire('seance', () => ({ entete: { version: monde.seance } })),
    lirePreparation: lire('preparation', () => ({ scenes: [], marque: monde.preparation })),
    lireFil: lire('fil', () => ({ module: 'table/fil', forme: 1, version: monde.fil, etat: {}, alerte: null })),
    suivre: (f: (c: Changement) => void) => {
      signaler = f;
      return () => { signaler = null; };
    },
    fermer: () => { ferme += 1; },
  } as unknown as AccesSeance;
  return { acces, monde, lectures, signaler: (c: Partial<Changement>) => signaler?.({ versions: {}, seance: false, preparation: false, ...c }), suivi: () => signaler !== null, ferme: () => ferme };
}
/** Lets the promises under way settle. */
const laisser = async (): Promise<void> => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

test('ouverture : l’accès est suivi avant la première lecture, puis la séance, sa préparation et le fil sont tenus', async () => {
  const f = faux();
  const tenue = tenirSeance(() => f.acces);
  assert.deepEqual(tenue.lire(), { etat: 'ouverture' });
  assert.equal(f.suivi(), true);
  let vus = 0;
  tenue.abonner(() => { vus += 1; });
  await laisser();
  const o = tenue.lire() as Any;
  assert.deepEqual([o.etat, o.acces === f.acces, o.seance.entete.version, o.fil.version, vus], ['ouverte', true, 1, 1, 1]);
  assert.deepEqual(f.lectures, { seance: 1, preparation: 1, fil: 1 });
  assert.equal(tenue.lire(), o, 'the same object while nothing changed');
});

test('un changement est un signal : la tenue relit ce qu’il nomme, et rien d’autre', async () => {
  const f = faux();
  const tenue = tenirSeance(() => f.acces);
  const relais: Changement[] = [];
  tenue.suivre((c) => relais.push(c));
  await laisser();
  const avant = tenue.lire() as Any;

  f.monde.fil = 2;
  f.signaler({ versions: { fil: 2, 'entite:pj.a': 5 } });
  await laisser();
  let o = tenue.lire() as Any;
  assert.deepEqual([o.fil.version, f.lectures], [2, { seance: 1, preparation: 1, fil: 2 }]);
  assert.equal(o.seance, avant.seance);
  assert.equal(o.acces, avant.acces);

  // The version already held (the answer of the gesture came first), and a space that is not the thread: nothing is read.
  f.signaler({ versions: { fil: 2 } });
  f.signaler({ versions: { 'episode:duel': 3 } });
  await laisser();
  assert.deepEqual(f.lectures, { seance: 1, preparation: 1, fil: 2 });

  f.monde.seance = 2;
  f.monde.preparation = 2;
  f.signaler({ seance: true, preparation: true });
  await laisser();
  o = tenue.lire() as Any;
  assert.deepEqual([o.seance.entete.version, o.preparation.marque, f.lectures], [2, 2, { seance: 2, preparation: 2, fil: 2 }]);
  assert.equal(relais.length, 4, 'every signal is relayed to the parts');
});

test('un signal reçu pendant l’ouverture n’est pas perdu : il est relu dès que la séance est ouverte', async () => {
  const f = faux();
  const tenue = tenirSeance(() => f.acces);
  f.monde.fil = 7;
  f.signaler({ versions: { fil: 7 }, preparation: true });
  await laisser();
  assert.equal((tenue.lire() as Any).etat, 'ouverte');
  assert.deepEqual(f.lectures, { seance: 1, preparation: 2, fil: 2 });
  assert.equal((tenue.lire() as Any).fil.version, 7);
});

test('une relecture en panne garde ce qui est tenu, et le signal suivant relit aussi ce qui manquait', async () => {
  const f = faux();
  const tenue = tenirSeance(() => f.acces);
  await laisser();
  const tenu = tenue.lire();
  f.monde.panne = new ErreurAcces('indisponible');
  f.monde.preparation = 2;
  f.signaler({ preparation: true });
  await laisser();
  assert.equal(tenue.lire(), tenu);
  f.monde.panne = null;
  f.monde.fil = 2;
  f.signaler({ versions: { fil: 2 } });
  await laisser();
  const o = tenue.lire() as Any;
  assert.deepEqual([o.etat, o.preparation.marque, o.fil.version], ['ouverte', 2, 2]);
});

test('une séance qui n’existe plus pour ce lecteur : « introuvable », à l’ouverture comme à une relecture', async () => {
  const f = faux();
  const tenue = tenirSeance(() => f.acces);
  await laisser();
  f.monde.panne = new ErreurAcces('introuvable');
  f.signaler({ seance: true });
  await laisser();
  assert.deepEqual(tenue.lire(), { etat: 'echec', code: 'introuvable' });

  const g = faux();
  g.monde.panne = new ErreurAcces('introuvable');
  const autre = tenirSeance(() => g.acces);
  await laisser();
  assert.deepEqual(autre.lire(), { etat: 'echec', code: 'introuvable' });
});

test('l’ouverture en panne dit son code ; « Réessayer » rouvre, sans bâtir un deuxième accès', async () => {
  const f = faux();
  f.monde.panne = new ErreurAcces('indisponible');
  let batis = 0;
  const tenue = tenirSeance(() => { batis += 1; return f.acces; });
  await laisser();
  assert.deepEqual(tenue.lire(), { etat: 'echec', code: 'indisponible' });
  // What is not an `ErreurAcces` is a failure all the same.
  f.monde.panne = new Error('boum') as ErreurAcces;
  tenue.reessayer();
  assert.deepEqual(tenue.lire(), { etat: 'ouverture' });
  await laisser();
  assert.deepEqual(tenue.lire(), { etat: 'echec', code: 'indisponible' });
  f.monde.panne = null;
  tenue.reessayer();
  await laisser();
  assert.equal((tenue.lire() as Any).etat, 'ouverte');
  assert.equal(batis, 1);
  // Once open, « Réessayer » does nothing.
  tenue.reessayer();
  assert.equal((tenue.lire() as Any).etat, 'ouverte');
});

test('une séance seulement préparée n’est pas « introuvable » : elle attend que son MJ l’ouvre, et se lit ouverte au premier signal', async () => {
  const f = faux();
  const monde = { statut: 'preparee', role: 'mj', fil: false, preparation: true };
  const a = f.acces as Any;
  a.lireSeance = async () => ({ role: monde.role, entete: { statut: monde.statut, titre: 'La balise muette' } });
  a.lirePreparation = async () => { if (!monde.preparation) throw new ErreurAcces('indisponible'); return { scenes: [], manques: [{ quoi: 'son', cle: 'alarme', ou: 'Le quai 9' }] }; };
  a.lireFil = async () => { if (!monde.fil) throw new ErreurAcces('introuvable'); return { module: 'table/fil', forme: 1, version: 1, etat: {}, alerte: null }; };
  const tenue = tenirSeance(() => f.acces);
  let vus = 0;
  tenue.abonner(() => { vus += 1; });
  await laisser();
  let o = tenue.lire() as Any;
  assert.deepEqual([o.etat, o.acces === f.acces, o.seance.entete.statut, o.preparation.manques.length], ['preparee', true, 'preparee', 1]);
  // A signal that changes nothing reads again without a blink: the screen never goes back to « Ouverture… ».
  const avant = vus;
  f.signaler({ versions: {} });
  assert.equal((tenue.lire() as Any).etat, 'preparee');
  await laisser();
  assert.equal((tenue.lire() as Any).etat, 'preparee');
  assert.ok(vus > avant);
  // Opened (here or elsewhere): the access signals, and the store holds the session.
  monde.statut = 'ouverte';
  monde.fil = true;
  f.signaler({ versions: { fil: 1 } });
  await laisser();
  o = tenue.lire() as Any;
  assert.deepEqual([o.etat, o.fil.version, o.seance.entete.statut], ['ouverte', 1, 'ouverte']);

  // The preparation that does not read keeps nothing from opening; « relire » asks again.
  const g = faux();
  const autre = { ...monde, statut: 'preparee', fil: false, preparation: false };
  const b = g.acces as Any;
  b.lireSeance = async () => ({ role: autre.role, entete: { statut: autre.statut } });
  b.lirePreparation = async () => { throw new ErreurAcces('indisponible'); };
  b.lireFil = async () => { if (!autre.fil) throw new ErreurAcces('introuvable'); return { module: 'table/fil', forme: 1, version: 1, etat: {}, alerte: null }; };
  const sans = tenirSeance(() => g.acces);
  await laisser();
  assert.deepEqual([(sans.lire() as Any).etat, (sans.lire() as Any).preparation], ['preparee', null]);
  sans.reessayer();
  await laisser();
  assert.equal((sans.lire() as Any).etat, 'preparee');
});

test('sans fil, une séance qui n’est pas « préparée », ou qu’un autre que son MJ lit, reste introuvable', async () => {
  for (const [statut, role] of [['ouverte', 'mj'], ['close', 'mj'], ['preparee', 'joueur']] as const) {
    const f = faux();
    const a = f.acces as Any;
    a.lireSeance = async () => ({ role, entete: { statut } });
    a.lireFil = async () => { throw new ErreurAcces('introuvable'); };
    const tenue = tenirSeance(() => f.acces);
    await laisser();
    assert.deepEqual(tenue.lire(), { etat: 'echec', code: 'introuvable' }, `${statut} ${role}`);
  }
  // A thread that fails for another reason is a failure of the opening, whatever the status.
  const f = faux();
  const a = f.acces as Any;
  a.lireSeance = async () => ({ role: 'mj', entete: { statut: 'preparee' } });
  a.lireFil = async () => { throw new ErreurAcces('indisponible'); };
  const tenue = tenirSeance(() => f.acces);
  await laisser();
  assert.deepEqual(tenue.lire(), { etat: 'echec', code: 'indisponible' });
});

test('aucune réalisation : l’ouverture échoue tout de suite, et « Réessayer » la redemande', async () => {
  let essais = 0;
  const tenue = tenirSeance(() => { essais += 1; throw new ErreurAcces('indisponible'); });
  assert.deepEqual(tenue.lire(), { etat: 'echec', code: 'indisponible' });
  tenue.reessayer();
  await laisser();
  assert.deepEqual([tenue.lire(), essais], [{ etat: 'echec', code: 'indisponible' }, 2]);
});

test('fermer : l’accès n’est plus suivi, il est fermé une fois, et une réponse tardive est jetée', async () => {
  const f = faux();
  const tenue = tenirSeance(() => f.acces);
  let vus = 0;
  tenue.abonner(() => { vus += 1; });
  tenue.fermer();
  tenue.fermer();
  await laisser();
  assert.deepEqual([tenue.lire(), f.suivi(), f.ferme(), vus], [{ etat: 'ouverture' }, false, 1, 0]);
  tenue.reessayer();
  await laisser();
  assert.deepEqual(f.lectures, { seance: 1, preparation: 1, fil: 1 });
});

test('une tenue fixe rend ce qu’on lui donne et ne lit jamais', () => {
  const o = { etat: 'echec', code: 'indisponible' } as const;
  const tenue = tenueFixe(o);
  assert.equal(tenue.lire(), o);
  tenue.reessayer();
  tenue.abonner(() => assert.fail())();
  assert.equal(tenue.lire(), o);
});

test('la porte se lit dans la balise que l’app écrit, jamais ailleurs', () => {
  const doc = (contenu: string | null) => ({ querySelector: (s: string) => (s === 'meta[name="kanevas-app"]' && contenu !== null ? { getAttribute: () => contenu } : null) }) as unknown as Document;
  assert.equal(porteDeLApp(doc('mj')), 'mj');
  assert.equal(porteDeLApp(doc('joueurs')), 'joueurs');
  for (const autre of [null, '', 'MJ', 'admin']) assert.equal(porteDeLApp(doc(autre)), null);
  assert.equal(porteDeLApp(undefined), null);
});

test('quelle réalisation répond : le site sans balise, l’app par la porte du MJ, personne par celle des joueurs', () => {
  const demande = { univers: '7', seance: 'balise-muette-1' };
  const vus: string[] = [];
  const site = { nom: 'site' } as unknown as AccesSeance;
  const app = { nom: 'app' } as unknown as AccesSeance;
  const deux = { site: (d: typeof demande) => { vus.push(`site ${d.univers} ${d.seance}`); return site; }, app: (d: typeof demande) => { vus.push(`app ${d.univers} ${d.seance}`); return app; } };
  assert.equal(ouvrirAcces(demande, null, deux), site);
  assert.equal(ouvrirAcces(demande, 'mj', deux), app);
  assert.deepEqual(vus, ['site 7 balise-muette-1', 'app 7 balise-muette-1']);
  assert.throws(() => ouvrirAcces(demande, 'joueurs', deux), { name: 'ErreurAcces', code: 'introuvable' });
  // A realisation that is not written yet.
  assert.throws(() => ouvrirAcces(demande, null, { site: null, app: deux.app }), { name: 'ErreurAcces', code: 'indisponible' });
  assert.throws(() => ouvrirAcces(demande, 'mj', { site: deux.site, app: null }), { name: 'ErreurAcces', code: 'indisponible' });
});
