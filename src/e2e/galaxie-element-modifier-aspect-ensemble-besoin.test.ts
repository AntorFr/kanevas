// ecrans: cartes
// Browser test of the feature kanevas-element-modifier-aspect, written from the need alone (the « Livre » of the fiche and E-23 of docs/ecrans.md):
// the GM's « Modifier… » keeps the keys of the aspect it does not edit (rocks `materiaux`, photograph `photo`) of a field of asteroids, whatever it changes;
// moved to another kind, the field is saved with no error, no rocks, no photograph. The edges: a field with only rocks, with neither, another kind, a return to `amas`.
// Screenshots go to /tmp/cap-modifier-aspect-besoin (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-modifier-aspect-besoin';
const P = { q: 82, r: 71 };
const MATERIAUX = [['fer', 5], ['glace', 2.5], ['silicates', 1]];
const PHOTO = { genre: 'asteroides', mode: 'amas', nombre: 25, eclat: 0.8, couleurs: ['#bbbbbb', '#222222'] };

describe('E-23 « Modifier… » d’un élément : les clés d’aspect que le formulaire n’édite pas (besoin)', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let gid = 0;
  const sql = <T>(fn: (db: Any) => T): T => { const db = new Database(dbPath); try { return fn(db); } finally { db.close(); } };
  const stocke = (cle: string) => JSON.parse(sql((db) => db.prepare('SELECT aspect FROM swn_elements WHERE cle = ?').get(cle).aspect));

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-modifier-aspect-besoin-')), 'k.db');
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
        .run(gid, univers, 'besoin-sys', 'Besoin', P.q, P.r).lastInsertRowid);
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(sys, 'b-etoile', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      const planete = Number(ast.run(sys, 'b-p', 'planete', null, 0, 'tellurique', 'Besoin I', 3, 2, 0.3).lastInsertRowid);
      const el = db.prepare('INSERT INTO swn_elements (systeme_id, cle, genre, nom, astre_id, orbite, heure, aspect, secret) VALUES (?,?,?,?,?,?,?,?,0)');
      el.run(sys, 'complet', 'amas', 'Ceinture d’Orm', planete, null, null, JSON.stringify({ icone: 'amas', couleur: 'accent', materiaux: MATERIAUX, photo: PHOTO }));
      el.run(sys, 'matieres', 'amas', 'Nuage de Sel', planete, null, null, JSON.stringify({ icone: 'amas', couleur: 'accent', materiaux: MATERIAUX }));
      el.run(sys, 'nu', 'amas', 'Débris Nus', planete, null, null, JSON.stringify({ icone: 'amas', couleur: 'accent' }));
      el.run(sys, 'passage', 'amas', 'Champ Passager', planete, null, null, JSON.stringify({ icone: 'amas', couleur: 'accent', materiaux: MATERIAUX, photo: PHOTO }));
      el.run(sys, 'nef', 'vaisseau', 'La Nef', planete, null, null, JSON.stringify({ icone: 'vaisseau', couleur: 'accent' }));
    });
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  const ouvrir = async (nom: string) => {
    const c = await connecteEdition(browser, srv.base, 'Antor');
    const { page } = c;
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${P.q}/${P.r}`);
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.getByRole('list', { name: 'Éléments du système' }).getByRole('button', { name: new RegExp(nom) }).click();
    const panneau = page.getByRole('region', { name: 'Élément sélectionné' });
    await panneau.getByRole('heading', { name: nom }).waitFor();
    const modifier = async (cle: string, geste: (d: Any) => Promise<void>) => {
      await panneau.getByRole('button', { name: 'Modifier…' }).click();
      const d = page.getByRole('region', { name: /^Modifier / });
      await d.waitFor();
      await geste(d);
      const rep = page.waitForResponse((r: Any) => r.url().includes(`/elements/${cle}`) && r.request().method() === 'PATCH');
      await d.getByRole('button', { name: /^Enregistrer/ }).click();
      assert.equal((await rep).status(), 200);
      await d.waitFor({ state: 'detached' });
    };
    return { c, page, panneau, modifier };
  };

  it('B : nom, description, icône et couleur changés d’un seul enregistrement : matières et photo identiques, photo encore au panneau après rechargement', async () => {
    const { c, page, panneau, modifier } = await ouvrir('Ceinture d’Orm');
    await panneau.getByRole('img', { name: 'Illustration de Ceinture d’Orm, champ d’astéroïdes' }).waitFor();
    await modifier('complet', async (d) => {
      await d.getByLabel('Nom', { exact: true }).fill('Ceinture d’Orm II');
      await d.getByLabel('Description').fill('Fer et glace.');
      await d.getByRole('radio', { name: 'Épave' }).click();
      await d.getByRole('radio', { name: 'Ambre' }).click();
    });
    const a = stocke('complet');
    assert.deepEqual(a, { icone: 'epave', couleur: 'ambre', materiaux: [['fer', 5], ['glace', 2.5], ['silicates', 1]], photo: { genre: 'asteroides', mode: 'amas', nombre: 25, eclat: 0.8, couleurs: ['#bbbbbb', '#222222'] } });
    await page.reload();
    await page.getByRole('list', { name: 'Éléments du système' }).getByRole('button', { name: /Ceinture d’Orm II/ }).click();
    await page.getByRole('region', { name: 'Élément sélectionné' }).getByRole('img', { name: 'Illustration de Ceinture d’Orm II, champ d’astéroïdes' }).waitFor();
    await page.screenshot({ path: `${SHOTS}/01-tout-change.png`, fullPage: false });
    await c.ctx.close();
  });

  it('B bords : un champ avec matières seules les garde sans se voir inventer de photo ; un champ sans rien reste sans rien', async () => {
    const un = await ouvrir('Nuage de Sel');
    await un.modifier('matieres', (d) => d.getByLabel('Nom', { exact: true }).fill('Nuage de Sel II'));
    assert.deepEqual(stocke('matieres'), { icone: 'amas', couleur: 'accent', materiaux: [['fer', 5], ['glace', 2.5], ['silicates', 1]] });
    await un.c.ctx.close();
    const deux = await ouvrir('Débris Nus');
    await deux.modifier('nu', (d) => d.getByLabel('Description').fill('Presque rien.'));
    assert.deepEqual(stocke('nu'), { icone: 'amas', couleur: 'accent' });
    await deux.c.ctx.close();
  });

  it('B échec : un champ passé à « Station » s’enregistre (« Enregistré. », aucune alerte), sans matières ni photo, et n’en retrouve pas en redevenant un champ', async () => {
    const { c, page, panneau, modifier } = await ouvrir('Champ Passager');
    await modifier('passage', (d) => d.getByRole('radiogroup', { name: 'Genre' }).getByRole('radio', { name: 'Station' }).click());
    await page.getByText('Enregistré.').first().waitFor();
    assert.equal(await page.getByRole('alert').count(), 0, 'aucun message d’erreur');
    assert.deepEqual(Object.keys(stocke('passage')).sort(), ['couleur', 'icone']);
    assert.equal(sql((db) => db.prepare("SELECT genre FROM swn_elements WHERE cle = 'passage'").get().genre), 'station');
    assert.equal(await panneau.getByRole('img').count(), 0, 'plus de photo au panneau');
    await page.screenshot({ path: `${SHOTS}/02-station.png`, fullPage: false });
    await modifier('passage', (d) => d.getByRole('radiogroup', { name: 'Genre' }).getByRole('radio', { name: "Champ d'astéroïdes" }).click());
    assert.equal(sql((db) => db.prepare("SELECT genre FROM swn_elements WHERE cle = 'passage'").get().genre), 'amas');
    assert.deepEqual(Object.keys(stocke('passage')).sort(), ['couleur', 'icone']);
    await c.ctx.close();
  });

  it('B exclusion : renommer un vaisseau n’y ajoute ni matières ni photo', async () => {
    const { c, modifier } = await ouvrir('La Nef');
    await modifier('nef', (d) => d.getByLabel('Nom', { exact: true }).fill('La Nef II'));
    assert.deepEqual(stocke('nef'), { icone: 'vaisseau', couleur: 'accent' });
    await c.ctx.close();
  });
});
