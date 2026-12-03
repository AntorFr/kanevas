import assert from 'node:assert/strict';
import { test } from 'node:test';

// kanevas-carte-rendu-atlas-format-lieux (B-122, CS-9, E-23), written from the exit criterion: the « Lieux » of a body's dialog are the elements
// put on it that the reader reads. By the route the screen calls: a body with two elements, one left unreadable by the GM, answers the Player
// with one and says nothing of the count; the GM reads two. Neutral fixture (AD-131).
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');

type App = Awaited<ReturnType<typeof buildApp>>;
async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'lea']) h[c] = await connecter(app, c);
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one(app, 'SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  app.db.prepare('UPDATE swn_galaxies SET visible = 1 WHERE id = ?').run(g);
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) app.db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  const sys = app.db.prepare(
    "INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
    .run(g, E, 'lx', 'Lieux', 12, 13).lastInsertRowid as number;
  const astre = (cle: string, genre: string, type: string, orbite: number, heure: number) =>
    Number(app.db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille) VALUES (?,?,?,?,?,?,?)').run(sys, cle, genre, type, orbite, heure, 1).lastInsertRowid);
  astre('etoile', 'etoile', 'naine_jaune', 0, 0);
  const hote = astre('hote', 'planete', 'rocheux', 2, 4);
  astre('vide', 'planete', 'rocheux', 3, 6);
  const el = app.db.prepare('INSERT INTO swn_elements (systeme_id, cle, genre, nom, astre_id, orbite, heure, aspect, secret) VALUES (?,?,?,?,?,?,?,?,?)');
  const aspect = JSON.stringify({ icone: 'station', couleur: 'accent' });
  el.run(sys, 'e-ouvert', 'ville', 'Port Ouvert', hote, null, null, aspect, 0);
  el.run(sys, 'e-cache', 'base', 'Base Cachée', hote, null, null, aspect, 1);
  const lire = async (who: string) => {
    const r = await app.inject({ method: 'GET', url: `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}/interieur/12/13`, headers: h[who] });
    assert.equal(r.statusCode, 200, r.body.slice(0, 200));
    return { corps: r.body, json: r.json() };
  };
  return { lire };
}

test('un corps portant deux éléments dont un réservé : la Joueuse en lit un et rien n’en dit le nombre, le MJ en lit deux', async () => {
  const w = await monde();
  const mj = await w.lire('antor');
  assert.deepEqual(mj.json.elements.filter((e: any) => e.sur === 'hote').map((e: any) => e.nom).sort(), ['Base Cachée', 'Port Ouvert']);
  const lea = await w.lire('lea');
  assert.deepEqual(lea.json.elements.filter((e: any) => e.sur === 'hote').map((e: any) => e.nom), ['Port Ouvert']);
  assert.equal(lea.json.elements.length, 1);
  assert.ok(!lea.corps.includes('Base Cachée') && !lea.corps.includes('e-cache'), 'le réservé ne sort pas');
  for (const clef of Object.keys(lea.json)) assert.ok(!/(nb|nombre|compte|count|total|masqu)/i.test(clef), `clef « ${clef} » qui compterait`);
  // a body with none: no element names it
  assert.equal(mj.json.elements.filter((e: any) => e.sur === 'vide').length, 0);
});
