// Review of kanevas-sons-bibliotheque-routes, written from the exit criterion: the sound library through `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-routes-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

type H = Record<string, string>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};
const fichiersSurDisque = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const admin = await co('admin');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const base = `/api/univers/${u.id}/sons`;
  const brut = (h: H, method: 'POST' | 'PUT', url: string, corps: Buffer) =>
    app.inject({ method, url, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
  return { app, antor, lea, admin, u, base, brut };
}

test('POST : clé tirée par le serveur ; PUT sous une clé portée ; mêmes octets = son_existant avec la clé, un seul fichier', async () => {
  const m = await monter();
  const a = await m.brut(m.antor, 'POST', `${m.base}?nom=Pluie&type=fond`, audio(2000));
  assert.equal(a.statusCode, 200, a.body);
  const cle = a.json().cle as string;
  assert.ok(cle);
  const apres = fichiersSurDisque();
  const b = await m.brut(m.antor, 'PUT', `${m.base}/orage-lointain?nom=Orage&type=fond`, audio(2000));
  assert.equal(b.statusCode, 409, b.body);
  assert.equal(b.json().code, 'son_existant');
  assert.equal(b.json().cle, cle);
  assert.equal(fichiersSurDisque(), apres);
  const c = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre?nom=Tonnerre&type=bruitage`, audio(2000, 7));
  assert.equal(c.statusCode, 200, c.body);
  assert.equal(c.json().cle, 'tonnerre');
  const dup = await m.brut(m.antor, 'PUT', `${m.base}/tonnerre?nom=Autre&type=bruitage`, audio(3000, 9));
  assert.equal(dup.statusCode, 409);
});

test('format_inconnu, type_invalide, 413 fichier_trop_lourd', async () => {
  const m = await monter();
  const avant = fichiersSurDisque();
  const f = await m.brut(m.antor, 'POST', `${m.base}?nom=X&type=fond`, Buffer.from('ceci est du texte, pas de l’audio'));
  assert.equal(f.json().code, 'format_inconnu', f.body);
  const t = await m.brut(m.antor, 'POST', `${m.base}?nom=X&type=nimporte`, audio(100));
  assert.equal(t.json().code, 'type_invalide', t.body);
  assert.equal((await m.app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: m.admin, payload: { fichiersMaxMo: 1 } as object })).statusCode, 200);
  const g = await m.brut(m.antor, 'POST', `${m.base}?nom=Gros&type=fond`, audio(2 * 1024 * 1024));
  assert.equal(g.statusCode, 413);
  assert.equal(g.json().code, 'fichier_trop_lourd');
  assert.equal(fichiersSurDisque(), avant);
});

test('Range : 206 de 1024 octets, 200 sans, 416 hors bornes, suffixe, ETag', async () => {
  const m = await monter();
  const taille = 3 * 1024 * 1024 + 5;
  const o = audio(taille, 3);
  assert.equal((await m.app.inject({ method: 'PUT', url: '/api/instance/reglages', headers: m.admin, payload: { fichiersMaxMo: 10 } as object })).statusCode, 200);
  const d = await m.brut(m.antor, 'PUT', `${m.base}/gros?nom=Gros&type=musique`, o);
  assert.equal(d.statusCode, 200, d.body);
  const u = `${m.base}/gros/fichier`;
  const r = await m.app.inject({ method: 'GET', url: u, headers: { ...m.antor, range: 'bytes=0-1023' } });
  assert.equal(r.statusCode, 206);
  assert.equal(r.rawPayload.length, 1024);
  assert.equal(r.headers['content-range'], `bytes 0-1023/${taille}`);
  assert.equal(r.headers['content-length'], '1024');
  assert.equal(r.headers['accept-ranges'], 'bytes');
  assert.match(String(r.headers['content-type']), /audio\/ogg/);
  assert.match(String(r.headers['cache-control']), /private/);
  assert.ok(r.headers.etag);
  const milieu = await m.app.inject({ method: 'GET', url: u, headers: { ...m.antor, range: 'bytes=1000000-1000009' } });
  assert.equal(milieu.rawPayload.length, 10);
  const fin = await m.app.inject({ method: 'GET', url: u, headers: { ...m.antor, range: 'bytes=-5' } });
  assert.equal(fin.statusCode, 206);
  assert.equal(fin.rawPayload.length, 5);
  const ouvert = await m.app.inject({ method: 'GET', url: u, headers: { ...m.antor, range: `bytes=${taille - 3}-` } });
  assert.equal(ouvert.rawPayload.length, 3);
  const hors = await m.app.inject({ method: 'GET', url: u, headers: { ...m.antor, range: `bytes=${taille}-` } });
  assert.equal(hors.statusCode, 416);
  const plein = await m.app.inject({ method: 'GET', url: u, headers: m.antor });
  assert.equal(plein.statusCode, 200);
  assert.equal(plein.rawPayload.length, taille);
  assert.equal(plein.headers['content-length'], String(taille));
});

test('joueur : son MJ seul = clé inconnue octet pour octet, absent de la liste ; aucune écriture ; son ouvert lisible', async () => {
  const m = await monter();
  await m.brut(m.antor, 'PUT', `${m.base}/secret?nom=Secret&type=fond`, audio(500, 4));
  await m.brut(m.antor, 'PUT', `${m.base}/ouvert?nom=Ouvert&type=fond&visibilite=joueurs`, audio(500, 5));
  for (const suffixe of ['', '/fichier']) {
    const cache = await m.app.inject({ method: 'GET', url: `${m.base}/secret${suffixe}`, headers: m.lea });
    const inconnu = await m.app.inject({ method: 'GET', url: `${m.base}/inexistant${suffixe}`, headers: m.lea });
    assert.equal(cache.statusCode, inconnu.statusCode);
    assert.equal(cache.body, inconnu.body);
    assert.equal(cache.headers['content-type'], inconnu.headers['content-type']);
  }
  const l = await m.app.inject({ method: 'GET', url: m.base, headers: m.lea });
  const cles = (l.json().sons as { cle: string }[]).map((s) => s.cle);
  assert.deepEqual(cles, ['ouvert']);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}/ouvert/fichier`, headers: m.lea })).statusCode, 200);
  const dep = await m.brut(m.lea, 'POST', `${m.base}?nom=Z&type=fond`, audio(300, 8));
  assert.ok(dep.statusCode >= 400 && dep.statusCode < 500);
  assert.equal((await m.brut(m.lea, 'PUT', `${m.base}/zz?nom=Z&type=fond`, audio(300, 8))).statusCode >= 400, true);
  const p = await m.app.inject({ method: 'PATCH', url: `${m.base}/ouvert`, headers: m.lea, payload: { bibliotheque: { visibilite: 'mj' } } as object });
  assert.ok(p.statusCode >= 400 && p.statusCode < 500);
  const del = await m.app.inject({ method: 'DELETE', url: `${m.base}/ouvert`, headers: m.lea });
  assert.ok(del.statusCode >= 400 && del.statusCode < 500);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}/ouvert`, headers: m.antor })).statusCode, 200);
});

test('multipart ; PATCH version/visibilité ; son_modifie ; DELETE', async () => {
  const m = await monter();
  const B = 'XB';
  const payload = Buffer.concat([
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="nom"\r\n\r\nVent\r\n--${B}\r\nContent-Disposition: form-data; name="type"\r\n\r\nfond\r\n--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="v.ogg"\r\nContent-Type: audio/ogg\r\n\r\n`),
    audio(400, 6),
    Buffer.from(`\r\n--${B}--\r\n`),
  ]);
  const r = await m.app.inject({ method: 'POST', url: m.base, headers: { ...m.antor, 'content-type': `multipart/form-data; boundary=${B}` }, payload });
  assert.equal(r.statusCode, 200, r.body);
  const { cle, version } = r.json() as { cle: string; version: number };
  const p = await m.app.inject({ method: 'PATCH', url: `${m.base}/${cle}`, headers: m.antor, payload: { commun: { version, nom: 'Vent fort' }, bibliotheque: { visibilite: 'joueurs' } } as object });
  assert.equal(p.statusCode, 200, p.body);
  assert.equal(p.json().nom, 'Vent fort');
  assert.equal(p.json().visibilite, 'joueurs');
  const vieux = await m.app.inject({ method: 'PATCH', url: `${m.base}/${cle}`, headers: m.antor, payload: { commun: { version, nom: 'Encore' } } as object });
  assert.equal(vieux.statusCode, 409);
  assert.equal(vieux.json().code, 'son_modifie');
  assert.equal((await m.app.inject({ method: 'DELETE', url: `${m.base}/${cle}`, headers: m.antor })).statusCode, 204);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.base}/${cle}`, headers: m.antor })).statusCode, 404);
});

test('cle_prise d’une autre bibliothèque ; clé invalide ; importer celui-là ; plage inversée', async () => {
  const m = await monter();
  const autre = (m.app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number }).id;
  const mjAutre = m.app.db.prepare('SELECT 1 FROM membres WHERE univers_id = ? AND compte_id = (SELECT id FROM comptes WHERE username = ?) AND role = ?').get(autre, 'antor', 'mj');
  assert.ok(mjAutre, 'antor est MJ des deux univers du bouchon');
  const ba = `/api/univers/${autre}/sons`;
  const a = await m.brut(m.antor, 'PUT', `${ba}/pris?nom=Pris&type=fond`, audio(300, 2));
  assert.equal(a.statusCode, 200, a.body);
  const b = await m.brut(m.antor, 'PUT', `${m.base}/pris?nom=Pris&type=fond`, audio(300, 3));
  assert.equal(b.statusCode, 409);
  assert.equal(b.json().code, 'cle_prise');
  const mauvaise = await m.brut(m.antor, 'PUT', `${m.base}/Mauvaise%20Cle?nom=X&type=fond`, audio(300, 4));
  assert.equal(mauvaise.statusCode, 400, mauvaise.body);
  const imp = await m.app.inject({ method: 'POST', url: `${m.base}/pris/importer`, headers: m.antor });
  assert.equal(imp.statusCode, 200, imp.body);
  assert.equal(imp.json().visibilite, 'mj');
  const encore = await m.app.inject({ method: 'POST', url: `${m.base}/pris/importer`, headers: m.antor });
  assert.equal(encore.statusCode, 200, encore.body);
  assert.equal(encore.json().inchange, true);
  assert.equal(encore.json().visibilite, 'mj');
  const lea = await m.app.inject({ method: 'POST', url: `${m.base}/pris/importer`, headers: m.lea });
  assert.ok(lea.statusCode >= 400);
  const inv = await m.app.inject({ method: 'GET', url: `${m.base}/pris/fichier`, headers: { ...m.antor, range: 'bytes=10-2' } });
  assert.equal(inv.statusCode, 416);
});
