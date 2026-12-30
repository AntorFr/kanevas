// Review of kanevas-api-gestes-ecran-coeur: a census line says `door` only when the **whole** gesture can be done with a
// token (`docs/systemes/api/gestes-ecran.md`). On the global sound library, the screen writes for any GM who sees the
// sound; the token door also wants a library the token writes to hold it. So the two writes are `missing`.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'gestes-sons-globale-'));
delete process.env.DB_PATH;

const { monterInstance, semerMondeApi } = await import('./monde-routes-instance.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerJeton } = await import('../services/jetons.js');
// @ts-expect-error: a build script in plain JavaScript, without types.
const gestes = await import('../../scripts/gestes-api.mjs');

const audio = (graine: number) => {
  const b = Buffer.alloc(2000, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

test('a GM writes on screen a global sound that no library of theirs holds, a token cannot: the census says missing', async (t) => {
  const app = await monterInstance();
  t.after(() => app.close());
  semerMondeApi(app.db);
  const session = async (compte: string) => {
    const res = await app.inject({
      method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
    });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await session('antor'); // GM of « Lame d'Ébène »
  const mira = await session('mira'); // GM of « Les Landes grises » only
  const lame = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get("Lame d'Ébène") as { id: number }).id;
  const depot = await app.inject({
    method: 'POST', url: `/api/univers/${lame}/sons?nom=Taverne&type=fond`,
    headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: audio(1),
  });
  assert.equal(depot.statusCode, 200, depot.body);
  const son = depot.json() as { cle: string; version: number };

  const jeton = {
    authorization: `Bearer ${creerJeton(app.db, trouverCompte(app.db, 'mira')!.id, {
      nom: 'Gestes', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' },
    }, app.horloge()).valeur}`,
  };

  // The screen: Mira holds the sound nowhere, sees it, and writes its common part and its file.
  const ecranPatch = await app.inject({
    method: 'PATCH', url: `/api/sons/${son.cle}`, headers: mira, payload: { version: son.version, description: 'Écran' },
  });
  assert.equal(ecranPatch.statusCode, 200, ecranPatch.body);
  const ecranPut = await app.inject({
    method: 'PUT', url: `/api/sons/${son.cle}/fichier?version=${ecranPatch.json().version}`,
    headers: { ...mira, 'content-type': 'application/octet-stream' }, payload: audio(2),
  });
  assert.equal(ecranPut.statusCode, 200, ecranPut.body);
  const version = ecranPut.json().version as number;

  // Her token, with every universe in writing: neither gesture.
  const jetonPatch = await app.inject({
    method: 'PATCH', url: `/api/v1/sons/${son.cle}`, headers: jeton, payload: { commun: { version, description: 'Jeton' } },
  });
  assert.equal(jetonPatch.statusCode, 404, jetonPatch.body);
  const jetonPut = await app.inject({
    method: 'PUT', url: `/api/v1/sons/${son.cle}/fichier?version=${version}`,
    headers: { ...jeton, 'content-type': 'application/octet-stream' }, payload: audio(3),
  });
  assert.equal(jetonPut.statusCode, 404, jetonPut.body);

  const lot = readFileSync(fileURLToPath(new URL('../../docs/guides/gestes-api/lot-sons.md', import.meta.url)), 'utf8');
  const verdicts = Object.fromEntries(
    gestes.lignesRecensement(lot).map((l: { route: string; verdict: string }) => [l.route, l.verdict]),
  );
  assert.deepEqual(
    [verdicts['PATCH /api/sons/:cle'], verdicts['PUT /api/sons/:cle/fichier']],
    ['missing', 'missing'],
  );
});
