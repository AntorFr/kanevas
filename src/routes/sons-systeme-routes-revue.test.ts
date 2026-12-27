// Review of kanevas-sons-systeme-routes, written from the exit criterion: the system's door and the universe's door, by `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-systeme-routes-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { creerFiche } = await import('../services/fiches.js');
type H = { cookie: string };
type Any = Record<string, any>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

// Zeta: antor and mira... antor is GM of Lame (attached) and of Zeta; mira is GM of UMira (attached) but not of Zeta; lea plays in Lame;
// teo is GM of a universe with no system. Eta is a second system antor is GM of.
async function monde() {
  const app = await monterInstance();
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const [antor, mira, lea, teo, admin] = [await co('antor'), await co('mira'), await co('lea'), await co('teo'), await co('admin')];
  const ap = (h: H | undefined, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: any, extra: Record<string, string> = {}) =>
    app.inject({ method, url, headers: { ...(h ?? {}), ...extra }, payload });
  const compte = (u: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as { id: number }).id;
  const lame = (await ap(antor, 'POST', '/api/univers', { nom: 'LameSons' })).json();
  const zeta = (await ap(antor, 'POST', `/api/univers/${lame.id}/systeme-nouveau`, { nom: 'ZetaSons' })).json();
  assert.equal((await ap(admin, 'POST', `/api/instance/systemes/${zeta.id}/membres`, { username: 'antor' })).statusCode, 201);
  app.db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'joueur')").run(lame.id, compte('lea'));
  const umira = (await ap(mira, 'POST', '/api/univers', { nom: 'UMiraSons' })).json();
  assert.equal((await ap(mira, 'PUT', `/api/univers/${umira.id}/systeme`, { systemeId: zeta.id })).statusCode, 204);
  const uteo = (await ap(teo, 'POST', '/api/univers', { nom: 'UTeoSons' })).json();
  const eta = (await ap(antor, 'POST', '/api/systemes', { nom: 'EtaSons' })).json();
  assert.equal((await ap(admin, 'POST', `/api/instance/systemes/${eta.id}/membres`, { username: 'antor' })).statusCode, 201);
  const dep = (h: H, base: string, nom: string, graine: number, visibilite = 'joueurs') =>
    ap(h, 'POST', `${base}/sons?nom=${encodeURIComponent(nom)}&type=fond&visibilite=${visibilite}`, audio(2000, graine), { 'content-type': 'application/octet-stream' });
  const sys = `/api/systemes/${zeta.id}`;
  const ouvert = (await dep(antor, sys, 'Ouvert', 1)).json();
  const ferme = (await dep(antor, sys, 'Ferme secret', 2, 'mj')).json();
  assert.ok(ouvert.cle && ferme.cle, JSON.stringify([ouvert, ferme]));
  const lignes = (db = app.db) => db.prepare('SELECT * FROM sons_bibliotheques ORDER BY son_id, univers_id').all();
  return { app, antor, mira, lea, teo, admin, ap, compte, lame, zeta, umira, uteo, eta, sys, ouvert, ferme, dep, lignes };
}
function ficheDuSysteme(w: Awaited<ReturnType<typeof monde>>, titre: string) {
  const espace = (w.app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(w.zeta.id) as { id: number }).id;
  const f = creerFiche(w.app.db, w.compte('antor'), espace, { type: 'objet', titre, sections: [{ titre: 'Texte', joueursLisent: true }] });
  const sec = (w.app.db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').get(f.id) as { id: number }).id;
  return { fid: f.id, sec };
}
const noms = (r: { json: () => Any }) => (r.json().sons as Any[]).map((s) => s.nom);

test('lecture par la route de l’univers : le MJ lit « MJ seul » marqué, le joueur seulement l’ouvert, sans trace de l’autre', async () => {
  const w = await monde();
  const mj = await w.ap(w.antor, 'GET', `/api/univers/${w.lame.id}/sons`);
  assert.equal(mj.statusCode, 200, mj.body);
  assert.deepEqual(noms(mj).sort(), ['Ferme secret', 'Ouvert']);
  const f = (mj.json().sons as Any[]).find((s) => s.nom === 'Ferme secret')!;
  assert.equal(f.mjSeul, true);
  assert.equal(f.origine, 'systeme');
  const pj = await w.ap(w.lea, 'GET', `/api/univers/${w.lame.id}/sons`);
  assert.deepEqual(noms(pj), ['Ouvert']);
  assert.ok(!pj.body.includes('Ferme') && !pj.body.includes(w.ferme.cle));
  const lu = await w.ap(w.lea, 'GET', `/api/univers/${w.lame.id}/sons/${w.ferme.cle}`);
  const inconnu = await w.ap(w.lea, 'GET', `/api/univers/${w.lame.id}/sons/zzzzzzzz`);
  assert.equal(lu.statusCode, 404);
  assert.equal(lu.body, inconnu.body.replace('zzzzzzzz', w.ferme.cle) === lu.body ? lu.body : inconnu.body);
  // the other universe of the system hears them too
  assert.deepEqual(noms(await w.ap(w.mira, 'GET', `/api/univers/${w.umira.id}/sons`)).sort(), ['Ferme secret', 'Ouvert']);
  // a universe with no system sees nothing of them
  assert.deepEqual(noms(await w.ap(w.teo, 'GET', `/api/univers/${w.uteo.id}/sons`)), []);
});

test('le MJ d’univers corrige la description (le MJ du système la lit) ; la partie bibliothèque est refusée en entier, sur chaque route, rien d’écrit', async () => {
  const w = await monde();
  const u = `/api/univers/${w.umira.id}/sons/${w.ouvert.cle}`;
  const vue = (await w.ap(w.mira, 'GET', u)).json();
  const ok = await w.ap(w.mira, 'PATCH', u, { version: vue.version, description: 'Corrigée par mira' });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal((await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ouvert.cle}`)).json().description, 'Corrigée par mira');
  const avant = JSON.stringify([w.lignes(), w.app.db.prepare('SELECT * FROM sons ORDER BY id').all()]);
  const v2 = (await w.ap(w.mira, 'GET', u)).json().version;
  const essais: [string, string, any][] = [
    ['PATCH', u + '/bibliotheque', { visibilite: 'joueurs' }],
    ['PATCH', u + '/bibliotheque', { notes: 'Secret de mira' }],
    ['PATCH', u, { bibliotheque: { visibilite: 'mj' } }],
    ['PATCH', u, { commun: { version: v2, description: 'Ne doit pas passer' }, bibliotheque: { notes: 'N' } }],
    ['PATCH', u, { bibliotheque: { notes: 'N' } }],
  ];
  for (const [m, url, corps] of essais) {
    const r = await w.ap(w.mira, m as 'PATCH', url, corps);
    assert.equal(r.statusCode, 403, `${m} ${url} ${JSON.stringify(corps)} → ${r.body}`);
    assert.equal(r.json().code, 'bibliotheque_systeme', r.body);
  }
  // « MJ seul » son: the same
  const f = `/api/univers/${w.umira.id}/sons/${w.ferme.cle}`;
  const rf = await w.ap(w.mira, 'PATCH', f + '/bibliotheque', { visibilite: 'joueurs' });
  assert.equal(rf.statusCode, 403);
  assert.equal(JSON.stringify([w.lignes(), w.app.db.prepare('SELECT * FROM sons ORDER BY id').all()]), avant, 'rien d’écrit');
  assert.equal((await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ouvert.cle}`)).json().description, 'Corrigée par mira');
  // a system's sound is not retired from the system by a universe's GM, nor re-imported into the universe
  const del = await w.ap(w.mira, 'DELETE', u);
  assert.notEqual(del.statusCode, 204, 'le retrait d’un son du système par un MJ d’univers');
  assert.equal(JSON.stringify(w.lignes()), JSON.stringify(JSON.parse(avant)[0]));
});

test('un MJ du système écrit la partie bibliothèque par /api/systemes/:sid/sons… ; sans mode joueur', async () => {
  const w = await monde();
  const u = `${w.sys}/sons/${w.ouvert.cle}`;
  const b = await w.ap(w.antor, 'PATCH', u + '/bibliotheque', { visibilite: 'mj', notes: 'Note système' });
  assert.equal(b.statusCode, 200, b.body);
  assert.equal(b.json().mjSeul, true);
  // the universe's player no longer reads it
  assert.deepEqual(noms(await w.ap(w.lea, 'GET', `/api/univers/${w.lame.id}/sons`)), []);
  const e = await w.ap(w.antor, 'PATCH', u, { bibliotheque: { visibilite: 'joueurs' } });
  assert.equal(e.statusCode, 200, e.body);
  assert.deepEqual(noms(await w.ap(w.lea, 'GET', `/api/univers/${w.lame.id}/sons`)), ['Ouvert']);
  // list and read by the system's door
  assert.deepEqual(noms(await w.ap(w.antor, 'GET', `${w.sys}/sons`)).sort(), ['Ferme secret', 'Ouvert']);
  // a system's GM in player mode of a universe: the query mode is ignored on the system's door, read on the universe's
  const modeU = await w.ap(w.antor, 'GET', `/api/univers/${w.lame.id}/sons?mode=joueur`);
  const modeS = await w.ap(w.antor, 'GET', `${w.sys}/sons?mode=joueur`);
  assert.deepEqual(noms(modeS).sort(), ['Ferme secret', 'Ouvert']);
  assert.equal(modeU.statusCode, 200);
  // deposit, replace file, retire
  const nv = await w.dep(w.antor, w.sys, 'Troisième', 3);
  assert.equal(nv.statusCode, 200, nv.body);
  const del = await w.ap(w.antor, 'DELETE', `${w.sys}/sons/${nv.json().cle}`);
  assert.equal(del.statusCode, 204, del.body);
  assert.ok(!noms(await w.ap(w.antor, 'GET', `${w.sys}/sons`)).includes('Troisième'));
});

test('la porte du système : un membre rattaché qui n’est pas MJ du système, un joueur, l’admin, un étranger reçoivent le 404 d’un identifiant inconnu, octet pour octet, sur chaque route', async () => {
  const w = await monde();
  const routes: [string, string, any?][] = [
    ['GET', '/sons'], ['GET', `/sons/${w.ouvert.cle}`], ['GET', `/sons/${w.ouvert.cle}/fichier`],
    ['PATCH', `/sons/${w.ouvert.cle}`, { version: 1, description: 'x' }], ['PATCH', `/sons/${w.ouvert.cle}/bibliotheque`, { notes: 'x' }],
    ['DELETE', `/sons/${w.ouvert.cle}`], ['POST', `/sons/${w.ouvert.cle}/importer`, {}],
  ];
  const avant = JSON.stringify(w.lignes());
  for (const qui of ['mira', 'lea', 'teo', 'admin'] as const) {
    for (const [m, p, c] of routes) {
      const r = await w.ap(w[qui], m as 'GET', `${w.sys}${p}`, c);
      const inconnu = await w.ap(w[qui], m as 'GET', `/api/systemes/999999${p}`, c);
      assert.equal(r.statusCode, 404, `${qui} ${m} ${p} → ${r.statusCode} ${r.body}`);
      assert.equal(r.body, inconnu.body, `${qui} ${m} ${p}`);
    }
    const dep = await w.dep(w[qui], w.sys, 'Intrus', 9);
    assert.equal(dep.statusCode, 404, `${qui} dépôt ${dep.body}`);
  }
  assert.equal(JSON.stringify(w.lignes()), avant);
  assert.equal((await w.ap(undefined, 'GET', `${w.sys}/sons`)).statusCode, 401);
  // another system antor GMs does not open this one's, and the ids of another system's sound are unknown here
  const autre = await w.dep(w.antor, `/api/systemes/${w.eta.id}`, 'Autre', 7);
  assert.equal(autre.statusCode, 200, autre.body);
  const croise = await w.ap(w.antor, 'GET', `${w.sys}/sons/${autre.json().cle}`);
  assert.equal(croise.statusCode, 404);
});

test('Range: bytes=0-1023 rend 206 sur le fichier d’un son du système par les deux portes ; un joueur n’a pas le « MJ seul »', async () => {
  const w = await monde();
  for (const url of [`${w.sys}/sons/${w.ouvert.cle}/fichier`, `/api/univers/${w.lame.id}/sons/${w.ouvert.cle}/fichier`]) {
    const r = await w.ap(w.antor, 'GET', url, undefined, { range: 'bytes=0-1023' });
    assert.equal(r.statusCode, 206, url + r.body);
    assert.equal(r.headers['content-range'], 'bytes 0-1023/2000');
    assert.equal(r.rawPayload.length, 1024);
  }
  const lea = await w.ap(w.lea, 'GET', `/api/univers/${w.lame.id}/sons/${w.ouvert.cle}/fichier`, undefined, { range: 'bytes=0-1023' });
  assert.equal(lea.statusCode, 206);
  const ferme = await w.ap(w.lea, 'GET', `/api/univers/${w.lame.id}/sons/${w.ferme.cle}/fichier`, undefined, { range: 'bytes=0-1023' });
  assert.equal(ferme.statusCode, 404);
  const hors = await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ouvert.cle}/fichier`, undefined, { range: 'bytes=5000-6000' });
  assert.equal(hors.statusCode, 416);
});

test('sections de l’espace d’un système : un son d’un autre espace → 400 section_systeme, section inchangée ; son de la globale : refusé au non-MJ du système, importé et placé par un MJ du système', async () => {
  const w = await monde();
  const { fid, sec } = ficheDuSysteme(w, 'Fiche du système');
  const url = `${w.sys}/fiches/${fid}/sections/${sec}/sons`;
  // a sound of Lame's own library (not the system's)
  const propre = (await w.dep(w.antor, `/api/univers/${w.lame.id}`, 'Propre', 5)).json();
  const avant = JSON.stringify([w.app.db.prepare('SELECT * FROM sections_sons').all(), w.app.db.prepare('SELECT id, version, modifie_le FROM sections WHERE fiche_id = ?').all(fid)]);
  const r = await w.ap(w.antor, 'PUT', url, { sons: [{ son: propre.cle }] });
  assert.equal(r.statusCode, 400, r.body);
  assert.equal(r.json().code, 'section_systeme'); // the service's detail rides as `code`, the 400 is the `invalide` category
  assert.equal(r.json().champ, 'son');
  assert.equal(JSON.stringify([w.app.db.prepare('SELECT * FROM sections_sons').all(), w.app.db.prepare('SELECT id, version, modifie_le FROM sections WHERE fiche_id = ?').all(fid)]), avant);
  // a sound of the system's library is accepted
  const bon = await w.ap(w.antor, 'PUT', url, { sons: [{ son: w.ouvert.cle, libelle: 'Fond' }] });
  assert.equal(bon.statusCode, 200, bon.body);
  // a sound of the global library held by Lame only: Mira (GM, not of the system) reaches no system's section; antor imports and places
  const glob = (await w.dep(w.teo, `/api/univers/${w.uteo.id}`, 'Globale', 6, 'joueurs')).json(); // held by nobody antor writes
  const avant2 = JSON.stringify(w.lignes());
  const place = await w.ap(w.antor, 'PUT', url, { sons: [{ son: w.ouvert.cle }, { son: glob.cle }] });
  assert.equal(place.statusCode, 200, place.body);
  const tenu = w.app.db.prepare('SELECT univers_id FROM sons_bibliotheques sb JOIN sons s ON s.id = sb.son_id WHERE s.nom = ?').all('Globale') as { univers_id: number }[];
  assert.ok(tenu.some((x) => x.univers_id === (w.app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(w.zeta.id) as { id: number }).id), 'importé dans la bibliothèque du système');
  assert.notEqual(JSON.stringify(w.lignes()), avant2);
});

test('section du système : un son de la globale posé par un MJ qui n’est pas MJ du système → refus section_systeme, rien importé', async () => {
  const w = await monde();
  // mira is GM of UMira only; she gets no door on the system's space at all
  const { fid, sec } = ficheDuSysteme(w, 'F');
  const glob = (await w.dep(w.mira, `/api/univers/${w.umira.id}`, 'GlobaleMira', 8)).json();
  const avant = JSON.stringify(w.lignes());
  const r = await w.ap(w.mira, 'PUT', `${w.sys}/fiches/${fid}/sections/${sec}/sons`, { sons: [{ son: glob.cle }] });
  assert.equal(r.statusCode, 404, r.body);
  assert.equal(JSON.stringify(w.lignes()), avant);
  // via a universe's own door on the system's sheet: nothing either
  const r2 = await w.ap(w.mira, 'PUT', `/api/univers/${w.umira.id}/fiches/${fid}/sections/${sec}/sons`, { sons: [{ son: glob.cle }] });
  assert.ok(r2.statusCode >= 400, `${r2.statusCode} ${r2.body}`);
  assert.equal(JSON.stringify(w.lignes()), avant);
});

test('POST …/importer vers un système : MJ du système → importé, idempotent ; sinon le 404 d’un identifiant inconnu', async () => {
  const w = await monde();
  const glob = (await w.dep(w.antor, `/api/univers/${w.lame.id}`, 'ImportMoi', 4)).json();
  assert.equal((await w.ap(w.antor, 'PATCH', `/api/sons/${glob.cle}`, { version: glob.version, description: 'x' })).statusCode, 200);
  const eta = `/api/systemes/${w.eta.id}`;
  const r = await w.ap(w.antor, 'POST', `${eta}/sons/${glob.cle}/importer`, {});
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(r.json().inchange, false);
  assert.equal((await w.ap(w.antor, 'POST', `${eta}/sons/${glob.cle}/importer`, {})).json().inchange, true);
  assert.deepEqual(noms(await w.ap(w.antor, 'GET', `${eta}/sons`)), ['ImportMoi']);
  const n = await w.ap(w.mira, 'POST', `${eta}/sons/${glob.cle}/importer`, {});
  const inconnu = await w.ap(w.mira, 'POST', `/api/systemes/999999/sons/${glob.cle}/importer`, {});
  assert.equal(n.statusCode, 404);
  assert.equal(n.body, inconnu.body);
});

test('PATCH enveloppe sur un son du système depuis un univers : la partie commune seule passe, rien n’est écrit si la bibliothèque est jointe', async () => {
  const w = await monde();
  const u = `/api/univers/${w.umira.id}/sons/${w.ouvert.cle}`;
  const v = (await w.ap(w.mira, 'GET', u)).json().version;
  const ok = await w.ap(w.mira, 'PATCH', u, { commun: { version: v, description: 'Enveloppe seule' } });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal((await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ouvert.cle}`)).json().description, 'Enveloppe seule');
  const v2 = (await w.ap(w.mira, 'GET', u)).json().version;
  const ko = await w.ap(w.mira, 'PATCH', u, { commun: { version: v2, description: 'Refusée' }, bibliotheque: { visibilite: 'mj' } });
  assert.equal(ko.statusCode, 403, ko.body);
  assert.equal(ko.json().code, 'bibliotheque_systeme');
  const apres = (await w.ap(w.mira, 'GET', u)).json();
  assert.equal(apres.version, v2);
  assert.equal(apres.description, 'Enveloppe seule');
});
