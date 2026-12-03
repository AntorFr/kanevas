// ecrans: administration, parametres
// Browser test of kanevas-connexion-codex-ecran (P-15 bis, E-5, E-14), written from the exit criterion and
// docs/ecrans.md « Screen details for kanevas-connexion-codex » — not from the code. The effects (routes, session,
// 404 for a non-admin) are proved through their door in src/routes/instance-codex.test.ts; here only what is seen.
// The second describe (states: failures, expiry, network cut…) was a file of its own under src/e2e/etats/ and is
// folded here: the screen-list tooling reads src/e2e files only, not their sub-folders.
// Stub world with the seed, engine following auth.json (AD-codex-5), no battle map seed (the tool is enabled by the API).
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, describe, it } from 'node:test';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-5 panneau « Moteur d’images » (P-15 bis)', { skip: skipBrowser, timeout: 240000 }, () => {
  let srv: Server;
  let browser: Any;
  let home: string;
  let universId: number;

  before(async () => {
    home = mkdtempSync(join(tmpdir(), 'kanevas-codex-ecran-'));
    srv = await startServer({
      KANEVAS_SANS_SEMIS: '',
      KANEVAS_SANS_SEMIS_BATTLEMAP: '1',
      KANEVAS_STUB_CODEX: 'connexion',
      CODEX_HOME: home,
    });
    browser = await launch();
    const antor = await connecte(browser, srv.base, 'Antor');
    const u = ((await (await antor.page.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
    universId = u.id;
    const sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
    for (const outil of ['assets', 'cartes']) {
      assert.ok((await antor.page.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/activation`, { data: { active: true } })).status() < 300);
    }
    await antor.ctx.close();
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
    rmSync(home, { recursive: true, force: true });
  });

  const generationListee = async (compte: string) => {
    const { page, ctx } = await connecte(browser, srv.base, compte);
    await page.goto(`/univers/${universId}/parametres?onglet=outils`);
    await attendre(page);
    await page.getByRole('region', { name: 'Bibliothèque' }).first().waitFor();
    const n = await page.getByRole('region', { name: 'Génération' }).count();
    await ctx.close();
    return n > 0;
  };

  // Fails if the panel is missing, not under « Jeton de l'assistant », a field or « Valider » shows, the block does not
  // give way by itself to the connected line, « Génération » does not follow, or the disconnection is not confirmed.
  it('connecter_sans_geste_puis_deconnecter_avec_confirmation_et_generation_suit', async () => {
    assert.equal(await generationListee('Antor'), false, 'no engine: no « Génération »');

    const { page } = await connecte(browser, srv.base, 'Admin');
    await page.goto('/administration');
    await attendre(page);
    const p = page.getByRole('region', { name: /Moteur d.images/ });
    await p.getByText('Moteur non connecté.').waitFor();
    await p.getByText('Sans moteur, la génération d’images est absente.').waitFor();
    const titres = await page.getByRole('heading', { level: 2 }).allTextContents();
    const i = titres.findIndex((x: string) => /Jeton de l.assistant/.test(x));
    assert.ok(i >= 0 && /Moteur d.images/.test(titres[i + 1] ?? ''), `order: ${titres.join(' | ')}`);

    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText('https://auth.openai.com/codex/device').first().waitFor();
    await p.getByText('BOUC-HON01').first().waitFor();
    await p.getByText('En attente de votre connexion…').waitFor();
    assert.equal(await p.getByRole('textbox').count(), 0, 'no field');
    assert.equal(await p.getByRole('button', { name: 'Valider' }).count(), 0);
    assert.equal(await p.getByRole('link', { name: 'Ouvrir' }).getAttribute('rel'), 'noopener noreferrer');
    await p.getByRole('button', { name: 'Annuler' }).waitFor();
    await p.getByText(/Reste \d+ min\.|Reste moins d.une minute\./).waitFor();

    const jour = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    await p.getByText(`Moteur connecté le ${jour}.`).waitFor({ timeout: 20000 });
    assert.equal(await p.getByText('BOUC-HON01').count(), 0, 'code gone');
    await p.getByRole('button', { name: 'Reconnecter le moteur' }).waitFor();
    assert.equal(await p.getByRole('status').filter({ hasText: 'Moteur connecté' }).count(), 1);

    assert.equal(await generationListee('Antor'), true, '« Génération » listed once connected');

    await p.getByRole('button', { name: 'Déconnecter le moteur' }).click();
    await p.getByText(/Déconnecter le moteur d.images \?/).waitFor();
    await p.getByRole('button', { name: 'Annuler' }).click();
    await p.getByText(`Moteur connecté le ${jour}.`).waitFor();
    await p.getByRole('button', { name: 'Déconnecter le moteur' }).click();
    await p.getByRole('button', { name: 'Déconnecter', exact: true }).click();
    await p.getByText('Moteur non connecté.').waitFor();
    await p.getByRole('button', { name: 'Connecter le moteur' }).waitFor();

    assert.equal(await generationListee('Antor'), false, '« Génération » gone after disconnection');
  });

  // Fails if « Annuler » leaves the address, shows a message, or does not restore the previous status line.
  it('annuler_retire_ladresse_et_le_code_sans_message', async () => {
    const { page } = await connecte(browser, srv.base, 'Admin');
    await page.goto('/administration');
    await attendre(page);
    const p = page.getByRole('region', { name: /Moteur d.images/ });
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText('BOUC-HON01').first().waitFor();
    await p.getByRole('button', { name: 'Annuler' }).click();
    await p.getByText('Moteur non connecté.').waitFor();
    assert.equal(await p.getByText('BOUC-HON01').count(), 0);
    assert.equal(await p.getByRole('alert').count(), 0, 'no message');
  });

  // Fails if a failed state read is not shown with « Réessayer » while the rest of the page works.
  it('erreur_de_lecture_propose_reessayer', async () => {
    const { page } = await connecte(browser, srv.base, 'Admin');
    let casse = true;
    await page.route('**/api/instance/image/codex', (r: Any) => (casse && r.request().method() === 'GET' ? r.fulfill({ status: 500, body: '{}' }) : r.continue()));
    await page.goto('/administration');
    await attendre(page);
    const p = page.getByRole('region', { name: /Moteur d.images/ });
    await p.getByText('Impossible de charger l’état du moteur.').waitFor();
    casse = false;
    await p.getByRole('button', { name: 'Réessayer' }).click();
    await p.getByText('Moteur non connecté.').waitFor();
  });

  // Fails if a non-admin reaches the panel.
  it('un_mj_na_pas_le_panneau', async () => {
    const { page } = await connecte(browser, srv.base, 'Antor');
    await page.goto('/administration');
    await attendre(page);
    await page.getByText('Page introuvable.').first().waitFor();
    assert.equal(await page.getByText(/Moteur d.images/).count(), 0);
  });
});

const URL_CODEX = '**/api/instance/image/codex';

describe('E-5 états du panneau « Moteur d’images » (P-15 bis)', { skip: skipBrowser, timeout: 300000 }, () => {
  let srv: Server;
  let browser: Any;
  let home: string;

  before(async () => {
    home = mkdtempSync(join(tmpdir(), 'kanevas-codex-etats-'));
    srv = await startServer({ KANEVAS_STUB_CODEX: 'connexion', CODEX_HOME: home });
    browser = await launch();
  }, { timeout: 120000 });
  // Every test leaves no session running (the stub program would write auth.json 4 s later) and no engine.
  afterEach(async () => {
    const admin = await connecte(browser, srv.base, 'Admin');
    await admin.page.request.delete('/api/instance/image/codex/connexion');
    await admin.ctx.close();
    rmSync(join(home, 'auth.json'), { force: true });
  });
  after(async () => {
    await browser?.close();
    srv?.stop();
    rmSync(home, { recursive: true, force: true });
  });

  const ouvrir = async () => {
    const s = await connecte(browser, srv.base, 'Admin');
    await s.page.goto('/administration');
    await attendre(s.page);
    const p = s.page.getByRole('region', { name: /Moteur d.images/ });
    await p.getByText('Moteur non connecté.').waitFor();
    return { ...s, p };
  };

  // Fails if « Connexion en cours… » is not shown with a disabled button, or offers « Annuler » while starting.
  it('demarrage_montre_connexion_en_cours_sans_annuler', async () => {
    const { page, p } = await ouvrir();
    let relacher: () => void = () => {};
    const tenu = new Promise<void>((r) => (relacher = r));
    await page.route('**/api/instance/image/codex/connexion', async (r: Any) => {
      if (r.request().method() === 'POST') await tenu;
      await r.continue();
    });
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText('Connexion en cours…').waitFor();
    assert.equal(await p.getByRole('button', { name: /Connexion en cours|Connecter le moteur/ }).first().isDisabled(), true);
    assert.equal(await p.getByRole('button', { name: 'Annuler' }).count(), 0);
    relacher();
    await p.getByText('BOUC-HON01').first().waitFor();
  });

  // Fails if a program that cannot start leaves the admin without the message, or loses the previous state.
  it('demarrage_impossible_dit_reessayez_et_garde_letat', async () => {
    const { page, p } = await ouvrir();
    await page.route('**/api/instance/image/codex/connexion', (r: Any) =>
      r.request().method() === 'POST' ? r.fulfill({ status: 502, contentType: 'application/json', body: '{"erreur":"connexion_impossible"}' }) : r.continue());
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText(/La connexion n.a pas pu démarrer\. Réessayez\./).waitFor();
    await p.getByText('Moteur non connecté.').waitFor();
    await p.getByRole('button', { name: 'Connecter le moteur' }).waitFor();
  });

  // Fails if a session that ends in error is not told, still shows the address, or loses the previous state.
  it('echec_de_la_connexion_dit_recommencez_et_retire_ladresse', async () => {
    const { page, p } = await ouvrir();
    await page.route('**/api/instance/image/codex/connexion/*', (r: Any) =>
      r.request().method() === 'GET' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"etat":"echouee"}' }) : r.continue());
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText('BOUC-HON01').first().waitFor();
    await p.getByText(/La connexion n.a pas abouti\. Recommencez\./).waitFor({ timeout: 15000 });
    assert.equal(await p.getByText('BOUC-HON01').count(), 0);
    await p.getByText('Moteur non connecté.').waitFor();
    await p.getByRole('button', { name: 'Connecter le moteur' }).waitFor();
  });

  // Fails if an expired session (410) is not told or if the address stays displayed.
  it('expiration_dit_la_connexion_a_expire', async () => {
    const { page, p } = await ouvrir();
    await page.route('**/api/instance/image/codex/connexion/*', (r: Any) =>
      r.request().method() === 'GET' ? r.fulfill({ status: 410, contentType: 'application/json', body: '{"erreur":"connexion_expiree"}' }) : r.continue());
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText('La connexion a expiré. Recommencez.').waitFor({ timeout: 15000 });
    assert.equal(await p.getByText('BOUC-HON01').count(), 0);
    await p.getByRole('button', { name: 'Connecter le moteur' }).waitFor();
  });

  // Fails if one failed poll hides the address and the code, shows no message, or the message survives the next good poll.
  it('sondage_en_erreur_garde_adresse_et_code_puis_se_retablit', async () => {
    const { page, p } = await ouvrir();
    let casse = true;
    await page.route('**/api/instance/image/codex/connexion/*', (r: Any) =>
      casse && r.request().method() === 'GET' ? r.fulfill({ status: 500, body: '{}' }) : r.continue());
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText(/La connexion n.a pas pu être suivie\./).waitFor({ timeout: 15000 });
    await p.getByText('BOUC-HON01').first().waitFor();
    await p.getByText('https://auth.openai.com/codex/device').first().waitFor();
    casse = false;
    await p.getByText(/La connexion n.a pas pu être suivie\./).waitFor({ state: 'detached', timeout: 15000 });
  });

  // Fails if a reload keeps the address or the code, or loses the state read.
  it('recharger_pendant_lattente_revient_a_letat_de_lecture', async () => {
    const { page, p } = await ouvrir();
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText('BOUC-HON01').first().waitFor();
    await page.reload();
    await attendre(page);
    await p.getByText(/Moteur non connecté\.|Moteur connecté le/).waitFor();
    assert.equal(await p.getByText('BOUC-HON01').count(), 0);
    assert.equal(await p.getByText('https://auth.openai.com/codex/device').count(), 0);
  });

  // Fails if a second « Connecter » does not replace the first session, or the first tab does not read the expiry.
  it('seconde_connexion_remplace_la_premiere_dont_longlet_lit_lexpiration', async () => {
    const a = await ouvrir();
    await a.p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await a.p.getByText('BOUC-HON01').first().waitFor();
    const page2 = await a.ctx.newPage();
    await page2.goto('/administration');
    await attendre(page2);
    const p2 = page2.getByRole('region', { name: /Moteur d.images/ });
    await p2.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p2.getByText('BOUC-HON01').first().waitFor();
    await a.p.getByText('La connexion a expiré. Recommencez.').waitFor({ timeout: 15000 });
  });

  // Fails if a failed disconnection is not told, or if the state displayed afterwards is not the one read from the server.
  it('deconnexion_echouee_dit_le_echec_et_garde_connecte', async () => {
    writeFileSync(join(home, 'auth.json'), '{"stub":true}');
    const s = await connecte(browser, srv.base, 'Admin');
    await s.page.route(URL_CODEX, (r: Any) =>
      r.request().method() === 'DELETE' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : r.continue());
    await s.page.goto('/administration');
    await attendre(s.page);
    const p = s.page.getByRole('region', { name: /Moteur d.images/ });
    await p.getByText(/Moteur connecté le/).waitFor();
    await p.getByRole('button', { name: 'Déconnecter le moteur' }).click();
    await p.getByRole('button', { name: 'Déconnecter', exact: true }).click();
    await p.getByText(/La déconnexion n.a pas abouti\./).waitFor();
    await p.getByText(/Moteur connecté le/).waitFor();
    assert.equal(existsSync(join(home, 'auth.json')), true);
    await p.getByRole('button', { name: 'Déconnecter le moteur' }).waitFor();
  });

  // Fails if the actions stay enabled while the network is cut, or do not come back with it.
  it('reseau_coupe_desactive_les_boutons_puis_les_reactive', async () => {
    const { ctx, page, p } = await ouvrir();
    const off = async () => {
      const b = p.getByRole('button', { name: 'Connecter le moteur' });
      return (await b.isDisabled()) || (await b.getAttribute('aria-disabled')) === 'true';
    };
    await ctx.setOffline(true);
    await page.getByText('Connexion perdue.').first().waitFor();
    assert.equal(await off(), true, 'button disabled while offline');
    await ctx.setOffline(false);
    await page.getByText('Connexion perdue.').first().waitFor({ state: 'hidden' });
    assert.equal(await off(), false, 'button active again');
  });

  // Fails if an address or a code of more than 200 characters widens the page.
  it('adresse_et_code_de_plus_de_200_caracteres_ne_elargissent_pas_la_page', async () => {
    const { page, p } = await ouvrir();
    await page.setViewportSize({ width: 390, height: 800 });
    const longue = 'https://auth.openai.com/codex/device?x=' + 'a'.repeat(250);
    await page.route('**/api/instance/image/codex/connexion', (r: Any) =>
      r.request().method() === 'POST'
        ? r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ connexionId: 'x', adresse: longue, code: 'B'.repeat(250), expireLe: new Date(Date.now() + 900000).toISOString() }) })
        : r.continue());
    await page.route('**/api/instance/image/codex/connexion/x', (r: Any) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"etat":"attente"}' }));
    await p.getByRole('button', { name: 'Connecter le moteur' }).click();
    await p.getByText('B'.repeat(250)).first().waitFor();
    const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    assert.ok(sw <= cw, `page widened: scrollWidth ${sw} > clientWidth ${cw}`);
  });

  // Fails if a Player or an account with no role reaches the panel instead of « Page introuvable. ».
  it('un_joueur_lit_page_introuvable_sur_administration', async () => {
    const { page } = await connecte(browser, srv.base, 'Léa');
    await page.goto('/administration');
    await attendre(page);
    await page.getByText('Page introuvable.').first().waitFor();
    assert.equal(await page.getByText(/Moteur d.images/).count(), 0);
  });
});
