// ecrans: cartes
// Browser test of kanevas-element-modifier-aspect-formulaire (E-23 « Modifier… », AD-modifier-aspect-1), written from the exit criterion: a field of
// asteroids seeded with materials and a photo keeps both through four « Modifier… » (name, description, icon, colour), and loses both,
// without an error, when it becomes a « Vaisseau ». The effect on the server has its door (src/outils/swn/elements-routes.test.ts).
// Screenshots go to /tmp/cap-modifier-aspect (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-modifier-aspect';
const P = { q: 80, r: 71 };
const MATERIAUX = [['glace', 3], ['roche', 1]];
const PHOTO = { genre: 'asteroides', mode: 'amas', nombre: 40, eclat: 1.5, couleurs: ['#aa8866', '#554433'] };

describe('E-23 « Modifier… » d’un champ d’astéroïdes : matières et photo gardées, perdues au changement de genre', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let gid = 0;
  const sql = <T>(fn: (db: Any) => T): T => { const db = new Database(dbPath); try { return fn(db); } finally { db.close(); } };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-modifier-aspect-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecteEdition(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    sql((db) => {
      const sys = Number(db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,1)")
        .run(gid, univers, 'ma-sys', 'Aspect', P.q, P.r).lastInsertRowid);
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(sys, 'a-etoile', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      const planete = Number(ast.run(sys, 'a-p', 'planete', null, 0, 'tellurique', 'Aspect I', 3, 2, 0.3).lastInsertRowid);
      db.prepare('INSERT INTO swn_elements (systeme_id, cle, genre, nom, astre_id, orbite, heure, aspect, secret) VALUES (?,?,?,?,?,?,?,?,0)')
        .run(sys, 'champ', 'amas', 'Champ de Kral', planete, null, null, JSON.stringify({ icone: 'amas', couleur: 'accent', materiaux: MATERIAUX, photo: PHOTO }));
    });
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('nom, description, icône, couleur : matières et photo restent (API et panneau) ; puis « Vaisseau » : « Enregistré. », sans erreur, ni matières ni photo', async () => {
    const c = await connecteEdition(browser, srv.base, 'Antor');
    const { page } = c;
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${P.q}/${P.r}`);
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.getByRole('list', { name: 'Éléments du système' }).getByRole('button', { name: /Champ de Kral/ }).click();
    const panneau = page.getByRole('region', { name: 'Élément sélectionné' });
    const lireApi = async () => {
      const r = await page.request.get(`/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}/interieur/${P.q}/${P.r}`);
      assert.equal(r.status(), 200);
      return ((await r.json()) as Any).elements.find((e: Any) => e.cle === 'champ');
    };
    const modifier = async (nouveau: string, geste: (d: Any) => Promise<void>) => {
      await panneau.getByRole('button', { name: 'Modifier…' }).click();
      const d = page.getByRole('region', { name: /^Modifier / });
      await d.waitFor();
      await geste(d);
      const rep = page.waitForResponse((r: Any) => r.url().includes('/elements/champ') && r.request().method() === 'PATCH');
      await d.getByRole('button', { name: /^Enregistrer/ }).click();
      assert.equal((await rep).status(), 200);
      await d.waitFor({ state: 'detached' });
      return nouveau;
    };
    const garde = async (nom: string, etape: string) => {
      const e = await lireApi();
      assert.equal(e.nom, nom, etape);
      assert.deepEqual(e.aspect.materiaux, MATERIAUX, `${etape} : matières`);
      assert.deepEqual(e.aspect.photo, PHOTO, `${etape} : photo`);
      await page.getByRole('region', { name: 'Élément sélectionné' }).getByRole('img', { name: `Illustration de ${nom}, champ d’astéroïdes` }).waitFor();
    };
    await garde('Champ de Kral', 'départ');

    await modifier('', (d) => d.getByLabel('Nom', { exact: true }).fill('Champ de Kral II'));
    await garde('Champ de Kral II', 'après le nom');
    await modifier('', (d) => d.getByLabel('Description').fill('Des rochers de glace.'));
    assert.equal((await lireApi()).description, 'Des rochers de glace.');
    await garde('Champ de Kral II', 'après la description');
    await modifier('', (d) => d.getByRole('radio', { name: 'Épave' }).click());
    assert.equal((await lireApi()).aspect.icone, 'epave');
    await garde('Champ de Kral II', 'après l’icône');
    await modifier('', (d) => d.getByRole('radio', { name: 'Ambre' }).click());
    assert.equal((await lireApi()).aspect.couleur, 'ambre');
    await garde('Champ de Kral II', 'après la couleur');
    await page.screenshot({ path: `${SHOTS}/01-champ-garde.png`, fullPage: false });

    await modifier('', (d) => d.getByRole('radiogroup', { name: 'Genre' }).getByRole('radio', { name: 'Vaisseau' }).click());
    await page.getByText('Enregistré.').first().waitFor();
    assert.equal(await page.getByRole('alert').count(), 0, 'aucun message d’erreur');
    const e = await lireApi();
    assert.equal(e.genre, 'vaisseau');
    assert.equal('materiaux' in e.aspect, false);
    assert.equal('photo' in e.aspect, false);
    assert.equal(await panneau.getByRole('img').count(), 0, 'plus de photo au panneau');
    const stocke = JSON.parse(sql((db) => db.prepare("SELECT aspect FROM swn_elements WHERE cle = 'champ'").get().aspect));
    assert.deepEqual(Object.keys(stocke).sort(), ['couleur', 'icone']);
    await page.screenshot({ path: `${SHOTS}/02-vaisseau.png`, fullPage: false });
    await c.ctx.close();
  });
});
