// ecrans: systeme-parametres, systeme-membres, barre, systeme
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
    await p.getByText('Dans vos univers').waitFor();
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
    await ctx.close();
  });

  it('Léa, joueuse : les mêmes blocs en lecture seule, ni « Membres » ni bloc « Outils »', async () => {
    const { page: p, ctx } = await connecte(browser, srv.base, 'Léa');
    await p.goto(`/systemes/${sid}`);
    await attendre(p);
    await entree(p, 'Paramètres').click();
    await p.waitForURL(new RegExp(`/systemes/${sid}/parametres`));
    await p.getByRole('switch').first().waitFor();
    await p.getByText('Lecture seule').first().waitFor();
    assert.equal(await entree(p, 'Membres').count(), 0);
    for (const s of (await p.getByRole('switch').all()) as Any[]) assert.ok((await s.isDisabled()) || (await s.getAttribute('aria-disabled')) === 'true');
    assert.equal(await outils(p).count(), 0);
    await p.screenshot({ path: `${SHOTS}/lea-lecture.png`, fullPage: true });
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

  it('Antor, MJ d’un univers rattaché : le bloc « Outils » est sur « Paramètres », absent en ?mode=joueur, et n’y revient pas au clic de la barre', async () => {
    const { page: p, ctx } = await connecte(browser, srv.base, 'Antor');
    await p.goto(`/systemes/${sid}/parametres`);
    await attendre(p);
    await outils(p).waitFor();
    await p.screenshot({ path: `${SHOTS}/antor-outils.png`, fullPage: true });
    await p.goto(`/systemes/${sid}/parametres?mode=joueur`);
    await attendre(p);
    await p.getByRole('switch').first().waitFor();
    assert.equal(await outils(p).count(), 0, 'pas de bloc Outils en mode joueur');
    assert.equal(await p.getByText(/Responsable :/).count(), 0, 'ni son responsable');
    // first click of the bar: elsewhere and back to « Paramètres »
    const premier = barre(p).getByRole('link', { name: /^(?!Paramètres$|Membres$)/ }).filter({ hasNotText: /Mes univers|Systèmes de jeu/ }).first();
    if (await premier.count()) {
      await premier.click();
      await attendre(p);
      await entree(p, 'Paramètres').click();
      await p.waitForURL(new RegExp(`/systemes/${sid}/parametres`));
      await p.getByRole('switch').first().waitFor();
      assert.equal(await outils(p).count(), 0, 'le bloc ne revient pas au clic de la barre');
    }
    await p.screenshot({ path: `${SHOTS}/antor-mode-joueur.png`, fullPage: true });
    await ctx.close();
  });
});
