// Feature-level tests for kanevas-jeton-administrateur-main (B-jeton-admin-1, P-25 step 5), written from docs/parcours.md
// and docs/ecrans.md, not from the code. Door only (real server in stub mode, real SQLite, real guard); literal expectations.
// World: the stub seed (« Lame d'Ébène »: antor GM, lea player; « Les Cendres de Vaëlis »: admin GM, antor player).
// The instance routes do not exist yet: a probe is registered through the documented `routesInstance` door.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');
const { trouverCompte } = await import('../services/comptes.js');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Rep = { status: number; json: Any };
type Client = (methode: string, chemin: string, corps?: unknown) => Promise<Rep>;

let app: Any;
let base = '';
const ids: Record<string, number> = {};
const LAME = "Lame d'Ébène";
const CENDRES = 'Les Cendres de Vaëlis';
const SONDE = '/api/v1/instance/sonde-besoin';

async function lire(r: Response): Promise<Rep> {
  const t = await r.text();
  let json: Any = null;
  try { json = JSON.parse(t); } catch { /* empty */ }
  return { status: r.status, json };
}
async function session(compte: string): Promise<Client> {
  const r = await fetch(`${base}/connexion-bouchon`, {
    method: 'POST', redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `compte=${compte}`,
  });
  const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  assert.ok(cookie, `no session for ${compte}`);
  return async (m, p, c) => lire(await fetch(base + p, {
    method: m,
    headers: { cookie, ...(c === undefined ? {} : { 'content-type': 'application/json' }) },
    body: c === undefined ? undefined : JSON.stringify(c),
  }));
}
async function avecJeton(m: string, p: string, valeur: string): Promise<Rep> {
  return lire(await fetch(base + p, { method: m, headers: { authorization: `Bearer ${valeur}` } }));
}
let n = 0;
const ADM = { tous: true, niveauTous: 'administrateur' };
async function creer(c: Client, acces: Any): Promise<Rep> {
  return c('POST', '/api/compte/jetons', { nom: `Besoin admin ${++n}`, dureeJours: 30, acces });
}
async function creerOk(c: Client, acces: Any): Promise<{ jid: number; valeur: string; jeton: Any }> {
  const r = await creer(c, acces);
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return { jid: r.json.jeton.id, valeur: r.json.valeur, jeton: r.json.jeton };
}
function effacerEstampille(compte: string) {
  // The account signs in again without the admin group: the stamp is null (what a sign-in does, see docs/donnees.md).
  app.db.prepare('UPDATE comptes SET admin_vu_le = NULL WHERE id = ?').run(ids['@' + compte]);
}

before(async () => {
  app = await buildApp();
  app.routesInstance((s: Any) => { s.get(SONDE, { config: { portee: 'instance' } }, async () => ({ ok: true })); });
  semerBouchon(app.db);
  await app.listen({ port: 0, host: '127.0.0.1' });
  base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  for (const u of (await (await session('antor'))('GET', '/api/univers')).json) ids[u.nom] = u.id;
  for (const u of (await (await session('admin'))('GET', '/api/univers')).json) ids[u.nom] = u.id;
  for (const c of ['antor', 'lea', 'mira', 'admin']) ids['@' + c] = trouverCompte(app.db, c)!.id;
});
after(() => void app.close());

describe('B-jeton-admin-1 : nominal (P-25 étape 5)', () => {
  it("l'administrateur crée « Tous mes univers » niveau Administrateur ; la liste le lit ainsi ; il ouvre /api/v1/instance, un jeton « ecriture » reçoit 403 niveau_insuffisant", async () => {
    const admin = await session('admin');
    const { jeton, valeur } = await creerOk(admin, ADM);
    assert.equal(jeton.niveauTous, 'administrateur');
    assert.equal(jeton.tous, true);
    const liste = (await admin('GET', '/api/compte/jetons')).json.jetons.find((j: Any) => j.id === jeton.id);
    assert.equal(liste.niveauTous, 'administrateur');
    assert.equal(liste.administrateurActif, true);
    assert.equal((await avecJeton('GET', SONDE, valeur)).status, 200);

    const ecr = await creerOk(admin, { tous: true, niveauTous: 'ecriture' });
    const r = await avecJeton('GET', SONDE, ecr.valeur);
    assert.equal(r.status, 403);
    assert.equal(r.json.code, 'niveau_insuffisant');
  });

  it("le jeton Administrateur écrit comme « Lecture + écriture » là où le compte lit (Cendres), et n'ouvre aucun univers que le compte ne lit pas (Lame)", async () => {
    const { valeur } = await creerOk(await session('admin'), ADM);
    assert.equal((await avecJeton('GET', `/api/v1/univers/${ids[CENDRES]}`, valeur)).status, 200);
    const w = await avecJeton('POST', `/api/v1/univers/${ids[CENDRES]}/lots`, valeur);
    assert.ok(w.status >= 200 && w.status < 300, `écriture Cendres : ${w.status}`);
    for (const [m, p] of [['GET', `/api/v1/univers/${ids[LAME]}`], ['POST', `/api/v1/univers/${ids[LAME]}/lots`]]) {
      const r = await avecJeton(m, p, valeur);
      assert.ok(r.status === 403 || r.status === 404, `${m} Lame : ${r.status}`);
    }
  });
});

describe('B-jeton-admin-1 : bords et inactif', () => {
  it("le compte n'est plus administrateur : le jeton lit « inactif », 403 niveau_insuffisant sur l'instance, ses routes d'univers marchent encore ; une nouvelle connexion admin le réveille", async () => {
    const admin = await session('admin');
    const { jid, valeur } = await creerOk(admin, ADM);
    effacerEstampille('admin');
    const r = await avecJeton('GET', SONDE, valeur);
    assert.equal(r.status, 403);
    assert.equal(r.json.code, 'niveau_insuffisant');
    assert.equal((await avecJeton('GET', `/api/v1/univers/${ids[CENDRES]}`, valeur)).status, 200);
    const w = await avecJeton('POST', `/api/v1/univers/${ids[CENDRES]}/lots`, valeur);
    assert.ok(w.status >= 200 && w.status < 300, `écriture Cendres : ${w.status}`);
    const ligne = (await admin('GET', '/api/compte/jetons')).json.jetons.find((j: Any) => j.id === jid);
    assert.equal(ligne.niveauTous, 'administrateur');
    assert.equal(ligne.administrateurActif, false);
    await session('admin');
    assert.equal((await avecJeton('GET', SONDE, valeur)).status, 200);
  });

  it("modifier les accès vers des univers choisis fait perdre le niveau : plus d'accès à l'instance", async () => {
    const admin = await session('admin');
    const { jid, valeur } = await creerOk(admin, ADM);
    const p = await admin('PATCH', `/api/compte/jetons/${jid}`, { acces: { tous: false, univers: [{ universId: ids[CENDRES], niveau: 'ecriture' }] } });
    assert.equal(p.status, 200, JSON.stringify(p.json));
    assert.notEqual(p.json.jeton.niveauTous, 'administrateur');
    assert.equal((await avecJeton('GET', SONDE, valeur)).status, 403);
  });

  it("un jeton révoqué, inconnu ou absent : 401 jeton_invalide sur l'instance", async () => {
    const admin = await session('admin');
    const { jid, valeur } = await creerOk(admin, ADM);
    assert.equal((await admin('DELETE', `/api/compte/jetons/${jid}`)).status, 200);
    assert.equal((await avecJeton('GET', SONDE, valeur)).status, 401);
    assert.equal((await avecJeton('GET', SONDE, 'kv_inconnu')).status, 401);
    assert.equal((await lire(await fetch(base + SONDE))).status, 401);
  });
});

describe('B-jeton-admin-1 : échecs et exclusions', () => {
  it("aucun autre compte n'obtient le niveau : Léa (joueuse), Antor (MJ), Mira (MJ) reçoivent 403 niveau_insuffisant, aucun jeton ajouté", async () => {
    for (const compte of ['lea', 'antor', 'mira']) {
      const c = await session(compte);
      const avant = (await c('GET', '/api/compte/jetons')).json.jetons.length;
      const r = await creer(c, ADM);
      assert.equal(r.status, 403, compte);
      assert.equal(r.json.code, 'niveau_insuffisant', compte);
      assert.equal((await c('GET', '/api/compte/jetons')).json.jetons.length, avant, compte);
    }
  });

  it("le niveau ne vaut que pour tous les univers : univers choisis avec niveau administrateur refusé 403 ; l'administrateur n'a pas de jeton de plus", async () => {
    const admin = await session('admin');
    const avant = (await admin('GET', '/api/compte/jetons')).json.jetons.length;
    const r = await creer(admin, { tous: false, niveauTous: 'administrateur', univers: [{ universId: ids[CENDRES], niveau: 'ecriture' }] });
    assert.equal(r.status, 403, JSON.stringify(r.json));
    assert.equal((await admin('GET', '/api/compte/jetons')).json.jetons.length, avant);
  });

  it("un jeton ne crée pas de jeton Administrateur, et sa session n'est pas une clé de l'instance (cookie : 401)", async () => {
    const admin = await session('admin');
    const { valeur } = await creerOk(admin, ADM);
    const viaJeton = await lire(await fetch(`${base}/api/compte/jetons`, {
      method: 'POST', headers: { authorization: `Bearer ${valeur}`, 'content-type': 'application/json' },
      body: JSON.stringify({ nom: 'Fils', dureeJours: 30, acces: ADM }),
    }));
    assert.ok(viaJeton.status >= 400 && viaJeton.status < 500, `création par jeton : ${viaJeton.status}`);
    assert.equal((await admin('GET', SONDE)).status, 401);
  });

  it("un compte non administrateur ne voit pas le niveau dans la liste des jetons des autres : la liste d'Antor ne contient aucun jeton Administrateur", async () => {
    await creerOk(await session('admin'), ADM);
    const liste = (await (await session('antor'))('GET', '/api/compte/jetons')).json.jetons;
    assert.equal(liste.filter((j: Any) => j.niveauTous === 'administrateur').length, 0);
  });
});
