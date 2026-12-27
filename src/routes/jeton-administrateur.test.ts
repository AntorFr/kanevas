// kanevas-sons-administration-jeton (AD-sons-admin-1, AD-sons-8): the level « Administrateur » of a token.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { creerJeton, niveauEffectif, verifierJeton, modifierAcces, listerJetonsDuCompte } = await import('../services/jetons.js');
const { trouverCompte, estAdministrateurJeton } = await import('../services/comptes.js');
const { SESSION_MAX_AGE_S } = await import('../services/session.js');
type Any = Record<string, any>;

async function connecter(app: Awaited<ReturnType<typeof monterApi>>, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const ADM = { tous: true, niveauTous: 'administrateur' };

async function monde() {
  const app = await monterApi();
  app.routesInstance((s) => { s.get('/api/v1/instance/sonde', { config: { portee: 'instance' } }, async () => ({ ok: true })); });
  const admin = await connecter(app, 'admin');
  const antor = await connecter(app, 'antor');
  const id = (n: string) => trouverCompte(app.db, n)!.id;
  const univ = (await app.inject({ method: 'POST', url: '/api/univers', headers: admin, payload: { nom: 'Lame' } })).json() as Any;
  const creer = (h: Any | undefined, acces: unknown = ADM, extra: Any = {}) =>
    app.inject({ method: 'POST', url: '/api/compte/jetons', headers: h, payload: { nom: 'T', dureeJours: 30, acces, ...extra } });
  const sonde = (valeur: string, url = '/api/v1/instance/sonde') => app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${valeur}` } });
  return { app, admin, antor, id, univ, creer, sonde };
}

test('création : la session administrateur crée un jeton administrateur « tous » ; le niveau effectif est ecriture', async () => {
  const m = await monde();
  const r = await m.creer(m.admin);
  assert.equal(r.statusCode, 201, r.body);
  assert.equal(r.json().jeton.niveauTous, 'administrateur');
  const j = verifierJeton(m.app.db, r.json().valeur, m.app.horloge())!;
  assert.equal(niveauEffectif(m.app.db, j, m.univ.id).niveau, 'ecriture');
  // On a universe of its own, it reads and writes as ecriture.
  const v = r.json().valeur;
  const lu = await m.app.inject({ method: 'GET', url: `/api/v1/univers/${m.univ.id}/fiches`, headers: { authorization: `Bearer ${v}` } });
  assert.equal(lu.statusCode, 200, lu.body);
});

test('création refusée : session non administrateur, univers choisis, système, jeton, sans session', async () => {
  const m = await monde();
  const r1 = await m.creer(m.antor);
  assert.equal(r1.statusCode, 403); assert.equal(r1.json().code, 'niveau_insuffisant');
  const r2 = await m.creer(m.admin, { tous: false, niveauTous: 'administrateur', univers: [{ universId: m.univ.id, niveau: 'ecriture' }] });
  assert.equal(r2.statusCode, 403, r2.body);
  const r3 = await m.creer(m.admin, ADM, { systemes: [{ id: 1, niveau: 'lecture' }] });
  assert.equal(r3.statusCode, 403, r3.body);
  const r4 = await m.creer(undefined);
  assert.ok([401, 403].includes(r4.statusCode));
  // A token never creates one: the service has no session door.
  const idAdmin = m.id('admin');
  for (const porte of [undefined, { session: false, admin: true }, { session: true, admin: false }] as const) {
    assert.throws(() => creerJeton(m.app.db, idAdmin, { nom: 'T', dureeJours: 30, acces: ADM } as never, m.app.horloge(), porte as never),
      (e: Any) => e.code === 'refuse' || e.type === 'refuse' || /administrateur/.test(e.message));
  }
  // Nothing was written by the refusals.
  assert.equal(listerJetonsDuCompte(m.app.db, idAdmin, m.app.horloge()).length, 0);
});

test('une valeur d’accès saugrenue ne crée rien ; un corps ne peut pas forcer la porte', async () => {
  const m = await monde();
  const r = await m.creer(m.admin, { tous: true, niveauTous: 'root' });
  assert.equal(r.statusCode, 400, r.body);
  const r2 = await m.creer(m.antor, ADM, { session: true, admin: true });
  assert.equal(r2.statusCode, 403);
});

test('garde /api/v1/instance : ecriture 403, administrateur frais passe, estampille périmée ou compte déchu 403 mais ecriture gardée', async () => {
  const m = await monde();
  const adm = (await m.creer(m.admin)).json().valeur as string;
  const ecr = (await m.creer(m.admin, { tous: true, niveauTous: 'ecriture' })).json().valeur as string;
  const e = await m.sonde(ecr);
  assert.equal(e.statusCode, 403); assert.deepEqual(e.json(), { message: 'Niveau insuffisant.', code: 'niveau_insuffisant' });
  assert.equal((await m.sonde(adm)).statusCode, 200);
  assert.equal((await m.sonde('kvs_inconnu')).statusCode, 401);
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/v1/instance/sonde' })).statusCode, 401);
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/v1/instance/absente', headers: { authorization: `Bearer ${adm}` } })).statusCode, 404);
  // The cookie of the admin is no key of this door.
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/v1/instance/sonde', headers: m.admin })).statusCode, 401);
  const liste = () => (listerJetonsDuCompte(m.app.db, m.id('admin'), m.app.horloge()) as Any[]).find((j) => j.niveauTous === 'administrateur')!;
  assert.equal(liste().administrateurActif, true);
  assert.equal((listerJetonsDuCompte(m.app.db, m.id('admin'), m.app.horloge()) as Any[]).find((j) => j.niveauTous === 'ecriture')!.administrateurActif, false);

  // Stamp older than a session's life (app clock moved).
  const reel = m.app.horloge;
  m.app.horloge = () => new Date(reel().getTime() + (SESSION_MAX_AGE_S + 60) * 1000);
  assert.equal((await m.sonde(adm)).statusCode, 403);
  assert.equal(liste().administrateurActif, false);
  assert.equal(estAdministrateurJeton(m.app.db, m.id('admin'), m.app.horloge()), false);
  const tj = verifierJeton(m.app.db, adm, m.app.horloge())!;
  assert.equal(niveauEffectif(m.app.db, tj, m.univ.id).niveau, 'ecriture');
  const sur = await m.app.inject({ method: 'GET', url: `/api/v1/univers/${m.univ.id}/fiches`, headers: { authorization: `Bearer ${adm}` } });
  assert.equal(sur.statusCode, 200, sur.body);
  m.app.horloge = reel;
  assert.equal((await m.sonde(adm)).statusCode, 200);

  // Just inside the life: still passes.
  m.app.horloge = () => new Date(reel().getTime() + (SESSION_MAX_AGE_S - 60) * 1000);
  assert.equal((await m.sonde(adm)).statusCode, 200);
  m.app.horloge = reel;

  // The account signs in again without the group: stamp cleared.
  m.app.db.prepare('UPDATE comptes SET admin_vu_le = NULL WHERE id = ?').run(m.id('admin'));
  assert.equal((await m.sonde(adm)).statusCode, 403);
  assert.equal(liste().administrateurActif, false);
  // A new admin sign-in revives it.
  await connecter(m.app, 'admin');
  assert.equal((await m.sonde(adm)).statusCode, 200);
});

test('la connexion pose l’estampille seulement avec le groupe ; une session non admin n’en laisse pas', async () => {
  const m = await monde();
  const lire = (n: string) => (m.app.db.prepare('SELECT admin_vu_le v FROM comptes WHERE id = ?').get(m.id(n)) as { v: string | null }).v;
  assert.ok(lire('admin'));
  assert.equal(lire('antor'), null);
});

test('la jumelle session /api/instance lit les groupes du cookie, jamais l’estampille', async () => {
  const m = await monde();
  m.app.db.prepare('UPDATE comptes SET admin_vu_le = NULL WHERE id = ?').run(m.id('admin'));
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/instance/jetons', headers: m.admin })).statusCode, 200);
  m.app.db.prepare('UPDATE comptes SET admin_vu_le = ? WHERE id = ?').run(new Date().toISOString(), m.id('antor'));
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/instance/jetons', headers: m.antor })).statusCode, 404);
});

test('modifier les accès d’un jeton administrateur vers des univers choisis le ramène à ecriture ; il ne se re-promeut pas', async () => {
  const m = await monde();
  const r = (await m.creer(m.admin)).json();
  const adm = r.valeur as string;
  const jid = r.jeton.id as number;
  const idAdmin = m.id('admin');
  // Staying « tous » administrateur keeps the level.
  void idAdmin; void modifierAcces;
  const p0 = await m.app.inject({ method: 'PATCH', url: `/api/compte/jetons/${jid}`, headers: m.admin, payload: { acces: ADM } });
  assert.equal(p0.statusCode, 200, p0.body);
  assert.equal(p0.json().jeton?.niveauTous ?? p0.json().niveauTous, 'administrateur');
  assert.equal((await m.sonde(adm)).statusCode, 200);
  const p = await m.app.inject({ method: 'PATCH', url: `/api/compte/jetons/${jid}`, headers: m.admin,
    payload: { acces: { tous: false, univers: [{ universId: m.univ.id, niveau: 'ecriture' }] } } });
  assert.equal(p.statusCode, 200, p.body);
  assert.notEqual(p.json().jeton?.niveauTous, 'administrateur');
  assert.equal((await m.sonde(adm)).statusCode, 403);
  const row = m.app.db.prepare('SELECT tous, niveau_tous FROM jetons_api WHERE id = ?').get(jid) as Any;
  assert.notEqual(row.niveau_tous, 'administrateur');
  // A non-admin token cannot be promoted through a modification.
  const ecr = (await m.creer(m.admin, { tous: true, niveauTous: 'ecriture' })).json();
  const p2 = await m.app.inject({ method: 'PATCH', url: `/api/compte/jetons/${ecr.jeton.id}`, headers: m.admin, payload: { acces: ADM } });
  assert.ok(p2.statusCode >= 400, p2.body);
  assert.equal((m.app.db.prepare('SELECT niveau_tous n FROM jetons_api WHERE id = ?').get(ecr.jeton.id) as Any).n, 'ecriture');
});
