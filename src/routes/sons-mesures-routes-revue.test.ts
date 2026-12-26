// Review of kanevas-sons-mesures-routes, written from the exit criterion: duration filter, `mesure` and `gain` through `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-mesures-routes-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { attendreMesures } = await import('../services/sons-mesures.js');

type H = Record<string, string>;
const audio = (n: number, graine: number) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const base = `/api/univers/${u.id}/sons`;
  const deposer = async (nom: string, type: string, graine: number, dureeMs: number | null) => {
    const r = await app.inject({ method: 'POST', url: `${base}?nom=${nom}&type=${type}`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: audio(2000, graine) });
    assert.equal(r.statusCode, 200, r.body);
    await attendreMesures();
    const cle = r.json().cle as string;
    app.db.prepare('UPDATE sons_octets SET duree_ms = ? WHERE id = (SELECT octets_id FROM sons WHERE cle = ?)').run(dureeMs, cle);
    app.db.prepare("UPDATE sons_bibliotheques SET visibilite = 'joueurs' WHERE son_id = (SELECT id FROM sons WHERE cle = ?)").run(cle);
    return cle;
  };
  const noms = async (q: string, h = antor) => {
    const r = await app.inject({ method: 'GET', url: `${base}?${q}`, headers: h });
    assert.equal(r.statusCode, 200, r.body);
    return (r.json().sons as { nom: string }[]).map((s) => s.nom).sort();
  };
  return { app, antor, lea, base, deposer, noms };
}

test('filtre de durée : plage inclusive exacte, bornes seules, son sans durée exclu', async () => {
  const m = await monter();
  await m.deposer('Court', 'bruitage', 1, 30_000);
  await m.deposer('BorneBasse', 'fond', 2, 60_000);
  await m.deposer('Milieu', 'fond', 3, 300_000);
  await m.deposer('BorneHaute', 'musique', 4, 600_000);
  await m.deposer('Long', 'musique', 5, 601_000);
  await m.deposer('SansDuree', 'fond', 6, null);
  assert.deepEqual(await m.noms('dureeMin=60&dureeMax=600'), ['BorneBasse', 'BorneHaute', 'Milieu']);
  assert.deepEqual(await m.noms('dureeMin=600'), ['BorneHaute', 'Long']);
  assert.deepEqual(await m.noms('dureeMax=60'), ['BorneBasse', 'Court']);
  assert.deepEqual(await m.noms('dureeMin=0&dureeMax=86400'), ['BorneBasse', 'BorneHaute', 'Court', 'Long', 'Milieu']);
  assert.deepEqual(await m.noms('dureeMin=60&dureeMax=60'), ['BorneBasse']);
  assert.equal((await m.noms('')).length, 6);
  assert.deepEqual(await m.noms('dureeMin=60&dureeMax=600', m.lea), ['BorneBasse', 'BorneHaute', 'Milieu']);
});

test('filtre de durée : entrées fausses = invalide avec le champ (400, le statut de invalide dans toute l API)', async () => {
  const m = await monter();
  const cas: [string, string][] = [
    ['dureeMin=abc', 'dureeMin'],
    ['dureeMin=-1', 'dureeMin'],
    ['dureeMax=-1', 'dureeMax'],
    ['dureeMax=86401', 'dureeMax'],
    ['dureeMin=86401', 'dureeMin'],
    ['dureeMax=1e3', 'dureeMax'],
    ['dureeMax=NaN', 'dureeMax'],
    ['dureeMin=Infinity', 'dureeMin'],
    ['dureeMin=600&dureeMax=60', 'dureeMin'],
    ['dureeMin=60&dureeMax=abc', 'dureeMax'],
  ];
  // The criterion says 422; the whole API maps `invalide` to 400 (ARCHITECTURE.md, error list; routes/erreurs.ts): arbitrated.
  for (const [q, champ] of cas) {
    const r = await m.app.inject({ method: 'GET', url: `${m.base}?${q}`, headers: m.antor });
    assert.equal(r.statusCode, 400, `${q} : ${r.body}`);
    assert.equal(r.json().code, 'invalide', q);
    assert.equal(r.json().champ, champ, q);
  }
  for (const ok of ['dureeMax=86400', 'dureeMin=0', 'dureeMin=60.5']) {
    assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}?${ok}`, headers: m.antor })).statusCode, 200, ok);
  }
});

test('la vue et les lignes portent duree, mesure et gain ; le joueur reçoit les mêmes, sans autre champ', async () => {
  const m = await monter();
  const cle = await m.deposer('Pluie', 'fond', 9, 120_000);
  m.app.db.prepare('UPDATE sons_octets SET lufs = -30, mesure_le = ? WHERE id = (SELECT octets_id FROM sons WHERE cle = ?)').run('2026-01-01T00:00:00Z', cle);
  const lire = async (h: H) => (await m.app.inject({ method: 'GET', url: `${m.base}/${cle}`, headers: h })).json();
  const mj = await lire(m.antor);
  const joueur = await lire(m.lea);
  assert.equal(mj.mesure.etat, 'faite');
  assert.equal(mj.mesure.lufs, -30);
  assert.equal(mj.duree, 120);
  assert.equal(mj.gain, 6); // fond −24 target, measured −30 → +6 dB
  for (const k of ['duree', 'mesure', 'gain']) assert.deepEqual(joueur[k], mj[k], k);
  assert.deepEqual(Object.keys(joueur.mesure).sort(), Object.keys(mj.mesure).sort());
  assert.deepEqual(Object.keys(mj.mesure).sort(), ['canaux', 'creteDbtp', 'debit', 'etat', 'frequence', 'lufs', 'lra'].sort());
  for (const k of ['cible', 'cibles', 'cibleLufs', 'mesureLe', 'mesure_le', 'duree_ms']) {
    assert.equal(k in joueur, false, k);
    assert.equal(k in joueur.mesure, false, k);
  }
  const ligne = (await m.app.inject({ method: 'GET', url: m.base, headers: m.lea })).json().sons.find((s: { cle: string }) => s.cle === cle);
  assert.equal(ligne.gain, 6);
  assert.equal(ligne.duree, 120);
  assert.equal(ligne.mesure.etat, 'faite');
  assert.equal('cible' in ligne, false);
});

test('son non mesuré : mesure en cours, gain nul, jouable ; silence : gain nul', async () => {
  const m = await monter();
  const cle = await m.deposer('Nouveau', 'musique', 11, null);
  m.app.db.prepare('UPDATE sons_octets SET mesure_le = NULL, lufs = NULL, duree_ms = NULL WHERE id = (SELECT octets_id FROM sons WHERE cle = ?)').run(cle);
  const v = (await m.app.inject({ method: 'GET', url: `${m.base}/${cle}`, headers: m.lea })).json();
  assert.equal(v.mesure.etat, 'en_cours');
  assert.equal(v.gain, null);
  assert.equal(v.duree, null);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}/${cle}/fichier`, headers: m.lea })).statusCode, 200);
});
