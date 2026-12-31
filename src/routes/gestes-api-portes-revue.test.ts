// Review of kanevas-api-gestes-ecran-coeur: a `door` of the census must reach what the screen made, which carries no key
// chosen by a script. A sheet created on screen is deleted by its drawn key, a file uploaded on screen by its id.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'gestes-portes-'));
delete process.env.DB_PATH;

const { monterInstance, semerMondeApi } = await import('./monde-routes-instance.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerJeton } = await import('../services/jetons.js');

test('the deletion doors of the census reach a sheet and a file made on screen', async (t) => {
  const app = await monterInstance();
  t.after(() => app.close());
  semerMondeApi(app.db);
  const connexion = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=antor',
  });
  const antor = { cookie: `kanevas_session=${connexion.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  const jeton = {
    authorization: `Bearer ${creerJeton(app.db, trouverCompte(app.db, 'antor')!.id, {
      nom: 'Gestes', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' },
    }, app.horloge()).valeur}`,
  };
  const u = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get("Lame d'Ébène") as { id: number }).id;
  const compte = (table: 'fiches' | 'fichiers', id: number) =>
    (app.db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE id = ?`).get(id) as { n: number }).n;

  // DELETE /api/univers/:id/fiches/:fid → API DELETE /api/v1/univers/:id/fiches/:cle
  const fiche = await app.inject({
    method: 'POST', url: `/api/univers/${u}/fiches`, headers: antor, payload: { type: 'lieu', titre: 'Née à l’écran' },
  });
  assert.equal(fiche.statusCode, 201, fiche.body);
  const fid = (fiche.json() as { id: number }).id;
  const { cle } = app.db.prepare('SELECT cle FROM fiches WHERE id = ?').get(fid) as { cle: string };
  const suppression = await app.inject({ method: 'DELETE', url: `/api/v1/univers/${u}/fiches/${encodeURIComponent(cle)}`, headers: jeton });
  assert.equal(suppression.statusCode, 204, suppression.body);
  assert.equal(compte('fiches', fid), 0);

  // DELETE /api/univers/:id/fichiers/:fid → API DELETE /api/v1/univers/:id/fichiers/:cle, `:cle` taking the id
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
  const depot = await app.inject({
    method: 'POST', url: `/api/univers/${u}/fichiers`,
    headers: { ...antor, 'content-type': 'multipart/form-data; boundary=b' },
    payload: Buffer.concat([
      Buffer.from('--b\r\nContent-Disposition: form-data; name="fichier"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n'),
      png,
      Buffer.from('\r\n--b--\r\n'),
    ]),
  });
  assert.equal(depot.statusCode, 201, depot.body);
  const fichierId = (depot.json() as { id: number }).id;
  assert.equal(compte('fichiers', fichierId), 1);
  const retrait = await app.inject({ method: 'DELETE', url: `/api/v1/univers/${u}/fichiers/${fichierId}`, headers: jeton });
  assert.equal(retrait.statusCode, 204, retrait.body);
  assert.equal(compte('fichiers', fichierId), 0);
});
