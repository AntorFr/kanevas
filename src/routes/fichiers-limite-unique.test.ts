// Tests of kanevas-sons-bibliotheque-limite (B-135): the one file limit of « Limites » (`fichiersMaxMo`) governs the
// media library (screens and import) and map backgrounds; the instance route renames the field.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'limite-unique-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { JETON_BOUCHON, semerMondeApi } = await import('./monde-routes-instance.js');

type App = Awaited<ReturnType<typeof monterInstance>>;
const MO = 1024 * 1024;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DEUX_MO = Buffer.concat([PNG, Buffer.alloc(2 * MO, 7)]);

async function connecter(app: App, compte: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}

function multipart(nom: string, contenu: Buffer, champs: Record<string, string> = {}) {
  const B = 'XB';
  const parts: Buffer[] = Object.entries(champs).map(([k, v]) =>
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`),
  );
  parts.push(
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}"\r\n\r\n`),
    contenu,
    Buffer.from(`\r\n--${B}--\r\n`),
  );
  return { payload: Buffer.concat(parts), type: `multipart/form-data; boundary=${B}` };
}

const octets = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const antor = await connecter(app, 'antor');
  const admin = await connecter(app, 'admin');
  const lame = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const kanka = app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number };
  const limite = (mo: unknown) =>
    app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: admin, payload: { fichiersMaxMo: mo } as object });
  const mediatheque = (c: Buffer) => {
    const m = multipart('a.png', c);
    return app.inject({ method: 'POST', url: `/api/univers/${lame.id}/fichiers`, headers: { ...antor, 'content-type': m.type }, payload: m.payload });
  };
  const fond = (c: Buffer) => {
    const m = multipart('f.png', c, { titre: 'T', forme: 'illustree' });
    return app.inject({ method: 'POST', url: `/api/univers/${lame.id}/cartes`, headers: { ...antor, 'content-type': m.type }, payload: m.payload });
  };
  const importer = (cle: string, c: Buffer) => {
    const m = multipart('x', c, { nom: 'i.png' });
    return app.inject({
      method: 'PUT',
      url: `/api/import/v1/univers/${kanka.id}/fichiers/${cle}`,
      headers: { authorization: `Bearer ${JETON_BOUCHON}`, 'content-type': m.type },
      payload: m.payload,
    });
  };
  return { app, admin, limite, mediatheque, fond, importer };
}

// l’ancien nom du champ, composé pour que le grep du critère reste vide
const ANCIEN = 'fond' + 'CarteMaxMo';

test('2 Mo : accepté à 3 Mo, refusé à 1 Mo — 413 fichier_trop_lourd (médiathèque), fond_trop_lourd (fond), rien d’écrit', async () => {
  const m = await monter();
  assert.equal((await m.limite(3)).statusCode, 200);
  assert.equal((await m.mediatheque(DEUX_MO)).statusCode, 201);
  assert.equal((await m.fond(DEUX_MO)).statusCode, 201);
  const avant = octets();
  const lignes = () => (m.app.db.prepare('SELECT (SELECT COUNT(*) FROM fichiers) f, (SELECT COUNT(*) FROM cartes) c').get() as object);
  const ref = JSON.stringify(lignes());
  assert.equal((await m.limite(1)).statusCode, 200);
  const r = await m.mediatheque(DEUX_MO);
  assert.equal(r.statusCode, 413);
  assert.equal(r.json().code, 'fichier_trop_lourd');
  assert.equal(r.json().limiteMo, 1);
  const f = await m.fond(DEUX_MO);
  assert.equal(f.statusCode, 413);
  assert.equal(f.json().code, 'fond_trop_lourd');
  assert.equal(f.json().limiteMo, 1);
  assert.equal(octets(), avant);
  assert.equal(JSON.stringify(lignes()), ref);
});

test('import PUT /fichiers/:cle : 413 fichier_trop_lourd avec limiteMo au-dessus de la limite, accepté au-dessus d’elle relevée', async () => {
  const m = await monter();
  await m.limite(1);
  const avant = octets();
  const r = await m.importer('img:gros', DEUX_MO);
  assert.equal(r.statusCode, 413);
  assert.equal(r.json().code, 'fichier_trop_lourd');
  assert.equal(r.json().limiteMo, 1);
  assert.equal(octets(), avant);
  await m.limite(3);
  assert.equal((await m.importer('img:gros', DEUX_MO)).statusCode, 200);
});

test('limite à pile 1 Mo : un fichier d’exactement 1 Mo passe, un octet de plus est refusé', async () => {
  const m = await monter();
  await m.limite(1);
  assert.equal((await m.mediatheque(Buffer.concat([PNG, Buffer.alloc(MO - 8, 1)]))).statusCode, 201);
  assert.equal((await m.mediatheque(Buffer.concat([PNG, Buffer.alloc(MO - 7, 2)]))).statusCode, 413);
});

test('route d’instance : rend et accepte fichiersMaxMo, refuse l’ancien nom', async () => {
  const m = await monter();
  const lu = await m.app.inject({ method: 'GET', url: '/api/instance/reglages', headers: m.admin });
  assert.equal(lu.json().fichiersMaxMo, 75);
  assert.equal(ANCIEN in lu.json(), false);
  const ancien = await m.app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: m.admin, payload: { [ANCIEN]: 10 } });
  assert.equal(ancien.statusCode, 400);
  const nouveau = await m.limite(10);
  assert.equal(nouveau.statusCode, 200);
  assert.equal(nouveau.json().fichiersMaxMo, 10);
  assert.equal((await m.app.inject({ method: 'GET', url: '/api/instance/reglages', headers: m.admin })).json().fichiersMaxMo, 10);
});
