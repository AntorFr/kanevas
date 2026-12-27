// ecrans: cartes
// Browser test of kanevas-carte-rendu-apercus-resume (E-21 panneau d'un astre, AD-apercus-1, CS-24, CS-25), written from the exit
// criterion, not from the code. The effect (what `resume` carries, to whom) has its door: src/services/swn/interieur-resume.test.ts.
// The screen keeps what is read: « Résumé » and « Lire la fiche » for a reader, the description for the writing GM without a link.
// Screenshots go to /tmp/cap-apercu-resume (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';
import { attendreSysteme } from './fixtures/aides-systeme.ts';

const SHOTS = '/tmp/cap-apercu-resume';
const D = { q: 72, r: 73 };

describe('E-21 panneau d’un astre : résumé de la fiche liée', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let dbPath = '';
  let fiche = 0;
  const sql = <T>(fn: (db: Any) => T): T => { const db = new Database(dbPath); try { return fn(db); } finally { db.close(); } };
  const ouvrir = async (compte: string, l = 1280) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: l, height: 900 });
    await c.page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${D.q}/${D.r}`);
    await attendreSysteme(c.page);
    return c;
  };
  const panneau = (page: Any) => page.getByRole('region', { name: 'Corps sélectionné' });
  const choisir = async (page: Any, cle: string) => { await page.locator(`.cs-corps[data-cle="${cle}"]`).click(); await panneau(page).waitFor(); };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-resume-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    const r = await a.page.request.post(`/api/univers/${univers}/fiches`, { data: { type: 'lieu', titre: 'Port de Vael', sections: [{ titre: 'Présentation', joueursLisent: true }] } });
    assert.equal(r.status(), 201);
    const f = (await r.json()) as Any;
    fiche = f.id;
    const lue = (await (await a.page.request.get(`/api/univers/${univers}/fiches/${fiche}`)).json()) as Any;
    const s = lue.sections[0];
    const p = await a.page.request.put(`/api/univers/${univers}/fiches/${fiche}/sections/${s.id}/contenu`, {
      data: { version: s.version, contenu: 'Un **port** ouvert aux marchands.\n\n:::mj\nLe gouverneur est corrompu.\n:::\n\nOn y parle trois langues.' },
    });
    assert.equal(p.status(), 200);
    await a.ctx.close();
    sql((db) => {
      const id = Number(db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,1)").run(gid, univers, 'rs-v', 'Vael', D.q, D.r).lastInsertRowid);
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, description, fiche_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
      ast.run(id, 'rs-soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3, null, null);
      ast.run(id, 'rs-lie', 'planete', null, 0, 'tellurique', 'Vael II', 4, 7, 0.3, 'Note du MJ sur Vael II', fiche);
      ast.run(id, 'rs-libre', 'planete', null, 0, 'gazeuse', 'Vael III', 5, 8, 0.3, 'Note du MJ sur Vael III', null);
    });
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa : le panneau d’un astre lié porte le résumé de la fiche et « Lire la fiche », sans texte du MJ ni description', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await choisir(page, 'rs-lie');
    const p = panneau(page);
    // carte-allure: the summary is shown as the text under the picture, with no « Résumé » label
    await p.getByText('Un port ouvert aux marchands. On y parle trois langues.').waitFor();
    const lien = p.getByRole('link', { name: 'Lire la fiche' });
    assert.equal(await lien.getAttribute('href'), `/univers/${univers}/fiche/${fiche}`);
    const texte = await page.locator('body').innerText();
    for (const interdit of ['gouverneur', ':::', 'Note du MJ', '**']) assert.ok(!texte.includes(interdit), interdit);
    // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
    await page.screenshot({ path: `${SHOTS}/1-lea-resume.png`, fullPage: false });
    await lien.click();
    await page.getByRole('heading', { name: 'Port de Vael' }).first().waitFor();
    await ctx.close();
  });

  it('Léa : un astre sans fiche n’a ni « Résumé », ni description, ni lien', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await choisir(page, 'rs-libre');
    const p = panneau(page);
    assert.equal(await p.getByText('Résumé', { exact: true }).count(), 0);
    assert.equal(await p.getByRole('link', { name: 'Lire la fiche' }).count(), 0);
    assert.equal(await p.getByText('Un port ouvert aux marchands').count(), 0, 'le résumé de l’astre lié ne reste pas au panneau');
    assert.ok(!(await page.locator('body').innerText()).includes('Note du MJ'));
    await ctx.close();
  });

  it('Antor (MJ) : l’astre lié montre le résumé ; l’astre sans fiche montre sa description', async () => {
    const { page, ctx } = await ouvrir('Antor');
    await choisir(page, 'rs-lie');
    await panneau(page).getByText('Un port ouvert aux marchands. On y parle trois langues.').waitFor();
    assert.equal(await panneau(page).getByRole('link', { name: 'Lire la fiche' }).count(), 1);
    await choisir(page, 'rs-libre');
    await panneau(page).getByText('Note du MJ sur Vael III').waitFor();
    assert.equal(await panneau(page).getByText('Résumé', { exact: true }).count(), 0);
    assert.equal(await panneau(page).getByText('Un port ouvert aux marchands').count(), 0, 'le résumé de l’astre lié ne reste pas au panneau');
    await page.screenshot({ path: `${SHOTS}/2-mj-description.png`, fullPage: false });
    await ctx.close();
  });

  it('étroit (390 px) : le résumé et le lien restent lisibles', async () => {
    const { page, ctx } = await ouvrir('Léa', 390);
    await choisir(page, 'rs-lie');
    await panneau(page).getByRole('link', { name: 'Lire la fiche' }).waitFor();
    await page.screenshot({ path: `${SHOTS}/3-etroit.png`, fullPage: false });
    await ctx.close();
  });
});
