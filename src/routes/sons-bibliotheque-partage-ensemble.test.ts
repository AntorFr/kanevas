// Ensemble tests of kanevas-sons-bibliotheque (second file), written from the card and docs/parcours.md (B-122 part, B-123, B-130, B-131)
// and docs/donnees.md rules 1, 2 and 6, without reading the diff: sharing between libraries, « Importer celui-là », the stale edit.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-partage-'));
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
const compterDisque = () => readdirSync(RACINE, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
let zero = 0;
const fichiersSurDisque = () => compterDisque() - zero;

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  zero = compterDisque();
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const k = app.db.prepare("SELECT id FROM univers WHERE nom = 'Essai Kanka'").get() as { id: number };
  const brut = (h: H, method: 'POST' | 'PUT', url: string, corps: Buffer) => app.inject({ method, url, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
  const liste = async (h: H, univers: number) => (await app.inject({ method: 'GET', url: `/api/univers/${univers}/sons`, headers: h })).json().sons as { cle: string; nom: string; visibilite?: string }[];
  return { app, antor, lea, u, k, brut, liste, baseU: `/api/univers/${u.id}/sons`, baseK: `/api/univers/${k.id}/sons` };
}

test('B-123 : le MJ qui dépose, dans un autre de ses univers, les octets d’un son qu’il voit reçoit son_existant avec la clé, et rien n’est déposé', async () => {
  const m = await monter();
  const dep = await m.brut(m.antor, 'POST', `${m.baseU}?nom=Taverne&type=fond`, audio(800, 7));
  assert.equal(dep.statusCode, 200, dep.body);
  const cle = dep.json().cle as string;
  const doublon = await m.brut(m.antor, 'POST', `${m.baseK}?nom=Taverne%20bis&type=fond`, audio(800, 7));
  assert.equal(doublon.statusCode, 409, doublon.body);
  assert.equal(doublon.json().code, 'son_existant');
  assert.equal(doublon.json().cle, cle);
  assert.deepEqual(await m.liste(m.antor, m.k.id), []);
  assert.equal(fichiersSurDisque(), 1);
});

test('B-123 · « Importer celui-là » : le son déjà déposé entre dans l’autre bibliothèque, sans copie — un seul fichier, une seule clé', async () => {
  const m = await monter();
  const dep = await m.brut(m.antor, 'POST', `${m.baseU}?nom=Taverne&type=fond`, audio(800, 7));
  const cle = dep.json().cle as string;
  const imp = await m.app.inject({ method: 'POST', url: `${m.baseK}/${cle}/importer`, headers: m.antor });
  assert.equal(imp.statusCode, 200, imp.body);
  assert.deepEqual((await m.liste(m.antor, m.k.id)).map((s) => [s.cle, s.nom]), [[cle, 'Taverne']]);
  assert.deepEqual((await m.liste(m.antor, m.u.id)).map((s) => [s.cle, s.nom]), [[cle, 'Taverne']]);
  assert.equal(fichiersSurDisque(), 1);
  const f = await m.app.inject({ method: 'GET', url: `${m.baseK}/${cle}/fichier`, headers: { ...m.antor, range: 'bytes=0-99' } });
  assert.equal(f.statusCode, 206);
  assert.equal(f.rawPayload.length, 100);
});

test('B-122 : un son importé est un seul son — le nom change dans les deux bibliothèques, l’ouverture aux joueurs reste propre à chacune', async () => {
  const m = await monter();
  const cle = (await m.brut(m.antor, 'POST', `${m.baseU}?nom=Corne&type=bruitage`, audio(500, 9))).json().cle as string;
  assert.equal((await m.app.inject({ method: 'POST', url: `${m.baseK}/${cle}/importer`, headers: m.antor })).statusCode, 200);
  const vu = (await m.app.inject({ method: 'GET', url: `${m.baseK}/${cle}`, headers: m.antor })).json();
  assert.equal(typeof vu.version, 'number');
  const ren = await m.app.inject({ method: 'PATCH', url: `${m.baseK}/${cle}`, headers: m.antor, payload: { commun: { version: vu.version, nom: 'Cor de guerre', description: 'Sonne la charge.' } } as object });
  assert.equal(ren.statusCode, 200, ren.body);
  const cote = (await m.app.inject({ method: 'GET', url: `${m.baseU}/${cle}`, headers: m.antor })).json();
  assert.equal(cote.nom, 'Cor de guerre');
  assert.equal(cote.description, 'Sonne la charge.');

  // Ouvert aux joueurs dans Lame d'Ébène seulement : Léa est joueuse dans les deux univers.
  assert.equal((await m.app.inject({ method: 'PATCH', url: `${m.baseU}/${cle}`, headers: m.antor, payload: { bibliotheque: { visibilite: 'joueurs' } } as object })).statusCode, 200);
  assert.deepEqual((await m.liste(m.lea, m.u.id)).map((s) => s.cle), [cle]);
  assert.deepEqual(await m.liste(m.lea, m.k.id), []);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.baseK}/${cle}/fichier`, headers: m.lea })).statusCode, 404);
});

test('B-131 : retiré d’une seule bibliothèque, le son reste dans l’autre et ses octets restent', async () => {
  const m = await monter();
  const cle = (await m.brut(m.antor, 'POST', `${m.baseU}?nom=Cloche&type=bruitage`, audio(500, 4))).json().cle as string;
  await m.app.inject({ method: 'POST', url: `${m.baseK}/${cle}/importer`, headers: m.antor });
  assert.equal((await m.app.inject({ method: 'DELETE', url: `${m.baseU}/${cle}`, headers: m.antor })).statusCode, 204);
  assert.deepEqual(await m.liste(m.antor, m.u.id), []);
  assert.deepEqual((await m.liste(m.antor, m.k.id)).map((s) => s.cle), [cle]);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.baseK}/${cle}/fichier`, headers: m.antor })).statusCode, 200);
  assert.equal(fichiersSurDisque(), 1);
});

test('B-122 : une modification portant une version périmée est refusée son_modifie et ne change rien', async () => {
  const m = await monter();
  const cle = (await m.brut(m.antor, 'POST', `${m.baseU}?nom=Pas&type=bruitage`, audio(300, 2))).json().cle as string;
  const v = (await m.app.inject({ method: 'GET', url: `${m.baseU}/${cle}`, headers: m.antor })).json().version as number;
  const a = await m.app.inject({ method: 'PATCH', url: `${m.baseU}/${cle}`, headers: m.antor, payload: { commun: { version: v, nom: 'Pas lourds' } } as object });
  assert.equal(a.statusCode, 200, a.body);
  const b = await m.app.inject({ method: 'PATCH', url: `${m.baseU}/${cle}`, headers: m.antor, payload: { commun: { version: v, nom: 'Pas légers' } } as object });
  assert.equal(b.statusCode, 409, b.body);
  assert.equal(b.json().code, 'son_modifie');
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.baseU}/${cle}`, headers: m.antor })).json().nom, 'Pas lourds');
});

test('B-124 : changer le type d’un son avec un type inconnu est refusé et le type reste', async () => {
  const m = await monter();
  const cle = (await m.brut(m.antor, 'POST', `${m.baseU}?nom=Mer&type=fond`, audio(300, 3))).json().cle as string;
  const v = (await m.app.inject({ method: 'GET', url: `${m.baseU}/${cle}`, headers: m.antor })).json().version as number;
  const ok = await m.app.inject({ method: 'PATCH', url: `${m.baseU}/${cle}`, headers: m.antor, payload: { commun: { version: v, type: 'musique' } } as object });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(ok.json().type, 'musique');
  const v2 = ok.json().version as number;
  const ko = await m.app.inject({ method: 'PATCH', url: `${m.baseU}/${cle}`, headers: m.antor, payload: { commun: { version: v2, type: 'ambiance' } } as object });
  assert.ok(ko.statusCode >= 400 && ko.statusCode < 500, ko.body);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.baseU}/${cle}`, headers: m.antor })).json().type, 'musique');
});

test('B-123 : un MJ qui ne voit pas le son identique le dépose sans le savoir — un nouveau son, les mêmes octets, pas de son_existant', async () => {
  const m = await monter();
  const cle = (await m.brut(m.antor, 'POST', `${m.baseU}?nom=Secret&type=musique`, audio(600, 6))).json().cle as string;
  // Léa est joueuse de Lame d'Ébène : le son « MJ seul » ne lui est pas visible. Elle crée son univers et en est MJ.
  const cree = await m.app.inject({ method: 'POST', url: '/api/univers', headers: m.lea, payload: { nom: 'Cave de Léa' } as object });
  assert.ok(cree.statusCode === 200 || cree.statusCode === 201, cree.body);
  const sien = (cree.json().id ?? cree.json().univers?.id) as number;
  assert.ok(sien);
  const d = await m.brut(m.lea, 'POST', `/api/univers/${sien}/sons?nom=Mon%20secret&type=musique`, audio(600, 6));
  assert.equal(d.statusCode, 200, d.body);
  assert.notEqual(d.json().cle, cle);
  assert.ok(!d.body.includes('Secret'));
  assert.equal(fichiersSurDisque(), 1);
  assert.deepEqual((await m.liste(m.lea, sien)).map((s) => s.nom), ['Mon secret']);
  assert.equal((await m.app.inject({ method: 'GET', url: `${m.baseU}/${cle}`, headers: m.antor })).json().nom, 'Secret');
});

test('B-130 : un MJ qui ne voit pas un son ne peut pas l’importer — la réponse est celle d’une clé inconnue, octet pour octet', async () => {
  const m = await monter();
  const dep = (await m.brut(m.antor, 'POST', `${m.baseU}?nom=Secret&type=musique`, audio(600, 6))).json() as { cle: string; version: number };
  const cle = dep.cle;
  // Rule 3 of the global library: a public sound is seen by any GM, so only a private one stays hidden from a stranger.
  const prive = await m.app.inject({ method: 'PATCH', url: `${m.baseU}/${cle}`, headers: m.antor, payload: { version: dep.version, prive: true } as object });
  assert.equal(prive.statusCode, 200, prive.body);
  const cree = await m.app.inject({ method: 'POST', url: '/api/univers', headers: m.lea, payload: { nom: 'Cave de Léa' } as object });
  const sien = (cree.json().id ?? cree.json().univers?.id) as number;
  const cache = await m.app.inject({ method: 'POST', url: `/api/univers/${sien}/sons/${cle}/importer`, headers: m.lea });
  const inconnu = await m.app.inject({ method: 'POST', url: `/api/univers/${sien}/sons/jamais-vu/importer`, headers: m.lea });
  assert.equal(cache.statusCode, 404);
  assert.equal(cache.statusCode, inconnu.statusCode);
  assert.equal(cache.body, inconnu.body);
  assert.deepEqual(await m.liste(m.lea, sien), []);
});

test('B-130 : une joueuse ne peut pas importer un son ouvert aux joueurs dans une bibliothèque qu’elle n’écrit pas', async () => {
  const m = await monter();
  await m.brut(m.antor, 'PUT', `${m.baseU}/ouvert?nom=Ouvert&type=fond&visibilite=joueurs`, audio(400, 3));
  const r = await m.app.inject({ method: 'POST', url: `${m.baseK}/ouvert/importer`, headers: m.lea });
  assert.ok(r.statusCode >= 400 && r.statusCode < 500, r.body);
  assert.deepEqual(await m.liste(m.antor, m.k.id), []);
});
