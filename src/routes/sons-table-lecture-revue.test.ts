// Review of kanevas-sons-table-lecture, written from the exit criterion: the table of a sheet through `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-table-lecture-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { creerFiche } = await import('../services/fiches.js');

type H = Record<string, string>;
const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const mira = await co('mira');
  const lea = await co('lea');
  const id = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const lame = id("Lame d'Ébène");
  const landes = id('Les Landes grises');
  const compte = (n: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(n) as { id: number }).id;
  const fiche = creerFiche(app.db, compte('antor'), lame, {
    type: 'lieu',
    titre: 'Taverne table',
    sections: [
      { titre: 'Arrivée', contenu: 'SECRET-SOURCE-ARRIVEE', joueursLisent: true },
      { titre: 'Sans son', contenu: 'SECRET-SOURCE-VIDE', joueursLisent: true },
      { titre: 'Cave', contenu: 'SECRET-SOURCE-CAVE', joueursLisent: false },
    ],
  });
  const ids = (app.db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').all(fiche.id) as { id: number }[]).map((r) => r.id);
  const req = (h: H, method: 'GET' | 'PUT' | 'DELETE', url: string, payload?: object) => app.inject({ method, url, headers: h, payload: payload as never });
  const deposer = async (nom: string, type: string, graine: number) => {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${lame}/sons?nom=${encodeURIComponent(nom)}&type=${type}&visibilite=joueurs`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: audio(2000, graine) });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string };
  };
  const table = (h: H, f = fiche.id, u = lame, q = '') => req(h, 'GET', `/api/univers/${u}/fiches/${f}/table${q}`);
  const poser = async (sec: number, sons: object[]) => {
    const r = await req(antor, 'PUT', `/api/univers/${lame}/fiches/${fiche.id}/sections/${sec}/sons`, { sons });
    assert.equal(r.statusCode, 200, r.body);
  };
  return { app, antor, mira, lea, lame, landes, fiche, ids, req, deposer, table, poser };
}

test('trois sections dont une sans son : deux sections rendues dans l’ordre, entrées dans l’ordre, son retiré en manquant, ni compte ni contenu', async () => {
  const m = await monter();
  const a = await m.deposer('Taverne', 'fond', 1);
  const b = await m.deposer('Orage', 'bruitage', 2);
  await m.poser(m.ids[2]!, [{ son: a.cle, libelle: 'Cave fond', boucle: true }]);
  await m.poser(m.ids[0]!, [{ son: a.cle, libelle: 'Premier', lecture: 'musique', gainDb: -3, consigne: 'à l’entrée' }, { son: b.cle, libelle: 'Deuxième' }]);
  const del = await m.req(m.antor, 'DELETE', `/api/univers/${m.lame}/sons/${b.cle}`, { vu: [m.ids[0]] });
  assert.equal(del.statusCode, 204, del.body);
  const r = await m.table(m.antor);
  assert.equal(r.statusCode, 200, r.body);
  const sections = r.json().sections as { id: number; titre: string; entrees: Record<string, any>[] }[];
  assert.deepEqual(sections.map((s) => s.titre), ['Arrivée', 'Cave']);
  assert.deepEqual(sections.map((s) => s.id), [m.ids[0], m.ids[2]]);
  const e = sections[0]!.entrees;
  assert.deepEqual(e.map((x) => x.libelle), ['Premier', 'Deuxième']);
  assert.deepEqual(e.map((x) => x.position), [0, 1].map((i) => e[i]!.position).sort((x, y) => x - y));
  assert.equal(e[0]!.lecture, 'musique');
  assert.equal(e[0]!.gainDb, -3);
  assert.equal(e[0]!.consigne, 'à l’entrée');
  assert.equal(e[0]!.son.cle, a.cle);
  assert.equal(e[0]!.son.nom, 'Taverne');
  assert.equal(e[0]!.son.type, 'fond');
  assert.equal(e[0]!.son.octets, 2000);
  // the measure may land at any time (background): the table says what the sound's own read says, 0 while unmeasured
  const lu = (await m.req(m.antor, 'GET', `/api/univers/${m.lame}/sons/${a.cle}`)).json() as { gain: number | null };
  assert.equal(typeof e[0]!.son.gainMesure, 'number');
  assert.ok(e[0]!.son.gainMesure >= -12 && e[0]!.son.gainMesure <= 6, 'gain borné');
  if (lu.gain === null) assert.equal(e[0]!.son.gainMesure, 0);
  assert.equal(e[1]!.son, undefined);
  assert.equal(e[1]!.manquant.nom, 'Orage');
  assert.equal(sections[1]!.entrees[0]!.boucle, true);
  assert.ok(!r.body.includes('SECRET-SOURCE'), 'aucun texte source');
  assert.ok(!('contenu' in sections[0]!));
  assert.ok(!r.body.includes('Sans son'), 'la section sans entrée n’est ni rendue ni nommée');
  assert.deepEqual(Object.keys(r.json()), ['sections']);
});

test('fiche sans aucun son : liste vide ; section vidée : retirée', async () => {
  const m = await monter();
  assert.deepEqual((await m.table(m.antor)).json(), { sections: [] });
  const a = await m.deposer('Vent', 'fond', 3);
  await m.poser(m.ids[0]!, [{ son: a.cle }]);
  assert.equal((await m.table(m.antor)).json().sections.length, 1);
  await m.poser(m.ids[0]!, []);
  assert.deepEqual((await m.table(m.antor)).json(), { sections: [] });
});

test('joueur, MJ en mode joueur, MJ d’un autre univers, étranger, fiche inconnue, fiche d’un autre univers : même 404 introuvable, même corps', async () => {
  const m = await monter();
  const a = await m.deposer('Vent', 'fond', 3);
  await m.poser(m.ids[0]!, [{ son: a.cle }]);
  assert.equal((await m.table(m.antor)).statusCode, 200);
  const reps = [
    await m.table(m.lea),
    await m.table(m.antor, m.fiche.id, m.lame, '?mode=joueur'),
    await m.table(m.mira),
    await m.table(m.antor, m.fiche.id + 9999),
    await m.table(m.antor, m.fiche.id, m.landes), // fiche réelle, mais pas de cet univers (et antor y est étranger)
    await m.table(m.mira, m.fiche.id, m.landes), // MJ de Landes grises, fiche d’un autre univers
  ];
  for (const r of reps) assert.equal(r.statusCode, 404, r.body);
  const corps = reps.map((r) => r.body);
  for (const c of corps) assert.equal(c, corps[0]);
  assert.ok(!corps[0]!.includes('Vent') && !corps[0]!.includes('sections'));
});

test('sans session : pas de lecture ; id de fiche non numérique : pas de 200', async () => {
  const m = await monter();
  const sans = await m.table({});
  assert.notEqual(sans.statusCode, 200);
  assert.ok(!sans.body.includes('Taverne'));
  const bad = await m.req(m.antor, 'GET', `/api/univers/${m.lame}/fiches/abc/table`);
  assert.ok([400, 404].includes(bad.statusCode), String(bad.statusCode));
});

test('la lecture n’écrit rien : sections_sons et versions inchangées', async () => {
  const m = await monter();
  const a = await m.deposer('Vent', 'fond', 3);
  await m.poser(m.ids[0]!, [{ son: a.cle }]);
  const photo = () => JSON.stringify([m.app.db.prepare('SELECT * FROM sections_sons').all(), m.app.db.prepare('SELECT id, version, modifie_le FROM sections').all(), m.app.db.prepare('SELECT COUNT(*) n FROM historique').get()]);
  const avant = photo();
  await m.table(m.antor);
  await m.table(m.lea);
  assert.equal(photo(), avant);
});
