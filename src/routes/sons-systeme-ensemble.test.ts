// Ensemble tests of kanevas-sons-systeme, written from the card, docs/parcours.md (B-121, B-122, B-130, P-30 step 4) and
// docs/donnees.md rule 1, 2, 10, without reading the diff. By the doors, in stub mode, real routes, base and rights.
// Seed (bouchon): « CoF Mini » system, antor is its GM; « Lame d'Ébène » (antor GM, lea player) and « Les Landes grises »
// (mira GM, not a GM of the system) are attached to it.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'sons-systeme-ens-'));
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { creerFiche } = await import('../services/fiches.js');

type H = Record<string, string>;
type Any = Record<string, any>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

async function monde() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const [antor, mira, lea] = [await co('antor'), await co('mira'), await co('lea')];
  const id = (sql: string, nom: string) => (app.db.prepare(sql).get(nom) as { id: number }).id;
  const sid = id('SELECT id FROM systemes_jeu WHERE nom = ?', 'CoF Mini');
  const lame = id('SELECT id FROM univers WHERE nom = ?', "Lame d'Ébène");
  const landes = id('SELECT id FROM univers WHERE nom = ?', 'Les Landes grises');
  const ap = (h: H, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: any, extra: Record<string, string> = {}) =>
    app.inject({ method, url, headers: { ...h, ...extra }, payload });
  const depot = async (h: H, base: string, nom: string, graine: number, visibilite: 'joueurs' | 'mj') => {
    const r = await ap(h, 'POST', `${base}/sons?nom=${encodeURIComponent(nom)}&type=fond&visibilite=${visibilite}`, audio(1500, graine), { 'content-type': 'application/octet-stream' });
    assert.equal(r.statusCode, 200, r.body);
    return r.json().cle as string;
  };
  const sys = `/api/systemes/${sid}`;
  const uLame = `/api/univers/${lame}`;
  const uLandes = `/api/univers/${landes}`;
  const ouvert = await depot(antor, sys, 'Marche ouverte', 1, 'joueurs');
  const ferme = await depot(antor, sys, 'Crypte fermée', 2, 'mj');
  const noms = async (h: H, base: string) => ((await ap(h, 'GET', `${base}/sons`)).json().sons as Any[]).map((s) => s.nom).sort();
  return { app, antor, mira, lea, sid, lame, landes, sys, uLame, uLandes, ouvert, ferme, ap, depot, noms };
}

test('B-130 : le MJ d’un univers rattaché lit les sons du système, « MJ seul » compris ; le joueur seulement l’ouvert', async () => {
  const w = await monde();
  assert.deepEqual(await w.noms(w.mira, w.uLandes), ['Crypte fermée', 'Marche ouverte']);
  assert.deepEqual(await w.noms(w.antor, w.uLame), ['Crypte fermée', 'Marche ouverte']);
  assert.deepEqual(await w.noms(w.lea, w.uLame), ['Marche ouverte']);
  assert.equal((await w.ap(w.mira, 'GET', `${w.uLandes}/sons/${w.ferme}`)).statusCode, 200);
  assert.equal((await w.ap(w.mira, 'GET', `${w.uLandes}/sons/${w.ferme}/fichier`)).statusCode, 200);
});

test('B-130 exclusion : le joueur ne lit ni la fiche ni le fichier du son « MJ seul » du système, comme un son inconnu', async () => {
  const w = await monde();
  const cache = await w.ap(w.lea, 'GET', `${w.uLame}/sons/${w.ferme}`);
  const inconnu = await w.ap(w.lea, 'GET', `${w.uLame}/sons/cle-qui-nexiste-pas`);
  assert.equal(cache.statusCode, 404);
  assert.equal(inconnu.statusCode, 404);
  assert.equal((await w.ap(w.lea, 'GET', `${w.uLame}/sons/${w.ferme}/fichier`)).statusCode, 404);
  assert.ok(!cache.body.includes('Crypte'));
});

test('B-130 bord : le son du système fermé puis ouvert par le MJ du système devient audible au joueur dans son univers', async () => {
  const w = await monde();
  assert.deepEqual(await w.noms(w.lea, w.uLame), ['Marche ouverte']);
  const r = await w.ap(w.antor, 'PATCH', `${w.sys}/sons/${w.ferme}`, { bibliotheque: { visibilite: 'joueurs' } });
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(await w.noms(w.lea, w.uLame), ['Crypte fermée', 'Marche ouverte']);
  const r2 = await w.ap(w.antor, 'PATCH', `${w.sys}/sons/${w.ouvert}`, { bibliotheque: { visibilite: 'mj' } });
  assert.equal(r2.statusCode, 200, r2.body);
  assert.deepEqual(await w.noms(w.lea, w.uLame), ['Crypte fermée']);
});

test('B-122 : le MJ d’univers corrige la description d’un son du système, le MJ du système la lit corrigée', async () => {
  const w = await monde();
  const v = (await w.ap(w.mira, 'GET', `${w.uLandes}/sons/${w.ferme}`)).json().version as number;
  const r = await w.ap(w.mira, 'PATCH', `${w.uLandes}/sons/${w.ferme}`, { commun: { version: v, description: 'Écho de cave.' } });
  assert.equal(r.statusCode, 200, r.body);
  const lu = await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ferme}`);
  assert.equal(lu.statusCode, 200, lu.body);
  assert.equal(lu.json().description, 'Écho de cave.');
});

test('B-122 : le MJ d’univers qui envoie « Ouvert aux joueurs » ou des Notes d’un son du système est refusé bibliotheque_systeme, rien n’est écrit', async () => {
  const w = await monde();
  for (const biblio of [{ visibilite: 'joueurs' }, { notes: 'Mes notes de MJ.' }, { visibilite: 'joueurs', notes: 'Les deux.' }]) {
    const r = await w.ap(w.mira, 'PATCH', `${w.uLandes}/sons/${w.ferme}`, { bibliotheque: biblio });
    assert.equal(r.statusCode, 403, r.body);
    assert.equal(r.json().code, 'bibliotheque_systeme');
  }
  const r2 = await w.ap(w.mira, 'PATCH', `${w.uLandes}/sons/${w.ferme}/bibliotheque`, { visibilite: 'joueurs' });
  assert.equal(r2.statusCode, 403, r2.body);
  assert.equal(r2.json().code, 'bibliotheque_systeme');
  const lu = (await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ferme}`)).json();
  assert.equal(lu.visibilite, 'mj');
  assert.ok(!JSON.stringify(lu).includes('Mes notes'));
  assert.ok(!JSON.stringify(lu).includes('Les deux.'));
  assert.deepEqual(await w.noms(w.lea, w.uLame), ['Marche ouverte']);
});

test('B-122 : le refus de la partie bibliothèque est entier — la description envoyée avec elle n’est pas écrite', async () => {
  const w = await monde();
  const avant = (await w.ap(w.mira, 'GET', `${w.uLandes}/sons/${w.ferme}`)).json();
  const r = await w.ap(w.mira, 'PATCH', `${w.uLandes}/sons/${w.ferme}`, { commun: { version: avant.version, description: 'Ne doit pas passer.' }, bibliotheque: { visibilite: 'joueurs' } });
  assert.equal(r.statusCode, 403, r.body);
  assert.equal(r.json().code, 'bibliotheque_systeme');
  const apres = (await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ferme}`)).json();
  assert.equal(apres.description ?? '', avant.description ?? '');
  assert.equal(apres.version, avant.version);
});

test('B-122 : le MJ d’univers ne retire pas un son du système de sa bibliothèque par sa porte', async () => {
  const w = await monde();
  const r = await w.ap(w.mira, 'DELETE', `${w.uLandes}/sons/${w.ferme}`);
  assert.equal(r.statusCode, 403, r.body);
  assert.equal(r.json().code, 'bibliotheque_systeme');
  assert.deepEqual(await w.noms(w.antor, w.sys), ['Crypte fermée', 'Marche ouverte']);
});

test('B-121 · B-122 : le MJ du système écrit la partie bibliothèque (visibilité, Notes) et la relit', async () => {
  const w = await monde();
  const r = await w.ap(w.antor, 'PATCH', `${w.sys}/sons/${w.ferme}`, { bibliotheque: { notes: 'Jouer à la porte.' } });
  assert.equal(r.statusCode, 200, r.body);
  const lu = (await w.ap(w.antor, 'GET', `${w.sys}/sons/${w.ferme}`)).json();
  assert.ok(JSON.stringify(lu).includes('Jouer à la porte.'));
});

test('B-121 exclusion : la porte du système ne répond qu’à un MJ du système — MJ d’univers rattaché, joueur : 404 comme un système inconnu', async () => {
  const w = await monde();
  const inconnu = await w.ap(w.mira, 'GET', '/api/systemes/999999/sons');
  assert.equal(inconnu.statusCode, 404);
  for (const h of [w.mira, w.lea]) {
    const r = await w.ap(h, 'GET', `${w.sys}/sons`);
    assert.equal(r.statusCode, 404, r.body);
    assert.equal(r.body, inconnu.body);
    assert.equal((await w.ap(h, 'GET', `${w.sys}/sons/${w.ouvert}`)).statusCode, 404);
    assert.equal((await w.ap(h, 'GET', `${w.sys}/sons/${w.ouvert}/fichier`)).statusCode, 404);
    const dep = await w.ap(h, 'POST', `${w.sys}/sons?nom=Intrus&type=fond`, audio(900, 9), { 'content-type': 'application/octet-stream' });
    assert.equal(dep.statusCode, 404, dep.body);
  }
  assert.deepEqual(await w.noms(w.antor, w.sys), ['Crypte fermée', 'Marche ouverte']);
});

test('B-121 bord : un son déposé dans la bibliothèque d’un univers n’est pas dans celle du système, ni dans l’univers voisin', async () => {
  const w = await monde();
  await w.depot(w.antor, w.uLame, 'Taverne locale', 5, 'joueurs');
  assert.deepEqual(await w.noms(w.antor, w.sys), ['Crypte fermée', 'Marche ouverte']);
  assert.deepEqual(await w.noms(w.mira, w.uLandes), ['Crypte fermée', 'Marche ouverte']);
  assert.deepEqual(await w.noms(w.antor, w.uLame), ['Crypte fermée', 'Marche ouverte', 'Taverne locale']);
});

test('B-121 : une section de l’espace du système n’accepte que des sons de sa bibliothèque — section_systeme sinon', async () => {
  const w = await monde();
  const locale = await w.depot(w.antor, w.uLame, 'Taverne locale', 5, 'joueurs');
  const espace = (w.app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(w.sid) as { id: number }).id;
  const antorId = (w.app.db.prepare("SELECT id FROM comptes WHERE username = 'antor'").get() as { id: number }).id;
  const f = creerFiche(w.app.db, antorId, espace, { type: 'objet', titre: 'Lame d’essai', sections: [{ titre: 'Texte', joueursLisent: true }] });
  const sec = (w.app.db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').get(f.id) as { id: number }).id;
  const url = `${w.sys}/fiches/${f.id}/sections/${sec}/sons`;
  const refus = await w.ap(w.antor, 'PUT', url, { sons: [{ son: locale }] });
  assert.equal(refus.statusCode, 400, refus.body);
  assert.equal(refus.json().code, 'section_systeme');
  assert.equal(refus.json().champ, 'son');
  const ok = await w.ap(w.antor, 'PUT', url, { sons: [{ son: w.ouvert }] });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(ok.json().sons.length, 1);
  // le refus n'a rien écrit : la liste reste celle du son du système
  const encore = await w.ap(w.antor, 'PUT', url, { sons: [{ son: w.ouvert }, { son: locale }] });
  assert.equal(encore.json().code, 'section_systeme');
});
