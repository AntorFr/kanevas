// Review of kanevas-sons-mesures-ecrans: the global view of a sound (E-32 of /sons/:cle) carries duree, mesure and gain.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-globale-mesures-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { attendreMesures } = await import('../services/sons-mesures.js');

const audio = (n: number, graine: number) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string) => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const mira = await co('mira'); // MJ elsewhere, no right on this sound
  const lame = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get("Lame d'Ébène") as { id: number }).id;
  const deposer = async (type: string, graine: number) => {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${lame}/sons?nom=${type}${graine}&type=${type}`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: audio(2000, graine) });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  return { app, antor, mira, lame, deposer };
}

test('la vue globale porte duree, mesure et gain comme la bibliothèque, pour deux types', async () => {
  const m = await monter();
  const a = await m.deposer('musique', 1);
  const b = await m.deposer('bruitage', 2);
  await attendreMesures();
  for (const s of [a, b]) {
    const g = (await m.app.inject({ method: 'GET', url: `/api/sons/${s.cle}`, headers: m.antor })).json();
    const l = (await m.app.inject({ method: 'GET', url: `/api/univers/${m.lame}/sons/${s.cle}`, headers: m.antor })).json();
    assert.equal(g.mesure.etat, 'faite');
    assert.equal(g.duree, 2);
    assert.equal(g.mesure.lufs, -23);
    assert.deepEqual(g.mesure, l.mesure);
    assert.equal(g.gain, l.gain);
    assert.equal(g.duree, l.duree);
  }
  const ga = (await m.app.inject({ method: 'GET', url: `/api/sons/${a.cle}`, headers: m.antor })).json().gain;
  const gb = (await m.app.inject({ method: 'GET', url: `/api/sons/${b.cle}`, headers: m.antor })).json().gain;
  assert.notEqual(ga, gb, 'le gain suit le type');
});

test('la vue globale : sonie nulle donne gain nul, non mesuré donne « en_cours » sans valeurs', async () => {
  const m = await monter();
  const s = await m.deposer('fond', 3);
  await attendreMesures();
  m.app.db.prepare('UPDATE sons_octets SET lufs = NULL').run();
  const nul = (await m.app.inject({ method: 'GET', url: `/api/sons/${s.cle}`, headers: m.antor })).json();
  assert.ok(!nul.gain, `gain ${nul.gain}`);
  m.app.db.prepare('UPDATE sons_octets SET mesure_le = NULL, duree_ms = NULL, lufs = NULL, debit = NULL').run();
  const cours = (await m.app.inject({ method: 'GET', url: `/api/sons/${s.cle}`, headers: m.antor })).json();
  assert.equal(cours.mesure.etat, 'en_cours');
  assert.equal(cours.duree, null);
  assert.equal(cours.mesure.lufs, null);
});

test('la vue globale ne livre rien de plus à qui ne lit pas le son', async () => {
  const m = await monter();
  const s = (await m.deposer('musique', 4)) as { cle: string; version: number };
  await attendreMesures();
  const pr = await m.app.inject({ method: 'PATCH', url: `/api/univers/${m.lame}/sons/${s.cle}`, headers: m.antor, payload: { version: s.version, prive: true } });
  assert.equal(pr.statusCode, 200, pr.body);
  const r = await m.app.inject({ method: 'GET', url: `/api/sons/${s.cle}`, headers: m.mira });
  assert.equal(r.statusCode, 404);
  assert.ok(!/mesure|lufs|gain/.test(r.body));
});
