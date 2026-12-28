// Import and the live illustration (AD-image-astre-1): an illustration the import names by file key replaces the live one, the pair goes
// with it (the CHECK of 0068 would refuse a row with both); a replay that names the same key writes nothing.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'import-vivante-'));
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerFiche } = await import('../services/fiches.js');
const { poserIllustrationVivante } = await import('../services/fichiers.js');

test('PATCH {illustration: clé} sur une fiche à illustration vivante : le fichier la remplace, la paire est effacée', async () => {
  const app = await monterApi();
  semerMondeApi(app.db);
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number };
  const antor = trouverCompte(app.db, 'antor')!.id;
  const auth = { authorization: `Bearer ${creerJeton(app.db, antor, { nom: 'E', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' } } as never, app.horloge()).valeur}` };
  const f = creerFiche(app.db, antor, u.id, { type: 'lieu', titre: 'Port', sections: [{ titre: 'A' }] } as never);
  const cle = (app.db.prepare('SELECT cle FROM fiches WHERE id = ?').get(f.id) as { cle: string }).cle;
  const fichier = app.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le, cle_origine) VALUES (?, 'x.png', 'image/png', 4, 'x', 'joueurs', ?, '2026-01-01', 'img:port')").run(u.id, antor).lastInsertRowid as number;
  poserIllustrationVivante(app.db, { compteId: antor }, f.id, 'swn/galaxie', '1');
  const ill = () => app.db.prepare('SELECT illustration_fichier_id i, illustration_outil o, illustration_ref r FROM fiches WHERE id = ?').get(f.id);
  assert.deepEqual(ill(), { i: null, o: 'swn/galaxie', r: '1' });
  const r = await app.inject({ method: 'PATCH', url: `/api/v1/univers/${u.id}/fiches/${cle}`, headers: auth, payload: { illustration: 'img:port' } as never });
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(ill(), { i: fichier, o: null, r: null });
  const rejeu = await app.inject({ method: 'PATCH', url: `/api/v1/univers/${u.id}/fiches/${cle}`, headers: auth, payload: { illustration: 'img:port' } as never });
  assert.equal(rejeu.json().etat, 'inchangee');
});
