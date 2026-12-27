// Ensemble tests of kanevas-sons-table (B-136, E-35 read), written from the need: the table of a sheet through `inject`.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-table-besoin-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { creerFiche } = await import('../services/fiches.js');

type H = Record<string, string>;
const audio = (graine: number) => {
  const b = Buffer.alloc(2000, graine);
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
  const admin = await co('admin');
  const lame = (app.db.prepare("SELECT id FROM univers WHERE nom = ?").get("Lame d'Ébène") as { id: number }).id;
  const acteur = (app.db.prepare("SELECT id FROM comptes WHERE username = 'antor'").get() as { id: number }).id;
  const fiche = creerFiche(app.db, acteur, lame, {
    type: 'lieu',
    titre: 'Scénario deux scènes',
    sections: [
      { titre: 'Scène 1', contenu: 'a', joueursLisent: true },
      { titre: 'Scène 2', contenu: 'b', joueursLisent: true },
    ],
  });
  const ids = (app.db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').all(fiche.id) as { id: number }[]).map((r) => r.id);
  const deposer = async (nom: string, type: string, visibilite: string, graine: number) => {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${lame}/sons?nom=${encodeURIComponent(nom)}&type=${type}&visibilite=${visibilite}`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: audio(graine) });
    assert.equal(r.statusCode, 200, r.body);
    return (r.json() as { cle: string }).cle;
  };
  const poser = async (sec: number, sons: object[]) => {
    const r = await app.inject({ method: 'PUT', url: `/api/univers/${lame}/fiches/${fiche.id}/sections/${sec}/sons`, headers: antor, payload: { sons } as never });
    assert.equal(r.statusCode, 200, r.body);
  };
  const table = (h: H) => app.inject({ method: 'GET', url: `/api/univers/${lame}/fiches/${fiche.id}/table`, headers: h });
  return { app, antor, admin, ids, deposer, poser, table };
}

test('B-136 nominal : un scénario de deux scènes donne deux groupes dans l’ordre des scènes, entrées dans l’ordre, libellé rendu', async () => {
  const m = await monter();
  const vent = await m.deposer('Vent', 'fond', 'joueurs', 1);
  const chant = await m.deposer('Chant', 'musique', 'joueurs', 2);
  const coup = await m.deposer('Coup', 'bruitage', 'joueurs', 3);
  await m.poser(m.ids[1]!, [{ son: coup, libelle: 'Porte claquée' }]);
  await m.poser(m.ids[0]!, [{ son: vent, libelle: 'Tempête' }, { son: chant, libelle: 'Ballade' }]);
  const r = await m.table(m.antor);
  assert.equal(r.statusCode, 200, r.body);
  const s = r.json().sections as { titre: string; entrees: { libelle: string; son: { type: string; nom: string } }[] }[];
  assert.deepEqual(s.map((x) => x.titre), ['Scène 1', 'Scène 2']);
  assert.deepEqual(s[0]!.entrees.map((e) => e.libelle), ['Tempête', 'Ballade']);
  assert.deepEqual(s[0]!.entrees.map((e) => e.son.type), ['fond', 'musique']);
  assert.deepEqual(s[1]!.entrees.map((e) => e.libelle), ['Porte claquée']);
});

test('B-136 bord : seule la deuxième scène porte un son, la première n’est pas un groupe et la table n’est pas « vide »', async () => {
  const m = await monter();
  const coup = await m.deposer('Coup', 'bruitage', 'joueurs', 3);
  await m.poser(m.ids[1]!, [{ son: coup }]);
  const s = (await m.table(m.antor)).json().sections as { titre: string }[];
  assert.deepEqual(s.map((x) => x.titre), ['Scène 2']);
});

test('B-136 bord : le même son dans deux scènes est rendu dans chacune', async () => {
  const m = await monter();
  const vent = await m.deposer('Vent', 'fond', 'joueurs', 1);
  await m.poser(m.ids[0]!, [{ son: vent }]);
  await m.poser(m.ids[1]!, [{ son: vent }]);
  const s = (await m.table(m.antor)).json().sections as { titre: string; entrees: { son: { cle: string } }[] }[];
  assert.deepEqual(s.map((x) => x.entrees.length), [1, 1]);
  assert.equal(s[0]!.entrees[0]!.son.cle, vent);
  assert.equal(s[1]!.entrees[0]!.son.cle, vent);
});

test('B-137 mode de l’entrée : un fond réglé « bruitage » arrive avec lecture bruitage, le type du son restant fond', async () => {
  const m = await monter();
  const vent = await m.deposer('Vent', 'fond', 'joueurs', 1);
  await m.poser(m.ids[0]!, [{ son: vent, lecture: 'bruitage' }, { son: vent, boucle: true }]);
  const e = (await m.table(m.antor)).json().sections[0].entrees as { lecture: string | null; boucle: boolean; son: { type: string } }[];
  assert.equal(e[0]!.lecture, 'bruitage');
  assert.equal(e[0]!.son.type, 'fond');
  assert.equal(e[1]!.boucle, true);
  assert.ok(e[1]!.lecture === null || e[1]!.lecture === undefined);
});

test('B-136 le MJ voit aussi un son « MJ seul » dans la table, jamais comme manquant', async () => {
  const m = await monter();
  const secret = await m.deposer('Cri', 'bruitage', 'mj', 4);
  await m.poser(m.ids[0]!, [{ son: secret }]);
  const e = (await m.table(m.antor)).json().sections[0].entrees[0] as { son?: { nom: string }; manquant?: unknown };
  assert.equal(e.son?.nom, 'Cri');
  assert.equal(e.manquant, undefined);
});

test('E-35 exclusion : l’administrateur de l’instance qui n’est pas MJ de l’univers reçoit 404, sans rien des sons', async () => {
  const m = await monter();
  const vent = await m.deposer('Vent', 'fond', 'joueurs', 1);
  await m.poser(m.ids[0]!, [{ son: vent }]);
  const r = await m.table(m.admin);
  assert.equal(r.statusCode, 404, r.body);
  assert.ok(!r.body.includes('Vent'));
});
