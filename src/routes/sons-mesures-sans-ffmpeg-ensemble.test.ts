// Ensemble test of kanevas-sons-mesures, host without ffmpeg (card: « ailleurs un hôte sans ffmpeg laisse les mesures vides
// et le son jouable », « un hôte sans ffmpeg ne mesure rien et le dit »). Own file: the host probe is memoized per process.
// The PATH is emptied before the app loads; the login is the stub's, then the stub is switched off for the deposit.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-sans-ffmpeg-'));
const VIDE = mkdtempSync(join(tmpdir(), 'chemin-vide-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

test('B-126 sans ffmpeg : le son se dépose, reste jouable, mesure « indisponible », aucune valeur, ni gain, ni durée', async () => {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=antor' });
  const h = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const base = `/api/univers/${u.id}/sons`;
  delete process.env.KANEVAS_STUB;
  process.env.PATH = VIDE;
  const corps = Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300));
  const d = await app.inject({ method: 'POST', url: `${base}?nom=Orage&type=fond`, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
  assert.equal(d.statusCode, 200, d.body);
  const cle = d.json().cle;
  await new Promise((r) => setTimeout(r, 1500));
  const l = (await app.inject({ method: 'GET', url: `${base}/${cle}`, headers: h })).json();
  assert.equal(l.mesure.etat, 'indisponible');
  assert.equal(l.mesure.lufs, null);
  assert.equal(l.mesure.canaux, null);
  assert.equal(l.duree, null);
  assert.equal(l.gain, null);
  const f = await app.inject({ method: 'GET', url: `${base}/${cle}/fichier`, headers: h });
  assert.equal(f.statusCode, 200);
  assert.equal(f.rawPayload.length, corps.length);
  const liste = (await app.inject({ method: 'GET', url: base, headers: h })).json().sons as { nom: string }[];
  assert.deepEqual(liste.map((s) => s.nom), ['Orage']);
});
