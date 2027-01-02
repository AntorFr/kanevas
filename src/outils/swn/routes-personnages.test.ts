import assert from 'node:assert/strict';
import { test } from 'node:test';

// Critère de sortie de kanevas-personnages-socle-routes : routes de lecture de swn/personnages sur la graine du bouchon
// (AD-personnages-socle-3, 8, 9 ; C-5). Attendus écrits à la main : sauvegardes 16 − niveau − meilleur modificateur de la paire
// (FOR 14 → +1, CON 11 → 0 : 14 ; DEX 12, INT 10 → 0 : 15 ; SAG 9 → 0, CHA 7 → −1 : 15), PV 7 posés par la création, CA 15.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const h = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const get = (u: string | null, url: string, base = B) => app.inject({ method: 'GET', url: base + url, headers: u ? h(u) : {} });
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  return { app, cid, h, E, B, get, marta, orlan };
}

test('graine : deux personnages dans Éneria seulement, Marta liée à Léa, Orlan sans joueur', async () => {
  const w = await monde();
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM swn_personnages').n, 2);
  assert.equal(one(w.app, 'SELECT COUNT(*) n FROM swn_personnages WHERE univers_id = ?', w.E).n, 2);
  assert.equal(one(w.app, 'SELECT compte_id c FROM swn_personnages WHERE id = ?', w.marta).c, w.cid('lea'));
  assert.equal(one(w.app, 'SELECT compte_id c FROM swn_personnages WHERE id = ?', w.orlan).c, null);
  assert.equal(one(w.app, "SELECT COUNT(*) n FROM univers WHERE nom = 'Essai Kanka'").n, 1);
});

test('liste : Léa ne lit que Marta, le MJ lit les deux dont Orlan « sans joueur », sans aucun compte', async () => {
  const w = await monde();
  const lea = await w.get('lea', '');
  assert.equal(lea.statusCode, 200);
  assert.deepEqual(Object.keys(lea.json()), ['personnages', 'brouillon']);
  assert.deepEqual(lea.json().personnages.map((p: any) => [p.nom, p.niveau, p.classe, p.joueur, p.perime]),
    [['Marta Venn', 1, 'Lame', { nom: 'lea' }, false]]);
  assert.ok(!/Orlan/.test(lea.body));
  for (const mj of ['antor', 'mira']) {
    const r = (await w.get(mj, '')).json();
    assert.deepEqual(r.personnages.map((p: any) => [p.nom, p.niveau, p.joueur]),
      [['Marta Venn', 1, { nom: 'lea' }], ['Orlan Pike', 3, null]], mj);
  }
  const roxane = await w.get('roxane', '');
  assert.equal(roxane.statusCode, 200);
  assert.deepEqual(roxane.json(), { personnages: [], brouillon: false });
  // Un MJ en mode Joueur n'est pas lié : liste vide, pas de compte.
  const modeJ = await w.get('antor', '?mode=joueur');
  assert.deepEqual(modeJ.json(), { personnages: [], brouillon: false });
});

test('fiche de Marta : chiffres écrits à la main, droits du joueur lié et du MJ', async () => {
  const w = await monde();
  const lea = await w.get('lea', `/${w.marta}`);
  assert.equal(lea.statusCode, 200);
  const f = lea.json();
  assert.equal(f.nom, 'Marta Venn');
  assert.deepEqual(f.joueur, { nom: 'lea' });
  assert.equal(f.fiche.niveau, 1);
  assert.deepEqual(f.fiche.sauvegardes, { physique: 14, evasion: 15, mentale: 15 });
  assert.deepEqual(f.fiche.pv, { max: 7, actuels: 7 });
  assert.equal(f.fiche.ca, 15);
  assert.equal(f.xp, 1);
  assert.equal(f.credits, 10);
  assert.equal(f.perime, false);
  assert.equal(f.libre, false);
  assert.deepEqual(f.erreurs, []);
  assert.deepEqual(f.droits, { jouer: true, equiper: true, monter: true, modifier_creation: true, identite: true, supprimer: true,
    xp: false, lier: false, libre: false, relancer: false });
  const mj = (await w.get('mira', `/${w.marta}`)).json();
  assert.deepEqual(mj.fiche.sauvegardes, { physique: 14, evasion: 15, mentale: 15 });
  assert.ok(Object.values(mj.droits).every((v) => v === true));
  // Orlan, niveau 3 : lue par le MJ.
  const orlan = await w.get('mira', `/${w.orlan}`);
  assert.equal(orlan.statusCode, 200);
  assert.equal(orlan.json().fiche.niveau, 3);
  assert.equal(orlan.json().joueur, null);
});

test('journal : la ligne de création, lue par le joueur lié et le MJ', async () => {
  const w = await monde();
  for (const u of ['lea', 'antor']) {
    const r = await w.get(u, `/${w.marta}/journal`);
    assert.equal(r.statusCode, 200, u);
    const l = r.json().lignes;
    assert.equal(l.length, 1, u);
    assert.equal(l[0].geste, 'creer');
    assert.deepEqual(l[0].auteur, { nom: 'antor' });
  }
  const id = (await w.get('antor', `/${w.marta}/journal`)).json().lignes[0].id;
  // `avant` = l'id de la dernière ligne lue : plus rien avant ; un curseur absurde est refusé, pas ignoré.
  assert.deepEqual((await w.get('antor', `/${w.marta}/journal?avant=${id}`)).json(), { lignes: [] });
  assert.equal((await w.get('antor', `/${w.marta}/journal?avant=${id + 1}`)).json().lignes.length, 1);
  assert.equal((await w.get('antor', `/${w.marta}/journal?avant=0`)).statusCode, 400);
  assert.equal((await w.get('antor', `/${w.marta}/journal?avant=abc`)).statusCode, 400);
});

test('catalogue : résolu dans Éneria, lu par tout membre', async () => {
  const w = await monde();
  for (const u of ['lea', 'roxane', 'mira']) {
    const r = await w.get(u, '/catalogue');
    assert.equal(r.statusCode, 200, u);
    const c = r.json();
    assert.equal(c.version, '0.2026-12-essai-personnages');
    assert.deepEqual(Object.keys(c.natures).sort(),
      ['classes', 'competences', 'disciplines', 'equipement', 'especes', 'origines', 'progression', 'talents', 'techniques']);
    assert.ok(c.natures.classes.some((x: any) => x.cle === 'lame' && x.nom === 'Lame'));
    assert.deepEqual(c.natures.especes.map((x: any) => x.cle), ['humain']);
  }
});

test('404 octet pour octet : personnage illisible, inconnu, autre univers, non-membre, mode Joueur', async () => {
  const w = await monde();
  const ref = await w.app.inject({ method: 'GET', url: `${w.B}/nexiste/rien`, headers: w.h('lea') });
  assert.equal(ref.statusCode, 404);
  const pareil = (r: any, q: string) => {
    assert.equal(r.statusCode, 404, q);
    assert.equal(r.body, ref.body, q);
    assert.equal(r.headers['content-type'], ref.headers['content-type'], q);
  };
  pareil(await w.get('roxane', `/${w.marta}`), 'autre membre / Marta');
  pareil(await w.get('roxane', `/${w.marta}/journal`), 'autre membre / journal');
  pareil(await w.get('lea', `/${w.orlan}`), 'Léa / Orlan sans joueur');
  pareil(await w.get('lea', `/${w.orlan}/journal`), 'Léa / journal Orlan');
  pareil(await w.get('antor', `/${w.marta}?mode=joueur`), 'MJ en mode Joueur non lié');
  pareil(await w.get('antor', `/${w.marta}/journal?mode=joueur`), 'MJ mode Joueur journal');
  pareil(await w.get('lea', '/999999'), 'inconnu');
  pareil(await w.get('lea', '/999999/journal'), 'journal inconnu');
  pareil(await w.get('lea', '/abc'), 'non numérique');
  pareil(await w.get('teo', `/${w.marta}`), 'non-membre fiche');
  pareil(await w.get('teo', ''), 'non-membre liste');
  pareil(await w.get('teo', '/catalogue'), 'non-membre catalogue');
  pareil(await w.get('teo', `/${w.marta}/journal`), 'non-membre journal');
  // Un membre d'un autre univers : même réponse, par l'univers de la route comme par l'id.
  const autre = one(w.app, 'SELECT m.compte_id c, c.username u FROM membres m JOIN comptes c ON c.id = m.compte_id WHERE m.univers_id <> ? AND m.compte_id NOT IN (SELECT compte_id FROM membres WHERE univers_id = ?) LIMIT 1', w.E, w.E);
  assert.ok(autre, 'un compte d’un autre univers existe dans la graine');
  pareil(await w.get(autre.u, `/${w.marta}`), 'compte d’un autre univers');
  pareil(await w.get(autre.u, ''), 'compte d’un autre univers, liste');
  // Sans session : la garde de session répond avant l'outil, elle n'ouvre rien.
  const anon = await w.get(null, `/${w.marta}`);
  assert.notEqual(anon.statusCode, 200);
  assert.ok(!/Marta/.test(anon.body));
  // Un personnage d'Éneria lu par l'adresse d'un autre univers : même 404.
  const voisin = one(w.app, 'SELECT id FROM univers WHERE nom = ?', 'Univers voisin').id;
  pareil(await w.get('antor', `/${w.marta}`, `/api/univers/${voisin}/outils/swn/personnages`), 'id d’un autre univers');
  // Le contrôle : les lecteurs légitimes passent.
  assert.equal((await w.get('lea', `/${w.marta}`)).statusCode, 200);
});

test('outil désactivé : les routes répondent comme un chemin inconnu', async () => {
  const w = await monde();
  const ref = await w.app.inject({ method: 'GET', url: `${w.B}/nexiste/rien`, headers: w.h('antor') });
  w.app.db.prepare("DELETE FROM outils_systeme WHERE outil = 'swn/personnages'").run();
  const r = await w.get('antor', '');
  assert.equal(r.statusCode, 404);
  assert.equal(r.body, ref.body);
});

test('hors bouchon : aucun personnage', async () => {
  const { openDb, migrate } = await import('../../db/db.js');
  const db = openDb(':memory:');
  migrate(db);
  assert.equal((db.prepare('SELECT COUNT(*) n FROM swn_personnages').get() as any).n, 0);
});
