// Tests of kanevas-navigation-univers-ouverture-rapide-contrat written from the exit criterion (AD-ouverture-2, AD-63):
// the query E-44 sends, `GET /api/univers/:id/fiches?q=`, keeps the existing guards: a GM-only sheet is the GM's, not Léa's.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
type App = Awaited<ReturnType<typeof monterPersonnages>>;

async function connecter(app: App, compte: string) {
  const res = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}

async function monter() {
  const app = await monterPersonnages();
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const u = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'Ouverture' } })).json();
  const base = `/api/univers/${u.id}`;
  await app.inject({ method: 'POST', url: `${base}/membres`, headers: antor, payload: { username: 'lea' } });
  const fiche = async (titre: string, publique: boolean) => {
    const r = await app.inject({ method: 'POST', url: `${base}/fiches`, headers: antor, payload: { type: 'lieu', titre } });
    assert.equal(r.statusCode, 201, r.body);
    const id = (r.json() as { id: number }).id;
    const s = (await app.inject({ method: 'POST', url: `${base}/fiches/${id}/sections`, headers: antor, payload: { titre: 'Texte', contenu: 'x' } })).json();
    if (publique) await app.inject({ method: 'PATCH', url: `${base}/fiches/${id}/sections/${s.id}`, headers: antor, payload: { joueursLisent: true } });
    return id;
  };
  return { app, antor, lea, base, fiche };
}
const titres = (r: { json(): unknown }) => ((r.json() as { fiches: { titre: string }[] }).fiches).map((f) => f.titre);

test('?q= : une fiche MJ seul est rendue au MJ, pas à Léa ; une fiche publique aux deux', async () => {
  const { app, antor, lea, base, fiche } = await monter();
  await fiche('Zorglub secret', false);
  await fiche('Zorglub public', true);
  const mj = await app.inject({ method: 'GET', url: `${base}/fiches?q=Zorglub`, headers: antor });
  assert.equal(mj.statusCode, 200);
  assert.deepEqual(titres(mj).sort(), ['Zorglub public', 'Zorglub secret']);
  const joueuse = await app.inject({ method: 'GET', url: `${base}/fiches?q=Zorglub`, headers: lea });
  assert.deepEqual(titres(joueuse), ['Zorglub public']);
  await app.close();
});

test('?q=…&mode=joueur : le MJ en Mode Joueur ne reçoit pas la fiche MJ seul', async () => {
  const { app, antor, base, fiche } = await monter();
  await fiche('Zorglub secret', false);
  await fiche('Zorglub public', true);
  const r = await app.inject({ method: 'GET', url: `${base}/fiches?q=Zorglub&mode=joueur`, headers: antor });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(titres(r), ['Zorglub public']);
  await app.close();
});

test('?q= sans correspondance : liste vide, et aucun compte de fiches cachées dans la réponse', async () => {
  const { app, lea, base, fiche } = await monter();
  await fiche('Zorglub secret', false);
  const r = await app.inject({ method: 'GET', url: `${base}/fiches?q=Zorglub`, headers: lea });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(titres(r), []);
  assert.ok(!/cach|masqu|hidden/i.test(r.body), r.body);
  await app.close();
});
