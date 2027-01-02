// ecrans: systeme-parametres, systeme-membres, systeme
// temoin: systeme-parametres, systeme-membres
// Browser test of kanevas-espace-systeme-barre-ecrans-reglages (E-15 « Paramètres » and « Membres », B-143, B-145,
// AD-espace-systeme-2 and -4), written from the exit criterion. The effect (the type written, the right refused) is proved at its
// door by src/routes/systemes*.test.ts; here only what the user sees. Stub world with the seed, shots in /tmp/cap-parametres.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-parametres';

describe('E-15 Paramètres et Membres d’un système : pages de la barre, sans onglet', { skip: skipBrowser, timeout: 300000 }, () => {
  let srv: Server;
  let browser: Any;
  let sid = 0; // « Système d'essai »: Antor GM of an attached universe, Léa a player; Mira becomes a GM of the system below
  const barre = (p: Any) => p.getByRole('navigation', { name: 'Navigation principale' });
  const entree = (p: Any, nom: string) => barre(p).getByRole('link', { name: nom, exact: true });
  const outils = (p: Any) => p.getByRole('heading', { name: 'Essai A', level: 2 });

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const ss = (await (await a.page.request.get('/api/systemes')).json()) as Any;
    sid = (ss.systemes ?? ss).find((s: Any) => s.nom === "Système d'essai").id;
    await a.ctx.close();
    const adm = await connecte(browser, srv.base, 'Admin');
    const r = await adm.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } });
    assert.equal(r.status(), 201);
    const r2 = await adm.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'teo' } });
    assert.equal(r2.status(), 201);
    await adm.ctx.close();
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  it('Mira, MJ du système : « Paramètres » par la barre (pas « Membres »), active un type, le système est relu (recharger)', async () => {
    const { page: p, ctx } = await connecte(browser, srv.base, 'Mira');
    await p.goto(`/systemes/${sid}`);
    await attendre(p);
    await entree(p, 'Paramètres').waitFor();
    assert.equal(await entree(p, 'Membres').count(), 0, 'Membres est pour l’admin seul');
    assert.equal(await p.getByRole('tab').count(), 0, 'aucun onglet');
    await entree(p, 'Paramètres').click();
    await p.waitForURL(new RegExp(`/systemes/${sid}/parametres`));
    await p.getByRole('heading', { level: 1, name: "Système d'essai" }).waitFor();
    await p.getByText(/Référentiel commun · utilisé par \d+ univers/).waitFor();
    assert.equal(await p.getByText('Lecture seule').count(), 0, 'le MJ du système écrit');
    assert.equal(await p.getByText('Dans vos univers').count(), 0, 'aucune puce « Dans vos univers »');
    // a type switched: the shared system is read again
    const sw = p.getByRole('switch').first();
    await sw.waitFor();
    const nom = ((await sw.getAttribute('aria-label')) ?? (await sw.innerText()) ?? '').trim();
    const etat = await sw.getAttribute('aria-checked');
    const put = p.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/api\/systemes\/\d+\/types\//.test(r.url()));
    const relu = p.waitForResponse((r: Any) => r.request().method() === 'GET' && new URL(r.url()).pathname === `/api/systemes/${sid}`);
    await sw.click();
    assert.ok((await put).status() < 300);
    assert.equal((await relu).status(), 200, 'le système est relu : recharger');
    assert.notEqual(await sw.getAttribute('aria-checked'), etat);
    await p.getByText(/(activé|désactivé)e? pour Système d.essai\./).first().waitFor();
    // the type entries of the bar arrive with the lists of the next task: here the re-read itself is what is seen
    assert.notEqual(await sw.getAttribute('aria-checked'), etat, `${nom} reste réglé après la relecture`);
    await p.screenshot({ path: `${SHOTS}/mira-parametres.png`, fullPage: true });
    // Mira is also a GM of an attached universe: « Outils » and « Responsable » are here for her, and gone in player mode, types kept
    await outils(p).waitFor();
    await p.getByText(/Responsable/).first().waitFor();
    await p.goto(`/systemes/${sid}/parametres?mode=joueur`);
    await attendre(p);
    await p.getByRole('switch').first().waitFor();
    assert.equal(await outils(p).count(), 0, 'pas de bloc Outils en mode joueur');
    assert.equal(await p.getByRole('button', { name: 'Transférer la responsabilité' }).count(), 0);
    assert.equal(await p.getByText(/Responsable/).count(), 0, 'ni « Responsable »');
    await entree(p, 'Paramètres').waitFor();
    await ctx.close();
  });

  it('Léa, joueuse : ni « Paramètres » ni « Membres » dans la barre, « Page introuvable. » sur les deux adresses', async () => {
    const { page: p, ctx } = await connecte(browser, srv.base, 'Léa');
    await p.goto(`/systemes/${sid}`);
    await attendre(p);
    assert.equal(await entree(p, 'Paramètres').count(), 0, 'un joueur n’a pas « Paramètres »');
    assert.equal(await entree(p, 'Membres').count(), 0);
    await p.goto(`/systemes/${sid}/parametres`);
    await p.getByText('Page introuvable.').waitFor();
    assert.equal(await p.getByRole('switch').count(), 0);
    assert.equal(await outils(p).count(), 0);
    assert.equal(await p.getByText('Dans vos univers').count(), 0);
    await p.screenshot({ path: `${SHOTS}/lea-introuvable.png`, fullPage: true });
    await ctx.close();
  });

  it('Teo, MJ du système sans univers rattaché : les types seuls, sans « Outils » ni « Responsable »', async () => {
    const { page: p, ctx } = await connecte(browser, srv.base, 'Teo');
    await p.goto(`/systemes/${sid}`);
    await attendre(p);
    await entree(p, 'Paramètres').click();
    await p.waitForURL(new RegExp(`/systemes/${sid}/parametres`));
    await p.getByRole('switch').first().waitFor();
    assert.equal(await p.getByText('Lecture seule').count(), 0);
    assert.equal(await outils(p).count(), 0);
    assert.equal(await p.getByText(/Responsable/).count(), 0);
    assert.equal(await p.getByRole('button', { name: 'Transférer la responsabilité' }).count(), 0);
    await ctx.close();
  });

  it('Admin sans rôle : « Membres » par la barre, seul ; l’adresse du système y mène ; Mira lit « Page introuvable. » sur /membres', async () => {
    const adm = await connecte(browser, srv.base, 'Admin');
    const p: Any = adm.page;
    await p.goto(`/systemes/${sid}/membres`);
    await attendre(p);
    await p.getByRole('heading', { level: 1, name: "Système d'essai" }).waitFor();
    await entree(p, 'Membres').waitFor();
    assert.equal(await entree(p, 'Paramètres').count(), 0, 'l’admin sans rôle ne lit pas les types');
    assert.equal(await p.getByRole('switch').count(), 0);
    assert.equal(await p.getByRole('tab').count(), 0);
    await p.getByLabel('Identifiant du compte').waitFor();
    await p.goto(`/systemes/${sid}`);
    await p.waitForURL(new RegExp(`/systemes/${sid}/membres`));
    await p.screenshot({ path: `${SHOTS}/admin-membres.png`, fullPage: true });
    await adm.ctx.close();

    const mira = await connecte(browser, srv.base, 'Mira');
    await mira.page.goto(`/systemes/${sid}/membres`);
    await mira.page.getByText('Page introuvable.').waitFor();
    assert.equal(await mira.page.getByLabel('Identifiant du compte').count(), 0);
    await mira.ctx.close();
    const lea = await connecte(browser, srv.base, 'Léa');
    await lea.page.goto(`/systemes/${sid}/membres`);
    await lea.page.getByText('Page introuvable.').waitFor();
    await lea.ctx.close();
  });

  it('Antor, MJ d’un univers rattaché : types en lecture seule, « Responsable », « Transférer la responsabilité » et « Outils » ; en ?mode=joueur l’entrée disparaît et l’adresse lit « Page introuvable. »', async () => {
    const { page: p, ctx } = await connecte(browser, srv.base, 'Antor');
    await p.goto(`/systemes/${sid}`);
    await attendre(p);
    await entree(p, 'Paramètres').click();
    await p.waitForURL(new RegExp(`/systemes/${sid}/parametres`));
    await p.getByText('Lecture seule').first().waitFor();
    await outils(p).waitFor();
    await p.getByText(/Responsable/).first().waitFor();
    await p.getByRole('button', { name: 'Transférer la responsabilité' }).waitFor();
    assert.equal(await p.getByText('Dans vos univers').count(), 0);
    assert.equal(await p.getByRole('tab').count(), 0);
    await p.screenshot({ path: `${SHOTS}/antor-outils.png`, fullPage: true });
    await p.goto(`/systemes/${sid}?mode=joueur`);
    await attendre(p);
    assert.equal(await entree(p, 'Paramètres').count(), 0, 'pas d’entrée en mode joueur');
    await p.goto(`/systemes/${sid}/parametres?mode=joueur`);
    await p.getByText('Page introuvable.').waitFor();
    assert.equal(await outils(p).count(), 0, 'pas de bloc Outils en mode joueur');
    assert.equal(await p.getByRole('switch').count(), 0, 'ni types');
    // a click of the bar in player mode leaves no Paramètres to come back to
    const premier = barre(p).getByRole('link').filter({ hasNotText: /Mes univers|Systèmes de jeu/ }).first();
    if (await premier.count()) {
      await premier.click();
      await attendre(p);
      assert.equal(await entree(p, 'Paramètres').count(), 0);
      assert.equal(await outils(p).count(), 0, 'le bloc ne revient pas au clic de la barre');
    }
    await p.screenshot({ path: `${SHOTS}/antor-mode-joueur.png`, fullPage: true });
    await ctx.close();
  });
});
