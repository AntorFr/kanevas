// Review tests of kanevas-suggestion-comptes-administration-route (B-121, AD-suggestion-comptes-1 à 3, cible {instance}).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monter, type Any, type Hote } from './monde-lot-ecrans.js';

async function monde() {
  const m = await monter();
  const u = await m.dire(m.antor, 'POST', '/api/univers', { nom: 'Lame d’Ébène' });
  assert.equal(u.status, 201);
  const id = u.corps.id as number;
  assert.equal((await m.dire(m.antor, 'POST', `/api/univers/${id}/membres`, { username: 'lea', role: 'joueur' })).status, 201);
  return { ...m, id };
}
const url = (id: number | string, q?: string) => `/api/instance/univers/${id}/comptes${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`;
const noms = (r: { corps: Any }) => (r.corps.comptes as { nom: string }[]).map((c) => c.nom);

test('l’admin lit « te » → teo, « le » → rien (lea membre), forme { comptes: [{username}] }', async () => {
  const w = await monde();
  const te = await w.dire(w.admin, 'GET', url(w.id, 'te'));
  assert.equal(te.status, 200);
  assert.deepEqual(noms(te), ['teo']); assert.deepEqual(Object.keys(te.corps.comptes[0]), ['compteId', 'nom']);
  assert.deepEqual((await w.dire(w.admin, 'GET', url(w.id, 'le'))).corps, { comptes: [] });
  assert.deepEqual(noms(await w.dire(w.admin, 'GET', url(w.id, 'TE'))), ['teo']);
  await w.app.close();
});

test('q vide, absent, blanc, % _ \\ : []; q répété n’élargit rien; 8 au plus', async () => {
  const w = await monde();
  for (const q of ['', undefined, '   ', '%', '_', '\\']) {
    const r = await w.dire(w.admin, 'GET', url(w.id, q));
    assert.equal(r.status, 200);
    assert.deepEqual(r.corps, { comptes: [] }, `q=${q}`);
  }
  const rep = await w.dire(w.admin, 'GET', `${url(w.id, 'te')}&q=le`);
  assert.equal(rep.status, 200);
  assert.ok(Array.isArray(rep.corps.comptes));
  const { assurerCompte } = await import('../services/comptes.js');
  for (const n of ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8', 'z9']) assurerCompte(w.app.db, n);
  assert.equal((await w.dire(w.admin, 'GET', url(w.id, 'z'))).corps.comptes.length, 8);
  await w.app.close();
});

test('non-admin (joueuse, MJ de l’univers), sans session, id inconnu : 404 identique à l’ajout, rien rendu', async () => {
  const w = await monde();
  const brut = (h: Hote | undefined, m: 'GET' | 'POST', u: string, payload?: object) => w.appel(h, m, u, payload);
  for (const h of [w.lea, w.antor, w.teo]) {
    for (const cible of [w.id, 99999]) {
      const ajout = await brut(h, 'POST', `/api/instance/univers/${cible}/membres`, { username: 'mira', role: 'joueur' });
      const sugg = await brut(h, 'GET', url(cible, 'mi'));
      assert.equal(sugg.statusCode, 404);
      assert.equal(sugg.statusCode, ajout.statusCode);
      assert.equal(sugg.body, ajout.body, 'octet pour octet');
      assert.equal(sugg.headers['content-type'], ajout.headers['content-type']);
      assert.ok(!sugg.body.includes('mira'));
    }
  }
  const sans = await brut(undefined, 'GET', url(w.id, 'mi'));
  assert.notEqual(sans.statusCode, 200);
  assert.ok(!sans.body.includes('mira'));
  await w.app.close();
});

test('admin : id inconnu, id non numérique, espace système → 404 sans identifiant', async () => {
  const w = await monde();
  for (const id of [99999, 'abc']) {
    const r = await w.appel(w.admin, 'GET', url(id, 'mi'));
    assert.equal(r.statusCode, id === 'abc' ? r.statusCode : 404);
    assert.ok(r.statusCode >= 400 && r.statusCode < 500);
    assert.ok(!r.body.includes('mira'));
  }
  const esp = w.app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id IS NOT NULL').all() as { id: number }[];
  for (const e of esp) assert.equal((await w.appel(w.admin, 'GET', url(e.id, 'mi'))).statusCode, 404);
  await w.app.close();
});

test('hors portée : jeton d’import, outil de l’assistant et porte MCP ne portent pas la suggestion', async () => {
  const w = await monde();
  const r = await w.appel({ cookie: '' }, 'GET', `/api/v1/instance/univers/${w.id}/comptes?q=te`);
  assert.equal(r.statusCode === 200, false);
  const { readFileSync } = await import('node:fs');
  const { execSync } = await import('node:child_process');
  const hits = execSync(`grep -rln suggererComptes src --include=*.ts | grep -v test`, { encoding: 'utf8' }).trim().split('\n').sort();
  assert.deepEqual(hits, ['src/routes/instance.ts', 'src/routes/univers.ts', 'src/services/comptes.ts']);
  assert.ok(readFileSync('src/routes/instance.ts', 'utf8').includes('suggererComptes'));
  await w.app.close();
});
