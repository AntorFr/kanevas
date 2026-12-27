// Review tests of kanevas-personnages-gerer-portrait (B-195, AD-117, AD-personnages-gerer-2), written from the exit criterion.
// Door: POST /api/univers/:id/fichiers with the multipart fields `personnage` and `version`, on the stub seed
// (Éneria d'essai: Mira and Antor GM, Léa and Roxane players; Marta Venn linked to Léa, Orlan Pike linked to nobody).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'portrait-review-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
const { compterFichiersTmp } = await import('./fichiers-temporaires.js');
const { encoderSession, SESSION_COOKIE } = await import('../services/session.js');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const PDF = Buffer.from('%PDF-1.4 tarifs');
const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const octets = () => compterFichiersTmp(RACINE);

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  const version = (id = marta) => one(app, 'SELECT version FROM swn_personnages WHERE id = ?', id).version as number;
  const envoyer = (u: string, contenu: Buffer, champs: Record<string, string>) => {
    const B = 'XB';
    const parts: Buffer[] = Object.entries(champs).map(([k, v]) =>
      Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    parts.push(Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="portrait.png"\r\nContent-Type: image/png\r\n\r\n`),
      contenu, Buffer.from(`\r\n--${B}--\r\n`));
    return app.inject({ method: 'POST', url: `/api/univers/${E}/fichiers`,
      headers: { ...cookie(u), 'content-type': `multipart/form-data; boundary=${B}` }, payload: Buffer.concat(parts) });
  };
  const lire = (u: string, id = marta) => app.inject({ method: 'GET', url: `/api/univers/${E}/outils/swn/personnages/${id}`, headers: cookie(u) });
  const fichiers = () => one(app, 'SELECT COUNT(*) n FROM fichiers').n as number;
  return { app, cookie, E, marta, orlan, version, envoyer, lire, fichiers };
}

test('Léa liée ajoute un PNG comme portrait : fichier joueurs malgré visibilite=mj, utilisé nulle part, portrait sur la vue', async () => {
  const w = await monde();
  const avant = w.version();
  const lignes = () => one(w.app, "SELECT COUNT(*) n FROM historique WHERE geste = 'identite'").n as number;
  const l0 = lignes();
  const r = await w.envoyer('lea', PNG, { personnage: String(w.marta), version: String(avant), visibilite: 'mj' });
  assert.equal(r.statusCode, 201, r.body);
  const f = r.json();
  assert.equal(f.visibilite, 'joueurs');
  assert.equal(one(w.app, 'SELECT visibilite FROM fichiers WHERE id = ?', f.id).visibilite, 'joueurs');
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM fichiers_sections WHERE fichier_id = ?', f.id).n, 0);
  const d = await w.app.inject({ method: 'GET', url: `/api/univers/${w.E}/fichiers/${f.id}/detail`, headers: w.cookie('lea') });
  assert.equal(d.statusCode, 200);
  assert.deepEqual(d.json().usages ?? [], []);
  const v = (await w.lire('lea')).json();
  assert.equal(v.portrait.id, f.id);
  assert.equal(w.version(), avant + 1);
  assert.equal(lignes(), l0 + 1);
});

test('le MJ ajoute le portrait d’un personnage sans joueur ; le joueur lié ne peut pas poser celui d’un autre', async () => {
  const w = await monde();
  const ok = await w.envoyer('mira', PNG, { personnage: String(w.orlan), version: String(w.version(w.orlan)) });
  assert.equal(ok.statusCode, 201, ok.body);
  const n = w.fichiers(), o = octets();
  const ko = await w.envoyer('lea', PNG, { personnage: String(w.orlan), version: String(w.version(w.orlan)) });
  assert.equal(ko.statusCode, 404);
  assert.equal(w.fichiers(), n);
  assert.equal(octets(), o);
});

test('un PDF est refusé pas_une_image : aucune ligne, aucun octet, portrait inchangé', async () => {
  const w = await monde();
  const n = w.fichiers(), o = octets(), v = w.version();
  const r = await w.envoyer('lea', PDF, { personnage: String(w.marta), version: String(v) });
  assert.equal(r.statusCode, 400, r.body);
  assert.equal(r.json().code, 'pas_une_image');
  assert.equal(w.fichiers(), n);
  assert.equal(octets(), o);
  assert.equal(w.version(), v);
  assert.equal((await w.lire('lea')).json().portrait, null);
});

test('Roxane (non liée, membre) et Teo (non membre) reçoivent 404 ; rien n’est gardé', async () => {
  const w = await monde();
  const n = w.fichiers(), o = octets(), v = w.version();
  for (const u of ['roxane', 'teo']) {
    const r = await w.envoyer(u, PNG, { personnage: String(w.marta), version: String(v) });
    assert.equal(r.statusCode, 404, u);
  }
  const inconnu = await w.envoyer('lea', PNG, { personnage: '999999', version: '1' });
  assert.equal(inconnu.statusCode, 404);
  assert.equal(w.fichiers(), n);
  assert.equal(octets(), o);
  assert.equal(w.version(), v);
});

test('version périmée : 409 personnage_modifie, aucune ligne, aucun octet sur le volume, version inchangée', async () => {
  const w = await monde();
  const n = w.fichiers(), o = octets(), v = w.version();
  const r = await w.envoyer('lea', PNG, { personnage: String(w.marta), version: String(v + 1) });
  assert.equal(r.statusCode, 409, r.body);
  assert.equal(r.json().code, 'personnage_modifie');
  assert.equal(w.fichiers(), n);
  assert.equal(octets(), o);
  assert.equal(w.version(), v);
});

test('version absente ou illisible : 400, rien de gardé', async () => {
  const w = await monde();
  const n = w.fichiers(), o = octets();
  for (const champs of [{ personnage: String(w.marta) }, { personnage: String(w.marta), version: 'x' }, { personnage: 'abc', version: '1' }]) {
    const r = await w.envoyer('lea', PNG, champs);
    assert.ok(r.statusCode === 400 || r.statusCode === 422, `${JSON.stringify(champs)} → ${r.statusCode}`);
  }
  assert.equal(w.fichiers(), n);
  assert.equal(octets(), o);
});
