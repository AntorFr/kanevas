// ecrans: outil
// Verification of kanevas-personnages-jouer, the edges the other files leave: written from E-45 in play (docs/systemes/outils/
// personnages-jeu.md) and AD-personnages-jouer-1, 2, 4, 5. Seed « Éneria d'essai » (Marta Venn, Léa: 7 hit points at most, a
// Pistolet d'essai with 10 charges) plus one invented psychic character, Ilo (4 Effort points, strain at most 9).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { poserModules } from '../outils/registre.js';
import { swn } from '../outils/swn/index.js';
import { poserPersonnage } from '../services/swn/personnages.js';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

poserModules([swn]);

describe('E-45 jouer bords : saisie puis bouton, file abandonnée, jets gardés dans la page, charges à zéro, Effort', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let marta = 0;
  let ilo = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;

  /** Léa opens a character whose state of play is first put to `etat` through the route. */
  async function ouvrir(pid: number, etat: object = {}) {
    const c = await connecte(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: 834, height: 1100 });
    const v = (await (await c.page.request.get(`${API()}/${pid}`)).json()) as Any;
    const r = await c.page.request.put(`${API()}/${pid}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: etat } });
    assert.equal(r.status(), 200);
    await c.page.goto(`${base()}/${pid}`);
    await c.page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    return c;
  }
  const geste = (page: Any, faire: () => Promise<unknown>) => Promise.all([
    page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
    faire(),
  ]);
  const bouton = (page: Any, nom: string) => page.getByRole('button', { name: nom, exact: true });
  const etat = async (page: Any, pid: number) => ((await (await page.request.get(`${API()}/${pid}`)).json()) as Any).etat_jeu;

  before(async () => {
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-jouer-bords-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    marta = ((await (await a.page.request.get(API())).json()) as Any).personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
    const db = new Database(dbPath);
    const compte = (u: string) => (db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as Any).id as number;
    ilo = poserPersonnage(db, { compteId: compte('antor') }, univers, {
      nom: 'Ilo', xp: 0, credits: 0, compteId: compte('lea'),
      histoire: {
        classe: 'medium', identite: { nom: 'Ilo' },
        creation: {
          methode: 'repartition', attributs: { FOR: 7, DEX: 10, CON: 9, INT: 11, SAG: 14, CHA: 12 }, espece: 'humain', historique: 'vagabond',
          mode_historique: 'rapide', gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
          loisir: 'visee', de_pv: 3, talents: [{ id: 'sportif' }], competences_psy: ['resonance', 'resonance'], techniques: ['lecture-de-surface'],
        },
        equipement: [{ ligne: 1, id: 'pistolet-d-essai' }],
      } as Any,
    }).id;
    db.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa tape 5 et touche « − » sans valider : le geste part de la valeur tapée, 4 est gardé', async () => {
    const { page, ctx } = await ouvrir(marta);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    await pv.fill('5');
    await bouton(page, 'Retirer un point de vie').click();
    for (let i = 0; i < 50 && (await etat(page, marta)).pv_actuels !== 4; i++) await page.waitForTimeout(100);
    assert.equal((await etat(page, marta)).pv_actuels, 4);
    assert.equal(await pv.inputValue(), '4');
    await ctx.close();
  });

  it('trois − de suite, la première écriture échoue : rien d’autre ne part, 7 revient, « Réessayer » enregistre 4', async () => {
    const { page, ctx } = await ouvrir(marta);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    let ecritures = 0;
    page.on('request', (q: Any) => { if (q.url().endsWith('/jeu')) ecritures++; });
    let retenue: Any = null;
    await page.route(/\/jeu$/, (r: Any) => { retenue = r; });
    const moins = bouton(page, 'Retirer un point de vie');
    await moins.click();
    await moins.click();
    await moins.click();
    assert.equal(await pv.inputValue(), '4');
    for (let i = 0; i < 50 && !retenue; i++) await page.waitForTimeout(100);
    await retenue.fulfill({ status: 500, json: { statusCode: 500, error: 'Internal Server Error' } });
    await page.getByText(/Connexion perdue — rien n['’]a été enregistré\./).waitFor();
    assert.equal(await pv.inputValue(), '7');
    assert.equal(ecritures, 1, 'les gestes en file sont abandonnés');
    await page.unroute(/\/jeu$/);
    await geste(page, () => bouton(page, 'Réessayer').click());
    assert.equal(await pv.inputValue(), '4');
    assert.equal((await etat(page, marta)).pv_actuels, 4);
    assert.equal(ecritures, 2);
    await ctx.close();
  });

  it('sauvegarde, initiative, arme, compétence : aucune requête ne part et le navigateur ne garde rien', async () => {
    const { page, ctx } = await ouvrir(marta);
    await page.getByRole('list', { name: 'Compétences' }).waitFor();
    await page.waitForLoadState('load');
    const garde = () => page.evaluate(() => {
      const w = globalThis as Any;
      return JSON.stringify([{ ...w.localStorage }, { ...w.sessionStorage }, w.document.cookie]);
    });
    const avant = await garde();
    const requetes: string[] = [];
    ctx.on('request', (q: Any) => requetes.push(`${q.method()} ${q.url()}`));
    await bouton(page, 'Sauvegarde : Physique').click();
    await bouton(page, "Jet d'initiative").click();
    await bouton(page, "Pistolet d'essai").click();
    await bouton(page, 'Bricolage').click();
    const boite = page.getByRole('dialog');
    await boite.getByRole('radio', { name: 'Intelligence' }).click();
    await boite.getByRole('button', { name: 'Lancer' }).click();
    await page.getByRole('button', { name: /Derniers jets \(4\)/ }).waitFor();
    assert.deepEqual(requetes, []);
    assert.equal(await garde(), avant);
    await ctx.close();
  });

  it('à 0 charge : « utiliser » n’est plus offert, « recharger » l’est ; un jeton vide touché rend une charge', async () => {
    const { page, ctx } = await ouvrir(marta, { lignes: { 1: { charges_restantes: 0 } } });
    const cadre = page.getByRole('list', { name: 'Charges' });
    await cadre.getByText('0 / 10').waitFor();
    assert.equal(await cadre.getByRole('button', { name: /^Utiliser une charge/ }).count(), 0);
    assert.equal(await cadre.getByRole('button', { name: /^Recharger/ }).count(), 1);
    await geste(page, () => cadre.getByRole('button', { name: /^Charge 1 de Pistolet d'essai/ }).click());
    await cadre.getByText('1 / 10').waitFor();
    assert.equal(await cadre.getByRole('button', { name: /^Utiliser une charge/ }).count(), 1);
    await ctx.close();
  });

  it('Effort : « Fin de scène » seulement avec un point de scène, « Après une nuit » avec un point engagé, et la tension reste', async () => {
    const { page, ctx } = await ouvrir(ilo, { tension: 2 });
    await page.getByText('Effort : 4 libres sur 4').waitFor();
    assert.equal(await bouton(page, 'Fin de scène').count(), 0, 'rien d’engagé');
    assert.equal(await bouton(page, 'Après une nuit').count(), 0, 'rien d’engagé');
    await geste(page, () => bouton(page, '+ jour').click());
    assert.equal(await bouton(page, 'Fin de scène').count(), 0, 'seul un point du jour');
    assert.equal(await bouton(page, 'Après une nuit').count(), 1);
    await geste(page, () => bouton(page, '+ scène').click());
    assert.equal(await bouton(page, 'Fin de scène').count(), 1);
    await geste(page, () => bouton(page, 'Après une nuit').click());
    await page.getByText('Effort : 4 libres sur 4').waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Tension système' }).inputValue(), '2');
    assert.deepEqual(await etat(page, ilo), { tension: 2 });
    await ctx.close();
  });

  it('la compétence à qui le catalogue donne une caractéristique s’ouvre avec elle choisie, « Lancer » prêt', async () => {
    const db = new Database(dbPath);
    const ligne = db.prepare("SELECT donnees FROM swn_catalogue_competences WHERE univers_id = ? AND cle = 'bricolage'").get(univers) as Any;
    const poser = (d: string) => db.prepare("UPDATE swn_catalogue_competences SET donnees = ? WHERE univers_id = ? AND cle = 'bricolage'").run(d, univers);
    poser(JSON.stringify({ ...JSON.parse(ligne.donnees ?? '{}'), attribut: 'INT' }));
    try {
      const { page, ctx } = await ouvrir(marta);
      await bouton(page, 'Bricolage').click();
      const boite = page.getByRole('dialog');
      assert.equal(await boite.getByRole('radio', { name: 'Intelligence' }).getAttribute('aria-checked'), 'true');
      assert.equal(await boite.getByRole('button', { name: 'Lancer' }).isDisabled(), false);
      await ctx.close();
    } finally {
      poser(ligne.donnees);
      db.close();
    }
  });
});
