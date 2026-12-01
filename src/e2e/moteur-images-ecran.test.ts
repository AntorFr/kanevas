// ecrans: administration, parametres
// Browser test of kanevas-connexion-codex-ecran (P-15 bis, E-5, E-14), written from the exit criterion and
// docs/ecrans.md « Screen details for kanevas-connexion-codex » — not from the code. The effects (routes, session,
// 404 for a non-admin) are proved through their door in src/routes/instance-codex.test.ts; here only what is seen.
// Stub world with the seed, engine following auth.json (AD-codex-5), no battle map seed (the tool is enabled by the API).
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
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
