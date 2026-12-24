// ecrans: cartes
// E-23 « Créer / modifier » : the by-hand placement of a moon, a ring (belt), a cloud and the transition radius, through
// the header menu « Système ». The effect (rows, codes, rights) is proved at its door (ecriture-systeme tests);
// here: what the user sees — the new line in « Corps » / « Zones », the answer of the API, no command for a Player.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';
import { attendreSysteme, ouvrirCommandes, revenirAuContenu } from './fixtures/aides-systeme.ts';

const SHOTS = '/tmp/cap-placement-corps';

describe('E-23 placement à la main : lune, ceinture, nuage et transition', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let sys = { q: 0, r: 0 };
  const base = () => `/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}/interieur`;
  const adr = () => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${sys.q}/${sys.r}`;
  const lire = async (page: Any) => (await (await page.request.get(`${base()}/${sys.q}/${sys.r}`)).json()) as Any;
  const ouvrir = async (compte: string) => {
    const c = await connecteEdition(browser, srv.base, compte);
    await c.page.setViewportSize({ width: 1280, height: 900 });
    await c.page.goto(adr());
    await attendreSysteme(c.page);
    return c;
  };
  const menu = async (page: Any, entree: string) => {
    await ouvrirCommandes(page);
    await page.getByRole('menuitem', { name: entree }).click();
  };
  const ancrerSiDemande = async (page: Any) => {
    const d = page.getByRole('dialog', { name: 'Ancrer ce système ?' });
    await d.waitFor();
    await d.getByRole('button', { name: 'Ancrer', exact: true }).click();
    await d.waitFor({ state: 'hidden' });
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-placement-')), 'k.db') });
    browser = await launch();
    const a = await connecteEdition(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    let trouve = false;
    for (let q = -50; q < -40 && !trouve; q++) for (let r = -50; r < -40 && !trouve; r++) {
      const rep = await a.page.request.get(`${base()}/${q}/${r}`);
      if (!rep.ok()) continue;
      const i = (await rep.json()) as Any;
      if (i.etat === 'tire' && (i.astres ?? []).some((x: Any) => x.genre === 'planete')) { sys = { q, r }; trouve = true; }
    }
    await a.ctx.close();
    assert.ok(trouve, 'un système tiré avec une planète dans la graine');
  }, { timeout: 300000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('le MJ en « Créer / modifier » place une lune, une ceinture, un nuage et le rayon de transition : chacun est lu dans le système et sur la liste', async () => {
    const { page, ctx } = await ouvrir('Antor');
    const avant = await lire(page);
    const nbCorps = avant.astres.length;
    const nbZones = (avant.formations ?? []).length;

    await menu(page, 'Ajouter un astre…');
    const dAstre = page.getByRole('dialog', { name: 'Ajouter un astre' });
    await dAstre.getByLabel('Genre').selectOption({ label: 'Lune' });
    await dAstre.getByLabel('Nom').fill('Lunette');
    await dAstre.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await ancrerSiDemande(page);
    await page.getByRole('complementary', { name: 'Astre' }).getByRole('heading', { name: 'Lunette' }).waitFor(); // the new body is selected: its panel stands where the lists are
    await revenirAuContenu(page);
    await page.getByRole('heading', { name: `Corps (${nbCorps + 1})` }).waitFor();
    assert.ok((await lire(page)).astres.some((a: Any) => a.genre === 'lune' && a.nom === 'Lunette'));

    await menu(page, 'Ajouter une zone…');
    let dZone = page.getByRole('dialog', { name: 'Ajouter une zone' });
    await dZone.getByRole('radio', { name: 'Anneau' }).or(dZone.getByRole('button', { name: 'Anneau' })).first().click();
    await dZone.getByLabel('Nom').fill('Ceinture neuve');
    await dZone.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await page.getByRole('complementary', { name: 'Zone' }).getByRole('heading', { name: 'Ceinture neuve' }).waitFor();
    await revenirAuContenu(page);
    await page.getByRole('heading', { name: `Zones (${nbZones + 1})` }).waitFor();

    await menu(page, 'Ajouter une zone…');
    dZone = page.getByRole('dialog', { name: 'Ajouter une zone' });
    await dZone.getByRole('radio', { name: 'Nuage' }).or(dZone.getByRole('button', { name: 'Nuage' })).first().click();
    await dZone.getByLabel('Nom').fill('Nuage neuf');
    await dZone.getByRole('button', { name: 'Ajouter', exact: true }).click();
    await page.getByRole('complementary', { name: 'Zone' }).getByRole('heading', { name: 'Nuage neuf' }).waitFor();
    await revenirAuContenu(page);
    await page.getByRole('heading', { name: `Zones (${nbZones + 2})` }).waitFor();
    const apres = await lire(page);
    const formes = apres.formations.map((f: Any) => `${f.nom}:${f.forme}`);
    assert.ok(formes.includes('Ceinture neuve:anneau'), formes.join());
    assert.ok(formes.includes('Nuage neuf:nuage'), formes.join());

    await menu(page, 'Rayon de transition…');
    const dRayon = page.getByRole('dialog', { name: 'Rayon de transition' });
    await dRayon.getByLabel('Rayon').fill('13');
    await dRayon.getByRole('button', { name: 'Enregistrer' }).click();
    await dRayon.waitFor({ state: 'hidden' });
    assert.equal((await lire(page)).transition, 13);
    await page.screenshot({ path: `${SHOTS}/mj-edition.png` });
    await ctx.close();
  });

  it('Léa (joueuse) et Antor en mode joueur : ni menu « Système », ni « Ajouter une zone… », ni « Rayon de transition… »', async () => {
    for (const [compte, modeJoueur] of [['Léa', false], ['Antor', true]] as const) {
      const { page, ctx } = await ouvrir(compte);
      // the GM's writes are lines of the frame's « Commandes » in « Éditer » (AD-cartes-rendu-1)
      const commandes = page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true });
      if (modeJoueur) {
        await commandes.waitFor();
        await page.getByText('Mode Joueur', { exact: true }).click();
        await commandes.waitFor({ state: 'detached' });
      }
      assert.equal(await commandes.count(), 0, `${compte} : pas de « Commandes »`);
      for (const nom of ['Système', 'Ajouter un astre…', 'Ajouter une zone…', 'Rayon de transition…']) {
        assert.equal(await page.getByRole('button', { name: nom, exact: true }).count() + await page.getByRole('menuitem', { name: nom, exact: true }).count(), 0, `${compte} ${modeJoueur} ${nom}`);
      }
      await ctx.close();
    }
  });
});
